import { html, nothing } from 'lit';
import { RUNS, canToggle, runOf, runs, serviceOf } from '../actions';
import { domainOf } from '../entity';
import { t } from '../i18n';
import { findPage, pageRef } from '../nav';
import type { HomeAssistant, PageConfig, TileAction } from '../types';
import { pageLabel } from './layout';
import { type Choice, entityRow, selectRow, switchRow } from './rows';

// What a tile does when it's held or tapped twice, chosen on the tablet: the
// few things people want of it. Anything else set in YAML shows as that, and
// is left alone until something here is chosen instead.

/** What an action is, as the editor offers it; empty for what the tile does on its own. */
export type ActionKind = '' | 'more-info' | 'toggle' | 'run' | 'page' | 'assist' | 'none' | 'yaml';

/** The ones that take nothing more than their name. */
const PLAIN = ['more-info', 'toggle', 'assist', 'none'];

export function actionKind(action: TileAction | undefined): ActionKind {
  if (!action) return '';
  if (runOf(action)) return 'run';
  const more = Object.keys(action).filter((key) => key !== 'action' && key !== 'confirmation');
  if (action.action === 'page' && more.join() === 'page') return 'page';
  return PLAIN.includes(action.action) && !more.length ? (action.action as ActionKind) : 'yaml';
}

export interface ActionRows {
  hass?: HomeAssistant;
  label: string;
  action?: TileAction;
  /** The tile's one entity, if it has one. */
  entity?: string;
  /** The frame's pages, to go to one. */
  pages: PageConfig[];
  /** What it does with no action of its own. */
  usual: string;
  /** Whether doing nothing at all is worth offering, where the usual is something. */
  none?: boolean;
  /** Chosen, but not yet which one: no action until it is. */
  choosing?: 'run' | 'page';
  choose(kind: 'run' | 'page' | undefined): void;
  set(action: TileAction | undefined): void;
}

export function actionRows(o: ActionRows) {
  const { hass, action, entity } = o;
  const kind = o.choosing ?? actionKind(action);
  const stateObj = entity ? hass?.states[entity] : undefined;
  const confirmation = action?.confirmation ? { confirmation: action.confirmation } : {};
  const pages = o.pages.map((page, i) => ({ page, i })).filter(({ page }) => !page.hidden);

  const kinds: Array<Choice | false> = [
    { value: '', label: o.usual },
    !!stateObj && { value: 'more-info', label: t('Opens its details') },
    (canToggle(stateObj) || kind === 'toggle') && {
      value: 'toggle',
      label: domainOf(entity ?? '') === 'cover' ? t('Opens and closes it') : t('Turns it on and off'),
    },
    { value: 'run', label: t('Runs something') },
    pages.length > 1 && { value: 'page', label: t('Goes to a page') },
    { value: 'assist', label: t('Asks Home Assistant') },
    !!o.none && { value: 'none', label: t('Nothing') },
    kind === 'yaml' && { value: 'yaml', label: t('Set in YAML') },
  ];
  const choose = (value: string) => {
    if (value === 'yaml') return;
    const more = value === 'run' || value === 'page';
    o.choose(more ? value : undefined);
    if (more) return;
    // Asking first carries over between the two that can.
    o.set(value ? { action: value as TileAction['action'], ...(value === 'toggle' && kind === 'run' ? confirmation : {}) } : undefined);
  };
  const done = (next: TileAction) => {
    o.choose(undefined);
    o.set(next);
  };

  const at = action?.page === undefined ? -1 : findPage(pages, action.page);
  const asks = kind === 'toggle' || (kind === 'run' && !!action && !o.choosing);
  return html`
    ${selectRow(o.label, kinds.filter((k): k is Choice => !!k), kind, choose, kind === 'yaml' ? (serviceOf(action!) ?? action!.action) : undefined)}
    ${kind === 'run'
      ? entityRow(hass, t('Runs'), action && !o.choosing ? runOf(action) : undefined, RUNS, t('Choose…'), (id) =>
          id ? done({ ...runs(id), ...confirmation }) : undefined)
      : nothing}
    ${kind === 'page'
      ? selectRow(
          t('Page'),
          [
            ...(at < 0 || o.choosing ? [{ value: '', label: action?.page !== undefined && !o.choosing ? t('{page} (not found)', { page: action.page }) : t('Choose…') }] : []),
            ...pages.map(({ page, i }, n) => ({ value: String(n), label: pageLabel(page, i) })),
          ],
          at < 0 || o.choosing ? '' : String(at),
          (n) => (n === '' ? undefined : done({ action: 'page', page: pageRef(pages, Number(n)) })),
        )
      : nothing}
    ${asks
      ? switchRow(t('Ask first'), !!action?.confirmation, (on) => {
          const { confirmation: _, ...rest } = action!;
          o.set(on ? { ...rest, confirmation: true } : rest);
        })
      : nothing}
  `;
}
