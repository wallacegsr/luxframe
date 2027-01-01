import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import type { LuxFrameDrawingInput } from '../src/editor/drawing-input';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import { DRAWINGS, drawingNamed, inAnother } from '../src/story/drawings';
import { drawScene, stageFor } from '../src/story/stage';
import { THINGS, thingFor, thingNow, type ThingKind } from '../src/story/things';
import '../src/tile';
import type { LuxFrameTile } from '../src/tile';
import '../src/tiles/calendar';
import '../src/tiles/clocks';
import '../src/tiles/home';
import '../src/tiles/lights';
import '../src/tiles/live-weather';
import '../src/tiles/lock';
import { renderTile } from '../src/tiles/render';
import '../src/tiles/media';
import '../src/tiles/thermostat';
import '../src/tiles/weather';
import '../src/tiles/widgets';
import type { GridTileConfig, HassEntity, HomeAssistant } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const KINDS = Object.keys(THINGS) as ThingKind[];

describe('which drawing a device gets', () => {
  const named = (id: string, name: string, attributes: Record<string, unknown> = {}) => thingFor(entity(id, 'on', attributes), name);

  test.each<[string, string, ThingKind]>([
    ['light.a', 'Floor Lamp', 'lamp'],
    ['light.a', 'Bedside Lamp', 'bedsideLamp'],
    ['light.a', 'Nachttischlampe', 'bedsideLamp'],
    ['light.a', 'Lampe de chevet', 'bedsideLamp'],
    ['light.a', 'Lampadaire', 'lamp'],
    ['light.a', 'Table Lamp', 'tableLamp'],
    ['light.a', 'Desk Lamp', 'deskLamp'],
    ['light.a', 'Porch Light', 'porchLight'],
    ['light.a', 'Garden Lights', 'porchLight'],
    ['light.a', 'Back Deck', 'stringLights'],
    ['light.a', 'Patio Ceiling', 'stringLights'],
    ['light.a', 'Licht Terrasse', 'stringLights'],
    ['light.a', 'Decke', 'pendant'],
    ['light.a', 'Something', 'lamp'],
    ['switch.a', 'Coffee Machine', 'coffee'],
    ['switch.a', 'Socket', 'wallSwitch'],
    ['scene.a', 'Good Night', 'bedtime'],
    ['scene.a', 'Movie Time', 'movie'],
    ['scene.a', 'Cozy', 'mood'],
    ['script.a', 'Water the Beds', 'button'],
    ['media_player.a', 'Bedroom TV', 'telly'],
    ['media_player.a', 'Sonos', 'speaker'],
    ['camera.a', 'Hall', 'other'],
  ])('%s called “%s”', (id, name, kind) => {
    expect(named(id, name)).toBe(kind);
  });

  test('goes by what kind of cover or reading it is', () => {
    expect(named('cover.a', 'Door', { device_class: 'garage' })).toBe('garage');
    expect(named('cover.a', 'Window', { device_class: 'blind' })).toBe('slats');
    expect(named('sensor.a', 'Hall', { device_class: 'temperature' })).toBe('thermometer');
    expect(named('sensor.a', 'Hall', { device_class: 'humidity' })).toBe('jar');
    expect(named('sensor.a', 'Hall')).toBe('gauge');
  });

  test('hangs a ceiling light over the table only where there is one', () => {
    const ceiling = entity('light.a', 'on');
    expect(thingFor(ceiling, 'Ceiling Lights', 'dining')).toBe('pendant');
    expect(thingFor(ceiling, 'Ceiling Lights', 'living')).toBe('ceilingLight');
  });
});

