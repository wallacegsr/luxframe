import { afterEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import { calendarColor, calendarsOf, type CalendarEvent } from '../src/data';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import '../src/tiles/calendar';
import type { LuxFrameCalendarTile } from '../src/tiles/calendar';
import type { CalendarTileConfig, HassEntity } from '../src/types';
import { widthOf } from '../src/letters';
import { daysOf, fitDay, lineOf, listDays, planWeek } from '../src/week';
import { entity, hassWith } from './helpers';

const NOW = new Date(2026, 5, 10, 12);
const on = (day: number, hour = 0, minute = 0) => new Date(2026, 5, 10 + day, hour, minute);
const event = (summary: string, start: Date, end: Date, more: Partial<CalendarEvent> = {}): CalendarEvent => ({ calendar: 'calendar.home', summary, start, end, allDay: false, ...more });

afterEach(() => {
  useCardTheme('luxframe');
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the days ahead', () => {
  const { hass } = hassWith();
  const days = (...events: CalendarEvent[]) => daysOf(hass, events, 4, NOW).map((d) => d.events.map((e) => `${e.event.summary}: ${e.when}`));

  test('start today, which leaves out what’s over', () => {
    expect(daysOf(hass, [], 3, NOW).map((d) => [d.date.getDate(), d.today])).toEqual([[10, true], [11, false], [12, false]]);
    const [today] = days(event('Breakfast', on(0, 8), on(0, 9)), event('Lunch', on(0, 11, 30), on(0, 13)), event('Market day', on(0), on(1), { allDay: true }));
    expect(today.map((e) => e.split(':')[0])).toEqual(['Market day', 'Lunch']);
  });

  test('have what goes on for several on each of them, and say when it ends', () => {
    const [today, second, third, fourth] = days(event('Camp', on(0, 15), on(2, 10)), event('Early', on(2, 7), on(2, 8)));
    expect(today).toEqual([expect.stringMatching(/^Camp: (3:00 PM|15:00)$/)]);
    expect(second).toEqual(['Camp: All day']);
    expect(third).toEqual([expect.stringMatching(/^Camp: Until 10:00/), expect.stringMatching(/^Early: 7:00/)]);
    expect(fourth).toEqual([]);
  });

  test('end an all-day event the day before its end, as calendars write it', () => {
    expect(days(event('Holiday', on(1), on(2), { allDay: true })).map((d) => d.length)).toEqual([0, 1, 0, 0]);
  });

  test('have one that ends as it starts', () => {
    expect(days(event('Reminder', on(1, 9), on(1, 9)))[1]).toHaveLength(1);
  });
});

describe('what there’s room for', () => {
  const type = { title: 15, small: 13, gap: 9 };
  const many = (n: number, summary = 'Swim', location?: string) => daysOf(hassWith().hass, Array.from({ length: n }, (_, i) => event(summary, on(1, 8 + i), on(1, 9 + i), { location })), 2, NOW)[1].events;

  test('is a row of days, or two, or fewer days, or a list of them', () => {
    expect(planWeek(7, 1150, 240)).toMatchObject({ across: 7, down: 1, shown: 7, today: 1 });
    // Today takes up the place left over.
    expect(planWeek(7, 550, 500)).toMatchObject({ across: 4, down: 2, shown: 7, today: 2 });
    expect(planWeek(7, 550, 200)).toMatchObject({ across: 4, down: 1, shown: 4, today: 1 });
    expect(planWeek(14, 1150, 600)).toMatchObject({ across: 7, down: 2, shown: 14 });
    expect(planWeek(2, 1150, 600)).toMatchObject({ across: 2, down: 1, shown: 2 });
    expect(planWeek(7, 320, 600)).toBeUndefined();
  });

  test('is all of a day’s events, or as many as fit and how many more there are', () => {
    expect(fitDay(many(2, 'Swim', 'The pool'), 120, 200, type)).toMatchObject({ more: 0, where: true });
    expect(fitDay(many(3, 'Swim', 'The pool'), 120, 130, type)).toMatchObject({ more: 0, where: false });
    const { shown, more } = fitDay(many(9), 120, 130, type);
    expect(shown.length).toBeGreaterThan(0);
    expect([shown.length + more, more > 0]).toEqual([9, true]);
  });

  test('always has the first of them, and says how many more only where there’s a line for it', () => {
    expect(fitDay(many(1), 120, 10, type)).toMatchObject({ more: 0, said: false });
    expect(fitDay(many(3), 120, 40, type)).toMatchObject({ more: 2, said: false });
    expect(fitDay(many(3), 120, 64, type)).toMatchObject({ more: 2, said: true });
  });

  test('gives a long name more lines while there are some', () => {
    const long = 'Return all of the books to the library';
    expect(fitDay(many(1, long), 120, 80, type)).toMatchObject({ type, lines: [3] });
    // A line more for the first of them, and none for the others.
    expect(fitDay(many(3, long), 120, 134, type)).toMatchObject({ more: 0, lines: [2, 1, 1] });
  });

  test('makes a crowded day’s letters smaller before it leaves anything out', () => {
    const two = [...many(1, 'Feed the cat'), ...many(1, 'Take out the bins and the glass', 'The shed')];
    const [roomy, snug, tight] = [142, 125, 110].map((height) => fitDay(two, 120, height, type));
    expect(roomy).toMatchObject({ type, where: true, more: 0, squeeze: 0 });
    expect(snug).toMatchObject({ type: { title: 13, small: 12 }, where: true, more: 0 });
    expect(snug.lines[1]).toBeGreaterThan(1);
    expect(tight).toMatchObject({ type: { title: 13 }, where: false, more: 0 });
    expect(tight.squeeze).toBeGreaterThan(snug.squeeze);
  });

  test('goes by how large letters come out, and is never higher than there’s room for', () => {
    const names = ['Swim', 'Feed the cat', 'Take out the bins and the glass', 'Mother-in-law to the station', 'Return all of the books to the library'];
    for (const scale of [1, 1.15, 1.3, 2]) {
      const letters = { scale, width: (text: string, size: number) => widthOf(text, size) * scale };
      for (let height = 60; height < 260; height += 7) {
        for (let n = 1; n <= names.length; n++) {
          const events = names.slice(0, n).map((name) => many(1, name, 'The pool')[0]);
          const { shown, more, said, type: of, lines, where } = fitDay(events, 120, height, type, letters);
          const line = (size: number) => lineOf(size) * scale;
          // On as many lines as its words take, up to what it's given.
          const needs = (name: string) => {
            let [count, at] = [1, 0];
            for (const word of name.split(' ')) {
              const w = letters.width(word, of.title);
              if (at && at + letters.width(' ', of.title) + w > 120) [count, at] = [count + 1, 0];
              at += w + (at ? letters.width(' ', of.title) : 0);
            }
            return count;
          };
          const high = shown.reduce((sum, { event: e }, i) => sum + line(of.title) * Math.min(lines[i], needs(e.summary)) + line(of.small) * (where ? 2 : 1) + (i ? of.gap : 0), said ? 4 + line(of.small) : 0);
          expect(shown.length + more).toBe(n);
          if (shown.length > 1) expect(high, `${n} in ${height} at ${scale}`).toBeLessThanOrEqual(height);
        }
      }
    }
    const day = many(2, 'Take out the bins');
    expect(fitDay(day, 120, 120, type).type).toBe(type);
    expect(fitDay(day, 120, 120, type, { scale: 1.15, width: (text, size) => widthOf(text, size) * 1.15 }).type).not.toBe(type);
  });

  test('is today and the days with something on them, in a list', () => {
    const days = daysOf(hassWith().hass, [event('Swim', on(2, 9), on(2, 10)), event('Ride', on(4, 9), on(4, 10))], 7, NOW);
    const room = { line: 27, least: 44, gap: 15 };
    expect(listDays(days, 400, room).map((d) => d.day.date.getDate())).toEqual([10, 12, 14]);
    expect(listDays(days, 110, room).map((d) => d.day.date.getDate())).toEqual([10, 12]);
    const full = daysOf(hassWith().hass, Array.from({ length: 6 }, (_, i) => event('Swim', on(0, 13 + i), on(0, 14 + i))), 7, NOW);
    expect(listDays(full, 110, room)[0]).toMatchObject({ more: 3, said: true });
    expect(listDays(full, 50, room)[0]).toMatchObject({ more: 5, said: false });
  });
});

test('a calendar can have a color of its own', () => {
  const { hass } = hassWith(entity('calendar.b', 'off'), entity('calendar.a', 'off'));
  expect(calendarsOf(hass)).toEqual(['calendar.a', 'calendar.b']);
  const refs = ['calendar.b', { entity: 'calendar.a', color: '#123456' }, { entity: 'calendar.c' }];
  const ids = calendarsOf(hass, refs);
  expect(ids).toEqual(['calendar.b', 'calendar.a', 'calendar.c']);
  expect(calendarColor(ids, 'calendar.a', refs)).toBe('#123456');
  expect(calendarColor(ids, 'calendar.c', refs)).toBe(calendarColor(ids, 'calendar.c'));
});

describe.each(['luxframe', 'storybook', 'nothing', 'ha'] as const)('a week in %s', (theme) => {
  /** An hour some days from now, which is the same day whenever it's run. */
  const iso = (days: number, hour: number) => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour).toISOString();
  };

  async function tileOf(config: Partial<CalendarTileConfig>, [w, h]: [number, number], states: HassEntity[] = [entity('calendar.home', 'off')], raw: unknown[] | null = []) {
    useCardTheme(theme);
    const { hass } = hassWith(...states);
    const callApi = vi.fn((_method: string, _path: string) => (raw ? Promise.resolve(raw) : new Promise(() => {})));
    const tile = Object.assign(document.createElement('luxframe-calendar-tile') as LuxFrameCalendarTile, {
      hass: { ...hass, callApi },
      config: { type: 'calendar', view: 'week', ...config },
      size: 'l',
    });
    document.body.append(tile);
    (tile as any)._story.box = [w, h];
    (tile as any)._dots.box = [w, h];
    await vi.waitFor(() => expect(!raw || !states.length || !!tile._events).toBe(true));
    tile.requestUpdate();
    await tile.updateComplete;
    const all = (selector: string) => [...tile.renderRoot.querySelectorAll<HTMLElement>(selector)];
    return { tile, all, callApi, text: () => tile.renderRoot.textContent!.replace(/\s+/g, ' ') };
  }

  test('has a column for each day, as many as it’s to have', async () => {
    const { all, text, callApi } = await tileOf({}, [1184, 420], undefined, [{ summary: 'Dentist', start: { dateTime: iso(1, 10) }, end: { dateTime: iso(1, 11) }, location: 'Main Street' }]);
    expect(all('section')).toHaveLength(7);
    expect(all('.wk-event')).toHaveLength(1);
    expect(all('.wk-free')).toHaveLength(6);
    expect(text()).toContain('Dentist');
    expect(text()).toContain('Main Street');
    // Seven whole days, from the start of today.
    const asked = new URLSearchParams(String(callApi.mock.calls[0][1]).split('?')[1]);
    const [from, to] = [new Date(asked.get('start')!), new Date(asked.get('end')!)];
    expect([from.getHours(), to.getHours(), Math.round((to.getTime() - from.getTime()) / 86_400_000)]).toEqual([0, 0, 7]);
    expect((await tileOf({ days: 3 }, [1184, 420])).all('section')).toHaveLength(3);
  });

  test('is a list on a small one', async () => {
    const { all } = await tileOf({}, [285, 420], undefined, [{ summary: 'Dentist', start: { dateTime: iso(2, 10) }, end: { dateTime: iso(2, 11) } }]);
    expect(all('section')).toHaveLength(0);
    expect(all('.wk-day')).toHaveLength(2);
  });

  test('shows where its events will be while they load', async () => {
    const { all } = await tileOf({}, [1184, 420], undefined, null);
    expect([all('.wk-bones').length, all('.wk-free').length]).toEqual([7, 0]);
  });

  test('goes to the calendar with a tap or a key', async () => {
    const { tile, all } = await tileOf({}, [1184, 420]);
    const went = vi.fn((e: Event) => e.preventDefault());
    tile.addEventListener('luxframe-goto', went);
    const card = all('[role="button"]')[0];
    card.click();
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
    expect(went).toHaveBeenCalledTimes(2);
  });

  test('says so when there’s no calendar', async () => {
    const { text } = await tileOf({}, [1184, 420], []);
    expect(text()).toContain('No calendar');
  });
});

