import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import type { Forecast } from '../src/data';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import { hoursFrom, marksOf, momentNow, outlook, stripOf } from '../src/forecast';
import { dotSky } from '../src/nothing/live-weather';
import { alongAt, inKmh, moonLit, moonPhase, nextSun, phaseAt, seasonAt, skyAt, sunIsUp, sunTimes, type Moment } from '../src/sky';
import '../src/tiles/live-weather';
import type { LuxFrameLiveWeatherTile } from '../src/tiles/live-weather';
import type { HassEntity, HomeAssistant, LiveWeatherTileConfig } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const HOUR = 3_600_000;
const NOON = new Date(2026, 5, 10, 12).getTime();
const at = (hour: number, minute = 0) => new Date(2026, 5, 10, hour, minute).getTime();
const iso = (time: number) => new Date(time).toISOString();

/** A sun that rises at six and sets at nine in the evening. */
const sun = (now = NOON): HassEntity => {
  const next = (hour: number) => iso(at(hour) > now ? at(hour) : at(hour) + 24 * HOUR);
  return entity('sun.sun', now > at(6) && now < at(21) ? 'above_horizon' : 'below_horizon', { next_rising: next(6), next_setting: next(21), next_dawn: iso(Date.parse(next(6)) - HOUR / 2) });
};
const weather = (state = 'sunny', more: Record<string, unknown> = {}) =>
  entity('weather.home', state, { temperature: 18, humidity: 60, wind_speed: 10, wind_speed_unit: 'km/h', temperature_unit: '°C', supported_features: 3, ...more });

describe('the time of day', () => {
  const { hass } = hassWith(sun());
  const times = sunTimes(hass, NOON);

  test('goes by the sun', () => {
    expect([at(3), at(5, 45), at(6, 20), at(12), at(20, 40), at(21, 20), at(23)].map((t) => phaseAt(t, times))).toEqual(['night', 'dawn', 'dawn', 'day', 'dusk', 'dusk', 'night']);
    expect([at(5, 45), at(6, 20), at(20, 40), at(21, 20)].map((t) => sunIsUp(t, times))).toEqual([false, true, true, false]);
  });

  test('takes the sun, then the moon, over the sky', () => {
    expect(alongAt(at(6), times)).toBeCloseTo(0);
    expect(alongAt(at(13, 30), times)).toBeCloseTo(0.5);
    expect(alongAt(at(1, 30), times)).toBeCloseTo(0.5);
    expect(nextSun(NOON, times)).toEqual({ sets: true, at: at(21) });
    expect(nextSun(at(22), times)).toEqual({ sets: false, at: at(6) + 24 * HOUR });
  });

  test('is the same all day where the sun doesn’t set', () => {
    const far = iso(NOON + 20 * 24 * HOUR);
    const up = sunTimes(hassWith(entity('sun.sun', 'above_horizon', { next_rising: iso(NOON + 21 * 24 * HOUR), next_setting: far })).hass, NOON);
    expect([phaseAt(at(1), up), sunIsUp(at(1), up), nextSun(NOON, up)]).toEqual(['day', true, undefined]);
  });

  test('goes by the clock where there’s no sun to go by', () => {
    expect([phaseAt(NOON, undefined), phaseAt(at(23), undefined)]).toEqual(['day', 'night']);
  });
});

test('the moon is full when it was', () => {
  expect(moonPhase(Date.UTC(2025, 0, 13, 22, 27))).toBeCloseTo(0.5, 1);
  const eclipse = moonPhase(Date.UTC(2024, 3, 8, 18, 21));
  expect(Math.min(eclipse, 1 - eclipse)).toBeLessThan(0.03);
  // A waxing one is lit from the right, and from the left south of the equator.
  expect([moonLit(0.25, 0.5, 0), moonLit(0.25, -0.5, 0), moonLit(0.25, 0.5, 0, true)]).toEqual([true, false, false]);
});

