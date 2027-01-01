import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ACT_MS, DOUBLE_MS, HOLD_MS, Hold, Taps, dragAlong, endPress, strayed } from '../src/gesture';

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

test("a tile's own hold comes sooner, and ends the page's under it", () => {
  const page = vi.fn();
  const under = new Hold(page);
  const held = vi.fn(() => endPress());
  const own = new Hold(held);
  own.down(at(0), ACT_MS);
  under.down(at(0));
  vi.advanceTimersByTime(ACT_MS);
  expect(held).toHaveBeenCalledOnce();
  expect(under.waiting).toBe(false);
  vi.advanceTimersByTime(HOLD_MS);
  expect(page).not.toHaveBeenCalled();
});

test('the finger lifting after a hold taps nothing, wherever it is by then', () => {
  const tapped = vi.fn();
  document.body.addEventListener('click', tapped);
  const click = (detail = 1) => document.body.dispatchEvent(new MouseEvent('click', { detail, bubbles: true }));
  endPress();
  click();
  expect(tapped).not.toHaveBeenCalled();
  click();
  expect(tapped).toHaveBeenCalledOnce();
  // Lifted with no click made of it: the next press is one like any other.
  endPress();
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  click();
  expect(tapped).toHaveBeenCalledTimes(2);
  // The keyboard's are never the finger's.
  endPress();
  click(0);
  expect(tapped).toHaveBeenCalledTimes(3);
  document.body.removeEventListener('click', tapped);
});

test('one tap waits only when two would do something', () => {
  const [once, twice] = [vi.fn(), vi.fn()];
  const taps = new Taps();
  taps.tap(once);
  expect(once).toHaveBeenCalledOnce();
  taps.tap(once, twice);
  expect(once).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(DOUBLE_MS);
  expect(once).toHaveBeenCalledTimes(2);
  expect(twice).not.toHaveBeenCalled();
});

test('a second tap in time is a double, and nothing more', () => {
  const [once, twice] = [vi.fn(), vi.fn()];
  const taps = new Taps();
  taps.tap(once, twice);
  vi.advanceTimersByTime(DOUBLE_MS - 10);
  // Down in time, and up a little late: still two taps.
  taps.press();
  vi.advanceTimersByTime(DOUBLE_MS - 10);
  taps.tap(once, twice);
  vi.advanceTimersByTime(DOUBLE_MS * 4);
  expect(twice).toHaveBeenCalledOnce();
  expect(once).not.toHaveBeenCalled();
  // A third starts over.
  taps.tap(once, twice);
  vi.advanceTimersByTime(DOUBLE_MS);
  expect(once).toHaveBeenCalledOnce();
});

test('a mouse drags a row that runs past its edge, and a finger leaves that to the browser', () => {
  const row = document.createElement('ol');
  Object.defineProperties(row, { scrollWidth: { value: 725 }, clientWidth: { value: 610 } });
  row.setPointerCapture = vi.fn();
  row.addEventListener('pointerdown', dragAlong);
  const go = (type: string, clientX: number, pointerType = 'mouse') =>
    row.dispatchEvent(new PointerEvent(type, { clientX, pointerType, button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1 }));
  go('pointerdown', 300);
  // Not yet: what's under it may be a button, which would lose its click.
  go('pointermove', 298);
  expect(row.setPointerCapture).not.toHaveBeenCalled();
  expect(row.scrollLeft).toBe(0);
  go('pointermove', 220);
  expect(row.setPointerCapture).toHaveBeenCalledOnce();
  expect(row.scrollLeft).toBe(80);
  go('pointerup', 220);
  go('pointermove', 100);
  expect(row.scrollLeft).toBe(80);
  go('pointerdown', 300, 'touch');
  go('pointermove', 200, 'touch');
  expect(row.scrollLeft).toBe(80);
});
