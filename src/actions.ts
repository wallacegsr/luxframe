import { act } from './act';
import { domainOf, isActive, isGuardedCover, openDetail, resolve, tapAction } from './entity';
import { t } from './i18n';
import { goTo } from './tiles/goto';
import type { HassEntity, HomeAssistant, TileAction } from './types';

// What holding or double-tapping a tile can do, written as Home Assistant's
// own `hold_action` and `double_tap_action` are, so one copied from a
// dashboard card does the same here.

/** What a tile's action is about, and how the tile itself switches it, when it shows that at once. */
export interface ActedOn {
  entity?: string;
  toggle?: () => void;
}

/** How something that runs is run, by its kind; undefined for what's switched instead. */
export function runService(entityId: string): string | undefined {
  switch (domainOf(entityId)) {
    case 'scene':
    case 'script':
      return 'turn_on';
    case 'automation':
      return 'trigger';
    case 'button':
    case 'input_button':
      return 'press';
    default:
      return undefined;
  }
}

/** The kinds that run rather than switch. */
export const RUNS = ['scene', 'script', 'automation', 'button', 'input_button'];

/** The action that runs a scene, script, automation or button. */
export const runs = (entityId: string): TileAction => ({
  action: 'perform-action',
  perform_action: `${domainOf(entityId)}.${runService(entityId)}`,
  target: { entity_id: entityId },
});

/** The service an action calls; Home Assistant called it `service` before 2024.8. */
export const serviceOf = (action: TileAction): string | undefined => action.perform_action ?? action.service;

/** What an action runs, when running one thing is all it does. */
export function runOf(action: TileAction): string | undefined {
  const id = action.target?.entity_id;
  if (typeof id !== 'string' || !RUNS.includes(domainOf(id)) || Object.keys(action.target!).length > 1) return undefined;
  const { data, service_data } = action;
  if (Object.keys({ ...data, ...service_data }).length) return undefined;
  return serviceOf(action) === `${domainOf(id)}.${runService(id)}` ? id : undefined;
}

/** What Home Assistant switches on and off that a tap on a tile's icon doesn't. */
const SWITCHED = new Set(['media_player', 'humidifier', 'climate', 'siren', 'remote', 'group']);
const TAPPED = new Set(['light', 'switch', 'fan', 'input_boolean', 'cover']);

/** Whether `toggle` turns it on and off. A lock, garage door or gate opens its details instead. */
export function canToggle(stateObj: HassEntity | undefined): boolean {
  if (!stateObj || isGuardedCover(stateObj)) return false;
  const domain = domainOf(stateObj.entity_id);
  return SWITCHED.has(domain) || TAPPED.has(domain);
}

function toggle(from: HTMLElement, hass: HomeAssistant, { entity, toggle: own }: ActedOn): void {
  if (SWITCHED.has(domainOf(entity!))) void act(hass, 'homeassistant', 'toggle', { entity_id: entity });
  else if (own) own();
  else if (!tapAction(hass, hass.states[entity!])) openDetail(from, entity!);
}

/** What's asked before an action with `confirmation`: its own words, or what's about to happen. */
export function questionFor(hass: HomeAssistant, action: TileAction, entity?: string): string {
  const { confirmation } = action;
  if (typeof confirmation === 'object' && confirmation?.text) return confirmation.text;
  if (action.action === 'toggle' && entity) {
    const on = isActive(hass.states[entity]);
    const { name } = resolve(hass, entity);
    if (domainOf(entity) === 'cover') return on ? t('Close {name}?', { name }) : t('Open {name}?', { name });
    return on ? t('Turn off {name}?', { name }) : t('Turn on {name}?', { name });
  }
  const run = runOf(action);
  if (run) return t('Run {name}?', { name: resolve(hass, run).name });
  const service = serviceOf(action);
  if (!service) return t('Go ahead?');
  // A script can be called by its own name, which is its entity's too.
  return t('Run {name}?', { name: hass.states[service] ? resolve(hass, service).name : service });
}

/** Asks in the frame; false when nothing there can ask. */
function confirmed(from: HTMLElement, text: string): Promise<boolean> {
  return new Promise((answer) => {
    const asked = new CustomEvent('luxframe-confirm', {
      detail: { text, answer },
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    // The frame calls preventDefault once it's asking.
    if (from.dispatchEvent(asked)) answer(false);
  });
}

/** Tells whoever's there, in the frame, why nothing happened. */
function say(from: HTMLElement, message: string): void {
  from.dispatchEvent(new CustomEvent('luxframe-toast', { detail: message, bubbles: true, composed: true }));
}

/** Goes somewhere else in Home Assistant, as its own cards do. */
function navigate(path: string, replace: boolean): void {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace } }));
}

function openUrl(address: string): void {
  // An address to go to, never a script to run.
  if (new URL(address, location.href).protocol === 'javascript:') throw new Error(t('Not an address.'));
  // It's another site's from here on: it mustn't be able to send the dashboard somewhere else.
  const opened = window.open(address);
  if (opened) opened.opener = null;
}

/** Does what an action says; one that's missing something says so on the screen. */
export async function runAction(
  from: HTMLElement,
  hass: HomeAssistant | undefined,
  action: TileAction,
  on: ActedOn = {},
): Promise<void> {
  const kind = action?.action;
  if (!hass || kind === 'none') return;
  if (action.confirmation && !(await confirmed(from, questionFor(hass, action, on.entity)))) return;
  const entity = action.entity ?? on.entity;
  try {
    switch (kind) {
      case 'more-info':
        if (!entity) return say(from, t('This tile has no one device to open'));
        return openDetail(from, entity);
      case 'toggle':
        if (!on.entity) return say(from, t('This tile has no one device to turn on or off'));
        return toggle(from, hass, on);
      case 'perform-action':
      case 'call-service': {
        const [, domain, service] = /^(\w+)\.(\w+)$/.exec(serviceOf(action) ?? '') ?? [];
        if (!domain) return say(from, t('This action needs a perform_action, such as light.turn_on'));
        await act(hass, domain, service, { ...action.service_data, ...action.data, ...action.target });
        return;
      }
      case 'page':
        if (action.page === undefined || !goTo(from, { page: action.page })) say(from, t('There’s no page “{page}”', { page: action.page ?? '' }));
        return;
      case 'navigate':
        if (!action.navigation_path) return say(from, t('This action needs a navigation_path'));
        return navigate(action.navigation_path, action.navigation_replace === true);
      case 'url':
        if (!action.url_path) return say(from, t('This action needs a url_path'));
        return openUrl(action.url_path);
      case 'assist':
        from.dispatchEvent(new CustomEvent('luxframe-assist', { bubbles: true, composed: true }));
        return;
      case 'fire-dom-event':
        // For whatever else is listening, such as browser_mod.
        from.dispatchEvent(new CustomEvent('ll-custom', { detail: action, bubbles: true, composed: true }));
        return;
      default:
        say(from, t('LuxFrame doesn’t know the action “{action}”', { action: kind ?? '' }));
    }
  } catch (err) {
    console.warn('LuxFrame: an action failed.', err);
    say(from, t('That didn’t work. The browser’s console says why.'));
  }
}

/** Shows that a hold or a double tap was felt: the tile dips, and comes back. */
export function pulse(el: HTMLElement): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate?.([{ transform: 'scale(0.95)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
}