describe('the bar along the bottom in Storybook', () => {
  const at = (hour: number) => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour).toISOString();
  };
  const raw = ['Swim', 'Lunch', 'Chess'].map((summary, i) => ({ summary, start: { dateTime: at(9 + i) }, end: { dateTime: at(10 + i) } }));

  async function drawn(config: Partial<CalendarTileConfig>, box: [number, number]) {
    useCardTheme('storybook');
    const { hass } = hassWith(entity('calendar.home', 'off'));
    const tile = Object.assign(document.createElement('luxframe-calendar-tile') as LuxFrameCalendarTile, {
      hass: { ...hass, callApi: vi.fn(async () => raw) },
      config: { type: 'calendar', ...config },
      size: 'l',
    });
    document.body.append(tile);
    (tile as any)._story.box = box;
    await vi.waitFor(() => expect(!!tile._events).toBe(true));
    tile.requestUpdate();
    await tile.updateComplete;
    const count = (selector: string) => tile.renderRoot.querySelectorAll(selector).length;
    return { bar: count('.story-floor'), events: count('.wk-event'), more: count('.wk-more') };
  }

  test.each(['week', 'month', 'upcoming'] as const)('is there for %s unless it’s turned off', async (view) => {
    expect((await drawn({ view }, [1184, 420])).bar).toBe(1);
    expect((await drawn({ view, footer: false }, [1184, 420])).bar).toBe(0);
  });

  test('leaves room for more of each day on a short, wide tile', async () => {
    expect(await drawn({ view: 'week' }, [1564, 225])).toEqual({ bar: 1, events: 1, more: 1 });
    expect(await drawn({ view: 'week', footer: false }, [1564, 225])).toEqual({ bar: 0, events: 3, more: 0 });
  });
});