describe('the sky', () => {
  const sky = (condition: string, more: Partial<Moment> = {}) => skyAt({ at: NOON, condition, ...more }, undefined);

  test('has what its condition says', () => {
    expect(sky('sunny')).toMatchObject({ clear: true, cloud: 0, rain: 0, snow: 0, storm: false });
    expect(sky('cloudy')).toMatchObject({ clear: false, cloud: 1 });
    expect(sky('fog').fog).toBe(1);
    expect(sky('lightning-rainy')).toMatchObject({ storm: true });
    expect(sky('snowy-rainy').rain).toBeGreaterThan(0);
    expect(sky('snowy-rainy').snow).toBeGreaterThan(0);
  });

  test('rains as hard as it’s raining', () => {
    const falls = [0.1, 1, 4, 20].map((fall) => sky('rainy', { fall }).rain);
    expect(falls).toEqual([...falls].sort((a, b) => a - b));
    expect(falls.at(-1)).toBe(1);
    expect(sky('pouring').rain).toBeGreaterThan(sky('rainy').rain);
    expect(sky('sunny', { fall: 3 }).rain).toBe(0);
  });

  test('blows in any unit', () => {
    expect([inKmh(10, 'm/s'), inKmh(10, 'km/h'), inKmh(10, undefined)]).toEqual([36, 10, 10]);
  });
});

test('what’s put up goes by the date, unless it’s said', () => {
  const on = (month: number, day: number, hour = 12) => seasonAt(new Date(2026, month - 1, day, hour).getTime());
  expect([on(12, 1), on(12, 31, 12), on(12, 31, 20), on(1, 1, 1), on(1, 1, 9), on(1, 7), on(10, 24), on(10, 31), on(6, 1)]).toEqual([
    'christmas', 'christmas', 'new-year', 'new-year', 'christmas', undefined, undefined, 'halloween', undefined,
  ]);
  expect(seasonAt(new Date(2026, 11, 24).getTime(), { seasonal: false })).toBeUndefined();
  expect(seasonAt(NOON, { seasonal: 'halloween' })).toBe('halloween');
});

/** A forecast for the hours from this one on. */
const hourly = (conditions: string[], from = NOON): Forecast[] =>
  conditions.map((condition, i) => ({ datetime: iso(from + i * HOUR), condition, temperature: 15 + i, humidity: 50 + i, precipitation_probability: i * 5 })) as Forecast[];

describe('now, and the hours after it', () => {
  test('its own sensors come before the weather, and that before the forecast', () => {
    const { hass } = hassWith(entity('sensor.t', '3.6'), entity('sensor.w', '5', { unit_of_measurement: 'm/s' }), entity('sensor.h', 'unavailable'));
    const own = { temperature: 'sensor.t', wind: 'sensor.w', humidity: 'sensor.h', feels_like: 'sensor.none' };
    expect(momentNow(hass, weather(), own, undefined, NOON)).toMatchObject({ temperature: 3.6, wind: '5 m/s', speed: 18, humidity: 60 });
    expect(momentNow(hass, weather('sunny', { humidity: undefined }), {}, { at: NOON, condition: 'rainy', humidity: 44 }, NOON)).toMatchObject({ condition: 'sunny', humidity: 44 });
  });

  test('start with this one and leave out those that are over', () => {
    const { hass } = hassWith();
    const hours = hoursFrom(hass, weather(), {}, hourly(['rainy', 'rainy', 'sunny', 'sunny', 'sunny'], NOON - 2 * HOUR), NOON + 600_000);
    expect(hours.map((h) => h.at)).toEqual([NOON + 600_000, NOON + HOUR, NOON + 2 * HOUR]);
    expect(hours[0].condition).toBe('sunny');
  });
});

describe('the outlook', () => {
  const says = (...conditions: string[]) => {
    const { hass } = hassWith();
    hass.locale = { language: 'en', time_format: '24' } as HomeAssistant['locale'];
    return outlook(hass, conditions.map((condition, i) => ({ at: NOON + i * HOUR, condition })));
  };

  test('is what turns, and when', () => {
    const dry = 'cloudy';
    expect(says(dry, dry, dry, dry)).toBe('Dry for the next 3 hours');
    expect(says(dry, dry, 'rainy', 'pouring', dry)).toMatch(/^Rain from 14.* to 16/);
    expect(says(dry, 'rainy', 'rainy', 'rainy')).toMatch(/^Rain from 13/);
    expect(says('snowy', 'snowy', dry, dry)).toMatch(/^Snow until 14/);
    expect(says('rainy', 'rainy', 'rainy')).toBe('Rain for the next 2 hours');
    expect(says(dry, 'rainy', 'lightning-rainy', dry)).toMatch(/^Storms from 13.* to 15/);
  });

  test('is nothing with no hours to go by', () => expect(says('sunny')).toBeUndefined());
});

