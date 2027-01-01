import { act } from './act';
import { agoFormat } from './formats';
import { isShut, permit } from './guard';
import type { CountQuery } from './counts';
import { locale, msg, t } from './i18n';
import type { EntityRef, GridTileConfig, HassEntity, HomeAssistant, SceneTracking } from './types';

const INACTIVE = new Set(['off', 'closed', 'locked', 'idle', 'standby', 'unavailable', 'unknown']);
const TOGGLES = new Set(['light', 'switch', 'fan', 'input_boolean', 'automation', 'cover']);
// Covers that guard the house open their detail view instead of moving on one tap.
const GUARDED_COVERS = new Set(['garage', 'door', 'gate']);

export interface ResolvedEntity {
  id: string;
  name: string;
  icon?: string;
  area?: string;
  stateObj?: HassEntity;
}

export function domainOf(entityId: string): string {
  return entityId.split('.', 1)[0];
}

/** The entity's area name, from its own registry entry or else its device's. */
export function areaName(hass: HomeAssistant | undefined, entityId: string): string | undefined {
  const entry = hass?.entities?.[entityId];
  if (!entry) return undefined;
  const areaId =
    entry.area_id ?? (entry.device_id ? hass?.devices?.[entry.device_id]?.area_id : undefined);
  return areaId ? hass?.areas?.[areaId]?.name : undefined;
}

/**
 * What something's called in Home Assistant, room and all, for where the room
 * isn't beside it. In an area named after its lamp, "Couch Light" would
 * otherwise be any old "Light".
 */
export function fullName(hass: HomeAssistant | undefined, ref: EntityRef): string {
  const { entity, name } = typeof ref === 'string' ? { entity: ref } : ref;
  return name ?? hass?.states[entity]?.attributes.friendly_name ?? entity;
}