describe('a calendar’s settings', () => {
  async function settings(tile: CalendarTileConfig) {
    const { hass } = hassWith(entity('calendar.a', 'off'), entity('calendar.b', 'off'), entity('weather.home', 'sunny'));
    const editor = Object.assign(document.createElement('luxframe-tile-editor') as LuxFrameTileEditor, { hass, tile });
    document.body.append(editor);
    await editor.updateComplete;
    const changed = vi.fn();
    editor.addEventListener('change', (e) => changed((e as CustomEvent).detail?.tile));
    const list = (value: string) => [...editor.renderRoot.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === value));
    const choose = (value: string) => {
      list(value)!.value = value;
      list(value)!.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const calendar = (name: string) => editor.renderRoot.querySelector<HTMLButtonElement>(`.switch[aria-label="${name}"]`)!;
    return { editor, changed, list, choose, calendar };
  }
  const week = { type: 'calendar', view: 'week' } as const;

  test('choose what it shows, and a week’s days and weather', async () => {
    const plain = await settings({ type: 'calendar' });
    expect(plain.list('weather.home')).toBeUndefined();
    plain.choose('week');
    expect(plain.changed).toHaveBeenLastCalledWith(week);
    document.body.replaceChildren();
    const { choose, changed } = await settings(week);
    choose('5');
    expect(changed).toHaveBeenLastCalledWith({ ...week, days: 5 });
    choose('weather.home');
    expect(changed).toHaveBeenLastCalledWith({ ...week, weather: 'weather.home' });
  });

  test('turn off the bar along the bottom, in the theme that has one', async () => {
    const bar = 'Bar along the bottom';
    expect((await settings(week)).calendar(bar)).toBeNull();
    useCardTheme('storybook');
    const on = await settings(week);
    on.calendar(bar).click();
    expect(on.changed).toHaveBeenLastCalledWith({ ...week, footer: false });
    const off = await settings({ ...week, footer: false });
    off.calendar(bar).click();
    expect(off.changed).toHaveBeenLastCalledWith(week);
  });

  test('choose which calendars, and their colors', async () => {
    const all = await settings(week);
    all.calendar('calendar.b').click();
    expect(all.changed).toHaveBeenLastCalledWith({ ...week, entities: ['calendar.a'] });
    const color = all.editor.renderRoot.querySelector<HTMLInputElement>('input[type="color"]')!;
    color.value = '#123456';
    color.dispatchEvent(new Event('change', { bubbles: true }));
    expect(all.changed).toHaveBeenLastCalledWith({ ...week, entities: [{ entity: 'calendar.a', color: '#123456' }, 'calendar.b'] });
    document.body.replaceChildren();

    // The last one stays, and with both on again it needs no list.
    const one = await settings({ ...week, entities: ['calendar.b'] });
    expect(one.calendar('calendar.b').disabled).toBe(true);
    one.calendar('calendar.a').click();
    expect(one.changed.mock.lastCall![0].entities).toBeUndefined();
  });
});
