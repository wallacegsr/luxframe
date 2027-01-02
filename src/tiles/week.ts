import { css, html, nothing } from 'lit';
import { calendarColor, ownColor, type CalendarEvent, type Forecast } from '../data';
import { t, tn } from '../i18n';
import { icon } from '../icons';
import type { Letters } from '../letters';
import type { DotCard } from '../nothing/card';
import { figure, lettering, skyPicture } from '../nothing/dots';
import { skyIcon, skyIconStyles } from '../sky-icons';
import type { Story } from '../story/card';
import { floorFor } from '../story/stage';
import { doodle, underLine } from '../story/week';
import { formatDate } from '../time';
import type { CalendarRef, HomeAssistant } from '../types';
import { daysOf, fitDay, lineOf, listDays, planWeek, weatherOn, type Day, type DayEvent, type EventType, type WeekPlan } from '../week';

// The days ahead side by side, each with its date over what's on it: between
// thin lines on LuxFrame's glass and in Home Assistant's theme, as pages hung
// from a line in Storybook, and under dates in dots in Nothing. Where there
// isn't the width for that, they're in a list.

export interface WeekView {
  hass?: HomeAssistant;
  calendars: string[];
  /** As they're written, for the colors they're given. */
  refs?: CalendarRef[];
  /** Undefined until they've come. */
  events?: CalendarEvent[];
  count: number;
  /** What the weather will be, where that's to be said. */
  daily: Forecast[];
  /** How large words come out on it. */
  letters: Letters;
  /** In Storybook, whether there's a floor with today's date and what's next on it. */
  footer: boolean;
}

const degrees = (n: number | undefined): string => (n === undefined ? '' : `${Math.round(n)}°`);

/** A date's parts as they're said where Home Assistant is: "Fri", "1" and "Jan". */
function partsOf(hass: HomeAssistant | undefined, date: Date) {
  const say = (options: Intl.DateTimeFormatOptions) => formatDate(hass, date, options).replace(/\.$/, '');
  return { weekday: say({ weekday: 'short' }), number: String(date.getDate()), month: say({ month: 'short' }) };
}

/** What one column has: how wide its words can be, how high its events, and how large they are. */
interface Column {
  width: number;
  height: number;
  type: EventType;
}

/** How an event's bar is drawn: in its calendar's color, or in Nothing in dots of its own kind. */
type Bar = (e: CalendarEvent) => unknown;

const colored =
  ({ calendars, refs }: WeekView): Bar =>
  (e) =>
    html`<i class="wk-bar" style="background: ${calendarColor(calendars, e.calendar, refs)}"></i>`;

const dotted =
  ({ calendars, refs }: WeekView): Bar =>
  (e) => {
    const own = ownColor(refs, e.calendar);
    return html`<i class="wk-bar ${own ? '' : `dots-${Math.max(0, calendars.indexOf(e.calendar)) % 4}`}" style=${own ? `--bar: ${own}` : nothing}></i>`;
  };

const free = () => html`<div class="wk-free">${icon('check', 15)}<span>${t('No events')}</span></div>`;
const moreOf = (n: number) => (n ? html`<div class="wk-more">${tn('{n} more', '{n} more', n)}</div>` : nothing);

/** A day's events one under the other, as many as there's room for. */
function eventsIn(view: WeekView, { events }: Day, { width, height, type: usual }: Column, bar: Bar) {
  if (!view.events) return html`<div class="wk-bones" aria-hidden="true"><div class="bone"></div><div class="bone"></div></div>`;
  if (!events.length) return free();
  const { letters } = view;
  const { shown, more, said, lines, where, type } = fitDay(events, width, height, usual, letters);
  const { small } = type;
  return html`<div class="wk-events" role="list" style=${type === usual ? nothing : styleOf(type)}>${shown.map(
    ({ event, when }, i) => html`<div class="wk-event" role="listitem">
      ${bar(event)}
      <div class="wk-words">
        <div class="wk-title" style="-webkit-line-clamp: ${lines[i]}">${event.summary}</div>
        <div class="wk-when">${letters.width(when, small) + small + 7 < width ? icon('clock', small) : nothing}<span>${when}${more && !said ? ` +${more}` : nothing}</span></div>
        ${where && event.location ? html`<div class="wk-when"><span>${event.location}</span></div>` : nothing}
      </div>
    </div>`,
  )}${said ? moreOf(more) : nothing}</div>`;
}

