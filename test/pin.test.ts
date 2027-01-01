import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act } from '../src/act';
import { openMoreInfo, runScene, tapAction, togglesAtOnce } from '../src/entity';
import { checkConfig } from '../src/frame/check';
import { setAsks, setPin } from '../src/frame/draft';
import type { LuxFrameKeypad } from '../src/frame/keypad';
import { OPEN_MS, PinLock, TRIES, pinOf } from '../src/frame/pin';
import { LevelSetter } from '../src/live';
import '../src/luxframe-card';
import type { LuxFrameCard } from '../src/luxframe-card';
import type { HomeAssistant, LuxFrameConfig } from '../src/types';
import { entity, fakeHost, hassWith } from './helpers';

const PIN = '2468';
const configOf = (over: Record<string, unknown> = {}) =>
  ({ type: 'custom:luxframe-card', pages: [{ type: 'grid', tiles: [] }], ...over }) as unknown as LuxFrameConfig;

const house = () => {
  const made = hassWith(
    entity('cover.garage', 'closed', { friendly_name: 'Garage door' }),
    entity('light.lamp', 'off', { friendly_name: 'Lamp' }),
    entity('light.nursery', 'on', { friendly_name: 'Nursery', brightness: 100 }),
    entity('scene.goodnight', 'unknown'),
    entity('input_boolean.goodnight', 'off'),
  );
  Object.assign(made.hass, {
    entities: {
      'cover.garage': { entity_id: 'cover.garage', device_id: 'opener' },
      'light.nursery': { entity_id: 'light.nursery', area_id: 'nursery', labels: ['night'] },
    },
    devices: { opener: { id: 'opener', area_id: 'garage', labels: ['motors'] } },
    areas: { nursery: { area_id: 'nursery', name: 'Nursery', floor_id: 'upstairs', labels: ['children'] } },
  } satisfies Partial<HomeAssistant>);
  return made;
};

let locks: PinLock[] = [];
/** A PIN in the way of these. */
function lockFor(...pin_entities: string[]): PinLock {
  const lock = new PinLock(fakeHost());
  lock.configure(configOf({ pin: PIN, pin_entities }));
  lock.hostConnected();
  locks.push(lock);
  return lock;
}

const settled = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  // Wrong tries outlive a frame, so they'd outlive a test.
  await vi.advanceTimersByTimeAsync(600_000);
  const last = new PinLock(fakeHost());
  last.configure(configOf({ pin: PIN }));
  last.check(PIN);
  locks.forEach((lock) => lock.hostDisconnected());
  locks = [];
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('a device the PIN is for', () => {
  test('waits for it, and works for a minute after it was last used', async () => {
    const { hass, callService } = house();
    const lock = lockFor('cover.garage');
    const open = act(hass, 'cover', 'open_cover', { entity_id: 'cover.garage' });
    await settled();
    expect(lock.asking?.entity).toBe('cover.garage');
    expect(callService).not.toHaveBeenCalled();
    expect(lock.check(PIN)).toBe(true);
    expect(await open).toBe(true);
    expect(callService).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(OPEN_MS - 1000);
    expect(await act(hass, 'cover', 'stop_cover', { entity_id: 'cover.garage' })).toBe(true);
    vi.advanceTimersByTime(OPEN_MS - 1000);
    expect(await act(hass, 'cover', 'close_cover', { entity_id: 'cover.garage' })).toBe(true);
    expect(lock.asking).toBeUndefined();
    vi.advanceTimersByTime(OPEN_MS + 1);
    void act(hass, 'cover', 'open_cover', { entity_id: 'cover.garage' });
    expect(lock.asking).toBeDefined();
  });

  test("isn't touched when the keypad is closed, and everything else goes straight through", async () => {
    const { hass, callService } = house();
    const lock = lockFor('cover.garage');
    expect(await act(hass, 'light', 'turn_on', { entity_id: 'light.lamp' })).toBe(true);
    const open = act(hass, 'cover', 'open_cover', { entity_id: 'cover.garage' });
    lock.cancel();
    expect(await open).toBe(false);
    expect(callService).toHaveBeenCalledOnce();
  });

  test.each([
    ['in a list', 'light', { entity_id: ['light.lamp', 'light.nursery'] }],
    ['in a list written as text', 'homeassistant', { entity_id: 'light.lamp, light.nursery' }],
    ['as one of all', 'light', { entity_id: 'all' }],
    ['by its room', 'light', { area_id: 'nursery' }],
    ['by its floor', 'light', { floor_id: 'upstairs' }],
    ['by its label', 'light', { label_id: ['day', 'night'] }],
    ["by its room's label", 'light', { label_id: 'children' }],
    ['in what a scene is to do', 'scene', { entities: { 'light.nursery': 'off' } }],
    ['in another field', 'light', { entity_id: 'light.lamp', group_members: ['light.nursery'] }],
  ])('is noticed %s', (_, domain, data) => {
    const lock = lockFor('light.nursery');
    void act(house().hass, domain, 'turn_off', data);
    expect(lock.asking?.entity).toBe('light.nursery');
  });

  test("is noticed by its device's room, and not for another kind of thing there", () => {
    const lock = lockFor('cover.garage');
    void act(house().hass, 'light', 'turn_off', { area_id: 'garage' });
    expect(lock.asking).toBeUndefined();
    void act(house().hass, 'cover', 'open_cover', { area_id: 'garage' });
    expect(lock.asking).toBeDefined();
    lock.cancel();
    void act(house().hass, 'cover', 'open_cover', { label_id: 'motors' });
    expect(lock.asking).toBeDefined();
  });

  test("isn't shown switched before the PIN is given", () => {
    const { hass } = house();
    const nursery = hass.states['light.nursery'];
    expect(togglesAtOnce(nursery)).toBe(true);
    const lock = lockFor('light.nursery');
    expect(togglesAtOnce(nursery)).toBe(false);
    void tapAction(hass, nursery);
    lock.check(PIN);
    expect(togglesAtOnce(nursery)).toBe(true);
  });

  test("isn't dimmed under the finger: it asks once, as the finger lifts", async () => {
    const { hass, callService } = house();
    const lock = lockFor('light.nursery');
    const host = Object.assign(document.createElement('div'), fakeHost());
    const level = new LevelSetter(host, () => hass);
    level.drag(hass.states['light.nursery'], 60);
    vi.advanceTimersByTime(1000);
    expect(lock.asking).toBeUndefined();
    level.drop(hass.states['light.nursery'], 70);
    expect(lock.asking).toBeDefined();
    lock.check(PIN);
    await settled();
    expect(callService.mock.calls).toEqual([['light', 'turn_on', { entity_id: 'light.nursery', brightness_pct: 70 }]]);
  });

  test('when a scene, leaves its button unlit unless it ran', async () => {
    const { hass, callService } = house();
    const lock = lockFor('scene.goodnight');
    const run = () => runScene(hass, 'scene.goodnight', { active: 'input_boolean.goodnight' });
    run();
    lock.cancel();
    await settled();
    expect(callService).not.toHaveBeenCalled();
    run();
    lock.check(PIN);
    await settled();
    expect(callService.mock.calls.map(([domain]) => domain)).toEqual(['scene', 'input_boolean']);
  });
});

