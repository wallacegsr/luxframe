import { normalizeTile } from './editor/layout';
import type { GridPageConfig, GridTileConfig, PhoneTileLayout } from './types';

// A grid page can lay its tiles out differently on a phone: each tile may
// carry `phone: { size, order, hidden }`, and the page `phone_columns` and
// `phone_rows` for a phone held upright. Everything else is the tablet's.

export type Screen = 'tablet' | 'phone';

/** A phone: its shorter side is under 600 CSS pixels, upright or on its side. */
export const phoneQuery = window.matchMedia('(max-width: 599px), (max-height: 599px)');

/** The kind of screen LuxFrame is on. */
export const deviceScreen = (): Screen => (phoneQuery.matches ? 'phone' : 'tablet');

export interface Placed {
  /** The tile, at its size on this screen. */
  tile: GridTileConfig;
  /** Its index in the page's `tiles`. */
  from: number;
  /** Left off this screen. */
  hidden: boolean;
}

/** A page's tiles as a screen lays them out: in its order, at its sizes. */
export function placeTiles(tiles: Array<GridTileConfig | string>, screen: Screen): Placed[] {
  const placed = tiles.map((raw, from) => ({ tile: normalizeTile(raw), from, hidden: false }));
  if (screen !== 'phone') return placed;
  return placed
    .map((p) => ({ p, at: p.tile.phone?.order ?? p.from + 1, set: p.tile.phone?.order !== undefined }))
    // A tile put in a place goes before one that's there only by default.
    .sort((a, b) => a.at - b.at || Number(b.set) - Number(a.set) || a.p.from - b.p.from)
    .map(({ p }) => {
      const phone = p.tile.phone;
      return { tile: phone?.size ? { ...p.tile, size: phone.size } : p.tile, from: p.from, hidden: !!phone?.hidden };
    });
}

/** A tile with its phone layout changed; an `undefined` in `patch` clears that part. */
export function withPhone(raw: GridTileConfig | string, patch: Partial<PhoneTileLayout>): GridTileConfig | string {
  const tile: GridTileConfig = typeof raw === 'string' ? { entity: raw } : raw;
  const { phone: old, ...rest } = tile;
  const phone: PhoneTileLayout = { ...old, ...patch };
  for (const key of Object.keys(phone) as Array<keyof PhoneTileLayout>) {
    if (phone[key] === undefined || phone[key] === false) delete phone[key];
  }
  if (Object.keys(phone).length) return { ...rest, phone } as GridTileConfig;
  // Nothing left of it: a plain entity tile goes back to a bare id, as the tile editor writes one.
  const keys = Object.keys(rest).filter((key) => !(key === 'type' && rest.type === 'entity'));
  const entity = (rest as { entity?: unknown }).entity;
  return keys.length === 1 && typeof entity === 'string' ? entity : (rest as GridTileConfig);
}

/**
 * The page's tiles after rearranging them on a phone: `order` lists their
 * indices in `tiles`, in their new places. Only a tile out of its tablet
 * place is given one: a tile without an order sorts as its index + 1, so
 * every tile still lands where it was put.
 */
export function orderOnPhone(tiles: Array<GridTileConfig | string>, order: number[]): Array<GridTileConfig | string> {
  const next = [...tiles];
  order.forEach((from, i) => (next[from] = withPhone(next[from], { order: from === i ? undefined : i + 1 })));
  return next;
}

const portraitQuery = window.matchMedia('(orientation: portrait)');

/**
 * Whether a grid is drawn upright: the screen is, or it's a phone's layout
 * shown on a tablet (`screen` set to `phone`), which is drawn as if held upright.
 */
export function isUpright(screen?: Screen): boolean {
  return screen === 'phone' && !phoneQuery.matches ? true : portraitQuery.matches;
}

/** How many columns a grid page has on a screen: `screen`, or the one it's on. */
export function gridColumns(config: GridPageConfig | undefined, screen?: Screen): number {
  if ((screen ?? deviceScreen()) === 'phone' && isUpright(screen)) return Math.max(1, config?.phone_columns ?? 2);
  return Math.max(1, config?.columns ?? 4);
}

/** How many rows of a grid page fit on one screen: `screen`, or the one it's on. */
export function gridRows(config: GridPageConfig | undefined, screen?: Screen): number {
  const landscape = config?.rows ?? 3;
  const upright = isUpright(screen);
  if ((screen ?? deviceScreen()) === 'phone' && upright) return Math.max(1, config?.phone_rows ?? 5);
  // A tablet stood upright has room for more rows; without them every tile
  // would stretch tall.
  return Math.max(1, upright ? (config?.portrait_rows ?? landscape + 2) : landscape);
}