test('a strip has as many hours as fit, written out far enough apart', () => {
  const hours = hoursFrom(undefined, weather(), {}, hourly(Array.from({ length: 48 }, () => 'sunny')), NOON);
  for (const width of [140, 260, 540, 900]) {
    const strip = stripOf(hours, width)!;
    expect(strip.hours[0]).toBe(hours[0]);
    // Whichever is shown is written out, with the rest as far from it and each other as ever.
    for (let at = 0; at < strip.hours.length; at++) {
      const marks = marksOf(strip, at);
      // The narrowest has two, and one between them.
      expect(marks.length, `${width} at ${at}`).toBeGreaterThanOrEqual(marksOf(strip).length - 1);
      expect(marks.map((m) => m.i)).toContain(at);
      const places = marks.map((m) => m.x * width);
      for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1], `${width} at ${at}`).toBeCloseTo((strip.step * width) / strip.hours.length);
      expect((strip.step * width) / strip.hours.length).toBeGreaterThanOrEqual(45);
      // And none that there's room for is missing at either end.
      expect(marks[0].i).toBeLessThan(strip.step);
      expect(strip.hours.length - 1 - marks.at(-1)!.i).toBeLessThan(strip.step);
    }
  }
  expect(stripOf(hours.slice(0, 1), 300)).toBeUndefined();
});

test('a display of dots moves while something falls, and has no more on it than there are dots', () => {
  const [cols, rows] = [40, 20];
  const frame = (condition: string, step: number) => dotSky(skyAt({ at: NOON, condition }, undefined), cols, rows, step);
  for (const condition of ['sunny', 'clear-night', 'partlycloudy', 'cloudy', 'rainy', 'pouring', 'snowy', 'hail', 'fog', 'windy', 'lightning']) {
    const dots = frame(condition, 3);
    expect(dots).toHaveLength(cols * rows);
    expect(dots.some(Boolean), condition).toBe(true);
  }
  expect([...frame('pouring', 1)]).not.toEqual([...frame('pouring', 2)]);
  expect([...frame('pouring', 1)]).toEqual([...frame('pouring', 1)]);
});

type Box = [width: number, height: number, dense: number];

/** The tile with a day of hours ahead, as large as it's said to be. */
async function tileOf(states: HassEntity[], config: Partial<LiveWeatherTileConfig> = {}, box: Box = [585, 419, 1]) {
  const { hass } = hassWith(...states);
  const day = { datetime: iso(Date.now()), condition: 'sunny', temperature: 20, templow: 10 };
  const ahead = { hourly: hourly(['sunny', 'sunny', 'cloudy', ...Array.from({ length: 30 }, () => 'rainy')], Date.now() - 600_000), daily: Array.from({ length: 6 }, () => day) };
  hass.connection = {
    subscribeMessage: vi.fn(async (take: (m: unknown) => void, { forecast_type }: { forecast_type: 'hourly' | 'daily' }) => {
      take({ forecast: ahead[forecast_type] });
      return () => {};
    }),
  } as unknown as HomeAssistant['connection'];
  const tile = Object.assign(document.createElement('luxframe-live-weather-tile') as LuxFrameLiveWeatherTile, { hass, config: { type: 'live-weather', ...config } });
  document.body.append(tile);
  await new Promise((done) => setTimeout(done));
  const { _story, _dots } = tile as unknown as Record<'_story' | '_dots', { box: Box }>;
  _story.box = _dots.box = box;
  tile.requestUpdate();
  await tile.updateComplete;
  const opened = vi.fn();
  tile.addEventListener('luxframe-open-detail', (e) => {
    e.preventDefault();
    opened((e as CustomEvent).detail);
  });
  const card = () => tile.renderRoot.querySelector<HTMLElement>('[role="button"]')!;
  return { tile, card, opened, hours: () => tile.renderRoot.querySelector<HTMLElement>('.hours'), says: () => card().getAttribute('aria-label')! };
}