describe('the wrong PIN', () => {
  test('is turned down, and after a few there is a wait that grows', () => {
    const lock = lockFor('cover.garage');
    void lock.ask();
    for (let i = 1; i < TRIES; i++) expect(lock.check('1111')).toBe(false);
    expect(lock.wait).toBe(0);
    lock.check('1111');
    expect(lock.wait).toBe(30_000);
    expect(lock.check(PIN)).toBe(false);
    vi.advanceTimersByTime(30_000);
    lock.check('1111');
    expect(lock.wait).toBe(60_000);
    vi.advanceTimersByTime(60_000);
    expect(lock.check(PIN)).toBe(true);
    void lock.ask();
    lock.check('1111');
    expect(lock.wait).toBe(0);
  });

  test('is no longer a wait, nor its devices open, once the clock is set back', () => {
    const lock = lockFor('cover.garage');
    void lock.ask('cover.garage');
    lock.check(PIN);
    expect(lock.shut).toBe(false);
    void lock.ask();
    for (let i = 0; i < TRIES; i++) lock.check('1111');
    vi.setSystemTime(Date.now() - 3600_000);
    expect(lock.shut).toBe(true);
    expect(lock.wait).toBe(0);
  });

  test("isn't forgotten by leaving the dashboard and coming back", () => {
    const first = lockFor();
    void first.ask();
    for (let i = 0; i < TRIES; i++) first.check('1111');
    first.hostDisconnected();
    expect(lockFor().wait).toBe(30_000);
  });
});

test("a device's PIN doesn't let editing in", async () => {
  const lock = lockFor('cover.garage');
  void lock.ask('cover.garage');
  expect(await lock.ask()).toBe(false);
  lock.check(PIN);
  const editing = lock.ask();
  expect(lock.asking).toBeDefined();
  lock.cancel();
  expect(await editing).toBe(false);
});

