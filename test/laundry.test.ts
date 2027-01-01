import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import { LaundryWatch, forgetRuns, leftLabel, minutesLeft, phaseOf, sourcesOf, type Phase } from '../src/laundry';
import '../src/tiles/laundry';
import type { LuxFrameLaundryTile } from '../src/tiles/laundry';
import type { HassEntity, HomeAssistant, LaundryTileConfig } from '../src/types';
import { formatTime } from '../src/time';
import { entity, fakeHost, finger, hassWith } from './helpers';

const laundry = (over: Partial<LaundryTileConfig> = {}): LaundryTileConfig => ({ type: 'laundry', ...over });
const NOW = new Date('2026-06-01T12:00:00Z').getTime();
const ago = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString();
const since = (s: HassEntity, minutes: number): HassEntity => ({ ...s, last_changed: ago(minutes) });
const watts = (id: string, state: string): HassEntity => entity(id, state, { unit_of_measurement: 'W', device_class: 'power' });

beforeEach(() => {
  forgetRuns();
  localStorage.clear();
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('what a machine’s state means', () => {
  test.each<[string, Phase]>([
    // LG, Samsung, Bosch, Miele and Whirlpool, then what people call theirs.
    ['power_off', 'off'],
    ['initial', 'off'],
    ['rinsing', 'running'],
    ['spinning', 'running'],
    ['wrinkle_care', 'running'],
    ['end', 'done'],
    ['stop', 'off'],
    ['run', 'running'],
    ['pause', 'paused'],
    ['none', 'off'],
    ['finished', 'done'],
    ['delayedstart', 'off'],
    ['inactive', 'off'],
    ['in_use', 'running'],
    ['program_ended', 'done'],
    ['waiting_to_start', 'off'],
    ['not_connected', 'off'],
    ['failure', 'error'],
    ['running_maincycle', 'running'],
    ['complete', 'done'],
    ['Off', 'off'],
    ['Done', 'done'],
    ['Running', 'running'],
    ['-', 'off'],
    ['unavailable', 'off'],
    ['Fertig', 'done'],
    ['Terminé', 'done'],
    ['on', 'running'],
  ])('%s is %s', (state, phase) => {
    expect(phaseOf(entity('sensor.washer', state))).toBe(phase);
  });

  test('Miele’s is on before it’s in use', () => {
    expect(phaseOf(entity('sensor.washer', 'on', { options: ['off', 'on', 'in_use'] }))).toBe('off');
  });

  test('a plug’s power is more than it takes to wait', () => {
    expect(phaseOf(watts('sensor.washer_power', '1.4'))).toBe('off');
    expect(phaseOf(watts('sensor.washer_power', '410'))).toBe('running');
    expect(phaseOf(watts('sensor.washer_power', 'unavailable'))).toBe('off');
  });
});

describe('how long there’s left', () => {
  const left = (state: string, attributes: Record<string, unknown>) => minutesLeft(entity('sensor.t', state, attributes), NOW);

  test.each([
    ['32', { unit_of_measurement: 'min' }, 32],
    ['1.5', { unit_of_measurement: 'h' }, 90],
    ['90', { unit_of_measurement: 's' }, 2],
    ['1:05', {}, 65],
    ['0:45:00', {}, 45],
    [new Date(NOW + 20 * 60_000).toISOString(), { device_class: 'timestamp' }, 20],
    [ago(5), { device_class: 'timestamp' }, undefined],
    ['0', { unit_of_measurement: 'min' }, undefined],
    ['unknown', { unit_of_measurement: 'min' }, undefined],
    ['', {}, undefined],
  ])('%s', (state, attributes, minutes) => {
    expect(left(state, attributes)).toBe(minutes);
  });

  test('in words, and in fewer', () => {
    expect([leftLabel(32), leftLabel(84), leftLabel(32, true), leftLabel(65, true)]).toEqual(['32 min left', '1:24 left', '32 min', '1:05']);
  });
});

describe('which entities they are', () => {
  const find = (machine: 'washer' | 'dryer', ...entities: HassEntity[]) => sourcesOf(hassWith(...entities).hass, laundry(), machine);

  test('the one that says what it’s doing, over the rest of what it has', () => {
    const washer = [
      entity('sensor.washer_error_message', 'none'),
      watts('sensor.washer_power', '3'),
      entity('sensor.washer_current_status', 'power_off', { device_class: 'enum' }),
      entity('sensor.washer_remaining_time', '0', { unit_of_measurement: 'min', device_class: 'duration' }),
      entity('input_boolean.washer_done', 'off'),
      entity('switch.washer', 'on'),
    ];
    expect(find('washer', ...washer)).toEqual({ entity: 'sensor.washer_current_status', done: 'input_boolean.washer_done', time: 'sensor.washer_remaining_time' });
    expect(find('dryer', ...washer)).toEqual({});
  });

  test('a plug’s power, when that’s all there is', () => {
    expect(find('dryer', watts('sensor.dryer_power', '3'), entity('switch.dryer', 'on')).entity).toBe('sensor.dryer_power');
  });

  test('not the dishwasher, nor the hair dryer', () => {
    const others = [entity('sensor.dishwasher_status', 'run'), entity('sensor.dish_washer_status', 'run'), watts('sensor.hair_dryer_power', '900'), entity('sensor.washroom_status', 'on')];
    for (const s of others) s.attributes.friendly_name = undefined;
    expect([find('washer', ...others), find('dryer', ...others)]).toEqual([{}, {}]);
  });

  test('by its name in other languages', () => {
    const named = (name: string) => entity('sensor.a_status', 'off', { friendly_name: name });
    expect(find('washer', named('Waschmaschine Status')).entity).toBe('sensor.a_status');
    expect(find('washer', named('Lave-linge')).entity).toBe('sensor.a_status');
    expect(find('dryer', named('Sèche-linge')).entity).toBe('sensor.a_status');
    expect(find('dryer', named('Wasdroger')).entity).toBe('sensor.a_status');
  });

  test('one that does both is a washer', () => {
    const both = entity('sensor.washer_dryer_status', 'run');
    expect([find('washer', both).entity, find('dryer', both).entity]).toEqual(['sensor.washer_dryer_status', undefined]);
  });

  test('what’s chosen wins, and false is none', () => {
    const { hass } = hassWith(entity('sensor.washer_status', 'run'), entity('input_boolean.washer_done', 'on'));
    expect(sourcesOf(hass, laundry({ washer: 'sensor.other' }), 'washer').entity).toBe('sensor.other');
    expect(sourcesOf(hass, laundry({ washer: false }), 'washer')).toEqual({});
    expect(sourcesOf(hass, laundry({ washer_done: false }), 'washer').done).toBeUndefined();
  });
});

describe('a status made from a template, with a helper that says it needs unloading', () => {
  const house = (status: string, { needs = 'off', ends = new Date(NOW + 84 * 60_000).toISOString(), ...more }: Record<string, string> = {}) => [
    entity('sensor.washer', 'on', { friendly_name: 'Washer' }),
    entity('sensor.washer_current_status', 'running', { friendly_name: 'Washer Current status', device_class: 'enum' }),
    entity('sensor.washer_delayed_end', ends, { friendly_name: 'Washer Delayed end', device_class: 'timestamp' }),
    entity('sensor.washer_total_time', '90', { friendly_name: 'Washer Total time', unit_of_measurement: 'min' }),
    entity('sensor.washer_status', status, { friendly_name: 'Washer Status', cycle: 'Cotton', ...more }),
    entity('sensor.washer_remaining_time', ends, { friendly_name: 'Washer Remaining time' }),
    entity('input_boolean.washer_needs_unloading', needs, { friendly_name: 'Washer needs unloading' }),
  ];
  const read = (entities: HassEntity[], config = laundry()) => new LaundryWatch(fakeHost()).read(hassWith(...entities).hass, config, 'washer')!;

  test('each is found, over the integration’s own', () => {
    const found = { entity: 'sensor.washer_status', done: 'input_boolean.washer_needs_unloading', time: 'sensor.washer_remaining_time' };
    expect(sourcesOf(hassWith(...house('Off')).hass, laundry(), 'washer')).toEqual(found);
    // Between loads there's no time to know it by.
    expect(sourcesOf(hassWith(...house('Off', { ends: 'unknown' })).hass, laundry(), 'washer')).toEqual(found);
  });

  test.each<[string, Phase]>([
    ['Off', 'off'],
    ['Ready', 'off'],
    ['Delayed start', 'off'],
    ['Detecting load', 'running'],
    ['Washing', 'running'],
    ['Rinsing', 'running'],
    ['Spinning', 'running'],
    ['Drying', 'running'],
    ['Cooling', 'running'],
    ['Paused', 'paused'],
    ['Error', 'error'],
  ])('%s is %s, in its own words', (status, phase) => {
    expect(read(house(status))).toMatchObject({ phase, says: status });
  });

  test('Done is until the helper’s off', () => {
    expect(read(house('Done', { needs: 'on' }))).toMatchObject({ phase: 'done', says: 'Done' });
    expect(read(house('Off', { needs: 'on' }))).toMatchObject({ phase: 'done', says: 'Done' });
    expect(read(house('Done'))).toMatchObject({ phase: 'off', says: 'Off' });
  });

  test('says how long it has and when that is, or else its cycle', () => {
    expect(read(house('Washing'))).toMatchObject({ left: 84, ends: NOW + 84 * 60_000, cycle: 'Cotton' });
    const paused = read(house('Paused'));
    expect([paused.left, paused.ends]).toEqual([84, undefined]);
    const unknown = read(house('Washing', { ends: 'unknown' }));
    expect([unknown.left, unknown.ends, unknown.cycle]).toEqual([undefined, undefined, 'Cotton']);
  });

  test('a tap opens what it’s told to', () => {
    expect(read(house('Washing')).opens).toBe('sensor.washer_status');
    expect(read(house('Washing'), laundry({ washer_details: 'sensor.washer' })).opens).toBe('sensor.washer');
  });
});

describe('a finished load', () => {
  /** A washer whose state changes, as a tile reads it. */
  function washer(first: HassEntity, { config = laundry(), past = [] as Array<[string, number]>, helper }: { config?: LaundryTileConfig; past?: Array<[string, number]>; helper?: string } = {}) {
    const { hass, callService } = hassWith(first, ...(helper ? [entity('input_boolean.washer_done', helper)] : []));
    hass.callWS = vi.fn(async () => ({ [first.entity_id]: past.map(([s, minutes]) => ({ s, lu: (NOW - minutes * 60_000) / 1000 })) })) as unknown as HomeAssistant['callWS'];
    const watch = new LaundryWatch(fakeHost());
    watch.hostConnected();
    return {
      callService,
      become: (s: HassEntity) => (hass.states[s.entity_id] = s),
      read: () => watch.read(hass, config, 'washer')!,
      clear: () => watch.clear(hass, config, 'washer'),
      /** Another tile, on a page that's just been loaded. */
      again: () => {
        forgetRuns();
        return new LaundryWatch(fakeHost()).read(hass, config, 'washer')!;
      },
    };
  }
  let n = 0;
  /** An entity of its own each time, as its history is kept for a minute. */
  const named = () => `sensor.washer_${++n}_status`;

  test('is done once the machine goes off, until it’s cleared', () => {
    const id = named();
    const w = washer(entity(id, 'spinning'));
    expect(w.read()).toMatchObject({ phase: 'running', says: 'Spinning' });
    vi.advanceTimersByTime(60_000);
    w.become({ ...entity(id, 'power_off'), last_changed: new Date().toISOString() });
    expect(w.read()).toMatchObject({ phase: 'done', says: 'Done' });
    w.clear();
    expect(w.read()).toMatchObject({ phase: 'off', says: 'Off' });
    expect(w.again().phase).toBe('off');
    expect(w.callService).not.toHaveBeenCalled();
  });

  test('comes back with the next one', () => {
    const id = named();
    const w = washer(since(entity(id, 'end'), 10));
    expect(w.read().phase).toBe('done');
    w.clear();
    expect(w.read().phase).toBe('off');
    vi.advanceTimersByTime(60_000);
    w.become(entity(id, 'running'));
    expect(w.read()).toMatchObject({ phase: 'running', says: 'Washing' });
    vi.advanceTimersByTime(60_000);
    w.become({ ...entity(id, 'end'), last_changed: new Date().toISOString() });
    expect(w.read().phase).toBe('done');
  });

  test('is found in its history when nobody was looking', async () => {
    const w = washer(since(entity(named(), 'power_off'), 30), { past: [['power_off', 300], ['running', 120], ['end', 40], ['power_off', 30]] });
    expect(w.read().phase).toBe('off');
    await vi.advanceTimersByTimeAsync(0);
    expect(w.read().phase).toBe('done');
  });

  test('stays cleared when Home Assistant starts again and the machine still says it’s done', async () => {
    const id = named();
    const w = washer(since(entity(id, 'end'), 40), { past: [['running', 120], ['end', 40]] });
    w.read();
    await vi.advanceTimersByTimeAsync(0);
    w.clear();
    vi.advanceTimersByTime(3600_000);
    w.become({ ...entity(id, 'end'), last_changed: new Date().toISOString() });
    expect(w.read().phase).toBe('off');
  });

  test('isn’t done because the machine went out of reach', () => {
    const id = named();
    const w = washer(entity(id, 'running'));
    w.read();
    w.become({ ...entity(id, 'unavailable'), last_changed: ago(0) });
    expect(w.read()).toMatchObject({ phase: 'off', says: 'Unavailable' });
    w.become(entity(id, 'running'));
    expect(w.read().phase).toBe('running');
  });

  test('by a plug, once it’s rested a while', () => {
    const id = `sensor.washer_${++n}_power`;
    const w = washer(watts(id, '400'));
    expect(w.read()).toMatchObject({ phase: 'running', says: 'Washing' });
    w.become(since(watts(id, '2'), 0));
    expect(w.read().phase).toBe('running');
    vi.advanceTimersByTime(4 * 60_000);
    expect(w.read().phase).toBe('running');
    vi.advanceTimersByTime(2 * 60_000);
    expect(w.read()).toMatchObject({ phase: 'done', says: 'Done' });
  });

  test('is what a helper says, when there is one, and clearing it turns it off', () => {
    const w = washer(since(entity(named(), 'end'), 5), { helper: 'on' });
    expect(w.read().phase).toBe('done');
    w.clear();
    expect(w.callService).toHaveBeenCalledWith('input_boolean', 'turn_off', { entity_id: 'input_boolean.washer_done' });
    // At once, though the helper hasn't said so yet.
    expect(w.read().phase).toBe('off');
    w.become(entity('input_boolean.washer_done', 'off'));
    expect(w.read().phase).toBe('off');
  });

  test('of a choice helper goes back to off', () => {
    const id = `input_select.washer_${++n}`;
    const w = washer(entity(id, 'Done', { options: ['Off', 'Running', 'Done'] }));
    expect(w.read().phase).toBe('done');
    w.clear();
    expect(w.callService).toHaveBeenCalledWith('input_select', 'select_option', { entity_id: id, option: 'Off' });
  });
});

describe.each(['storybook', 'nothing', 'luxframe'] as const)('the tile in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));
  afterEach(() => useCardTheme('luxframe'));

  const machines = () => [
    entity('sensor.washer_status', 'rinsing'),
    entity('sensor.washer_time_left', '32', { unit_of_measurement: 'min' }),
    entity('sensor.dryer_status', 'off'),
    entity('input_boolean.dryer_done', 'on'),
  ];

  async function mount(hass: HomeAssistant, config = laundry()) {
    const tile = document.createElement('luxframe-laundry-tile') as LuxFrameLaundryTile;
    Object.assign(tile, { hass, config, size: 'm' });
    document.body.append(tile);
    await tile.updateComplete;
    return { tile, loads: () => [...tile.renderRoot.querySelectorAll<HTMLButtonElement>('.load')] };
  }

  test('says what each is doing, in a drawing only in Storybook', async () => {
    const { tile, loads } = await mount(hassWith(...machines()).hass);
    expect(loads().map((l) => l.getAttribute('aria-label'))).toEqual([
      `Washer, Rinsing, 32 min left, done ${formatTime(undefined, new Date(NOW + 32 * 60_000))}`,
      'Dryer, Done, Hold to clear',
    ]);
    expect(!!tile.renderRoot.querySelector('.story .scene')).toBe(theme === 'storybook');
  });

  test('clears a load that’s done when it’s held, and only then', async () => {
    const { hass, callService } = hassWith(...machines());
    const { tile, loads } = await mount(hass);
    for (const load of loads()) {
      finger(load, 'down');
      vi.advanceTimersByTime(200);
      finger(load, 'up');
    }
    finger(loads()[0], 'down');
    vi.advanceTimersByTime(1500);
    finger(loads()[0], 'up');
    expect(callService).not.toHaveBeenCalled();
    finger(loads()[1], 'down');
    vi.advanceTimersByTime(600);
    finger(loads()[1], 'up');
    expect(callService).toHaveBeenCalledOnce();
    await tile.updateComplete;
    expect(loads()[1].className).toContain('off');
  });

  test('shows one alone, and says when there’s none', async () => {
    expect((await mount(hassWith(...machines()).hass, laundry({ dryer: false }))).loads()).toHaveLength(1);
    const { tile, loads } = await mount(hassWith().hass);
    expect(loads()).toHaveLength(0);
    expect(tile.renderRoot.textContent).toContain('No washer or dryer');
  });
});

test('its settings show what was found, and set what’s chosen', async () => {
  const editor = document.createElement('luxframe-tile-editor') as LuxFrameTileEditor;
  const { hass } = hassWith(entity('sensor.washer_status', 'off', { friendly_name: 'Washer status' }), entity('sensor.pump_status', 'off', { friendly_name: 'Pump' }));
  Object.assign(editor, { hass, tile: laundry() });
  document.body.append(editor);
  await editor.updateComplete;
  const changed = vi.fn();
  editor.addEventListener('change', (e) => changed((e as CustomEvent).detail?.tile));
  const [washer] = editor.renderRoot.querySelectorAll<HTMLSelectElement>('select');
  expect(washer.options[0].textContent).toContain('Found: Washer status');
  for (const [value, tile] of [['sensor.pump_status', { type: 'laundry', washer: 'sensor.pump_status' }], ['none', { type: 'laundry', washer: false }]] as const) {
    washer.value = value;
    washer.dispatchEvent(new Event('change', { bubbles: true }));
    expect(changed).toHaveBeenLastCalledWith(tile);
  }
});