describe('a drawing that’s chosen', () => {
  test('can be any of them, a film’s being the TV', () => {
    expect(new Set(DRAWINGS.map((d) => d.kind))).toEqual(new Set(KINDS.filter((kind) => kind !== 'movie')));
    expect(new Set(DRAWINGS.map((d) => d.name)).size).toBe(DRAWINGS.length);
  });

  test('is known however it’s written, and one there isn’t is none', () => {
    for (const name of ['string-lights', 'String Lights', 'string_lights']) expect(drawingNamed(name)?.kind).toBe('stringLights');
    for (const name of ['lava-lamp', '', undefined, 3]) expect(drawingNamed(name)).toBeUndefined();
  });

  test('goes by whether the device is on, where that’s all it says', () => {
    const plug = (state: string) => inAnother(thingNow(entity('switch.a', state), state === 'on', null));
    expect(plug('on')).toMatchObject({ air: 'heating', level: 1, blinds: 1, vacuum: 'cleaning' });
    expect(plug('off')).toMatchObject({ air: undefined, level: 0, blinds: 0, vacuum: 'docked', lamp: 0 });
    expect(inAnother(thingNow(entity('light.a', 'on', { brightness: 77 }), true, null)).level).toBeCloseTo(0.3, 1);
    // What it does say is kept.
    expect(inAnother(thingNow(entity('cover.a', 'open', { current_position: 40 }), true, null))).toMatchObject({ level: 0.4, lamp: 0.4 });
  });

  describe('in a tile’s settings', () => {
    afterEach(() => {
      document.body.replaceChildren();
      useCardTheme('luxframe');
    });

    async function editorOf(tile: GridTileConfig) {
      const editor = document.createElement('luxframe-tile-editor') as LuxFrameTileEditor;
      const changed = vi.fn();
      Object.assign(editor, { hass: hassWith(entity('light.hall', 'on', { friendly_name: 'Hall' })).hass, tile });
      editor.addEventListener('change', (e) => changed((e as CustomEvent).detail.tile));
      document.body.append(editor);
      await editor.updateComplete;
      const input = editor.renderRoot.querySelector('luxframe-drawing-input') as LuxFrameDrawingInput | null;
      await input?.updateComplete;
      const options = () => [...(input?.renderRoot.querySelectorAll<HTMLElement>('.option') ?? [])];
      const option = (label: string) => options().find((o) => o.textContent!.trim() === label);
      return { input, options, option, changed };
    }

    test('is offered only in Storybook, and only where one is guessed', async () => {
      expect((await editorOf({ type: 'switch', entity: 'light.hall' })).input).toBeNull();
      useCardTheme('storybook');
      expect((await editorOf({ type: 'switch', entity: 'light.hall' })).input).not.toBeNull();
      expect((await editorOf({ type: 'clock' })).input).toBeNull();
    });

    test('sets it, and Automatic takes it out again', async () => {
      useCardTheme('storybook');
      const before = await editorOf({ type: 'switch', entity: 'light.hall' });
      expect(before.option('Automatic')!.getAttribute('aria-pressed')).toBe('true');
      before.option('String lights')!.click();
      expect(before.changed).toHaveBeenCalledExactlyOnceWith({ type: 'switch', entity: 'light.hall', drawing: 'string-lights' });
      const after = await editorOf({ type: 'switch', entity: 'light.hall', drawing: 'string-lights' });
      expect(after.option('String lights')!.getAttribute('aria-pressed')).toBe('true');
      after.option('Automatic')!.click();
      expect(after.changed).toHaveBeenCalledExactlyOnceWith({ type: 'switch', entity: 'light.hall' });
    });

    test('offers a light’s first, with one that’s set, then all of them', async () => {
      useCardTheme('storybook');
      const { input, options, option } = await editorOf({ type: 'switch', entity: 'light.hall', drawing: 'battery' });
      expect(option('Battery')).toBeDefined();
      expect(option('Curtains')).toBeUndefined();
      input!.renderRoot.querySelector<HTMLElement>('.chip')!.click();
      await input!.updateComplete;
      expect(options()).toHaveLength(DRAWINGS.length + 1);
    });
  });
});

describe('what a drawing shows', () => {
  test('a lamp as bright as it’s shown, in its own color', () => {
    const lamp = entity('light.a', 'on', { brightness: 128, color_mode: 'hs', rgb_color: [255, 0, 0] });
    expect(thingNow(lamp, true, null)).toMatchObject({ on: 1, glow: 'rgb(255 0 0)' });
    expect(thingNow(lamp, true, null).lamp).toBeCloseTo(0.5, 1);
    // Ahead of what Home Assistant says, while it's dragged.
    expect(thingNow(lamp, true, 80).lamp).toBeCloseTo(0.8);
    expect(thingNow(lamp, false, null)).toMatchObject({ on: 0, lamp: 0, glow: undefined });
  });

  test('a fan turns faster the higher it’s set', () => {
    const turn = (percentage: number) => thingNow(entity('fan.a', 'on', { percentage }), true, percentage).fan!;
    expect(turn(100)).toBeLessThan(turn(25));
    expect(thingNow(entity('fan.a', 'off'), false, null).fan).toBe(0);
  });

  test('a cover as far open as it is', () => {
    expect(thingNow(entity('cover.a', 'open', { current_position: 40 }), true, null).level).toBeCloseTo(0.4);
    expect(thingNow(entity('cover.a', 'closed'), false, null).level).toBe(0);
  });

  test('a thermostat heats only while it’s heating', () => {
    expect(thingNow(entity('climate.a', 'heat', { hvac_action: 'heating' }), true, null).air).toBe('heating');
    expect(thingNow(entity('climate.a', 'heat', { hvac_action: 'idle' }), true, null).air).toBeUndefined();
  });
});