const styleOf = ({ title, small, gap }: EventType): string => `--title: ${title}px; --title-line: ${lineOf(title)}px; --small: ${small}px; --small-line: ${lineOf(small)}px; --between: ${gap}px`;
const typeFor = (column: number, room: number): EventType =>
  room >= 380 ? { title: 17, small: 15, gap: 15 } : column >= 168 ? { title: 16, small: 14, gap: 11 } : { title: 15, small: 13, gap: 9 };

/** Every day in its place on the grid, drawn by `cell`. */
const grid = ({ across, down, today }: WeekPlan, days: Day[], type: EventType, cls: string, cell: (day: Day, i: number, place: string) => unknown) =>
  html`<div class="wk-grid ${cls}" style="grid-template: repeat(${down}, minmax(0, 1fr)) / repeat(${across}, minmax(0, 1fr)); ${styleOf(type)}">${days.map((day, i) =>
    cell(day, i, day.today && today > 1 ? 'grid-column: span 2' : ''),
  )}</div>`;

/** Which column a day is in. */
const columnOf = ({ across, today }: WeekPlan, i: number): number => (i ? i + today - 1 : 0) % across;

/** The days as rows: a date beside a line for each of its events, or two where a name and a time don't fit on one. */
function list(view: WeekView, days: Day[], [width, height]: readonly number[], date: (day: Day) => unknown, bar: Bar) {
  if (!view.events) return html`<div class="wk-bones" aria-hidden="true"><div class="bone"></div><div class="bone"></div><div class="bone"></div></div>`;
  const stacked = width < 230;
  // With little room beside a name, no time says "All day" as well.
  const row = (e: DayEvent, more: number) =>
    html`<div class="wk-row" role="listitem">${bar(e.event)}<span class="wk-title">${e.event.summary}</span><span class="wk-at">${e.whole && !stacked && width < 300 ? nothing : e.when}${more ? ` +${more}` : nothing}</span></div>`;
  const line = Math.ceil((stacked ? 41 : 27) * Math.max(1, view.letters.scale));
  return html`<div class="wk-list ${stacked ? 'stacked' : ''}" style="${styleOf({ title: 15, small: 13, gap: 9 })}; --row: ${line}px">${listDays(days, height, { line, least: 44, gap: 15 }).map(
    ({ day, shown, more, said }) =>
      html`<div class="wk-day">${date(day)}<div class="wk-rows" role="list">${shown.length ? shown.map((e) => row(e, said ? 0 : more)) : free()}${said ? moreOf(more) : nothing}</div></div>`,
  )}</div>`;
}

// ---- LuxFrame's glass, and Home Assistant's theme -----------------------------------------------------

export function weekGlass(view: WeekView, [w, h]: readonly number[], ha: boolean) {
  const pad = w < 260 || h < 170 ? 14 : 18;
  const [across, down] = [w - pad * 2, h - pad * 2];
  const plan = planWeek(view.count, across, down);
  const days = daysOf(view.hass, view.events ?? [], plan?.shown ?? view.count);
  const weather = (day: Day) => {
    const f = weatherOn(view.daily, day.date);
    return f ? html`<span class="wk-sky">${skyIcon(f.condition, false, 22)}${degrees(f.temperature)}</span>` : nothing;
  };
  if (!plan) {
    const date = (day: Day) => {
      const { weekday, number } = partsOf(view.hass, day.date);
      return html`<div class="wk-date small"><span class="wk-weekday">${weekday}</span><b class=${day.today ? 'now' : ''}>${number}</b></div>`;
    };
    return { pad, cls: ha ? 'wk-ha' : '', body: list(view, days, [across, down], date, colored(view)) };
  }
  const gap = 24;
  const rowGap = 18;
  const column = (across - gap * (plan.across - 1)) / plan.across;
  const room = (down - rowGap * (plan.down - 1)) / plan.down;
  const flat = room < 156;
  const type = typeFor(column, room);
  const size: Column = { width: column - 14, height: room - (flat ? 38 : 10 + 56 * view.letters.scale), type };
  const body = grid(plan, days, type, flat ? 'flat' : '', (day, i, place) => {
    const { weekday, number, month } = partsOf(view.hass, day.date);
    return html`<section class="wk-column ${columnOf(plan, i) ? 'ruled' : ''}" style=${place} aria-label=${formatDate(view.hass, day.date)}>
      <div class="wk-date"><span class="wk-weekday">${weekday}</span><span class="wk-number"><b class=${day.today ? 'now' : ''}>${number}</b><span class="wk-month">${month}</span></span>${weather(day)}</div>
      ${eventsIn(view, day, day.today && plan.today > 1 ? { ...size, width: column * 2 + gap - 14 } : size, colored(view))}
    </section>`;
  });
  return { pad, cls: ha ? 'wk-ha' : '', body };
}

