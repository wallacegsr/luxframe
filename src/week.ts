import { addDays, sameDay, startOfDay, type CalendarEvent, type Forecast } from './data';
import { t } from './i18n';
import { ABOUT, type Letters } from './letters';
import { formatClock } from './time';
import type { HomeAssistant } from './types';

// The days ahead, each with what's on it, and how many of them and of their
// events there's room for on a tile.

/** An event as one day has it: one that goes on for three is on each of them. */
export interface DayEvent {
  event: CalendarEvent;
  /** "All day", when it starts, or when it ends if it started before. */
  when: string;
  /** All of the day. */
  whole: boolean;
}

export interface Day {
  date: Date;
  today: boolean;
  events: DayEvent[];
}

/** So many days from today on, without what's over already; what's on all day comes first. */
export function daysOf(hass: HomeAssistant | undefined, events: CalendarEvent[], count: number, now = new Date()): Day[] {
  const first = startOfDay(now);
  return Array.from({ length: count }, (_, i) => {
    const [date, next] = [addDays(first, i), addDays(first, i + 1)];
    const whole = (e: CalendarEvent) => e.allDay || (e.start <= date && e.end >= next);
    return {
      date,
      today: !i,
      events: events
        .filter((e) => e.start < next && (e.end > date || sameDay(e.start, date)) && (i > 0 || e.allDay || e.end > now))
        .sort((a, b) => Number(whole(b)) - Number(whole(a)) || a.start.getTime() - b.start.getTime())
        .map((event) => ({
          event,
          whole: whole(event),
          when: whole(event) ? t('All day') : event.start < date ? t('Until {time}', { time: formatClock(hass, event.end) }) : formatClock(hass, event.start),
        })),
    };
  });
}

/** What the weather will be on a day, where it's known. */
export const weatherOn = (daily: Forecast[], date: Date): Forecast | undefined => daily.find((f) => sameDay(new Date(f.datetime), date));

// ---- What there's room for --------------------------------------------------------------------------

/** Days side by side, in a row or two of them; today is twice as wide where that leaves no gap at the end. */
export interface WeekPlan {
  across: number;
  down: number;
  shown: number;
  /** How many columns today has. */
  today: 1 | 2;
}

/** How so many days go side by side in this much room, each `least` across and `low` down or more; undefined to list them instead. */
export function planWeek(count: number, width: number, height: number, least = 116, low = 124): WeekPlan | undefined {
  const most = Math.floor(width / least);
  if (most < 3) return undefined;
  const down = Math.max(1, Math.min(Math.ceil(count / most), Math.floor(height / low)));
  const across = Math.min(most, Math.max(Math.ceil(count / down), 1));
  const shown = Math.min(count, across * down);
  return { across, down, shown, today: across * down - shown === 1 ? 2 : 1 };
}

/** How large an event's letters are, its name's and the rest's, and what's between two of them. */
export interface EventType {
  title: number;
  small: number;
  gap: number;
}

/** On how many lines a name comes out in a column this wide, or one more where it's a close thing. */
function wrapped(text: string, size: number, width: number, letters: Letters): number {
  const room = width - 0.75;
  const space = letters.width(' ', size, 600);
  let [lines, at] = [1, 0];
  for (const word of text.trim().split(/\s+/)) {
    // A line can end after a hyphen, too.
    for (const [i, part] of (word.match(/[^-]+-*|-+/g) ?? []).entries()) {
      const w = letters.width(part, size, 600);
      const gap = at && !i ? space : 0;
      if (at && at + gap + w > room) {
        lines++;
        at = 0;
      }
      // One too long for a line goes on over the next.
      lines += Math.max(0, Math.ceil(w / room) - 1);
      at = w > room ? w % room : at + (at ? gap : 0) + w;
    }
  }
  return lines;
}

export interface DayFit {
  shown: DayEvent[];
  /** How many there isn't room for, and whether there's a line to say so on. */
  more: number;
  said: boolean;
  /** How large its letters are, on how many lines each name is, and whether there's room for where they are. */
  type: EventType;
  lines: number[];
  where: boolean;
  /** 0 when it's all there as large as usual, and the more the less there is of it. */
  squeeze: number;
}

