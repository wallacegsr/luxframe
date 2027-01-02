import { compactAlert } from '../alerts';
import { compactBadge } from '../badges';
import { normalizeTile } from '../editor/layout';
import type { ItemList } from '../pages/editable';
import { homeScenes } from '../pages/home';
import { compactDock } from '../quick/dock';
import { orderOnPhone, placeTiles, withPhone } from '../screens';
import type {
  AlertConfig,
  Badge,
  BadgeConfig,
  EntityRef,
  GridPageConfig,
  GridTileConfig,
  HomeAssistant,
  LuxFrameConfig,
  PageConfig,
  QuickDockConfig,
  QuickDockItem,
} from '../types';

// Changes to the config being edited. Each returns a new config or list and
// leaves the old one alone: the frame redraws what's no longer the same.

export type Tile = GridTileConfig | string;
export type BadgeScope = 'page' | 'frame';

/** A list after an edit, and where the edited one is in it now; no `at` once it's gone. */
export interface Edited<T> {
  list: T[];
  at?: number;
}

/** What the editors for a tile, badge or dock item send: `change`, `move` by some places, `remove`. */
export interface EditEvent {
  type: string;
  detail?: unknown;
}

/** Takes one out and puts it back `by` places along; unmoved when that's off either end. */
export function moveBy<T>(list: T[], index: number, by: number): Edited<T> {
  const at = index + by;
  if (at < 0 || at >= list.length) return { list, at: index };
  const moved = [...list];
  const [one] = moved.splice(index, 1);
  moved.splice(at, 0, one);
  return { list: moved, at };
}

export const without = <T>(list: T[], index: number): T[] => list.filter((_, i) => i !== index);

const replaced = <T>(list: T[], index: number, value: T): T[] => list.map((one, i) => (i === index ? value : one));

/** A move or a removal, which every list does the same way. */
function common<T>(list: T[], index: number, e: EditEvent): Edited<T> {
  if (e.type === 'move') return moveBy(list, index, e.detail as number);
  if (e.type === 'remove') return { list: without(list, index) };
  return { list, at: index };
}

// ---- Pages -----------------------------------------------------------------

export function patchPage(config: LuxFrameConfig, page: number, patch: Record<string, unknown>): LuxFrameConfig {
  const old = config.pages[page];
  if (!old) return config;
  return { ...config, pages: replaced(config.pages, page, { ...old, ...patch } as PageConfig) };
}

export function gridAt(config: LuxFrameConfig | undefined, page: number): GridPageConfig | undefined {
  const at = config?.pages[page];
  return at?.type === 'grid' ? at : undefined;
}

// ---- A grid's tiles ----------------------------------------------------------

/** The tile a `change` came with. One without a tile isn't the tile editor's, and changes nothing. */
const changedTile = (e: EditEvent): Tile | undefined => (e.detail as { tile?: Tile } | undefined)?.tile;

/** A tile's editor sent something. On a phone, a move changes the phone's order alone. */
export function editTiles(tiles: Tile[], index: number, e: EditEvent, phone: boolean): Edited<Tile> {
  switch (e.type) {
    case 'change': {
      const tile = changedTile(e);
      return { list: tile ? replaced(tiles, index, tile) : tiles, at: index };
    }
    case 'hide': {
      const hidden = !normalizeTile(tiles[index]).phone?.hidden || undefined;
      return { list: replaced(tiles, index, withPhone(tiles[index], { hidden })), at: index };
    }
    case 'move': {
      if (!phone) break;
      const order = placeTiles(tiles, 'phone').map((p) => p.from);
      const moved = moveBy(order, order.indexOf(index), e.detail as number);
      return { list: orderOnPhone(tiles, moved.list), at: index };
    }
  }
  return common(tiles, index, e);
}

/** Shows something else on a tile, which keeps its size and its place on a phone. */
export function replaceTile(tiles: Tile[], index: number, tile: Tile): Tile[] {
  const { size, phone } = normalizeTile(tiles[index]);
  const next = size || phone ? { ...normalizeTile(tile), ...(size && { size }), ...(phone && { phone }) } : tile;
  return replaced(tiles, index, next);
}

// ---- Lists of a page's own ---------------------------------------------------

/** A room page's tiles, or the scenes on the scenes or home page. */
export function itemsOf(
  hass: HomeAssistant | undefined,
  config: LuxFrameConfig | undefined,
  page: number,
  list: ItemList,
): EntityRef[] {
  const at = config?.pages[page];
  if (at?.type === 'home') return list === 'scenes' ? homeScenes(hass, at) : [];
  if (at?.type === 'room') return list === 'entities' ? (at.entities ?? []) : [];
  if (at?.type === 'scenes') return list === 'scenes' ? (at.scenes ?? []) : [];
  return [];
}

