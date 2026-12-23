import { expect, test } from 'vitest';
import { parseSize, shapeOf, sizeFor, spanOf } from '../src/sizes';

test('sizes are read by letter or by columns and rows', () => {
  expect(parseSize('m')).toEqual([2, 2]);
  expect(parseSize('3x2')).toEqual([3, 2]);
  expect(parseSize(' 3 × 2 ')).toEqual([3, 2]);
  expect(parseSize('0x2')).toBeUndefined();
  expect(parseSize('huge')).toBeUndefined();
  expect(parseSize(3)).toBeUndefined();
});

test('a tile never covers more columns than there are', () => {
  expect(spanOf({ entity: 'light.lamp', size: 'l' }, 3)).toEqual([3, 2]);
  expect(spanOf({ entity: 'light.lamp', size: '2x40' }, 4)).toEqual([2, 8]);
});

test("a size that can't be read is its kind's own", () => {
  expect(spanOf({ entity: 'light.lamp', size: 'huge' as never }, 4)).toEqual([1, 1]);
  expect(spanOf({ type: 'weather' } as never, 4)).toEqual([1, 1]);
});

test('sizes are written as a letter when they have one', () => {
  expect(sizeFor(2, 1)).toBe('w');
  expect(sizeFor(3, 2)).toBe('3x2');
});

test('a size of its own draws as the nearest shape', () => {
  const at = (w: number, h: number) => shapeOf({ entity: 'light.lamp', size: `${w}x${h}` }, w, h);
  expect([at(1, 3), at(3, 1), at(3, 2), at(5, 3)]).toEqual(['s', 'w', 'm', 'l']);
});
