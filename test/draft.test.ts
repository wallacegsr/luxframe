import { expect, test } from 'vitest';
import {
  badgesOf,
  editBadges,
  editDock,
  editItems,
  editTiles,
  itemsOf,
  moveBy,
  patchPage,
  replaceTile,
  rescopeBadge,
  setBadges,
  setQuick,
} from '../src/frame/draft';
import { placeTiles } from '../src/screens';
import type { LuxFrameConfig } from '../src/types';

const config = {
  type: 'custom:luxframe-card',
  badges: ['sensor.outside'],
  pages: [
    { type: 'grid', title: 'Home', tiles: ['light.a', 'light.b', 'light.c'], badges: ['sensor.inside'] },
    { type: 'room', area: 'kitchen', entities: ['light.a'] },
  ],
} as unknown as LuxFrameConfig;
const before = structuredClone(config);

test('one page changes, and nothing it came from', () => {
  const next = patchPage(config, 0, { title: 'Den' });
  expect(next.pages[0]).toMatchObject({ title: 'Den', type: 'grid' });
  expect(next.pages[1]).toBe(config.pages[1]);
  expect(patchPage(config, 9, { title: 'Den' })).toBe(config);
  expect(config).toEqual(before);
});

test('moving stops at the ends', () => {
  expect(moveBy(['a', 'b', 'c'], 0, 2)).toEqual({ list: ['b', 'c', 'a'], at: 2 });
  expect(moveBy(['a', 'b', 'c'], 0, -1)).toEqual({ list: ['a', 'b', 'c'], at: 0 });
});

test('tiles change, move and go', () => {
  const tiles = ['light.a', { entity: 'light.b', size: 'm' as const }, 'light.c'];
  const changed = editTiles(tiles, 0, { type: 'change', detail: { tile: 'light.x' } }, false);
  expect(changed).toEqual({ list: ['light.x', tiles[1], 'light.c'], at: 0 });
  expect(editTiles(tiles, 0, { type: 'move', detail: 1 }, false)).toEqual({ list: [tiles[1], 'light.a', 'light.c'], at: 1 });
  expect(editTiles(tiles, 1, { type: 'remove' }, false)).toEqual({ list: ['light.a', 'light.c'] });
});

test('a change with no tile in it changes nothing', () => {
  for (const detail of [undefined, {}, 1]) {
    expect(editTiles(['light.a', 'light.b'], 0, { type: 'change', detail }, false)).toEqual({ list: ['light.a', 'light.b'], at: 0 });
    expect(editItems(['light.a'], 0, { type: 'change', detail })).toEqual({ list: ['light.a'], at: 0 });
  }
});

test("a move on a phone leaves the tablet's order alone", () => {
  const { list, at } = editTiles(['light.a', 'light.b', 'light.c'], 0, { type: 'move', detail: 1 }, true);
  expect(at).toBe(0);
  const order = (screen: 'phone' | 'tablet') => placeTiles(list, screen).map((p) => (p.tile as { entity: string }).entity);
  expect(order('tablet')).toEqual(['light.a', 'light.b', 'light.c']);
  expect(order('phone')).toEqual(['light.b', 'light.a', 'light.c']);
});

test('hiding a tile on a phone, and showing it again', () => {
  const hidden = editTiles(['light.a'], 0, { type: 'hide' }, true).list;
  expect(hidden).toEqual([{ entity: 'light.a', phone: { hidden: true } }]);
  expect(editTiles(hidden, 0, { type: 'hide' }, true).list).toEqual(['light.a']);
});

test('what a tile shows changes, and not its size', () => {
  expect(replaceTile([{ entity: 'light.a', size: 'm' }], 0, 'light.b')).toEqual([
    expect.objectContaining({ entity: 'light.b', size: 'm' }),
  ]);
  expect(replaceTile(['light.a'], 0, 'light.b')).toEqual(['light.b']);
});

test("a room's tile keeps none of a grid's settings", () => {
  const tile = { type: 'entity', entity: 'light.a', name: 'Lamp', size: 'm', phone: { hidden: true } };
  expect(editItems(['light.a'], 0, { type: 'change', detail: { tile } }).list).toEqual([{ entity: 'light.a', name: 'Lamp' }]);
});

test("a page's list is only the kind it has", () => {
  expect(itemsOf(undefined, config, 1, 'entities')).toEqual(['light.a']);
  expect(itemsOf(undefined, config, 1, 'scenes')).toEqual([]);
  expect(itemsOf(undefined, config, 0, 'entities')).toEqual([]);
});

test('a badge goes to every page and back', () => {
  const everywhere = rescopeBadge(config, 0, 'page', 0);
  expect(everywhere).toMatchObject({ scope: 'frame', at: 1 });
  expect(badgesOf(everywhere.config, 0, 'frame')).toEqual(['sensor.outside', 'sensor.inside']);
  expect(everywhere.config.pages[0]).not.toHaveProperty('badges');
  const back = rescopeBadge(everywhere.config, 0, 'frame', 1);
  expect(back.config).toEqual(config);
  expect(config).toEqual(before);
});

test('the last badge leaves no empty list behind', () => {
  const { list } = editBadges(badgesOf(config, 0, 'frame'), 0, { type: 'remove' });
  expect(setBadges(config, 0, 'frame', list)).not.toHaveProperty('badges');
});

test('the quick panel keeps its other settings', () => {
  expect(setQuick({ ...config, quick_panel: { brightness: false } }, { pinned: ['light.a'] }).quick_panel).toEqual({
    brightness: false,
    pinned: ['light.a'],
  });
  expect(setQuick({ ...config, quick_panel: false }, { pinned: [] }).quick_panel).toEqual({ pinned: [] });
  expect(editDock(['media', 'scenes'] as never, 0, { type: 'move', detail: 1 }).list).toEqual(['scenes', 'media']);
});
