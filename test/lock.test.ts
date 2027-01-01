import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import { doorNamed, lockNow, type DoorKind } from '../src/locks';
import '../src/tiles/lock';
import type { LuxFrameLockTile } from '../src/tiles/lock';
import type { HassEntity, HomeAssistant, LockTileConfig } from '../src/types';
import { entity, hassWith } from './helpers';

const config = (over: Partial<LockTileConfig> = {}): LockTileConfig => ({ type: 'lock', entity: 'lock.front', ...over });
const lock = (state: string, name = 'Front Door', more: Record<string, unknown> = {}): HassEntity => ({
  ...entity('lock.front', state, { friendly_name: name, ...more }),
  last_changed: new Date(Date.now() - 10 * 3600_000).toISOString(),
});
const contact = (state: string) => entity('binary_sensor.front_contact', state, { device_class: 'door' });
const battery = (state: string) => entity('sensor.front_battery', state, { device_class: 'battery', unit_of_measurement: '%' });

/** A house with these, all of them on the lock's device but the ones named `elsewhere`. */
function house(...states: HassEntity[]) {
  const { hass, callService } = hassWith(...states);
  hass.entities = Object.fromEntries(
    states.map((s) => [s.entity_id, { entity_id: s.entity_id, device_id: s.entity_id.includes('elsewhere') ? 'other' : 'lock' }]),
  ) as HomeAssistant['entities'];
  return { hass, callService };
}

afterEach(() => {
  document.body.replaceChildren();
  useCardTheme('luxframe');
  vi.useRealTimers();
});

describe('which door it’s on', () => {
  test.each<[string, DoorKind]>([
    ['Front Door Lock', 'frontDoor'],
    ['Smart Lock', 'frontDoor'],
    ['Haustür', 'frontDoor'],
    ['Porte d’entrée', 'frontDoor'],
    ['Puerta principal', 'frontDoor'],
    ['Voordeur', 'frontDoor'],
    ['Back door', 'backDoor'],
    ['Kellertür', 'backDoor'],
    ['Porta sul retro', 'backDoor'],
    ['Achterdeur', 'backDoor'],
    ['Patio Door', 'patioDoor'],
    ['Terrassentür', 'patioDoor'],
    ['Baie vitrée', 'patioDoor'],
    ['Garage Entry', 'garage'],
    ['Garagentor', 'garage'],
    ['Front gate', 'gate'],
    ['Gartentor', 'gate'],
    ['Portail', 'gate'],
    ['Model 3 car', 'car'],
    ['Garden shed', 'shed'],
    ['Cobertizo', 'shed'],
    ['Gun Safe', 'safe'],
    ['Kluis', 'safe'],
  ])('%s is a %s', (name, kind) => expect(doorNamed(name)).toBe(kind));

  test('the room says where the name doesn’t, and not where it does', () => {
    expect(doorNamed('Lock', 'Garage')).toBe('garage');
    expect(doorNamed('Front door', 'Garage')).toBe('frontDoor');
    expect(doorNamed('Yale', 'Hallway')).toBe('frontDoor');
  });

  test('a drawing chosen by hand comes first, as the nearest door where it isn’t one', () => {
    const { hass } = house(lock('locked'));
    const kinds = (['gate', 'safe', 'doorway', 'window', 'lock', 'cat'] as const).map((drawing) => lockNow(hass, config({ drawing: drawing as LockTileConfig['drawing'] }))!.kind);
    expect(kinds.slice(0, 5)).toEqual(['gate', 'safe', 'frontDoor', 'patioDoor', 'lock']);
  });
});