describe('the drawings', () => {
  const now = { on: 1, lamp: 1, fan: 1.8, tv: true, speaker: true, vacuum: 'cleaning', asleep: false, active: true, level: 0.6, air: 'heating' } as const;

  function drawnThing(kind: ThingKind, width: number, height: number, dense: number) {
    const stage = stageFor(width, height, dense);
    const at = document.createElement('div');
    render(drawScene(THINGS[kind].scene(now), now, stage), at);
    return { at, stage };
  }

  test('each kind has one of its own, but for a film, which is on the TV', () => {
    const scenes = KINDS.map((kind) => drawnThing(kind, 640, 276, 1).at.innerHTML.replace(/<!--.*?-->/g, ''));
    expect(KINDS.filter((_, i) => scenes.indexOf(scenes[i]) !== i)).toEqual(['movie']);
  });

  test.each([
    [285, 202, 1],
    [187, 160, 1.5],
    [585, 419, 2],
  ])('have straight edges on the screen’s pixels, at %d by %d and %d', (width, height, dense) => {
    for (const kind of KINDS) {
      const { at, stage } = drawnThing(kind, width, height, dense);
      const group = at.querySelector('.pieces')!;
      const grain = stage.grain * Number(/scale\(([\d.e-]+)\)/.exec(group.getAttribute('transform')!)![1]);
      const edges = [...group.querySelectorAll(':scope > rect')].flatMap((rect) => {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((name) => Number(rect.getAttribute(name)));
        return [x * grain, (x + w) * grain, (y - 222) * grain, (y + h - 222) * grain];
      });
      expect(edges.filter((n) => Math.abs(n - Math.round(n)) > 1e-6), kind).toEqual([]);
    }
  });
});

describe('a tile in Storybook', () => {
  beforeEach(() => useCardTheme('storybook'));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
  });

  async function tileOf(stateObj: HassEntity, over: Partial<LuxFrameTile> = {}, into: Element = document.body) {
    const { hass, callService } = hassWith(stateObj);
    const tile = Object.assign(document.createElement('luxframe-tile') as LuxFrameTile, { hass, entity: stateObj.entity_id }, over);
    into.append(tile);
    await tile.updateComplete;
    const find = (what: string) => tile.renderRoot.querySelector<HTMLElement>(what);
    const card = find('.story');
    if (card) card.setPointerCapture = () => {};
    return { tile, callService, card, find };
  }

  test('is drawn, with a button that turns yellow at once', async () => {
    const { tile, callService, card, find } = await tileOf(entity('light.lamp', 'off'));
    expect(card!.querySelector('.scene')).not.toBeNull();
    expect(find('.work')!.getAttribute('aria-pressed')).toBe('false');
    finger(find('.work')!, 'down');
    finger(find('.work')!, 'up');
    await tile.updateComplete;
    expect(callService).toHaveBeenCalledExactlyOnceWith('homeassistant', 'toggle', { entity_id: 'light.lamp' });
    expect(find('.work')!.getAttribute('aria-pressed')).toBe('true');
  });

  test('has the drawing chosen for it', async () => {
    const wire = async (tile: GridTileConfig) => {
      const box = document.createElement('div');
      document.body.append(box);
      render(renderTile(hassWith(entity('light.lamp', 'on')).hass, tile, 's'), box);
      const drawn = box.querySelector('luxframe-tile') as LuxFrameTile;
      await drawn.updateComplete;
      return !!drawn.renderRoot.querySelector('.wire');
    };
    expect(await wire({ type: 'switch', entity: 'light.lamp' })).toBe(false);
    expect(await wire({ type: 'switch', entity: 'light.lamp', drawing: 'string-lights' })).toBe(true);
    expect(await wire({ entity: 'light.lamp', drawing: 'string-lights' })).toBe(true);
  });

  test('opens the light’s controls from anywhere else', async () => {
    const { tile, callService, card } = await tileOf(entity('light.lamp', 'off'));
    const opened = vi.fn((e: Event) => e.preventDefault());
    for (const name of ['luxframe-open-detail', 'luxframe-open-popover', 'hass-more-info']) tile.addEventListener(name, opened);
    finger(card!, 'down');
    finger(card!, 'up');
    await tile.updateComplete;
    expect(callService).not.toHaveBeenCalled();
    expect(opened).toHaveBeenCalled();
  });

  test('has no button where there’s nothing to press', async () => {
    const { find } = await tileOf(entity('sensor.hall', '21.4', { device_class: 'temperature', unit_of_measurement: '°C' }));
    expect(find('.work')).toBeNull();
    expect(find('.story-big')!.textContent).toContain('21');
  });

  test.each(['luxframe-detail', 'luxframe-popover', 'luxframe-quick-panel'])('stays glass in a %s', async (popup) => {
    const box = document.createElement(popup);
    // Its own shadow root, or one of ours if the test doesn't define it.
    (box.shadowRoot ?? box.attachShadow({ mode: 'open' })).append(document.createElement('div'));
    document.body.append(box);
    const { card, find } = await tileOf(entity('light.lamp', 'on'), {}, box.shadowRoot!.querySelector('div')!);
    expect(card).toBeNull();
    expect(find('.tile')).not.toBeNull();
  });
});

