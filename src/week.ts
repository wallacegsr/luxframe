import { addDays, sameDay, startOfDay, type CalendarEvent, type Forecast } from './data';
import { t } from './i18n';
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

/** About how wide words come out at a size: Chinese and Japanese letters are twice as wide. */
export const widthOf = (text: string, size: number): number => [...text].reduce((n, c) => n + (c > '\u2e7f' ? 1.9 : 1), 0) * size * 0.54;

/** On about how many lines words come out in a column this wide. */
function wrapped(text: string, size: number, width: number): number {
  const space = size * 0.28;
  let [lines, at] = [1, 0];
  for (const word of text.split(/\s+/)) {
    const w = widthOf(word, size);
    if (at && at + space + w > width) {
      lines++;
      at = 0;
    }
    // One too long for a line goes on over the next.
    lines += Math.ceil(w / width) - 1;
    at = w > width ? w % width : at + (at ? space : 0) + w;
  }
  return lines;
}

export interface DayFit {
  shown: DayEvent[];
  /** How many there isn't room for, and whether there's a line to say so on. */
  more: number;
  said: boolean;
  /** On how many lines a name can be, and whether there's room for where each is. */
  lines: number;
  where: boolean;
}

export const lineOf = (size: number): number => Math.round(size * 1.28);

/** As much of a day's events as fits in a column: all with where they are, then without, then with less of each name. */
export function fitDay(events: DayEvent[], width: number, height: number, { title, small, gap }: EventType): DayFit {
  const high = ({ event }: DayEvent, lines: number, where: boolean) =>
    Math.min(lines, wrapped(event.summary, title, width)) * lineOf(title) + lineOf(small) * (where && event.location ? 2 : 1);
  const all = (some: DayEvent[], lines: number, where: boolean) => some.reduce((sum, e, i) => sum + high(e, lines, where) + (i ? gap : 0), 0);
  for (const [lines, where] of [[3, true], [3, false], [2, false], [1, false]] as Array<[number, boolean]>) {
    if (all(events, lines, where) <= height) return { shown: events, more: 0, said: false, lines, where };
  }
  // The first always shows, however little room there is.
  let n = Math.max(1, events.length - 1);
  const said = () => all(events.slice(0, n), 1, false) + 4 + lineOf(small) <= height;
  while (n > 1 && !said()) n--;
  return { shown: events.slice(0, n), more: events.length - n, said: said(), lines: 1, where: false };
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
