import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act } from '../src/act';
import { LiveLevel } from '../src/live';
import { Pending, near } from '../src/pending';
import { fakeHost, hassWith } from './helpers';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('a chosen value shows until the device reports it', () => {
  const pending = new Pending<number>(fakeHost());
  pending.hold(40);
  expect(pending.get(10)).toBe(40);
  pending.release(40);
  expect(pending.get(25, near(1))).toBe(40);
  expect(pending.get(41, near(1))).toBeUndefined();
  expect(pending.get(25, near(1))).toBeUndefined();
});

test('or for a few seconds at most', () => {
  const pending = new Pending<number>(fakeHost());
  pending.release(40);
  vi.advanceTimersByTime(5100);
  expect(pending.get(10)).toBeUndefined();
});

test("a failure puts it back, but not a newer choice", async () => {
  const pending = new Pending<number>(fakeHost());
  pending.release(40, Promise.resolve(false));
  await vi.advanceTimersByTimeAsync(0);
  expect(pending.get(10)).toBeUndefined();
  pending.release(40, Promise.resolve(false));
  pending.release(60);
  await vi.advanceTimersByTimeAsync(0);
  expect(pending.get(10)).toBe(60);
});

test('act never throws', async () => {
  const { hass, callService } = hassWith();
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await act(hass, 'light', 'turn_on')).toBe(true);
  const no = new Error('no');
  callService.mockRejectedValueOnce(no);
  expect(await act(hass, 'light', 'turn_on')).toBe(false);
  // The names are apart from the message, so a % in one is only a %.
  expect(warned).toHaveBeenCalledExactlyOnceWith('LuxFrame: %s.%s failed.', 'light', 'turn_on', no);
  expect(await act(undefined, 'light', 'turn_on')).toBe(false);
});

test('a slow device gets one level at a time', async () => {
  let answer: (ok: boolean) => void = () => {};
  const send = vi.fn(() => new Promise<boolean>((done) => (answer = done)));
  const live = new LiveLevel(send, 300);
  live.move(10);
  live.move(20);
  live.move(30);
  await vi.advanceTimersByTimeAsync(2000);
  expect(send.mock.calls).toEqual([[10]]);
  answer(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(send.mock.calls).toEqual([[10], [30]]);
  // The drag is over: whatever comes back, nothing more goes out.
  live.move(40);
  expect(live.end(50)).toBeUndefined();
  answer(true);
  await vi.advanceTimersByTimeAsync(2000);
  expect(send).toHaveBeenCalledTimes(2);
});