describe('how it is', () => {
  const now = (states: HassEntity[], over: Partial<LockTileConfig> = {}) => lockNow(house(...states).hass, config(over))!;

  test('open or closed as the sensor on its device says', () => {
    expect(now([lock('locked')]).open).toBeUndefined();
    expect(now([lock('locked'), contact('off')]).open).toBe(false);
    expect(now([lock('unlocked'), contact('on')]).open).toBe(true);
    expect(now([lock('unlocked'), contact('unavailable')]).open).toBeUndefined();
    expect(now([lock('unlocked'), contact('on')], { door: false }).open).toBeUndefined();
    const cover = entity('cover.elsewhere', 'open', { device_class: 'garage' });
    expect(now([lock('unlocked'), cover]).open).toBeUndefined();
    expect(now([lock('unlocked'), cover], { door: 'cover.elsewhere' }).open).toBe(true);
  });

  test('warns when it’s jammed, or locked with the door open', () => {
    expect(now([lock('jammed')]).alarm).toBe('The lock is jammed');
    expect(now([lock('locked'), contact('on')]).alarm).toBe('Locked while open');
    expect(now([lock('locked'), contact('off')]).alarm).toBeUndefined();
    expect(now([lock('unlocked'), contact('on')]).alarm).toBeUndefined();
  });

  test('says its battery only once it’s low', () => {
    expect(now([lock('locked'), battery('21')]).low).toBeUndefined();
    expect(now([lock('locked'), battery('12')]).low).toBe('Battery low, 12%');
    expect(now([lock('locked'), battery('12')], { battery: false }).low).toBeUndefined();
    expect(now([lock('locked'), battery('unknown')]).low).toBeUndefined();
    expect(now([lock('locked', 'Front', { battery_level: 5 })]).low).toBe('Battery low, 5%');
    const flag = (state: string) => entity('binary_sensor.front_low', state, { device_class: 'battery' });
    expect([now([lock('locked'), flag('off')]).low, now([lock('locked'), flag('on')]).low]).toEqual([undefined, 'Battery low']);
    expect(now([lock('locked'), entity('sensor.elsewhere', '3', { device_class: 'battery' })], { battery: 'sensor.elsewhere' }).low).toBe('Battery low, 3%');
  });

  test('since when, but not while it’s on its way or can’t be reached', () => {
    expect(now([lock('locked')]).ago).toBe('10 hours ago');
    expect(now([lock('unlocking')]).ago).toBeUndefined();
    expect(now([lock('unavailable')]).ago).toBeUndefined();
  });
});

type Box = [width: number, height: number, dense: number];

async function tileOf(hass: HomeAssistant, over: Partial<LockTileConfig> = {}, box: Box = [285, 300, 1]) {
  const tile = Object.assign(document.createElement('luxframe-lock-tile') as LuxFrameLockTile, { hass, config: config(over) });
  document.body.append(tile);
  await tile.updateComplete;
  const { _story, _dots } = tile as unknown as Record<'_story' | '_dots', { box: Box }>;
  _story.box = _dots.box = box;
  tile.requestUpdate();
  await tile.updateComplete;
  const opened = vi.fn();
  tile.addEventListener('luxframe-open-detail', (e) => {
    e.preventDefault();
    opened((e as CustomEvent).detail);
  });
  const key = (way: 'Lock' | 'Unlock') => [...tile.renderRoot.querySelectorAll('button')].find((b) => new RegExp(way === 'Lock' ? '^Lock ' : '^(Unlock |Tap again)').test(b.getAttribute('aria-label')!))!;
  return { tile, key, opened, text: () => tile.renderRoot.textContent!.replace(/\s+/g, ' ') };
}