/** The most lines there are to a name. */
const MOST_LINES = 6;

export const lineOf = (size: number): number => Math.round(size * 1.28);

/** Smaller letters, for a day with more on it than there's room for. */
const smaller = ({ title, small, gap }: EventType): EventType => ({ title: title - 2, small: Math.max(12, small - 2), gap: gap - 2 });

/**
 * As much of a day's events as fits in a column. Where they don't all fit, its
 * letters are made smaller before anything's left out: first where they are,
 * then the ends of their names, as few as it takes, and the last of them only
 * after that.
 */
export function fitDay(events: DayEvent[], width: number, height: number, usual: EventType, letters: Letters = ABOUT): DayFit {
  const less = smaller(usual);
  const line = (size: number) => lineOf(size) * letters.scale;
  const linesOf = ({ event }: DayEvent, type: EventType) => Math.min(MOST_LINES, wrapped(event.summary, type.title, width, letters));
  /** How high some come out, with their names on so many lines. */
  const all = (some: DayEvent[], type: EventType, lines: number[], where: boolean) =>
    some.reduce((sum, { event }, i) => sum + lines[i] * line(type.title) + line(type.small) * (where && event.location ? 2 : 1) + (i ? type.gap : 0), 0);
  const ways: Array<[type: EventType, where: boolean]> = [[usual, true], [less, true], [usual, false], [less, false]];
  for (const [squeeze, [type, where]] of ways.entries()) {
    const lines = events.map((e) => linesOf(e, type));
    const spare = height - all(events, type, lines, where);
    if (spare < 0) continue;
    // A name that comes out longer than it measured can go on over what's left.
    const over = Math.floor(spare / line(type.title));
    return { shown: events, more: 0, said: false, type, lines: lines.map((n) => n + over), where, squeeze };
  }

  const once = events.map(() => 1);
  const saying = 4 + line(less.small);
  let n = events.length;
  if (all(events, less, once, false) > height) {
    // The first always shows, however little room there is.
    n = Math.max(1, n - 1);
    while (n > 1 && all(events.slice(0, n), less, once, false) + saying > height) n--;
  }
  const shown = events.slice(0, n);
  const more = events.length - n;
  let left = height - all(shown, less, once, false);
  const said = more > 0 && left >= saying;
  if (said) left -= saying;
  // What's left over goes to the names that need it, a line each at a time.
  const needs = shown.map((e) => linesOf(e, less));
  const lines = shown.map(() => 1);
  for (let most = 2; most <= MOST_LINES; most++) {
    needs.forEach((need, i) => {
      if (need < most || lines[i] < most - 1 || left < line(less.title)) return;
      lines[i] = most;
      left -= line(less.title);
    });
  }
  return { shown, more, said, type: less, lines, where: false, squeeze: ways.length + needs.reduce((sum, need, i) => sum + need - lines[i], 0) + more * 10 };
}

/** A day in a list: its date beside its events, a line for each. */
export interface ListedDay {
  day: Day;
  shown: DayEvent[];
  /** How many aren't shown, and whether there's a line to say so on. */
  more: number;
  said: boolean;
}

/** Today, then the days with something on them, as far as there's height for; `least` is how high a date is. */
export function listDays(days: Day[], height: number, { line, least, gap }: { line: number; least: number; gap: number }): ListedDay[] {
  const listed: ListedDay[] = [];
  let left = height + gap;
  for (const day of days.filter((d) => d.today || d.events.length)) {
    if (left < least + gap) break;
    const lines = Math.max(1, Math.floor((left - gap) / line));
    const fits = day.events.length <= lines;
    const shown = fits ? day.events : day.events.slice(0, Math.max(1, lines - 1));
    listed.push({ day, shown, more: day.events.length - shown.length, said: lines > 1 });
    left -= Math.max(least, Math.max(1, fits ? shown.length : lines) * line) + gap;
  }
  return listed;
}