export function editItems(items: EntityRef[], index: number, e: EditEvent): Edited<EntityRef> {
  if (e.type !== 'change') return common(items, index, e);
  const tile = changedTile(e);
  if (!tile) return { list: items, at: index };
  if (typeof tile === 'string') return { list: replaced(items, index, tile), at: index };
  // A tile's own settings, without a grid's: its size and place on a phone.
  const { type: _type, size: _size, phone: _phone, ...ref } = tile as GridTileConfig & { size?: unknown; phone?: unknown };
  return { list: replaced(items, index, ref as EntityRef), at: index };
}

// ---- Badges --------------------------------------------------------------------

/** A page's own badges, or with `frame` the ones on every page. */
export function badgesOf(config: LuxFrameConfig | undefined, page: number, scope: BadgeScope): Badge[] {
  if (scope === 'frame') return config?.badges ?? [];
  const at = config?.pages[page];
  return (at && 'badges' in at && at.badges) || [];
}

export function setBadges(config: LuxFrameConfig, page: number, scope: BadgeScope, badges: Badge[]): LuxFrameConfig {
  const list = badges.length ? { badges } : {};
  if (scope === 'frame') {
    const { badges: _, ...rest } = config;
    return { ...rest, ...list };
  }
  const { badges: _, ...rest } = config.pages[page] as PageConfig & { badges?: Badge[] };
  return { ...config, pages: replaced(config.pages, page, { ...rest, ...list } as PageConfig) };
}

export function editBadges(badges: Badge[], index: number, e: EditEvent): Edited<Badge> {
  if (e.type !== 'change') return common(badges, index, e);
  return { list: replaced(badges, index, compactBadge(e.detail as BadgeConfig)), at: index };
}

/** Moves a badge from this page to every page, or back, to the end of the other list. */
export function rescopeBadge(
  config: LuxFrameConfig,
  page: number,
  scope: BadgeScope,
  index: number,
): { config: LuxFrameConfig; scope: BadgeScope; at: number } {
  const other: BadgeScope = scope === 'page' ? 'frame' : 'page';
  const badges = badgesOf(config, page, scope);
  const moved = [...badgesOf(config, page, other), badges[index]];
  const taken = setBadges(config, page, scope, without(badges, index));
  return { config: setBadges(taken, page, other, moved), scope: other, at: moved.length - 1 };
}

// ---- The quick panel -------------------------------------------------------------

export const setQuick = (config: LuxFrameConfig, changes: Record<string, unknown>): LuxFrameConfig => ({
  ...config,
  quick_panel: { ...(config.quick_panel || undefined), ...changes },
});

export function editDock(dock: QuickDockItem[], index: number, e: EditEvent): Edited<QuickDockItem> {
  if (e.type !== 'change') return common(dock, index, e);
  return { list: replaced(dock, index, compactDock(e.detail as QuickDockConfig)), at: index };
}

// ---- Alerts ----------------------------------------------------------------------

export type Alerts = Array<string | AlertConfig>;

/** With no alerts left, the config says nothing about them. */
export function setAlerts(config: LuxFrameConfig, alerts: Alerts): LuxFrameConfig {
  const { alerts: _, ...rest } = config;
  return alerts.length ? { ...rest, alerts } : rest;
}

export function editAlerts(alerts: Alerts, index: number, e: EditEvent): Edited<string | AlertConfig> {
  if (e.type !== 'change') return common(alerts, index, e);
  return { list: replaced(alerts, index, compactAlert(e.detail as AlertConfig)), at: index };
}

// ---- The PIN ---------------------------------------------------------------------

/** Sets the PIN, or takes it away along with the devices it was for. */
export function setPin(config: LuxFrameConfig, pin?: string): LuxFrameConfig {
  if (pin) return { ...config, pin };
  const { pin: _, pin_entities: __, ...rest } = config;
  return rest;
}

/** Whether a device asks for the PIN. */
export function setAsks(config: LuxFrameConfig, entity: string, on: boolean): LuxFrameConfig {
  const { pin_entities, ...rest } = config;
  const others = (pin_entities ?? []).filter((id) => id !== entity);
  const next = on ? [...others, entity] : others;
  return next.length ? { ...rest, pin_entities: next } : rest;
}