describe('on the frame', () => {
  async function frame(over: Record<string, unknown> = {}) {
    const card = document.createElement('luxframe-card') as LuxFrameCard;
    const { hass, callService } = house();
    card.setConfig(configOf({ pin: PIN, ...over }));
    card.hass = hass;
    document.body.append(card);
    await card.updateComplete;
    const keypad = () => card.renderRoot.querySelector('luxframe-keypad') as LuxFrameKeypad | null;
    const type = async (digits: string) => {
      for (const key of digits) {
        await keypad()!.updateComplete;
        window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      }
      await settled();
      await card.updateComplete;
    };
    const hold = async () => {
      card.dispatchEvent(new CustomEvent('luxframe-edit-start'));
      await card.updateComplete;
    };
    return { card, hass, callService, keypad, type, hold };
  }

  test('editing starts only once it is given', async () => {
    const { card, keypad, type, hold } = await frame();
    await hold();
    expect(card._editing).toBe(false);
    expect(keypad()?.note).toBe('To edit this dashboard');
    await type('1357');
    expect(keypad()?.renderRoot.querySelector('.message')?.textContent?.trim()).toBe('Wrong PIN');
    await type(PIN);
    expect(keypad()).toBeNull();
    expect(card._editing).toBe(true);
  });

  test('editing starts at once without one, and not at all while locked', async () => {
    const open = await frame({ pin: undefined });
    await open.hold();
    expect(open.card._editing).toBe(true);
    const locked = await frame({ lock_editing: true });
    await locked.hold();
    expect(locked.keypad()).toBeNull();
    expect(locked.card._editing).toBe(false);
  });

  test('says what it is for, and goes away when left alone', async () => {
    const { card, hass, keypad, callService } = await frame({ pin_entities: ['cover.garage'] });
    void act(hass, 'cover', 'open_cover', { entity_id: 'cover.garage' });
    await card.updateComplete;
    expect(keypad()?.note).toBe('For Garage door');
    await vi.advanceTimersByTimeAsync(31_000);
    await card.updateComplete;
    expect(keypad()).toBeNull();
    expect(callService).not.toHaveBeenCalled();
  });

  test("Home Assistant's own dialog waits for it too", async () => {
    const { card, type } = await frame({ pin_entities: ['cover.garage'] });
    const opened = vi.fn();
    document.body.addEventListener('hass-more-info', opened);
    openMoreInfo(card, 'light.lamp');
    expect(opened).toHaveBeenCalledOnce();
    openMoreInfo(card, 'cover.garage');
    await card.updateComplete;
    expect(opened).toHaveBeenCalledOnce();
    await type(PIN);
    expect(opened).toHaveBeenCalledTimes(2);
    expect((opened.mock.lastCall![0] as CustomEvent).detail).toEqual({ entityId: 'cover.garage' });
    document.body.removeEventListener('hass-more-info', opened);
  });
});

describe('choosing one', () => {
  async function choosing() {
    const pad = document.createElement('luxframe-keypad') as LuxFrameKeypad;
    pad.choosing = true;
    const chosen = vi.fn();
    pad.addEventListener('chosen', (e) => chosen((e as CustomEvent).detail));
    document.body.append(pad);
    await pad.updateComplete;
    const type = async (...keys: string[]) => {
      for (const key of keys) window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await pad.updateComplete;
    };
    return { pad, chosen, type };
  }

  test('takes it twice over, and starts again when they differ', async () => {
    const { pad, chosen, type } = await choosing();
    await type('1', '2', '3', 'Enter');
    expect(pad.renderRoot.querySelector('h2')?.textContent).toBe('Choose a PIN');
    await type('4', '5', 'Enter');
    expect(pad.renderRoot.querySelector('h2')?.textContent).toBe('Enter it again');
    await type('9', '9', '9', '9', 'Enter');
    expect(pad.renderRoot.querySelector('.message')?.textContent).toContain('didn’t match');
    await type('0', '1', '2', '3', 'Enter', '0', '1', '2', '3', 'Enter');
    expect(chosen.mock.calls).toEqual([['0123']]);
  });
});

describe('in the config', () => {
  test('is 4 to 8 digits', () => {
    for (const pin of ['1234', '00000000', 1234]) expect(() => checkConfig(configOf({ pin }))).not.toThrow();
    // `pin: 0123` without quotes reaches here as 83.
    for (const pin of ['123', '123456789', 'abcd', 83, '12 34']) {
      expect(() => checkConfig(configOf({ pin }))).toThrow('4 to 8 digits');
    }
    expect(pinOf(configOf({ pin: 1234 }))).toBe('1234');
  });

  test("never shows the PIN in what's wrong with it", () => {
    expect(() => checkConfig(configOf({ pin: '998877665544' }))).not.toThrow('998877665544');
  });

  test('devices need one to ask for', () => {
    expect(() => checkConfig(configOf({ pin_entities: ['lock.a'] }))).toThrow('needs a pin');
    expect(() => checkConfig(configOf({ pin: PIN, pin_entities: 'lock.a' }))).toThrow('is a list');
  });

  test('taking it away takes its devices along', () => {
    const config = setAsks(setPin(configOf(), PIN), 'lock.a', true);
    expect(config).toMatchObject({ pin: PIN, pin_entities: ['lock.a'] });
    expect(setAsks(config, 'lock.a', true).pin_entities).toEqual(['lock.a']);
    expect(setAsks(config, 'lock.a', false)).not.toHaveProperty('pin_entities');
    expect(setPin(config)).toEqual(configOf());
  });
});