// ---- Storybook --------------------------------------------------------------------------------------------

/** How far the line hangs down, `x` from 0 to 1 along it, in pixels. */
const sag = (x: number, deep: number): number => Math.round(deep * (1 - (2 * x - 1) ** 2));

export function weekStory(view: WeekView, story: Story, label: string, open: () => void) {
  const [w, h] = story.box ?? [285, 202];
  // Without the floor, the days have all of its height, and nothing stands under them.
  const wall = h - (view.footer ? Math.round(floorFor(h)) : 0);
  const side = w < 200 ? 8 : w < 430 ? 12 : 20;
  const margin = w < 200 ? 10 : 14;
  const across = w - side * 2;
  const now = new Date();
  const ahead = daysOf(view.hass, view.events ?? [], view.count);
  const next = ahead.flatMap((d) => d.events.map((e) => ({ ...e, d }))).find((e) => e.d.today || e.event.start >= now);
  const floor = !view.footer ? { floor: 0 } : {
    state: formatDate(view.hass, now),
    place: !view.events ? undefined : next ? `${next.event.summary} · ${next.d.today ? next.when : `${partsOf(view.hass, next.d.date).weekday}, ${next.when}`}` : t('Nothing coming up'),
  };
  // Things on the floor where there's the height for them under the pages.
  const things = view.footer && wall >= 300;
  const foot = things ? Math.round(Math.min(130, Math.max(66, wall * 0.22))) : 12;
  const plan = planWeek(view.count, across, wall - foot - 22, 126, 128);
  const scene = things ? underLine(w, wall, (foot - 6) / 84) : { scene: () => ({ pieces: [], pad: 0, gap: 0 }), tall: 100, key: ['week'] };
  const bar = colored(view);
  let page: unknown;
  if (!plan) {
    const date = (day: Day) => {
      const { weekday, number } = partsOf(view.hass, day.date);
      return html`<div class="wk-leaf ${day.today ? 'now' : ''}"><span>${weekday}</span><b>${number}</b></div>`;
    };
    page = html`<div class="wk-wall" style="--foot: ${foot}px; --wk-side: ${side}px; padding-top: ${side === 8 ? 8 : 12}px"><div class="wk-paper" style="padding-inline: ${margin}px">${list(view, ahead, [across - margin * 2, wall - foot - 24 - (side === 8 ? 8 : 12)], date, bar)}</div></div>`;
  } else {
    const days = ahead.slice(0, plan.shown);
    const gap = 12;
    const rowGap = 16;
    const deep = plan.down > 1 ? 4 : Math.min(12, plan.across * 1.6);
    const column = (across - gap * (plan.across - 1)) / plan.across;
    const room = (wall - foot - 22 - deep - rowGap * (plan.down - 1)) / plan.down;
    const type = typeFor(column - 16, room);
    const sizeOf = (flat: boolean): Column => ({ width: column - 34, height: room - (flat ? 33 : 75), type });
    const squeeze = ({ width, height }: Column) => days.reduce((n, day) => n + fitDay(day.events, width, height, type, view.letters).squeeze, 0);
    // A short page has its date in its binding, and so does a taller one that's without the floor to fit more on, if it does.
    const flat = room < 186 || (!view.footer && room < 260 && squeeze(sizeOf(true)) < squeeze(sizeOf(false)));
    const size = sizeOf(flat);
    /** Where each page's peg is along the line, from 0 to 1. */
    const peg = (i: number) => (columnOf(plan, i) + (i === 0 ? plan.today / 2 : 0.5)) / plan.across;
    const strings = Array.from({ length: plan.down }, (_, row) => {
      const pegs = days.flatMap((_d, i) => (Math.floor((i ? i + plan.today - 1 : 0) / plan.across) === row ? [peg(i)] : []));
      const points = [-0.06, ...pegs, 1.06];
      const at = (x: number) => 8 + sag(Math.min(1, Math.max(0, x)), deep);
      const d = points.map((x, i) => (i ? `Q${(((points[i - 1] + x) / 2) * 1000).toFixed(0)} ${(at(points[i - 1]) + at(x)) / 2 + 4} ${(x * 1000).toFixed(0)} ${at(x)}` : `M${x * 1000} ${at(x) - 5}`)).join('');
      return html`<svg class="wk-string" style="top: ${Math.round(row * (room + rowGap))}px" viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true"><path d=${d} /></svg>`;
    });
    page = html`<div class="wk-wall" style="--foot: ${foot}px; --wk-side: ${side}px; --row-gap: ${rowGap}px; --hang: ${12 + deep}px">${strings}${grid(plan, days, type, `pages ${flat ? 'flat' : ''}`, (day, i, place) => {
      const { weekday, number, month } = partsOf(view.hass, day.date);
      const f = weatherOn(view.daily, day.date);
      const weather = f ? html`<span class="wk-sky">${skyIcon(f.condition, false, flat ? 20 : 26)}${degrees(f.temperature)}</span>` : nothing;
      return html`<section class="wk-page ${day.today ? 'now' : ''}" style="${place}; --drop: ${sag(peg(i), deep)}px" aria-label=${formatDate(view.hass, day.date)}>
        <i class="wk-peg" aria-hidden="true"></i>
        <div class="wk-binding"><span>${weekday}${flat ? html` <b>${number}</b>` : nothing}</span>${flat && f ? weather : html`<span class="wk-month">${month}</span>`}</div>
        ${flat ? nothing : html`<div class="wk-number"><b>${number}</b>${weather}</div>`}
        ${eventsIn(view, day, day.today && plan.today > 1 ? { ...size, width: column * 2 + gap - 34 } : size, bar)}
        ${view.events && !day.events.length && size.height >= 119 ? doodle(day.date.getDay()) : nothing}
      </section>`;
    })}</div>`;
  }
  return story.tile({ wall: 'study', ...scene, ...floor, page }, label, open, 'wk');
}