describe.each(['luxframe', 'storybook', 'nothing', 'ha'] as const)('the tile in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));

  test('locks at once, and dims what there’s nothing to do for', async () => {
    const { hass, callService } = house(lock('unlocked'));
    const { key, opened } = await tileOf(hass);
    expect([key('Lock').disabled, key('Unlock').disabled]).toEqual([false, true]);
    key('Lock').click();
    expect(callService).toHaveBeenCalledExactlyOnceWith('lock', 'lock', { entity_id: 'lock.front' });
    expect(opened).not.toHaveBeenCalled();
  });

  test('unlocks only after a second tap, which it doesn’t wait for long', async () => {
    vi.useFakeTimers();
    const { hass, callService } = house(lock('locked'));
    const { tile, key, opened } = await tileOf(hass);
    expect([key('Lock').disabled, key('Unlock').disabled]).toEqual([true, false]);
    key('Unlock').click();
    await tile.updateComplete;
    expect(key('Unlock').getAttribute('aria-label')).toBe('Tap again to unlock');
    await vi.advanceTimersByTimeAsync(3100);
    await tile.updateComplete;
    expect(key('Unlock').getAttribute('aria-label')).toBe('Unlock Front Door');
    expect(callService).not.toHaveBeenCalled();

    key('Unlock').click();
    await tile.updateComplete;
    key('Unlock').click();
    await tile.updateComplete;
    expect(callService).toHaveBeenCalledExactlyOnceWith('lock', 'unlock', { entity_id: 'lock.front' });
    expect(opened).not.toHaveBeenCalled();
    // It's asked once, and never said to be done before it is.
    expect(key('Unlock').disabled).toBe(true);
    key('Unlock').click();
    expect(callService).toHaveBeenCalledOnce();
    expect(tile.renderRoot.querySelector('.going')).not.toBeNull();
  });

  test('can be tried again when Home Assistant won’t', async () => {
    const { hass, callService } = house(lock('unlocked'));
    callService.mockRejectedValue(new Error('no'));
    const { tile, key } = await tileOf(hass);
    key('Lock').click();
    await new Promise((done) => setTimeout(done));
    await tile.updateComplete;
    expect([key('Lock').disabled, tile.renderRoot.querySelector('.going')]).toEqual([false, null]);
  });

  test('a jammed one can be turned either way, and one that can’t be reached neither', async () => {
    const jammed = await tileOf(house(lock('jammed')).hass);
    expect([jammed.key('Lock').disabled, jammed.key('Unlock').disabled]).toEqual([false, false]);
    expect(jammed.text()).toContain('The lock is jammed');
    jammed.tile.remove();
    const gone = await tileOf(house(lock('unavailable')).hass);
    expect([gone.key('Lock').disabled, gone.key('Unlock').disabled]).toEqual([true, true]);
  });

  test('opens its controls from anywhere else', async () => {
    const { tile, opened } = await tileOf(house(lock('locked')).hass);
    tile.renderRoot.querySelector<HTMLElement>('[role="button"]')!.click();
    expect(opened).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ entityId: 'lock.front' }));
  });

  test.each<[string, Box]>([
    ['small', [285, 202, 1]],
    ['on a phone', [168, 132, 1]],
    ['high and narrow', [168, 380, 1]],
    ['wide', [585, 202, 1]],
    ['medium', [585, 419, 1]],
    ['large', [1185, 419, 1]],
    ['tiny', [120, 90, 1]],
  ])('%s, it has its name and both ways, whatever the door', async (_size, box) => {
    for (const name of ['Front Door', 'Back door', 'Patio', 'Garage', 'Gate', 'Car', 'Shed', 'Safe'])
      for (const states of [[lock('locked', name), contact('on'), battery('5')], [lock('unlocked', name), contact('off')]]) {
        const { tile, key } = await tileOf(house(...states).hass, {}, box);
        expect(key('Lock')).toBeDefined();
        expect(key('Unlock')).toBeDefined();
        const label = tile.renderRoot.querySelector('[role="button"]')!.getAttribute('aria-label')!;
        expect(label).toContain(name);
        if (states.length > 2) expect(label).toMatch(/Locked while open.*Battery low, 5%/);
        tile.remove();
      }
  });

  test('says so when there’s none', async () => {
    expect((await tileOf(hassWith().hass)).text()).toContain('No lock');
  });
});

describe('its settings', () => {
  async function settings(theme: 'luxframe' | 'storybook', tile = config()) {
    useCardTheme(theme);
    const { hass } = house(lock('locked'), contact('off'), battery('50'), entity('binary_sensor.elsewhere', 'off', { device_class: 'opening' }));
    const editor = Object.assign(document.createElement('luxframe-tile-editor') as LuxFrameTileEditor, { hass, tile });
    document.body.append(editor);
    await editor.updateComplete;
    const changed = vi.fn();
    editor.addEventListener('change', (e) => changed((e as CustomEvent).detail?.tile));
    const list = (value: string) => [...editor.renderRoot.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === value));
    const choose = (value: string, from = value) => {
      const one = list(from)!;
      one.value = value;
      one.dispatchEvent(new Event('change', { bubbles: true }));
    };
    return { editor, changed, list, choose };
  }

  test('say what was found, and take another picture or sensor', async () => {
    const { changed, choose, list } = await settings('luxframe');
    expect(list('gate')!.options[0].textContent!.trim()).toBe('Automatic: Front door');
    choose('gate');
    expect(changed).toHaveBeenLastCalledWith(config({ drawing: 'gate' }));
    expect(list('binary_sensor.elsewhere')!.options[0].textContent).toContain('Found: ');
    choose('binary_sensor.elsewhere');
    expect(changed).toHaveBeenLastCalledWith(config({ door: 'binary_sensor.elsewhere' }));
  });

  test('have Storybook’s drawings in Storybook', async () => {
    const { editor, list } = await settings('storybook');
    expect(editor.renderRoot.querySelector('luxframe-drawing-input')).not.toBeNull();
    expect(list('gate')).toBeUndefined();
  });
});
