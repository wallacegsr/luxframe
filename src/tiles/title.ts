import type { CardTheme, GridTileConfig, TileSize } from '../types';

// A tile's title: the name of what's on it, or of the tile itself. Any tile
// that has one can do without, which leaves more room for the rest.

/** A name as it shows on its tile: nothing where that's been turned off. It's read out all the same. */
export const shownName = (config: { show_name?: boolean } | undefined, name: string): string => (config?.show_name === false ? '' : name);

/** Tile kinds with a title in every theme. */
const TITLED = new Set(['entity', 'switch', 'thermostat', 'button', 'sensor', 'alarm', 'timer', 'vacuum', 'number', 'select', 'room', 'lights', 'lock', 'camera', 'todo']);

/**
 * Whether a tile has a title to show or leave out, in this theme and shape.
 * The rest only say what they're there to: the weather, a song, the time.
 */
export function hasTitle(tile: GridTileConfig, theme: CardTheme, shape: TileSize): boolean {
  const glass = theme !== 'storybook' && theme !== 'nothing';
  switch (tile.type) {
    case 'laundry':
      return theme === 'storybook';
    case 'energy':
      return !glass;
    case 'calendar':
      if (tile.view === 'week' || theme === 'nothing') return false;
      return !glass || (tile.view !== 'month' && (shape === 'm' || shape === 'l'));
    default:
      return TITLED.has(tile.type ?? 'entity');
  }
}
