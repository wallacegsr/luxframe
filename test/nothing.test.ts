import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import '../src/now-playing';
import { figure, lettering } from '../src/nothing/dots';
import { across, lettered, spell, spells } from '../src/nothing/font';
import { GLYPHS, skyOf } from '../src/nothing/glyphs';
import '../src/skeleton';
import '../src/tile';
import type { LuxFrameTile } from '../src/tile';
import '../src/tiles/calendar';
import '../src/tiles/media';
import '../src/tiles/weather';
import '../src/tiles/widgets';
import type { HassEntity, HomeAssistant } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const drawn = (what: unknown) => {
  const at = document.createElement('div');
  render(what, at);
  return at;
};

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

describe('a tile in Nothing', () => {
  beforeEach(() => useCardTheme('nothing'));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
    vi.useRealTimers();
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
    (tile as unknown as { _dots: { box: unknown } })._dots.box = box;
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

    test('asks for its code where it’s typed, rather than going without', async () => {
      const { callService, opened, pills } = await alarm('armed_home', { code_format: 'number' });
      expect(pills.map((p) => p.textContent)).toEqual(['Disarm']);
      pills[0].click();
      expect(callService).not.toHaveBeenCalled();
      expect(opened).toHaveBeenCalled();
    });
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