describe.each(['luxframe', 'storybook', 'nothing'] as const)('every other kind, in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
  });

  const states = [
    entity('weather.home', 'sunny', { temperature: 18, humidity: 60 }),
    entity('sun.sun', 'above_horizon', { next_setting: '2030-01-01T18:00:00Z', next_rising: '2030-01-02T06:00:00Z' }),
    entity('climate.a', 'heat', { temperature: 21, current_temperature: 20, hvac_modes: ['off', 'heat'] }),
    entity('timer.a', 'idle', { duration: '0:05:00' }),
    entity('script.a', 'off'),
    entity('sensor.a', '21', { unit_of_measurement: '°C', device_class: 'temperature' }),
    entity('alarm_control_panel.a', 'disarmed'),
    entity('person.a', 'home'),
    entity('vacuum.a', 'docked', { battery_level: 80 }),
    entity('input_number.a', '45', { min: 0, max: 100, step: 1 }),
    entity('input_select.a', 'Home', { options: ['Home', 'Away'] }),
    entity('sensor.solar_power', '900', { unit_of_measurement: 'W', device_class: 'power' }),
    entity('light.a', 'on'),
    entity('light.b', 'off'),
    entity('lock.a', 'locked'),
  ];

  async function widget(config: Record<string, unknown>, hass: HomeAssistant, size: string) {
    const tile = document.createElement(`luxframe-${config.type}-tile`) as HTMLElement & { updateComplete: Promise<unknown>; renderRoot: ShadowRoot };
    Object.assign(tile, { hass, size, config: config as unknown as GridTileConfig });
    document.body.append(tile);
    await tile.updateComplete;
    return tile;
  }

  test.each([
    { type: 'weather' },
    { type: 'sun' },
    { type: 'clock' },
    { type: 'analog-clock' },
    { type: 'thermostat', entity: 'climate.a' },
    { type: 'timer', entity: 'timer.a' },
    { type: 'button', entity: 'script.a' },
    { type: 'sensor', entity: 'sensor.a' },
    { type: 'alarm', entity: 'alarm_control_panel.a' },
    { type: 'people' },
    { type: 'vacuum', entity: 'vacuum.a' },
    { type: 'number', entity: 'input_number.a' },
    { type: 'select', entity: 'input_select.a' },
    { type: 'energy', solar: 'sensor.solar_power' },
    { type: 'lights', lights: ['light.a', 'light.b'] },
    { type: 'live-weather' },
    { type: 'lock', entity: 'lock.a' },
    { type: 'calendar' },
    { type: 'calendar', view: 'week' },
  ])('$type is a drawing only in Storybook, and in dots only in Nothing, at every size', async (config) => {
    for (const size of ['s', 'w', 'm', 'l']) {
      const tile = await widget(config, hassWith(...states).hass, size);
      expect(!!tile.renderRoot.querySelector('.story .scene'), size).toBe(theme === 'storybook');
      expect(!!tile.renderRoot.querySelector('.nt :is(.dots, .nt-face)'), size).toBe(theme === 'nothing');
    }
  });

  test.each([
    { type: 'weather' },
    { type: 'timer', entity: 'timer.gone' },
    { type: 'vacuum', entity: 'vacuum.gone' },
    { type: 'number', entity: 'input_number.gone' },
  ])('$type says so when it isn’t there', async (config) => {
    const tile = await widget(config, hassWith().hass, 's');
    expect(tile.renderRoot.textContent!.trim()).not.toBe('');
  });

  test('a thermostat’s arrows set it', async () => {
    vi.useFakeTimers();
    const { hass, callService } = hassWith(...states);
    const tile = await widget({ type: 'thermostat', entity: 'climate.a' }, hass, 's');
    const buttons = [...tile.renderRoot.querySelectorAll('button')];
    buttons.at(-1)!.click();
    await vi.advanceTimersByTimeAsync(3000);
    vi.useRealTimers();
    expect(callService).toHaveBeenCalledOnce();
    expect(callService.mock.calls[0].slice(0, 2)).toEqual(['climate', 'set_temperature']);
    expect(callService.mock.calls[0][2]!.temperature).toBeGreaterThan(21);
  });
});
