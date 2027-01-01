import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import { forgetRuns } from '../src/laundry';
import '../src/now-playing';
import { figure, lettering } from '../src/nothing/dots';
import { power } from '../src/nothing/flow';
import { across, lettered, spell, spells } from '../src/nothing/font';
import { arc, bar, cells, dial, face, matrix, pips, ring, scale, slats, steps } from '../src/nothing/gauges';
import { GLYPHS, skyOf } from '../src/nothing/glyphs';
import '../src/skeleton';
import '../src/tile';
import type { LuxFrameTile } from '../src/tile';
import '../src/tiles/calendar';
import '../src/tiles/clocks';
import '../src/tiles/home';
import '../src/tiles/laundry';
import '../src/tiles/media';
import '../src/tiles/santa';
import '../src/tiles/thermostat';
import '../src/tiles/weather';
import '../src/tiles/widgets';
import type { HassEntity, HomeAssistant } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const drawn = (what: unknown) => {
  const at = document.createElement('div');
  render(what, at);
  return at;
};

/** How many dots, or ticks, a path draws; none if it isn't there. */
const count = (at: ParentNode, path: string) => (at.querySelector(path)?.getAttribute('d') ?? '').split('M').length - 1;
/** Where each of them is. */
const places = (at: ParentNode, path: string) => [...at.querySelector(path)!.getAttribute('d')!.matchAll(/M(\S+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
/** Which of a row of cells or slats are on, as 1 and 0. */
const lights = (at: ParentNode, on = 'on') => [...at.querySelectorAll('i')].map((i) => (i.classList.contains(on) ? 1 : 0)).join('');

describe('the dot type', () => {
  test('has capitals for what’s written in small letters or with accents', () => {
    expect(spell('Küche  à l’étage')).toBe("KUCHE A L'ETAGE");
    for (const text of ['Küchenlicht', 'Straße', 'Cœur', '21.5°', '−4%', '12:30', 'A & B (2)', '“Hi”, ¿qué?']) expect(spells(text), text).toBe(true);
    for (const text of ['电灯', 'Свет', '💡 Lamp']) expect(spells(text), text).toBe(false);
  });

  test('has a space of one dot between its letters', () => {
    expect(across(spell('I'))).toBe(5);
    expect(across(spell('II'))).toBe(11);
    expect(across('')).toBe(0);
  });

  test('draws the letters that stand out by themselves', () => {
    const [plain, marked] = lettered('1:2', ':');
    const dots = (path: string) => path.split('M').length - 1;
    expect(dots(marked)).toBe(dots(lettered(':')[0]));
    expect(dots(plain)).toBe(dots(lettered('12')[0]));
  });

  test('every pictogram’s rows are as long as each other', () => {
    const pictures = [...Object.values(GLYPHS), ...['sunny', 'clear-night', 'partlycloudy', 'rainy', 'snowy', 'fog', 'lightning', 'windy', 'no-such-weather', undefined].map(skyOf)];
    for (const picture of pictures) {
      const rows = picture.split(' ');
      expect(rows.length, picture).toBeGreaterThanOrEqual(7);
      expect(new Set(rows.map((row) => row.length)).size, picture).toBe(1);
      expect(picture).toMatch(/^[01 ]+$/);
    }
  });
});

describe('a name in dots', () => {
  const how = { cell: 2, dense: 1 };

  test('is read out as it was written', () => {
    const at = drawn(lettering('Küche', { ...how, width: 300 }).words);
    expect(at.querySelector('.said')!.textContent).toBe('Küche');
    expect(at.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  test('gets smaller, then goes on to another line, to fit', () => {
    const lines = (width: number, most: number) => [...drawn(lettering('Floor Lamp', { ...how, width, lines: most }).words).querySelectorAll('svg')];
    const across = (svg: Element) => Number(svg.getAttribute('width'));
    const [whole] = lines(300, 2);
    expect(lines(300, 2)).toHaveLength(1);
    const [smaller] = lines(across(whole) - 2, 1);
    expect(across(smaller)).toBeLessThan(across(whole));
    expect(lines(70, 2)).toHaveLength(2);
    for (const width of [300, 110, 90, 70]) for (const svg of lines(width, 2)) expect(across(svg)).toBeLessThanOrEqual(width);
  });

  test('is in plain type where it can’t be spelled, or there isn’t the room', () => {
    for (const [text, width] of [['电灯', 300], ['Wohnzimmerdeckenleuchte', 60]] as const) {
      const at = drawn(lettering(text, { ...how, width, lines: 2 }).words);
      expect(at.querySelector('svg')).toBeNull();
      expect(at.querySelector('.plain')!.textContent).toBe(text);
    }
  });

  test('a reading fits its box, its unit in small letters after it', () => {
    const at = drawn(figure('1234.5', 160, 49, 1, { unit: 'kWh' }));
    const svg = at.querySelector('svg')!;
    expect(Number(svg.getAttribute('width'))).toBeLessThan(160);
    expect(Number(svg.getAttribute('height'))).toBeLessThanOrEqual(49);
    expect(at.querySelector('.said')!.textContent).toBe('1234.5 kWh');
    expect(at.querySelector('.unit')!.textContent).toBe('kWh');
  });
});

describe('a level', () => {
  test('on a bar is as high as it is, and no higher than the bar', () => {
    const high = (level: number) => drawn(bar(level, true)).querySelector<HTMLElement>('.bar-fill')!.style.height;
    expect([-5, 0, 42, 130].map(high)).toEqual(['0%', '0%', '42%', '100%']);
  });

  test('in steps goes from the bottom up', () => {
    expect([0, 25, 50, 100, 140].map((level) => lights(drawn(steps(level, 4, true))))).toEqual(['0000', '0001', '0011', '1111', '1111']);
  });

  test('on slats comes down from the top, and on curtains in from both sides', () => {
    expect([100, 50, 0].map((open) => lights(drawn(slats(open, false))))).toEqual(['000000000', '111110000', '111111111']);
    expect([100, 83, 67, 50, 33, 17, 0].map((open) => lights(drawn(slats(open, true))))).toEqual(['000000', '100000', '100001', '110001', '110011', '111011', '111111']);
  });

  test('in cells has one lit for as little as there is, and none for nothing', () => {
    expect([0, 0.01, 0.5, 1, 2].map((share) => lights(drawn(cells(share, 4))))).toEqual(['0000', '1000', '1100', '1111', '1111']);
  });

  test('of a few choices is the one that’s chosen, if it’s one of them', () => {
    expect([0, 2, -1].map((chosen) => lights(drawn(pips(3, chosen))))).toEqual(['100', '001', '000']);
  });

  test('round a ring is lit clockwise from the top, with something running only while it’s going', () => {
    for (const [share, lit] of [[-1, 0], [0, 0], [0.25, 12], [1, 48], [3, 48]]) {
      const at = drawn(ring(share));
      expect([count(at, '.lit'), count(at, '.unlit')], String(share)).toEqual([lit, 48 - lit]);
      expect(at.querySelector('.runner')).toBeNull();
    }
    const quarter = places(drawn(ring(0.25)), '.lit');
    expect(quarter[0]).toEqual([50, 3]);
    for (const [x, y] of quarter) expect([x >= 50, y <= 50]).toEqual([true, true]);
    expect(count(drawn(ring(0, { going: true })), '.runner')).toBe(3);
  });

  test('on a dial has a tick for each as far as it’s set, and one for how it is', () => {
    const ticks = (...how: Parameters<typeof dial>) => {
      const at = drawn(dial(...how));
      return [count(at, '.lit'), count(at, '.unlit'), count(at, '.now')];
    };
    expect(ticks([0, 0.5], 0.4, 41)).toEqual([21, 20, 1]);
    expect(ticks([0.25, 0.75], undefined, 41)).toEqual([21, 20, 0]);
    expect(ticks(undefined, 0, 41)).toEqual([0, 41, 1]);
    // Open at the bottom: its ends are level, one either side.
    const [first, last] = [places(drawn(dial([0, 0], undefined)), '.lit')[0], places(drawn(dial([1, 1], undefined)), '.lit')[0]];
    expect(first[1]).toBeCloseTo(last[1]);
    expect(first[0] + last[0]).toBeCloseTo(100);
    expect(first[0]).toBeLessThan(50);
  });

  test('on a dial laid flat is the same', () => {
    const at = drawn(scale([0, 0.5], 0.8, 11));
    expect([lights(at), lights(at, 'now')]).toEqual(['11111100000', '00000000100']);
    const off = drawn(scale(undefined, undefined, 5));
    expect([lights(off), lights(off, 'now')]).toEqual(['00000', '00000']);
  });

  test('over time is a column each, the last in red, and an empty one where there’s nothing', () => {
    const at = drawn(matrix([0, 1, undefined, 0.5], 400, 90, 9));
    // Ten rows: one for the least, all for the most.
    expect([count(at, '.lit'), count(at, '.hot'), count(at, '.unlit')]).toEqual([11, 6, 23]);
    expect(places(at, '.hot').every(([x]) => x === 35)).toBe(true);
    expect(at.querySelector('svg')!.getAttribute('width')).toBe('36');
    expect(drawn(matrix([1], 9, 5, 9)).querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 10 30');
  });
});

describe('the sun’s way over', () => {
  test('is lit as far as it’s come, with the sun at the end of that', () => {
    const at = drawn(arc(0.5, 200, 100));
    expect(count(at, '.lit')).toBe(count(at, '.unlit'));
    expect(places(at, '.sun')).toEqual([[100, 8]]);
    expect(places(drawn(arc(0, 200, 100)), '.sun')[0][0]).toBeLessThan(places(drawn(arc(1, 200, 100)), '.sun')[0][0]);
  });

  test('has no sun on it at night', () => {
    const at = drawn(arc(undefined, 200, 100));
    expect(at.querySelector('.sun')).toBeNull();
    expect(count(at, '.lit')).toBe(0);
  });
});

test('a clock’s hands point to the time, and its second hand goes only while it’s seen', () => {
  // A quarter to three, or as good as.
  const at = drawn(face(3, 45, 20));
  const [short, long] = [places(at, '.short').at(-1)!, places(at, '.long').at(-1)!];
  expect([short[0] > 50, short[1]]).toEqual([true, 50]);
  expect([long[0] < 50, long[1]]).toEqual([true, 50]);
  expect(50 - long[0]).toBeGreaterThan(short[0] - 50);
  expect([count(at, '.hours'), count(at, '.minutes')]).toEqual([12, 48]);
  expect(at.querySelector('.second.going')!.getAttribute('style')).toContain('-20s');
  expect(drawn(face(3, 45, undefined)).querySelector('.going')).toBeNull();
});

test('power is a number for the dots, and a unit beside it', () => {
  expect([450, 1234, -2000, undefined].map(power)).toEqual([{ big: '450', unit: 'W' }, { big: '1.2', unit: 'kW' }, { big: '2', unit: 'kW' }, { big: '–', unit: undefined }]);
});

describe('a tile in Nothing', () => {
  beforeEach(() => useCardTheme('nothing'));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function tileOf(stateObj: HassEntity, into: Element = document.body) {
    const { hass, callService } = hassWith(stateObj);
    const tile = Object.assign(document.createElement('luxframe-tile') as LuxFrameTile, { hass, entity: stateObj.entity_id });
    into.append(tile);
    await tile.updateComplete;
    const find = (what: string) => tile.renderRoot.querySelector<HTMLElement>(what);
    const card = find('.nt');
    if (card) card.setPointerCapture = () => {};
    return { tile, callService, card, find };
  }

  /** One of the other kinds, made as large as it's said to be. */
  async function widget(tag: string, hass: HomeAssistant, over: Record<string, unknown> = {}, box: [number, number, number] = [285, 202, 1]) {
    const tile = document.createElement(tag) as HTMLElement & { updateComplete: Promise<unknown>; requestUpdate(): void; renderRoot: ShadowRoot };
    Object.assign(tile, { hass, ...over });
    document.body.append(tile);
    await tile.updateComplete;
    const { _dots } = tile as unknown as { _dots?: { box: unknown } };
    if (_dots) _dots.box = box;
    tile.requestUpdate();
    await tile.updateComplete;
    return tile;
  }

  test('has its name in dots, and a badge that turns it on, and the card red, at once', async () => {
    const { tile, callService, find } = await tileOf(entity('light.lamp', 'off', { friendly_name: 'Lamp' }));
    expect(find('.nt-name .said')!.textContent).toBe('Lamp');
    expect(find('.nt')!.classList).not.toContain('red');
    finger(find('.nt-badge')!, 'down');
    finger(find('.nt-badge')!, 'up');
    await tile.updateComplete;
    expect(callService).toHaveBeenCalledExactlyOnceWith('homeassistant', 'toggle', { entity_id: 'light.lamp' });
    expect(find('.nt-badge')!.getAttribute('aria-pressed')).toBe('true');
    expect(find('.nt')!.classList).toContain('red');
  });

  describe('the ring round what a keyboard’s on', () => {
    /** The accent it gives itself and what's on it, if it isn't to have the frame's. */
    const accentOf = (card: Element) => getComputedStyle(card).getPropertyValue('--lf-accent');

    test('is red, whatever the accent, and white where the card is', async () => {
      for (const [state, color] of [['off', '#e01f26'], ['on', '#fff']]) {
        const { card } = await tileOf(entity('switch.a', state));
        expect(card!.classList.contains('red')).toBe(state === 'on');
        expect(accentOf(card!), state).toBe(color);
      }
    });

    test('is red on Santa’s too, which isn’t a card of dots', async () => {
      vi.stubGlobal('fetch', () => new Promise(() => {}));
      const santa = await widget('luxframe-santa-tile', hassWith().hass, { size: 's', config: { type: 'santa' } });
      const card = santa.renderRoot.querySelector('.tile')!;
      expect(accentOf(card)).toBe('#e01f26');
      useCardTheme('luxframe');
      await santa.updateComplete;
      expect(accentOf(card)).toBe('');
    });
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

  test('isn’t red for what’s always something, and has nothing to press where there’s nothing to do', async () => {
    const { find } = await tileOf(entity('sensor.hall', '21.4', { device_class: 'temperature', unit_of_measurement: '°C' }));
    expect(find('button')).toBeNull();
    expect(find('.figure')!.textContent).toContain('21');
    expect(find('.nt')!.classList).not.toContain('red');
    expect((await tileOf(entity('person.a', 'home'))).find('.nt')!.classList).not.toContain('red');
  });

  test.each(['luxframe-detail', 'luxframe-popover', 'luxframe-quick-panel'])('stays glass in a %s', async (popup) => {
    const box = document.createElement(popup);
    (box.shadowRoot ?? box.attachShadow({ mode: 'open' })).append(document.createElement('div'));
    document.body.append(box);
    const { card, find } = await tileOf(entity('light.lamp', 'on'), box.shadowRoot!.querySelector('div')!);
    expect(card).toBeNull();
    expect(find('.tile')).not.toBeNull();
  });

  describe('an alarm', () => {
    const MODES = 1 | 2;
    const alarm = (state: string, attributes: Record<string, unknown> = {}, box?: [number, number, number]) => {
      const { hass, callService } = hassWith(entity('alarm_control_panel.a', state, { supported_features: MODES, ...attributes }));
      return widget('luxframe-alarm-tile', hass, { config: { type: 'alarm', entity: 'alarm_control_panel.a' } }, box ?? [585, 419, 1]).then((tile) => {
        const opened = vi.fn((e: Event) => e.preventDefault());
        for (const name of ['luxframe-open-detail', 'luxframe-open-popover', 'hass-more-info']) tile.addEventListener(name, opened);
        return { tile, callService, opened, pills: [...tile.renderRoot.querySelectorAll<HTMLButtonElement>('.pills button')] };
      });
    };

    test('is armed from the card where there’s room', async () => {
      const { callService, opened, pills } = await alarm('disarmed');
      expect(pills.map((p) => p.textContent)).toHaveLength(2);
      pills[0].click();
      expect(callService.mock.calls[0]).toEqual(['alarm_control_panel', 'alarm_arm_home', { entity_id: 'alarm_control_panel.a' }]);
      expect(opened).not.toHaveBeenCalled();
      expect((await alarm('disarmed', {}, [285, 202, 1])).pills).toHaveLength(0);
    });

    test('says how it is however little room there is', async () => {
      for (const box of [[585, 419, 1], [285, 419, 1], [366, 314, 1], [270, 262, 1], [178, 150, 1], [285, 104, 1]] as Array<[number, number, number]>) {
        const { tile } = await alarm('disarmed', {}, box);
        expect(tile.renderRoot.querySelector('.nt')!.textContent, box.join()).toContain('Disarmed');
      }
    });

    test.each<[string, [number, number, number], boolean, string]>([
      ['one row on a wide card', [585, 419, 1], false, '44px'],
      ['two on one that’s less so', [366, 314, 1], true, '96px'],
      ['three on a narrow one', [285, 419, 1], true, '148px'],
    ])('its ways of being armed have %s', async (_, box, wraps, high) => {
      const { tile } = await alarm('disarmed', {}, box);
      expect(tile.renderRoot.querySelector('.pills')!.classList.contains('wrap')).toBe(wraps);
      expect(tile.renderRoot.querySelector<HTMLElement>('.nt-under')!.style.getPropertyValue('--under')).toBe(high);
      // Just the one, to disarm it.
      const armed = (await alarm('armed_away', {}, box)).tile;
      expect(armed.renderRoot.querySelector<HTMLElement>('.nt-under')!.style.getPropertyValue('--under')).toBe('44px');
    });

    test('is red all over only when it’s gone off', async () => {
      for (const state of ['disarmed', 'armed_away', 'pending', 'triggered']) {
        const { tile } = await alarm(state);
        expect(tile.renderRoot.querySelector('.nt')!.classList.contains('red'), state).toBe(state === 'triggered');
        expect(!!tile.renderRoot.querySelector('.nt-lamp.on'), state).toBe(state !== 'disarmed');
      }
    });

    test('asks for its code where it’s typed, rather than going without', async () => {
      const { callService, opened, pills } = await alarm('armed_home', { code_format: 'number' });
      expect(pills.map((p) => p.textContent)).toEqual(['Disarm']);
      pills[0].click();
      expect(callService).not.toHaveBeenCalled();
      expect(opened).toHaveBeenCalled();
    });
  });

  describe('a thermostat', () => {
    const MODES = ['off', 'heat', 'cool', 'dry'];
    const thermostat = async (state: string, attributes: Record<string, unknown> = {}, box: [number, number, number] = [585, 419, 1]) => {
      const { hass, callService } = hassWith(entity('climate.a', state, { temperature: 21, current_temperature: 14, min_temp: 7, max_temp: 35, hvac_modes: MODES, ...attributes }));
      const tile = await widget('luxframe-thermostat-tile', hass, { size: 'm', config: { type: 'thermostat', entity: 'climate.a' } }, box);
      return { at: tile.renderRoot, callService, pills: [...tile.renderRoot.querySelectorAll<HTMLButtonElement>('.pills button')] };
    };

    test('is a dial lit as far as it’s set, and not at all when it’s off', async () => {
      const { at } = await thermostat('heat');
      // Halfway from 7 to 35.
      expect([count(at, '.ticks .lit'), count(at, '.ticks .unlit'), count(at, '.ticks .now')]).toEqual([31, 30, 1]);
      expect(at.querySelector('.within .figure')!.textContent).toContain('21°');
      expect(count((await thermostat('off')).at, '.ticks .lit')).toBe(0);
      expect(count((await thermostat('unavailable')).at, '.ticks .lit')).toBe(0);
    });

    test('with two targets is lit from one to the other, and has no keys for them', async () => {
      const { at } = await thermostat('heat_cool', { temperature: undefined, target_temp_low: 14, target_temp_high: 28 });
      expect(count(at, '.ticks .lit')).toBe(31);
      expect(at.querySelector('[aria-label="Raise"]')).toBeNull();
    });

    test('is red while it heats, blue while it cools, and neither while it rests', async () => {
      const color = async (...how: Parameters<typeof thermostat>) => (await thermostat(...how)).at.querySelector<HTMLElement>('.nt-climate')!.style.getPropertyValue('--mode');
      expect(await color('heat')).toBe('var(--red)');
      expect(await color('auto', { hvac_action: 'heating' })).toBe('var(--red)');
      expect(await color('auto', { hvac_action: 'cooling' })).toBe('#4da3ff');
      expect(await color('heat', { hvac_action: 'idle' })).toBe('var(--fg)');
    });

    test('has its modes on a card with room for them, each one setting it', async () => {
      const { callService, pills } = await thermostat('heat');
      expect(pills.map((p) => [p.getAttribute('aria-label'), p.getAttribute('aria-pressed')])).toEqual([['Off', 'false'], ['Heat', 'true'], ['Cool', 'false'], ['Dry', 'false']]);
      pills[2].click();
      expect(callService).toHaveBeenCalledExactlyOnceWith('climate', 'set_hvac_mode', { entity_id: 'climate.a', hvac_mode: 'cool' });
      expect((await thermostat('heat', {}, [285, 202, 1])).pills).toHaveLength(0);
      expect((await thermostat('unavailable')).pills).toHaveLength(0);
    });

    test.each<[string, [number, number, number], string, string]>([
      ['beside its dial on a wide card', [585, 419, 1], '.ticks', '.nt-works'],
      ['in the opening of it on a high one', [285, 419, 1], '.ticks', '.nt-opening'],
      ['down the side of a small one, with its scale laid flat', [285, 202, 1], '.scale', '.nt-updown'],
      ['in a row with the rest on a low one', [285, 104, 1], '.figure', '.low .nt-works'],
    ])('has its keys %s', async (_, box, shows, where) => {
      const { at } = await thermostat('heat', {}, box);
      expect(at.querySelector(shows)).not.toBeNull();
      expect(!!at.querySelector('.ticks')).toBe(shows === '.ticks');
      expect([...at.querySelectorAll(`${where} .work`)].map((key) => key.getAttribute('aria-label'))).toEqual(['Lower', 'Raise']);
      expect(at.querySelectorAll('[aria-label="Raise"]')).toHaveLength(1);
    });
  });

  describe('power now', () => {
    const watts = (id: string, state: number) => entity(`sensor.${id}_power`, String(state), { unit_of_measurement: 'W', device_class: 'power' });
    const energy = async (of: Record<string, number>, box: [number, number, number] = [585, 419, 1]) =>
      (await widget('luxframe-energy-tile', hassWith(...Object.entries(of).map(([id, w]) => watts(id, w))).hass, { size: 'm', config: { type: 'energy' } }, box)).renderRoot;

    test('runs between where it comes from and the home, the way it goes', async () => {
      const at = await energy({ solar: 900, grid: 300, battery: -200, home: 1000 });
      expect([...at.querySelectorAll('.source .what span')].map((s) => s.textContent)).toEqual(['Solar', 'Grid', 'Battery']);
      const wires = [...at.querySelectorAll<SVGElement>('.wire')];
      expect(wires.map((w) => [w.classList.contains('moving'), w.classList.contains('back')])).toEqual([[true, false], [true, false], [true, true]]);
      // More of it goes faster.
      const pace = (w: SVGElement) => parseFloat(/--pace: ([\d.]+)s/.exec(w.getAttribute('style')!)![1]);
      expect(pace(wires[0])).toBeLessThan(pace(wires[1]));
      expect(pace(wires[1])).toBeLessThan(pace(wires[2]));
    });

    test('has as much of the home’s ring lit as it does without the grid', async () => {
      const own = async (of: Record<string, number>) => count(await energy(of), '.home .ring .lit');
      expect(await own({ solar: 700, grid: 300, home: 1000 })).toBe(31);
      expect(await own({ solar: 0, grid: 1000, home: 1000 })).toBe(0);
      expect(await own({ solar: 1500, grid: -500, home: 1000 })).toBe(44);
      expect(await own({ solar: 0, grid: 0, home: 0 })).toBe(0);
    });

    test('sent to the grid says so, and what isn’t flowing keeps still', async () => {
      const at = await energy({ solar: 0, grid: -500 });
      expect([...at.querySelectorAll('.source .what span')].map((s) => s.textContent)).toEqual(['Solar', 'Export']);
      const [solar, grid] = at.querySelectorAll('.wire');
      expect(solar.classList.contains('moving')).toBe(false);
      expect(solar.hasAttribute('style')).toBe(false);
      expect([...grid.classList]).toEqual(['wire', 'moving', 'back']);
    });

    test('of the home alone has nothing running to it', async () => {
      const at = await energy({ home: 640 });
      expect(at.querySelectorAll('.wire, .source')).toHaveLength(0);
      expect(at.querySelector('.home .said')!.textContent).toBe('640');
    });

    test('fits inside its card, each source clear of the next', async () => {
      for (const box of [[585, 419, 1], [285, 419, 1], [270, 262, 1]] as Array<[number, number, number]>) {
        const at = await energy({ solar: 900, grid: 300, battery: 200 }, box);
        const px = (el: HTMLElement) => ['top', 'width', 'height'].map((k) => parseFloat(el.style.getPropertyValue(k)));
        let under = 0;
        for (const [top, width, height] of [...at.querySelectorAll<HTMLElement>('.source')].map(px)) {
          expect(top, box.join()).toBeGreaterThanOrEqual(under);
          expect(width, box.join()).toBeLessThan(box[0] / 2);
          under = top + height;
        }
        expect(under, box.join()).toBeLessThanOrEqual(box[1]);
      }
    });

    test('is the home’s on a smaller card, with the rest beside it if it’s wide', async () => {
      const small = await energy({ solar: 900, grid: 300 }, [285, 202, 1]);
      expect(small.querySelector('.figure .said')!.textContent).toBe('1.2 kW');
      expect(small.querySelector('.nt-flow, .nt-parts')).toBeNull();
      const wide = await energy({ solar: 900, grid: 300 }, [585, 202, 1]);
      expect([...wide.querySelectorAll('.nt-parts span')].map((s) => s.textContent)).toEqual(['Solar 900 W', 'Grid 300 W']);
    });
  });

  describe('a clock', () => {
    beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 5, 1, 15, 45, 20) }));
    const clock = async (tag: string, box: [number, number, number]) => (await widget(tag, hassWith().hass, { size: 'm' }, box)).renderRoot;

    test('has its hours over its minutes on a card higher than it’s wide', async () => {
      const figures = async (...box: [number, number, number]) => [...(await clock('luxframe-clock-tile', box)).querySelectorAll('.nt-time .said')].map((s) => s.textContent);
      const [whole] = await figures(585, 419, 1);
      expect(whole).toMatch(/^\d+:45$/);
      expect(await figures(285, 419, 1)).toEqual(whole!.split(':'));
      expect(await figures(285, 104, 1)).toEqual([whole]);
    });

    test('with hands has them at the time', async () => {
      const at = await clock('luxframe-analog-clock-tile', [285, 202, 1]);
      const [x, y] = places(at, '.long').at(-1)!;
      // Twenty seconds past a quarter to.
      expect(x).toBeLessThan(15);
      expect(y).toBeLessThan(50);
      expect(at.querySelector('.second.going')!.getAttribute('style')).toContain('-20s');
    });
  });

  describe('the laundry', () => {
    beforeEach(() => {
      forgetRuns();
      localStorage.clear();
    });
    const laundry = async (entities: HassEntity[], box: [number, number, number] = [585, 419, 1]) =>
      (await widget('luxframe-laundry-tile', hassWith(...entities).hass, { size: 'm', config: { type: 'laundry' } }, box)).renderRoot;
    const washer = (state: string, minutes?: number) => [entity('sensor.washer_status', state), ...(minutes ? [entity('sensor.washer_time_left', String(minutes), { unit_of_measurement: 'min' })] : [])];
    const done = [entity('sensor.dryer_status', 'off'), entity('input_boolean.dryer_done', 'on')];

    test('has the minutes left in its drum, and as much of an hour lit round it', async () => {
      const at = await laundry(washer('rinsing', 30));
      expect(at.querySelector('.within .said')!.textContent).toBe('30');
      expect([count(at, '.ring .lit'), count(at, '.ring .unlit')]).toEqual([30, 30]);
      expect(at.querySelector('.runner')).toBeNull();
    });

    test('goes round where nothing says how long it has', async () => {
      const at = await laundry(washer('running'));
      expect(at.querySelector('.ring.going .runner')).not.toBeNull();
      expect(count(at, '.ring .lit')).toBe(0);
    });

    test('is a whole ring with a check in it once it’s done', async () => {
      const at = await laundry(done);
      expect(at.querySelector('.load.done .nt-done .dots')).not.toBeNull();
      expect(count(at, '.ring .unlit')).toBe(0);
      expect(at.querySelector('.ring.resting')).toBeNull();
    });

    test('warns of what’s gone wrong, and rests while it’s paused or off', async () => {
      expect((await laundry(washer('failure'))).querySelector('.load.error .within .hot')).not.toBeNull();
      for (const state of ['pause', 'off']) {
        const at = await laundry(washer(state));
        expect(at.querySelector('.ring.resting'), state).not.toBeNull();
        expect(at.querySelector('.within .hot, .nt-done, .runner'), state).toBeNull();
      }
    });

    test('has one machine over the other on a card higher than it’s wide, if there are two', async () => {
      const stacked = async (entities: HassEntity[], box: [number, number, number]) => (await laundry(entities, box)).querySelector('.nt-laundry')!.classList.contains('stacked');
      const both = [...washer('rinsing', 30), ...done];
      expect(await stacked(both, [285, 419, 1])).toBe(true);
      expect(await stacked(both, [585, 419, 1])).toBe(false);
      expect(await stacked(done, [285, 419, 1])).toBe(false);
    });

    test('keeps its drums inside the card, and says less the less room there is', async () => {
      const says = [] as number[];
      for (const box of [[585, 419, 1], [285, 202, 1], [285, 104, 1]] as Array<[number, number, number]>) {
        const at = await laundry([...washer('rinsing', 30), ...done], box);
        const drums = [...at.querySelectorAll<HTMLElement>('.nt-dial')].map((d) => parseFloat(d.style.width));
        expect(drums).toHaveLength(2);
        for (const across of drums) {
          expect(across, box.join()).toBeGreaterThan(24);
          expect(across, box.join()).toBeLessThan(Math.min(box[0] / 2, box[1]));
        }
        says.push(at.querySelectorAll('.nt-says').length);
      }
      expect(says[0]).toBeGreaterThan(says[1]);
      expect(says[1]).toBeGreaterThan(says[2]);
    });
  });

  describe('the sun', () => {
    const sun = async (state: string, box: [number, number, number] = [285, 419, 1]) => {
      const in_ = (hours: number) => new Date(Date.now() + hours * 3600_000).toISOString();
      const up = state === 'above_horizon';
      const { hass } = hassWith(entity('sun.sun', state, { next_setting: in_(up ? 6 : 18), next_rising: in_(up ? 18 : 6) }));
      return (await widget('luxframe-sun-tile', hass, { size: 'm', config: { type: 'sun' } }, box)).renderRoot;
    };

    test('is on its way over by day, and isn’t there at night', async () => {
      const day = await sun('above_horizon');
      expect(day.querySelector('.nt-name .said')!.textContent).toBe('Sunset');
      // It rose six hours ago, with six to go.
      expect(count(day, '.sky-arc .lit')).toBe(count(day, '.sky-arc .unlit'));
      expect(day.querySelector('.sky-arc .sun')).not.toBeNull();
      const night = await sun('below_horizon');
      expect(night.querySelector('.nt-name .said')!.textContent).toBe('Sunrise');
      expect(night.querySelector('.sky-arc .sun')).toBeNull();
    });

    test('has no arc on a card too low for one', async () => {
      expect((await sun('above_horizon', [285, 104, 1])).querySelector('.sky-arc')).toBeNull();
    });
  });

  test('a to-do list has as many as there’s the height for, and how many more there are', async () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ uid: String(i), summary: `Thing ${i}`, status: 'needs_action' }));
    const list = async (box: [number, number, number], some = items) => {
      const { hass } = hassWith(entity('todo.a', String(some.length)));
      hass.callWS = vi.fn(async () => ({ items: some })) as unknown as HomeAssistant['callWS'];
      const at = (await widget('luxframe-todo-tile', hass, { size: 'm', config: { type: 'todo', entity: 'todo.a' } }, box)).renderRoot;
      return [at.querySelectorAll('.check').length, at.querySelector('.more')?.textContent];
    };
    expect(await list([585, 419, 1])).toEqual([7, '5 more']);
    expect(await list([585, 314, 1])).toEqual([4, '8 more']);
    expect(await list([585, 419, 1], items.slice(0, 8))).toEqual([8, undefined]);
    expect(await list([285, 104, 1])).toEqual([0, undefined]);
  });

  describe('the weather', () => {
    const home = (off = vi.fn()) => {
      const { hass } = hassWith(entity('weather.home', 'sunny', { temperature: 18, supported_features: 3 }), entity('weather.cabin', 'snowy', { temperature: -3, supported_features: 3 }));
      const asked: Array<{ of: string; kind: string; give: (message: unknown) => void }> = [];
      const subscribeMessage = vi.fn(async (give: (message: unknown) => void, message: Record<string, unknown>) => {
        asked.push({ of: message.entity_id as string, kind: message.forecast_type as string, give });
        return off;
      });
      hass.connection = { subscribeMessage } as unknown as HomeAssistant['connection'];
      return { hass, off, asked, subscribeMessage };
    };
    const weather = (id: string, size = 'm') => ({ size, config: { type: 'weather', entity: id } });
    const settle = () => new Promise((done) => setTimeout(done));

    test('asks for the days ahead only on a card with room for them, and stops once it’s gone', async () => {
      const small = home();
      await widget('luxframe-weather-tile', small.hass, weather('weather.home', 's'));
      expect(small.subscribeMessage).not.toHaveBeenCalled();

      const { hass, off, asked } = home();
      const tile = await widget('luxframe-weather-tile', hass, weather('weather.home'), [585, 419, 1]);
      await settle();
      expect(asked.map((a) => a.kind).sort()).toEqual(['daily', 'hourly']);
      asked.find((a) => a.kind === 'daily')!.give({ forecast: [{ datetime: '2030-01-01T12:00:00Z', condition: 'sunny', temperature: 9, templow: 2 }, { datetime: '2030-01-02T12:00:00Z', condition: 'rainy', temperature: 7, templow: 1 }] });
      await tile.updateComplete;
      expect(tile.renderRoot.querySelectorAll('.nt-days > div')).toHaveLength(2);
      tile.remove();
      await settle();
      expect(off).toHaveBeenCalledTimes(2);
    });

    test('of somewhere else starts over', async () => {
      const { hass, off, asked } = home();
      const tile = await widget('luxframe-weather-tile', hass, weather('weather.home'), [585, 419, 1]);
      await settle();
      Object.assign(tile, weather('weather.cabin'));
      await tile.updateComplete;
      await settle();
      expect(off).toHaveBeenCalledTimes(2);
      expect(asked.slice(2).map((a) => a.of)).toEqual(['weather.cabin', 'weather.cabin']);
      // What comes late for the last one isn't this one's.
      asked.find((a) => a.kind === 'daily')!.give({ forecast: [{ datetime: '2030-01-01T12:00:00Z', condition: 'sunny', temperature: 9 }] });
      await tile.updateComplete;
      expect(tile.renderRoot.querySelectorAll('.nt-days > div')).toHaveLength(0);
    });
  });

  test('what’s playing has its keys, and one for playing it', async () => {
    const { hass, callService } = hassWith(entity('media_player.a', 'playing', { media_title: 'Slow Harbour', media_artist: 'The Lanterns', supported_features: 0xffff }));
    const tile = await widget('luxframe-now-playing', hass, { entity: 'media_player.a', drawn: true, size: 'm' }, [585, 419, 1]);
    expect(tile.renderRoot.querySelector('.nt-name')!.textContent).toContain('Slow Harbour');
    tile.renderRoot.querySelector<HTMLButtonElement>('[aria-label="Pause"]')!.click();
    expect(callService).toHaveBeenCalledOnce();
    expect(callService.mock.calls[0].slice(0, 2)).toEqual(['media_player', 'media_play_pause']);
  });

  test.each([
    ['luxframe-camera-tile', { config: { type: 'camera', entity: 'camera.gone' } }],
    ['luxframe-calendar-tile', { config: { type: 'calendar' } }],
    ['luxframe-now-playing', { drawn: true }],
  ])('%s says so when there’s none', async (tag, over) => {
    const tile = await widget(tag, hassWith().hass, over);
    expect(tile.renderRoot.querySelector('.nt.missing')!.textContent!.trim()).not.toBe('');
  });

  test('one that’s still loading is a card of its own too', async () => {
    const tile = document.createElement('luxframe-skeleton') as HTMLElement & { updateComplete: Promise<unknown>; renderRoot: ShadowRoot };
    document.body.append(tile);
    await tile.updateComplete;
    expect(tile.renderRoot.querySelector('.nt [class*="nt-bone"]')).not.toBeNull();
  });
});
