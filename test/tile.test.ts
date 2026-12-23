import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { HOLD_MS } from '../src/gesture';
import { LIVE_GAP_MS } from '../src/live';
import '../src/tile';
import type { LuxFrameTile } from '../src/tile';
import type { HassEntity } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const light = (state: string, brightness?: number): HassEntity =>
  entity('light.lamp', state, { supported_color_modes: ['brightness'], ...(brightness && { brightness }) });

async function tileOf(stateObj: HassEntity) {
  const { hass, callService } = hassWith(stateObj);
  const tile = document.createElement('luxframe-tile') as LuxFrameTile;
  tile.hass = hass;
  tile.entity = stateObj.entity_id;
  document.body.append(tile);
  await tile.updateComplete;
  const box = tile.renderRoot.querySelector('.tile') as HTMLElement;
  // happy-dom lays nothing out: give the tile a height for a drag to be measured against.
  vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({ height: 200 } as DOMRect);
  Object.defineProperty(box, 'offsetHeight', { value: 200 });
  box.setPointerCapture = () => {};
  const icon = tile.renderRoot.querySelector('.icon') as HTMLElement;
  const held = vi.fn((e: Event) => e.preventDefault());
  tile.addEventListener('luxframe-hold', held);
  return { tile, box, icon, held, callService, isOn: () => box.classList.contains('active') };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

test('tapping the icon shows it on before Home Assistant says so', async () => {
  const { tile, icon, callService, isOn } = await tileOf(light('off'));
  finger(icon, 'down');
  finger(icon, 'up');
  await tile.updateComplete;
  expect(callService).toHaveBeenCalledExactlyOnceWith('homeassistant', 'toggle', { entity_id: 'light.lamp' });
  expect(isOn()).toBe(true);
});

test('and off again when Home Assistant refuses', async () => {
  const { tile, icon, callService, isOn } = await tileOf(light('off'));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  callService.mockRejectedValueOnce(new Error('no'));
  finger(icon, 'down');
  finger(icon, 'up');
  await vi.advanceTimersByTimeAsync(20);
  await tile.updateComplete;
  expect(isOn()).toBe(false);
});

test('a finger down shows at once', async () => {
  const { tile, box, icon } = await tileOf(light('off'));
  finger(icon, 'down');
  await tile.updateComplete;
  expect(box.classList.contains('pressed')).toBe(true);
  finger(icon, 'cancel');
  await tile.updateComplete;
  expect(box.classList.contains('pressed')).toBe(false);
});

test('one finger holding still is a hold', async () => {
  const { box, held } = await tileOf(light('off'));
  finger(box, 'down');
  vi.advanceTimersByTime(HOLD_MS);
  expect(held).toHaveBeenCalledOnce();
});

test('two fingers do nothing: no hold, no tap', async () => {
  const { box, icon, held, callService } = await tileOf(light('off'));
  finger(icon, 'down', 0, 0, 1);
  finger(icon, 'down', 30, 0, 2);
  finger(icon, 'up', 0, 0, 1);
  finger(icon, 'up', 30, 0, 2);
  vi.advanceTimersByTime(HOLD_MS * 3);
  expect(held).not.toHaveBeenCalled();
  expect(callService).not.toHaveBeenCalled();
  expect(box.classList.contains('active')).toBe(false);
});

test('a light dims as a finger drags, and ends where it lets go', async () => {
  const { box, callService } = await tileOf(light('on', 128));
  finger(box, 'down', 0, 100);
  finger(box, 'move', 0, 80);
  await vi.advanceTimersByTimeAsync(0);
  expect(callService).toHaveBeenLastCalledWith('light', 'turn_on', { entity_id: 'light.lamp', brightness_pct: 60 });
  // Several moves inside the gap: only the last of them goes out.
  finger(box, 'move', 0, 70);
  finger(box, 'move', 0, 60);
  expect(callService).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(LIVE_GAP_MS);
  expect(callService).toHaveBeenCalledTimes(2);
  expect(callService).toHaveBeenLastCalledWith('light', 'turn_on', { entity_id: 'light.lamp', brightness_pct: 70 });
  // Letting go where it already is sends nothing more.
  finger(box, 'up', 0, 60);
  await vi.advanceTimersByTimeAsync(LIVE_GAP_MS * 3);
  expect(callService).toHaveBeenCalledTimes(2);
});

test('a drag that\'s taken away puts the light back', async () => {
  const { box, callService } = await tileOf(light('on', 128));
  finger(box, 'down', 0, 100);
  finger(box, 'move', 0, 60);
  await vi.advanceTimersByTimeAsync(0);
  finger(box, 'cancel', 0, 60);
  expect(callService).toHaveBeenLastCalledWith('light', 'turn_on', { entity_id: 'light.lamp', brightness_pct: 50 });
});

test('a sideways swipe is the frame\'s', async () => {
  const { box, held, callService } = await tileOf(light('on', 128));
  finger(box, 'down', 0, 100);
  finger(box, 'move', 40, 105);
  finger(box, 'up', 80, 105);
  vi.advanceTimersByTime(HOLD_MS * 2);
  expect(held).not.toHaveBeenCalled();
  expect(callService).not.toHaveBeenCalled();
});