export function resolve(hass: HomeAssistant | undefined, ref: EntityRef): ResolvedEntity {
  const { entity, name, icon } = typeof ref === 'string' ? { entity: ref } : ref;
  const stateObj = hass?.states[entity];
  const area = areaName(hass, entity);
  let display = fullName(hass, ref);
  // "Bedroom Bedside Lamp" in the Bedroom reads better as "Bedside Lamp".
  if (!name && area && display.toLowerCase().startsWith(`${area.toLowerCase()} `)) {
    const rest = display.slice(area.length + 1);
    display = rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  return { id: entity, name: display, icon, area, stateObj };
}

export function isActive(stateObj: HassEntity | undefined): boolean {
  if (!stateObj) return false;
  const domain = domainOf(stateObj.entity_id);
  if (domain === 'scene' || domain === 'script' || domain === 'sensor') return false;
  return !INACTIVE.has(stateObj.state);
}

const KIND_COLORS: Record<string, string> = {
  light: 'var(--lf-color-light)',
  fan: 'var(--lf-color-fan)',
  switch: 'var(--lf-color-switch)',
  input_boolean: 'var(--lf-color-switch)',
  lock: 'var(--lf-color-lock)',
  cover: 'var(--lf-color-cover)',
  media_player: 'var(--lf-color-media)',
  humidifier: 'var(--lf-color-cover)',
};

/** The color an entity's icon takes when it's on, by its kind; the accent for the rest. */
export function kindColor(entityId: string | undefined): string {
  return (entityId && KIND_COLORS[domainOf(entityId)]) || 'var(--lf-accent)';
}

const KIND_LABELS: Record<string, string> = {
  alarm_control_panel: msg('Alarm'),
  automation: msg('Automation'),
  binary_sensor: msg('Sensor'),
  button: msg('Button'),
  calendar: msg('Calendar'),
  camera: msg('Camera'),
  climate: msg('Climate'),
  fan: msg('Fan'),
  humidifier: msg('Humidifier'),
  input_boolean: msg('Toggle'),
  input_button: msg('Button'),
  input_number: msg('Number'),
  input_select: msg('Choice'),
  light: msg('Light'),
  lock: msg('Lock|noun'),
  media_player: msg('Media'),
  number: msg('Number'),
  person: msg('Person'),
  scene: msg('Scene'),
  script: msg('Script'),
  select: msg('Choice'),
  sensor: msg('Sensor'),
  switch: msg('Switch'),
  timer: msg('Timer'),
  todo: msg('To-do list'),
  vacuum: msg('Vacuum'),
  water_heater: msg('Water heater'),
  weather: msg('Weather'),
};

const COVER_LABELS: Record<string, string> = {
  awning: msg('Awning'),
  blind: msg('Blinds'),
  curtain: msg('Curtains'),
  door: msg('Door'),
  garage: msg('Garage door'),
  gate: msg('Gate'),
  shade: msg('Shades'),
  shutter: msg('Shutters'),
  window: msg('Window'),
  cover: msg('Cover'),
};

/** What kind of thing an entity is, in a word or two: "Light", "Lock", "Blinds". */
export function kindLabel(stateObj: HassEntity | undefined): string {
  if (!stateObj) return '';
  const domain = domainOf(stateObj.entity_id);
  if (domain === 'cover') return t(COVER_LABELS[stateObj.attributes.device_class] ?? COVER_LABELS.cover);
  if (KIND_LABELS[domain]) return t(KIND_LABELS[domain]);
  const label = domain.replace(/_/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const MOMENTARY = new Set(['scene', 'script', 'button', 'input_button']);

export function isMomentary(stateObj: HassEntity | undefined): boolean {
  return !!stateObj && MOMENTARY.has(domainOf(stateObj.entity_id));
}

/** A reading with its unit: "21.5°" for a temperature, "45%", "120 W". */
export function withUnit(text: string, unit: string | undefined): string {
  if (!unit) return text;
  if (unit === '°C' || unit === '°F' || unit === '°') return `${text}°`;
  return unit === '%' ? `${text}%` : `${text} ${unit}`;
}

/** The unit as it's shown beside a number: a bare degree sign for temperatures. */
export function shortUnit(unit: string | undefined): string {
  return unit === '°C' || unit === '°F' ? '°' : (unit ?? '');
}

export function stateLabel(hass: HomeAssistant | undefined, stateObj: HassEntity | undefined): string {
  if (!stateObj) return t('Not found');
  const { state, attributes } = stateObj;
  if (state === 'unavailable') return t('Unavailable');
  const domain = domainOf(stateObj.entity_id);
  // A scene's state is its last-run timestamp, which means nothing on a tile.
  if (domain === 'scene') return t('Scene');
  if (domain === 'script') return state === 'on' ? t('Running') : t('Script');
  // A button's state is when it was last pressed.
  if (domain === 'button' || domain === 'input_button') return t('Button');
  if (domain === 'light' && state === 'on' && attributes.brightness) {
    return `${Math.round((attributes.brightness / 255) * 100)}%`;
  }
  // A temperature reads "21.5°" everywhere, as on the thermostat.
  if (hass?.formatEntityState) return hass.formatEntityState(stateObj).replace(/\s*°[CF]$/, '°');
  const unit = attributes.unit_of_measurement;
  if (unit) return withUnit(state, unit);
  return (state.charAt(0).toUpperCase() + state.slice(1)).replace(/_/g, ' ');
}

/**
 * The 0–100 level a vertical drag adjusts, or null when the entity has none:
 * a dimmable light's brightness, a cover's position, a fan's speed.
 */
export function levelOf(stateObj: HassEntity | undefined): number | null {
  if (!stateObj || stateObj.state === 'unavailable') return null;
  const { attributes: a, state } = stateObj;
  switch (domainOf(stateObj.entity_id)) {
    case 'light': {
      const modes: string[] = a.supported_color_modes ?? [];
      const dimmable = modes.some((m) => m !== 'onoff') || a.brightness !== undefined;
      if (!dimmable) return null;
      return state === 'on' ? Math.round(((a.brightness ?? 255) / 255) * 100) : 0;
    }
    case 'cover':
      if (GUARDED_COVERS.has(a.device_class)) return null;
      return typeof a.current_position === 'number' ? a.current_position : null;
    case 'fan':
      if (typeof a.percentage !== 'number' && state !== 'off') return null;
      return state === 'on' ? (a.percentage ?? 100) : 0;
    default:
      return null;
  }
}

/** Sends a level chosen by dragging, and says whether it went through. 0 turns lights and fans off. */
export async function setLevel(hass: HomeAssistant | undefined, stateObj: HassEntity, level: number): Promise<boolean> {
  const entity_id = stateObj.entity_id;
  const value = Math.max(0, Math.min(100, Math.round(level)));
  switch (domainOf(entity_id)) {
    case 'light':
      if (value === 0) return act(hass, 'light', 'turn_off', { entity_id });
      return act(hass, 'light', 'turn_on', { entity_id, brightness_pct: value });
    case 'cover':
      return act(hass, 'cover', 'set_cover_position', { entity_id, position: value });
    case 'fan':
      if (value === 0) return act(hass, 'fan', 'turn_off', { entity_id });
      return act(hass, 'fan', 'set_percentage', { entity_id, percentage: value });
    default:
      return false;
  }
}

/** What a toggle turns on or off there and then, so it can be shown before the device says so; not while a PIN is in the way. */
const INSTANT = new Set(['light', 'switch', 'fan', 'input_boolean', 'automation']);

export const togglesAtOnce = (stateObj: HassEntity | undefined): boolean =>
  !!stateObj && INSTANT.has(domainOf(stateObj.entity_id)) && !isShut(stateObj.entity_id) && (stateObj.state === 'on' || stateObj.state === 'off');

/** A state object as it will be once it's switched: what's shown until the device says so itself. */
export function asIf(stateObj: HassEntity, on: boolean): HassEntity {
  if ((stateObj.state === 'on') === on) return stateObj;
  return { ...stateObj, state: on ? 'on' : 'off' };
}

/** Whether tapping the icon does something there and then, rather than opening the detail view. */
export function tapActs(stateObj: HassEntity | undefined): boolean {
  if (!stateObj) return false;
  const domain = domainOf(stateObj.entity_id);
  if (domain === 'cover' && GUARDED_COVERS.has(stateObj.attributes.device_class)) return false;
  return TOGGLES.has(domain) || MOMENTARY.has(domain);
}

/**
 * Does what tapping the icon does, and says whether it went through. Returns
 * false at once when a tap should open the detail view instead.
 */
export function tapAction(hass: HomeAssistant, stateObj: HassEntity | undefined): Promise<boolean> | false {
  if (!stateObj || !tapActs(stateObj)) return false;
  const domain = domainOf(stateObj.entity_id);
  const target = { entity_id: stateObj.entity_id };

  if (domain === 'scene' || domain === 'script') {
    return act(hass, domain, 'turn_on', target);
  }
  if (domain === 'button' || domain === 'input_button') {
    return act(hass, domain, 'press', target);
  }
  return act(hass, 'homeassistant', 'toggle', target);
}

/** Whether a scene that stays on is on, by what tracks it; undefined when nothing does. */
export function trackedOn(hass: HomeAssistant | undefined, tracking: SceneTracking | undefined): boolean | undefined {
  if (!tracking?.active) return undefined;
  return isActive(hass?.states[tracking.active]);
}

/**
 * Runs a scene or script. One that stays on runs `scene_off` instead while
 * it's on, and an input_boolean that tracks it is switched to match, so the
 * button lights without an automation to do it.
 */
export function runScene(hass: HomeAssistant, entityId: string, tracking?: SceneTracking): void {
  const on = trackedOn(hass, tracking) === true;
  const undo = on && tracking?.scene_off ? tracking.scene_off : undefined;
  const target = undo ?? entityId;
  const domain = domainOf(target);
  const run = (): void => {
    if (domain === 'scene' || domain === 'script') act(hass, domain, 'turn_on', { entity_id: target });
    else act(hass, 'homeassistant', 'turn_on', { entity_id: target });
    const tracker = tracking?.active;
    if (tracker && domainOf(tracker) === 'input_boolean') {
      act(hass, 'input_boolean', undo ? 'turn_off' : 'turn_on', { entity_id: tracker });
    }
  };
  // Asked here, so a scene that isn't allowed doesn't light its button.
  const asked = permit(hass, domain, { entity_id: target });
  if (asked) void asked.then((given) => given && run());
  else run();
}

export function isGuardedCover(stateObj: HassEntity): boolean {
  return domainOf(stateObj.entity_id) === 'cover' && GUARDED_COVERS.has(stateObj.attributes.device_class);
}

/**
 * Opens an entity's detail view: the frame claims the event and shows its own
 * page. Nothing claims it outside a frame, so Home Assistant's dialog opens.
 * With `anchor`, the tile it was opened from, a light, shade or switch shows
 * its everyday controls in a popover beside that tile instead.
 */
export function openDetail(from: HTMLElement, entityId: string, anchor?: Element): void {
  const event = new CustomEvent('luxframe-open-detail', {
    detail: { entityId, anchor },
    bubbles: true,
    composed: true,
    cancelable: true,
  });
  if (from.dispatchEvent(event)) openMoreInfo(from, entityId);
}

/** A view that isn't one entity's: a room, a calendar, the energy flow, what a count badge counts. */
export interface DetailView {
  title: string;
  /** The tile whose fuller view it is. */
  tile?: GridTileConfig;
  /** Or the count badge's. */
  count?: CountQuery;
}

/**
 * Opens a widget's fuller view in the frame's detail sheet. Returns false
 * outside a frame, where there's nothing to show it in.
 */
export function openView(from: HTMLElement, view: DetailView): boolean {
  const event = new CustomEvent('luxframe-open-detail', {
    detail: { view },
    bubbles: true,
    composed: true,
    cancelable: true,
  });
  return !from.dispatchEvent(event);
}

/** Home Assistant's own more-info dialog. */
export function openMoreInfo(from: HTMLElement, entityId: string): void {
  from.dispatchEvent(
    new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }),
  );
}

/** "5 minutes ago", in Home Assistant's language. */
export function changedAgo(hass: HomeAssistant | undefined, iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  if (Number.isNaN(seconds)) return undefined;
  const format = agoFormat(locale(hass));
  const abs = Math.abs(seconds);
  if (abs < 60) return format.format(Math.round(seconds), 'second');
  if (abs < 3600) return format.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return format.format(Math.round(seconds / 3600), 'hour');
  return format.format(Math.round(seconds / 86400), 'day');
}