// ---- Nothing -------------------------------------------------------------------------------------------------

export function weekDots(view: WeekView, dots: DotCard, label: string, open: () => void) {
  const { w, h, pad, dense } = dots.size;
  const [across, down] = [w - pad * 2, h - pad * 2];
  const plan = planWeek(view.count, across, down);
  const days = daysOf(view.hass, view.events ?? [], plan?.shown ?? view.count);
  const bar = dotted(view);
  const dated = (day: Day, width: number, high: number) => figure(partsOf(view.hass, day.date).number, width, high, dense, { cls: day.today ? 'wk-now' : '' });
  if (!plan) {
    const date = (day: Day) => html`<div class="wk-date small"><span class="wk-weekday">${partsOf(view.hass, day.date).weekday}</span>${dated(day, 40, 21)}</div>`;
    return dots.tile(html`<div class="nt-main">${list(view, days, [across, down], date, bar)}</div>`, label, open, 'wk');
  }
  const gap = 24;
  const rowGap = 18;
  const column = (across - gap * (plan.across - 1)) / plan.across;
  const room = (down - rowGap * (plan.down - 1)) / plan.down;
  const flat = room < 156;
  const type = typeFor(column, room);
  const size: Column = { width: column - 14, height: room - (flat ? 36 : 76), type };
  const body = grid(plan, days, type, flat ? 'flat' : '', (day, i, place) => {
    const { weekday, month } = partsOf(view.hass, day.date);
    const f = weatherOn(view.daily, day.date);
    return html`<section class="wk-column ${columnOf(plan, i) ? 'ruled' : ''}" style=${place} aria-label=${formatDate(view.hass, day.date)}>
      <div class="wk-date">${lettering(weekday, { width: column * 0.6, cell: 2, dense, cls: 'wk-weekday' }).words}
        <span class="wk-number">${dated(day, column * 0.5, flat ? 21 : 35)}${flat ? nothing : html`<span class="wk-month">${month}</span>`}</span>
        ${f ? html`<span class="wk-sky">${skyPicture(f.condition, 14, dense)}${degrees(f.temperature)}</span>` : nothing}</div>
      ${eventsIn(view, day, day.today && plan.today > 1 ? { ...size, width: column * 2 + gap - 14 } : size, bar)}
    </section>`;
  });
  return dots.tile(body, label, open, 'wk');
}

