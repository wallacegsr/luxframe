import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HOLD_MS, Hold, strayed } from '../src/gesture';

const at = (clientX: number, clientY = 0, pointerId = 1) => ({ clientX, clientY, pointerId }) as PointerEvent;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('a still finger becomes a hold', () => {
  const held = vi.fn();
  const hold = new Hold(held);
  expect(hold.down(at(0))).toBe(true);
  hold.move(at(4));
  vi.advanceTimersByTime(HOLD_MS - 1);
  expect(held).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(held).toHaveBeenCalledOnce();
  expect(hold.waiting).toBe(false);
});

test('moving away or lifting ends it', () => {
  const held = vi.fn();
  const hold = new Hold(held);
  hold.down(at(0));
  hold.move(at(11));
  expect(hold.waiting).toBe(false);
  hold.down(at(0));
  hold.cancel();
  vi.advanceTimersByTime(HOLD_MS * 2);
  expect(held).not.toHaveBeenCalled();
});

test('a second finger ends it for both', () => {
  const held = vi.fn();
  const hold = new Hold(held);
  hold.down(at(0, 0, 1));
  expect(hold.down(at(80, 0, 2))).toBe(false);
  vi.advanceTimersByTime(HOLD_MS * 2);
  expect(held).not.toHaveBeenCalled();
});

test("another finger moving doesn't end it", () => {
  const hold = new Hold(vi.fn());
  hold.down(at(0, 0, 1));
  hold.move(at(200, 0, 2));
  expect(hold.waiting).toBe(true);
  hold.cancel();
});

test('straying is measured from where the press began', () => {
  expect(strayed({ x: 0, y: 0 }, { clientX: 6, clientY: 8 })).toBe(false);
  expect(strayed({ x: 0, y: 0 }, { clientX: 8, clientY: 8 })).toBe(true);
});
