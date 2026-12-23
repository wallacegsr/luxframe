import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Call } from '../src/frame/calls';
import { wakeScreen, holdScreen } from '../src/kiosk';
import '../src/luxframe-card';
import type { LuxFrameCard } from '../src/luxframe-card';
import type { AlertConfig, HomeAssistant, LuxFrameConfig } from '../src/types';
import { entity, hassWith } from './helpers';

vi.mock('../src/kiosk', async (original) => ({
  ...(await original<typeof import('../src/kiosk')>()),
  wakeScreen: vi.fn(),
  holdScreen: vi.fn(),
}));

const sensor = (state: string) => ({
  ...entity('binary_sensor.person', state, { friendly_name: 'Person' }),
  last_changed: new Date().toISOString(),
  last_updated: new Date().toISOString(),
});
const camera = entity('camera.door', 'idle', { friendly_name: 'Front door', entity_picture: '/door.jpg' });
const house = (state: string): HomeAssistant => hassWith(sensor(state), camera).hass;

async function frame(alert: Partial<AlertConfig> = {}) {
  const card = document.createElement('luxframe-card') as LuxFrameCard;
  const alerts = [{ entity: 'binary_sensor.person', camera: 'camera.door', ...alert }];
  card.setConfig({ type: 'custom:luxframe-card', pages: [{ type: 'grid', tiles: [] }], alerts } as unknown as LuxFrameConfig);
  card.hass = house('off');
  document.body.append(card);
  await card.updateComplete;
  const popup = () => card.renderRoot.querySelector('luxframe-camera-popup') as (HTMLElement & { call: Call }) | null;
  const banner = () => card.renderRoot.querySelector('.alert-text')?.textContent;
  const see = async (state: string) => {
    card.hass = house(state);
    await card.updateComplete;
  };
  return { card, popup, banner, see };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

test('someone at the door brings up the camera, and wakes the tablet', async () => {
  const { card, popup, banner, see } = await frame();
  expect(popup()).toBeNull();
  await see('on');
  expect(popup()?.call.camera).toBe('camera.door');
  expect(banner()).toBeUndefined();
  expect(wakeScreen).toHaveBeenCalledOnce();
  expect(holdScreen).toHaveBeenLastCalledWith(true);

  // Half a minute on it's gone. They're still there, which the banner says.
  await vi.advanceTimersByTimeAsync(30_100);
  await card.updateComplete;
  expect(popup()).toBeNull();
  expect(banner()).toBe('Person · On');
  expect(holdScreen).toHaveBeenLastCalledWith(false);
});

test('a tap on the picture opens the camera itself', async () => {
  const { card, popup, see } = await frame();
  await see('on');
  popup()!.dispatchEvent(new CustomEvent('open'));
  await card.updateComplete;
  expect(popup()).toBeNull();
  expect((card.renderRoot.querySelector('luxframe-detail') as HTMLElement & { entityId: string }).entityId).toBe('camera.door');
});

test("it isn't called up while that camera is open, or while editing", async () => {
  const watching = await frame();
  watching.card._detail = { entityId: 'camera.door' };
  await watching.see('on');
  expect(watching.popup()).toBeNull();
  watching.card._detail = undefined;
  await watching.card.updateComplete;
  expect(watching.popup()).toBeNull();

  const editing = await frame();
  editing.card._editing = true;
  vi.mocked(wakeScreen).mockClear();
  await editing.see('on');
  expect(editing.popup()).toBeNull();
  expect(wakeScreen).not.toHaveBeenCalled();
});

test('the tablet sleeps on when told to', async () => {
  const { popup, see } = await frame({ wake: false });
  await see('on');
  expect(popup()).not.toBeNull();
  expect(wakeScreen).not.toHaveBeenCalled();
  expect(holdScreen).not.toHaveBeenCalledWith(true);
});

test('one that waits to be closed wakes the tablet without keeping it up', async () => {
  const { popup, see } = await frame({ seconds: 0 });
  await see('on');
  await vi.advanceTimersByTimeAsync(3600_000);
  expect(popup()).not.toBeNull();
  expect(wakeScreen).toHaveBeenCalledOnce();
  expect(holdScreen).not.toHaveBeenCalledWith(true);
});

test("a tap meant for what it covered doesn't close it; Escape does", async () => {
  const { card, popup, see } = await frame();
  await see('on');
  const el = popup() as unknown as HTMLElement & { updateComplete: Promise<boolean> };
  await el.updateComplete;
  const scrim = el.shadowRoot!.querySelector('.scrim') as HTMLElement;
  scrim.click();
  await card.updateComplete;
  expect(popup()).not.toBeNull();
  await vi.advanceTimersByTimeAsync(600);
  scrim.click();
  await card.updateComplete;
  expect(popup()).toBeNull();

  await see('off');
  await see('on');
  expect(popup()).not.toBeNull();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await card.updateComplete;
  expect(popup()).toBeNull();
});

test('a tap on the banner opens the camera, or the sensor when the camera is gone', async () => {
  const opened = async (alert?: Partial<AlertConfig>) => {
    const { card, popup, see } = await frame(alert);
    await see('on');
    popup()?.dispatchEvent(new CustomEvent('close'));
    await card.updateComplete;
    (card.renderRoot.querySelector('.alert-open') as HTMLElement).click();
    return card._detail?.entityId;
  };
  expect(await opened()).toBe('camera.door');
  expect(await opened({ camera: 'camera.gone' })).toBe('binary_sensor.person');
});