// ---- What they look like ------------------------------------------------------------------------------------------

export const weekStyles = [
  skyIconStyles,
  css`
    .tile.week {
      display: block;
      padding: var(--pad);
    }

    .wk-grid {
      flex: 1;
      display: grid;
      gap: 18px 24px;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }

    .wk-column {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
      min-height: 0;
    }

    /* A line between two days, in the middle of the gap. */
    .wk-column.ruled::before {
      content: '';
      position: absolute;
      inset: 0 auto 0 -13px;
      width: 1px;
      background: color-mix(in srgb, var(--lf-text) 18%, transparent);
    }

    .wk-date {
      position: relative;
      flex: none;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      line-height: 1.2;
    }

    .wk-weekday {
      font-size: 15px;
    }

    .wk-number {
      display: flex;
      align-items: baseline;
      gap: 7px;
    }

    .wk-number b,
    .wk-date.small b {
      font-size: 28px;
      font-weight: 600;
      line-height: 36px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
    }

    .wk-date b.now {
      min-width: 24px;
      padding: 0 9px;
      border-radius: 12px;
      text-align: center;
      color: var(--lf-text-active);
      background: var(--lf-surface-active);
    }

    .wk-month {
      font-size: 13px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }

    .wk-sky {
      position: absolute;
      top: 0;
      right: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: 14px;
      font-weight: 600;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }

    /* One line for the date, where it's low. */
    .flat .wk-date {
      flex-direction: row;
      align-items: baseline;
      gap: 6px;
      height: 30px;
      line-height: 30px;
    }

    .flat .wk-number b {
      font-size: 21px;
      line-height: 28px;
    }

    .flat .wk-date b.now {
      padding: 0 7px;
      border-radius: 9px;
    }

    .flat .wk-sky {
      flex-direction: row;
      height: 30px;
    }

    .wk-events {
      display: flex;
      flex-direction: column;
      gap: var(--between);
      min-height: 0;
    }

    .wk-event {
      display: flex;
      gap: 10px;
      min-width: 0;
    }

    .wk-bar {
      flex: none;
      width: 4px;
      border-radius: 2px;
    }

    .wk-words {
      flex: 1;
      min-width: 0;
    }

    .wk-title {
      display: -webkit-box;
      overflow: hidden;
      font-size: var(--title, 15px);
      font-weight: 600;
      line-height: var(--title-line, 20px);
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 1;
    }

    .wk-when,
    .wk-more,
    .wk-free {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: var(--small, 13px);
      line-height: var(--small-line, 17px);
      color: var(--lf-muted);
      font-variant-numeric: tabular-nums;
    }

    .wk-when > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .wk-when svg,
    .wk-free svg {
      flex: none;
    }

    .wk-more {
      font-weight: 600;
    }

    .wk-column .wk-more,
    .wk-page .wk-more {
      margin: calc(4px - var(--between)) 0 0 14px;
    }

    .wk-free {
      font-size: var(--title, 15px);
      line-height: var(--title-line, 20px);
    }

    .wk-bones {
      display: flex;
      flex-direction: column;
      gap: 9px;
      width: 100%;
    }

    .wk-bones .bone {
      height: 13px;
      width: 84%;
    }

    .wk-bones .bone:last-child {
      width: 52%;
    }

    /* ---- As a list ---- */

    .wk-list {
      display: flex;
      flex-direction: column;
      gap: 15px;
    }

    .wk-day {
      position: relative;
      display: flex;
      gap: 12px;
      min-height: 44px;
    }

    .wk-day + .wk-day::before {
      content: '';
      position: absolute;
      inset: -8px 0 auto;
      height: 1px;
      background: color-mix(in srgb, var(--lf-text) 14%, transparent);
    }

    .wk-date.small {
      align-items: center;
      gap: 1px;
      width: 40px;
    }

    .wk-date.small .wk-weekday {
      font-size: 13px;
      line-height: 16px;
    }

    .wk-date.small b {
      font-size: 21px;
      line-height: 27px;
    }

    .wk-date.small b.now {
      padding: 0 7px;
      border-radius: 9px;
    }

    .wk-rows {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 0;
    }

    .wk-row {
      display: flex;
      align-items: center;
      gap: 9px;
      height: var(--row);
      min-width: 0;
    }

    .wk-row .wk-bar {
      height: 18px;
    }

    .wk-row .wk-title {
      flex: 1;
      display: block;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    .wk-at {
      flex: none;
      white-space: nowrap;
      font-size: 14px;
      color: var(--lf-muted);
      font-variant-numeric: tabular-nums;
    }

    .stacked .wk-day {
      gap: 10px;
    }

    .stacked .wk-leaf {
      width: 36px;
    }

    .stacked .wk-row {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-content: center;
      gap: 0 9px;
    }

    .stacked .wk-bar {
      grid-row: span 2;
      height: 33px;
    }

    .stacked .wk-title {
      font-size: 14px;
      line-height: 18px;
    }

    .stacked .wk-at {
      font-size: 13px;
      line-height: 16px;
    }

    .wk-rows .wk-more {
      height: 27px;
      margin-left: 13px;
    }

    /* ---- Home Assistant's theme: today as its calendars have it ---- */

    .wk-ha .wk-date b.now {
      color: color-mix(in srgb, var(--lf-accent) 42%, var(--lf-text));
      background: color-mix(in srgb, var(--lf-accent) 26%, transparent);
    }

    /* On white or on paper, a white cloud wouldn't show. */
    :is(.wk-ha, .wk-page) .sky-icon {
      --i-sun: #f2b632;
      --i-cloud: #a9bcc8;
      --i-dark: #7f929e;
      --i-drop: #3f86b5;
    }

    /* ---- Storybook: a page for each day, pegged to a line ---- */

    .story.wk .story-page {
      inset: 0 0 var(--ground);
    }

    .wk-wall {
      position: absolute;
      inset: 0 0 var(--foot);
      box-sizing: border-box;
      padding: 12px var(--wk-side) 0;
    }

    .wk-wall > .pages {
      position: absolute;
      inset: 0 var(--wk-side) 0;
      box-sizing: border-box;
      width: auto;
      height: auto;
      gap: var(--row-gap) 12px;
      padding-top: 12px;
    }

    .wk-string {
      position: absolute;
      left: var(--wk-side);
      width: calc(100% - var(--wk-side) * 2);
      height: 30px;
      overflow: visible;
    }

    .wk-string path {
      fill: none;
      stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
    }

    .wk-page,
    .wk-paper {
      --lf-text: var(--on-paper);
      --lf-muted: color-mix(in srgb, var(--on-paper) 76%, transparent);
      color: var(--on-paper);
      background: var(--paper);
      border-radius: 4px;
      box-shadow: 4px 4px 0 color-mix(in srgb, var(--deep) 30%, transparent);
    }

    .wk-page {
      position: relative;
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      margin-top: var(--drop);
      margin-bottom: calc(var(--hang) - 12px - var(--drop));
    }

    .wk-page > :is(.wk-events, .wk-free, .wk-bones, .wk-number) {
      margin: 0 10px;
      width: auto;
    }

    .wk-page > :is(.wk-events, .wk-free, .wk-bones) {
      margin-top: 8px;
    }

    .wk-binding {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 28px;
      padding: 0 10px;
      border-radius: 4px 4px 0 0;
      font-size: 15px;
      font-weight: 600;
      color: #fff6ea;
      background: #b8502c;
    }

    .wk-binding b {
      font-size: 17px;
    }

    .wk-binding .wk-sky {
      position: static;
      flex-direction: row;
      gap: 4px;
      height: auto;
    }

    .wk-page .wk-number {
      align-items: center;
      justify-content: space-between;
      height: 42px;
    }

    .wk-page .wk-number b {
      font-size: 32px;
    }

    .wk-page .wk-number .wk-sky {
      position: static;
      flex-direction: row;
      gap: 4px;
    }

    .wk-peg {
      position: absolute;
      top: -12px;
      left: 50%;
      z-index: 1;
      width: 9px;
      height: 17px;
      margin-left: -5px;
      border-radius: 2px;
      background: color-mix(in srgb, #e8b86a, var(--night) var(--dim));
      box-shadow: inset 0 -12px 0 -4px color-mix(in srgb, #c98f43, var(--night) var(--dim));
    }

    .wk-doodle {
      align-self: center;
      width: min(64%, 110px);
      margin: auto 0 16px;
    }

    /* Today's is yellow, as what's on is. */
    .wk-page.now {
      --paper: #ffe39b;
      --on-paper: #2b1a0e;
    }

    .wk-page.now > .wk-binding {
      background: #8f2f1c;
    }

    .wk-paper {
      box-sizing: border-box;
      height: 100%;
      padding: 12px 14px;
      overflow: hidden;
    }

    /* A small page off a calendar. */
    .wk-leaf {
      flex: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      align-self: flex-start;
      width: 42px;
      height: 44px;
      overflow: hidden;
      border-radius: 4px;
      background: color-mix(in srgb, var(--on-paper) 9%, transparent);
    }

    .wk-leaf > span {
      width: 100%;
      font-size: 12px;
      font-weight: 600;
      line-height: 16px;
      text-align: center;
      color: #fff6ea;
      background: #b8502c;
    }

    .wk-leaf > b {
      font-size: 20px;
      font-weight: 600;
      line-height: 28px;
    }

    .wk-leaf.now {
      color: #2b1a0e;
      background: #ffdb80;
    }

    .wk-leaf.now > span {
      background: #8f2f1c;
    }

    /* ---- Nothing ---- */

    .nt .wk-column.ruled::before {
      width: 2px;
      background: radial-gradient(circle, var(--faint) 1px, transparent 1.3px) 0 0 / 2px 7px;
    }

    .nt .wk-day + .wk-day::before {
      height: 2px;
      background: radial-gradient(circle, var(--faint) 1px, transparent 1.3px) 0 0 / 7px 2px;
    }

    .nt .wk-date {
      gap: 9px;
    }

    .nt .wk-number {
      align-items: flex-end;
    }

    .nt .wk-month {
      font-size: 13px;
      line-height: 1;
      color: var(--dim);
    }

    .nt .wk-now path {
      stroke: var(--red);
    }

    .nt .wk-sky {
      color: var(--dim);
    }

    .nt .flat .wk-date {
      align-items: center;
    }

    .nt .wk-date.small {
      gap: 4px;
    }

    .nt .wk-date.small .wk-weekday {
      color: var(--dim);
    }

    /* A calendar's own kind of dots, as red is the only color there is. */
    .nt .wk-bar {
      --bar: var(--fg);
      width: 5px;
      border-radius: 0;
      background: radial-gradient(circle, var(--bar) 1.8px, transparent 2.4px) 50% 0 / 5px 6px;
    }

    .nt .wk-bar.dots-1 {
      opacity: 0.42;
    }

    .nt .wk-bar.dots-2 {
      background-position: 50% -3px;
      background-size: 5px 12px;
    }

    .nt .wk-bar.dots-3 {
      width: 3px;
      margin: 0 1px;
      border-radius: 2px;
      background: var(--bar);
    }
  `,
];