describe.each(['luxframe', 'storybook', 'nothing', 'ha'] as const)('the tile in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
  });

  test.each<[string, Box]>([
    ['small', [285, 202, 1]],
    ['on a phone', [168, 132, 1]],
    ['medium on a phone', [350, 340, 1]],
    ['high and narrow', [168, 480, 1]],
    ['wide', [585, 202, 1]],
    ['medium', [585, 419, 1]],
    ['large', [1185, 419, 1]],
    ['tiny', [120, 90, 1]],
  ])('%s, it says how it is in any weather', async (_size, box) => {
    for (const condition of ['sunny', 'clear-night', 'partlycloudy', 'pouring', 'snowy', 'lightning-rainy', 'hail', 'fog', 'exceptional']) {
      const { says, tile } = await tileOf([weather(condition), sun(Date.now())], {}, box);
      expect(says()).toContain('18°');
      tile.remove();
    }
  });

  test('goes to another hour with an arrow key, and back with Escape or by itself', async () => {
    const { says, hours, tile, opened } = await tileOf([weather()]);
    const now = says();
    hours()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true }));
    await tile.updateComplete;
    expect(says()).not.toBe(now);
    expect(says()).toMatch(/16°/);
    hours()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    await tile.updateComplete;
    expect(says()).toBe(now);

    vi.useFakeTimers();
    hours()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true }));
    await tile.updateComplete;
    expect(says()).not.toBe(now);
    await vi.advanceTimersByTimeAsync(6100);
    await tile.updateComplete;
    vi.useRealTimers();
    expect(says()).toBe(now);
    hours()!.click();
    expect(opened).not.toHaveBeenCalled();
  });

  test('has the hour that’s dragged to among those written out, and none hidden', async () => {
    const { hours, tile } = await tileOf([weather()]);
    hours()!.getBoundingClientRect = () => ({ left: 0, width: 500, top: 0, height: 100 }) as DOMRect;
    const held = new Set<number>();
    Object.assign(hours()!, { setPointerCapture: (id: number) => held.add(id), hasPointerCapture: (id: number) => held.has(id) });
    const names = () => [...hours()!.querySelectorAll('.hour')].map((el) => el.textContent);
    const first = names();
    finger(hours()!, 'down', 60);
    for (let x = 70; x <= 440; x += 10) {
      finger(hours()!, 'move', x);
      await tile.updateComplete;
      expect(hours()!.querySelectorAll('.picked, .shown')).toHaveLength(1);
      expect(names().length).toBeGreaterThanOrEqual(first.length - 1);
      expect(new Set(names()).size).toBe(names().length);
    }
    finger(hours()!, 'up', 440);
    hours()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, composed: true }));
    await tile.updateComplete;
    expect(names()).toEqual(first);
  });

  test('opens the weather from anywhere else', async () => {
    const { card, opened } = await tileOf([weather()]);
    card().click();
    expect(opened).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ entityId: 'weather.home' }));
  });

  test('says so when there’s no weather', async () => {
    const { tile } = await tileOf([]);
    expect(tile.renderRoot.textContent).toContain('No weather');
  });
});

describe('a short, wide one in Storybook', () => {
  beforeEach(() => useCardTheme('storybook'));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
  });
  const parts = async (box: Box, over = {}) => {
    const { tile, hours } = await tileOf([weather()], over, box);
    return { hours: hours(), marks: tile.renderRoot.querySelectorAll('.brief .mark').length, coming: tile.renderRoot.querySelector('.coming')?.textContent };
  };

  test('has the hours in a line along the bottom, and what’s coming over them', async () => {
    const { marks, coming } = await parts([585, 195, 1]);
    expect(marks).toBeGreaterThanOrEqual(7);
    expect(coming).toMatch(/^Rain from .+/);
    // And as many on one that's narrower as there's the width for.
    expect((await parts([440, 160, 1])).marks).toBeLessThan(marks);
  });

  test('leaves them out where there’s no room for them', async () => {
    expect((await parts([400, 195, 1])).hours).toBeNull();
    expect((await parts([585, 140, 1])).hours).toBeNull();
  });
});

test('its settings choose where it’s from, sensors of one’s own and the seasons', async () => {
  const { hass } = hassWith(weather(), entity('sensor.garden', '4', { device_class: 'temperature' }));
  const tile = { type: 'live-weather' } as const;
  const editor = Object.assign(document.createElement('luxframe-tile-editor') as LuxFrameTileEditor, { hass, tile });
  document.body.append(editor);
  await editor.updateComplete;
  const changed = vi.fn();
  editor.addEventListener('change', (e) => changed((e as CustomEvent).detail?.tile));
  const choose = (value: string) => {
    const list = [...editor.renderRoot.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === value))!;
    list.value = value;
    list.dispatchEvent(new Event('change', { bubbles: true }));
  };
  choose('weather.home');
  expect(changed).toHaveBeenLastCalledWith({ ...tile, entity: 'weather.home' });
  choose('sensor.garden');
  expect(changed).toHaveBeenLastCalledWith({ ...tile, temperature: 'sensor.garden' });
  choose('off');
  expect(changed).toHaveBeenLastCalledWith({ ...tile, seasonal: false });
  choose('halloween');
  expect(changed).toHaveBeenLastCalledWith({ ...tile, seasonal: 'halloween' });
});
