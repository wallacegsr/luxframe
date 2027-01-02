import { LitElement, css, html, nothing } from 'lit';
import {
  Poller,
  addDays,
  calendarColor,
  dayLabel,
  calendarsOf,
  fetchEvents,
  sameDay,
  startOfDay,
  type CalendarEvent,
} from '../data';
import { CardThemeWatch } from '../card-theme';
import { define } from '../define';
import { openView } from '../entity';
import { ForecastWatch } from '../forecast';
import { locale, t } from '../i18n';
import { icon } from '../icons';
import { Ruler } from '../letters';
import { onKey } from '../keys';
import { boneLineStyles, boneLines } from '../skeleton';
import { DotCard, dotStyles } from '../nothing/card';
import { figure } from '../nothing/dots';
import { Story, storyStyles } from '../story/card';
import { bare, tearOff } from '../story/objects';
import { glass, tileBase } from '../theme';
import { formatClock, formatDate } from '../time';
import type { CalendarTileConfig, HomeAssistant, TileSize } from '../types';
import { goTo } from './goto';
import { shownName } from './title';
import { weekDots, weekGlass, weekStory, weekStyles, type WeekView } from './week';

const REFRESH_MS = 5 * 60_000;
const SHOWN: Record<TileSize, number> = { s: 1, w: 2, m: 4, l: 5 };

/**
 * Coming events from one or more calendars, this month with the days that have
 * something marked, or the days ahead side by side. A tap goes to the calendar
 * page, if there is one.
 */
export class LuxFrameCalendarTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    size: { reflect: true },
    _events: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: CalendarTileConfig;
  declare size: TileSize;
  declare _events?: CalendarEvent[];

  private _poll = new Poller(this, () => this._load(), REFRESH_MS);
  private _loadedFor = '';
  private _theme = new CardThemeWatch(this);
  private _ahead = new ForecastWatch(this);
  // Measured in every theme, for a week.
  private _story = new Story(this, true);
  private _dots = new DotCard(this);
  private _letters = new Ruler(this);

  constructor() {
    super();
    this.size = 's';
  }

  private get _calendars(): string[] {
    return calendarsOf(this.hass, this.config?.entities);
  }

  private get _month(): boolean {
    return this.config?.view === 'month' && (this.size === 'm' || this.size === 'l');
  }

  /** How many days ahead a week is; none when it isn't one. */
  private get _week(): number {
    if (this.config?.view !== 'week') return 0;
    return Math.max(1, Math.min(14, Math.round(Number(this.config.days) || 7)));
  }

  protected willUpdate(): void {
    this._ahead.follow(this.hass, this._week ? this.config?.weather : undefined);
    // The first hass arrives after connecting; load as soon as it does.
    const key = `${this._calendars.join()}|${this._month}|${this._week}`;
    if (this.hass && key !== this._loadedFor) {
      this._loadedFor = key;
      this._poll.refresh();
    }
  }

  private async _load(): Promise<void> {
    if (!this.hass) return;
    const now = new Date();
    const week = this._week;
    const [start, end] = week
      ? [startOfDay(now), addDays(now, week)]
      : this._month
      ? [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1)]
      : [now, addDays(now, 14)];
    const events = await fetchEvents(this.hass, this._calendars, start, end);
    // Upcoming leaves out what has already ended today.
    this._events = this._month || week ? events : events.filter((e) => e.end > now);
  }

  private _when(e: CalendarEvent): string {
    const day = dayLabel(this.hass, e.start);
    return e.allDay ? day : `${day} · ${formatClock(this.hass, e.start)}`;
  }

  private _renderWeek(open: () => void) {
    const view: WeekView = {
      hass: this.hass,
      calendars: this._calendars,
      refs: this.config?.entities,
      events: this._events,
      count: this._week,
      daily: this._ahead.daily,
      letters: this._letters,
      footer: this.config?.footer !== false,
    };
    const next = this._events?.find((e) => e.end > new Date());
    const label = [t('Calendar'), next ? `${next.summary}, ${this._when(next)}` : this._events ? t('Nothing coming up') : ''].filter(Boolean).join(', ');
    if (this._story.on) return weekStory(view, this._story, label, open);
    if (this._dots.on) return weekDots(view, this._dots, label, open);
    const { pad, cls, body } = weekGlass(view, this._story.box ?? [585, 419], this._theme.theme === 'ha');
    return html`<div class="tile glass week ${cls}" style="--pad: ${pad}px" role="button" tabindex="0" aria-label=${label} @click=${open} @keydown=${onKey(open)}>${body}</div>`;
  }

  /** In Storybook: a calendar on the wall, and what's next on the floor or on paper beside it. */
  private _renderStory(open: () => void) {
    const now = new Date();
    const events = this._events ?? [];
    const [next] = events;
    const paper = this.size === 'm' || this.size === 'l';
    const month = formatDate(this.hass, now, { month: 'short' });
    const quiet = this._events ? t('Nothing coming up') : '';
    const page = paper
      ? html`<div class="paper ${this._month ? 'is-month' : ''}">${this._month ? this._renderMonth() : this._renderUpcoming()}</div>`
      : this.size === 'w' && next
        ? html`<div class="paper beside">${this._renderUpcoming()}</div>`
        : undefined;
    return this._story.tile(
      {
        wall: 'study',
        ...(paper ? bare() : tearOff(month, now.getDate(), !!page)),
        name: shownName(this.config, t('Calendar')),
        ...(this.config?.footer === false
          ? { floor: 0 }
          : { state: page ? formatDate(this.hass, now) : (next?.summary ?? quiet), place: page || !next ? undefined : this._when(next) }),
        page,
      },
      [t('Calendar'), next ? `${next.summary}, ${this._when(next)}` : quiet].filter(Boolean).join(', '),
      open,
    );
  }

  /** In Nothing: today's date in dots, and what's next in plain type. */
  private _renderDots(open: () => void) {
    const { w, h, pad, dense, low, roomy } = this._dots.size;
    const now = new Date();
    const events = this._events ?? [];
    const [next] = events;
    const say = (options: Intl.DateTimeFormatOptions) => formatDate(this.hass, now, options);
    const label = [t('Calendar'), next ? `${next.summary}, ${this._when(next)}` : this._events ? t('Nothing coming up') : ''].filter(Boolean).join(', ');
    const [across, down] = [w - pad * 2, h - pad * 2];
    const day = String(now.getDate());
    const date = (high: number, room: number, long: boolean) => html`<div class="nt-date">
      ${figure(day, room * 0.45, high, dense, { cls: 'today' })}
      <div class="nt-words">${this._dots.name(say({ weekday: long ? 'long' : 'short' }), room * 0.55 - 14).words}${this._dots.name(say({ month: long ? 'long' : 'short' }), room * 0.55 - 14).words}</div>
    </div>`;
    const first = next
      ? html`<div class="nt-next"><b>${next.summary}</b><span class="nt-says">${this._when(next)}</span></div>`
      : html`<div class="nt-next"><span class="nt-says">${this._events ? t('Nothing coming up') : ''}</span></div>`;
    const beside = this.size === 'w' && !low;
    const head = roomy ? 63 : Math.min(beside ? 63 : 49, (down - 50) * 0.55);
    // As many as there's the height for.
    const list = (high: number) => this._renderUpcoming(Math.max(1, Math.min(7, Math.floor((high + 12) / 54))));
    const body = low
      ? html`<div class="nt-main low">${figure(day, 90, Math.min(42, down), dense, { cls: 'today' })}${first}</div>`
      : this._month
        ? html`<div class="nt-main">${date(Math.min(49, h * 0.12), across, true)}${this._renderMonth()}</div>`
        : roomy
          ? html`<div class="nt-main nt-agenda">${date(head, across, true)}${list(down - head - 30)}</div>`
          : beside
            ? html`<div class="nt-main">${date(head, across * 0.42, true)}<span class="nt-says">${next ? t('Up next') : ''}</span></div>
                <div class="nt-side nt-agenda" style="width: ${Math.round(across * 0.52)}px">${list(down)}</div>`
            : html`<div class="nt-main">${date(head, across, false)}${first}</div>`;
    return this._dots.tile(body, label, open);
  }

  private _renderUpcoming(count = SHOWN[this.size] ?? 1) {
    const calendars = this._calendars;
    const events = (this._events ?? []).slice(0, count);
    if (!this._events) return boneLines(SHOWN[this.size] === 1 ? 2 : 4);
    if (!events.length) {
      return html`<div class="quiet">
        ${icon('calendar', 30)}
        <div class="muted">${this._events ? t('Nothing coming up') : ''}</div>
      </div>`;
    }
    // In Storybook that's the top of the page, and the title's over it.
    const head = (this.size === 'm' || this.size === 'l') && !this._dots.on && (this._story.on || shownName(this.config, t('Up next')));
    return html`
      ${head ? html`<div class=${this._story.on ? 'binding' : 'head muted'}>${t('Up next')}</div>` : nothing}
      <ul>
        ${events.map(
          (e) => html`<li>
            <span class="dot" style="background: ${calendarColor(calendars, e.calendar, this.config?.entities)}"></span>
            <span class="text">
              <span class="summary">${e.summary}</span>
              <span class="muted when">${this._when(e)}</span>
            </span>
          </li>`,
        )}
      </ul>
    `;
  }

  private _renderMonth() {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    // Weeks start on Monday, unless the locale says otherwise.
    const weekStart = (new Intl.Locale(locale(this.hass) ?? navigator.language) as any).weekInfo?.firstDay ?? 1;
    const offset = (first.getDay() - (weekStart % 7) + 7) % 7;
    const busy = new Set(
      (this._events ?? []).flatMap((e) => {
        const marks: number[] = [];
        for (let d = startOfDay(e.start); d < e.end || sameDay(d, e.start); d = addDays(d, 1)) {
          if (d.getMonth() === now.getMonth()) marks.push(d.getDate());
          if (marks.length > 31) break;
        }
        return marks;
      }),
    );
    const names = Array.from({ length: 7 }, (_, i) =>
      new Date(2024, 0, 1 + ((weekStart - 1 + i + 7) % 7)).toLocaleDateString(locale(this.hass), {
        weekday: 'narrow',
      }),
    );
    return html`
      ${this._dots.on ? nothing : html`<div class=${this._story.on ? 'binding' : 'head'}>${formatDate(this.hass, now, { month: 'long', year: 'numeric' })}</div>`}
      <div class="month" role="grid">
        ${names.map((n) => html`<span class="muted wd">${n}</span>`)}
        ${Array.from({ length: offset }, () => html`<span></span>`)}
        ${Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          return html`<span class="day ${day === now.getDate() ? 'today' : ''} ${busy.has(day) ? 'busy' : ''}">
            ${day}
          </span>`;
        })}
      </div>
    `;
  }

  protected render() {
    if (!this._calendars.length) {
      if (this._dots.on) return this._dots.message(t('No calendar'));
      return this._story.on ? this._story.message(t('No calendar')) : html`<div class="tile glass quiet muted">${t('No calendar')}</div>`;
    }
    const open = () => void (goTo(this, { type: 'calendar' }) || openView(this, { title: t('Calendar'), tile: this.config ?? { type: 'calendar' } }));
    if (this._week) return this._renderWeek(open);
    if (this._story.on) return this._renderStory(open);
    if (this._dots.on) return this._renderDots(open);
    return html`
      <div class="tile glass ${this._month ? 'is-month' : ''}" role="button" tabindex="0" @click=${open} @keydown=${onKey(open)}>
        ${this._month ? this._renderMonth() : this._renderUpcoming()}
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    boneLineStyles,
    dotStyles,
    css`
      .nt {
        --lf-surface-active: var(--red);
        --lf-text-active: #fff;
      }

      .nt-date {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .nt-date .today path {
        stroke: var(--red);
      }

      .nt-main.low > .nt-next {
        flex: 1;
      }

      .nt-next {
        min-width: 0;
        flex: 0 1 auto;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .nt-next b {
        font-size: 16px;
        font-weight: 600;
        line-height: 1.25;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .nt-main.nt-agenda {
        justify-content: flex-start;
        gap: 20px;
      }

      .nt .nt-agenda ul,
      :host([size='w']) .nt .nt-agenda ul {
        flex-direction: column;
        gap: 12px;
      }

      .nt-side.nt-agenda {
        display: flex;
        flex-direction: column;
        justify-content: center;
      }

      .nt-side.nt-agenda > ul {
        width: 100%;
        height: auto;
      }

      .nt .when {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .nt .quiet {
        align-items: flex-start;
        text-align: left;
      }

      .tile {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 8px;
        padding: 16px 18px;
        cursor: pointer;
        outline: none;
      }

      .tile:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      .quiet {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        height: 100%;
        text-align: center;
      }

      .head {
        font-size: 15px;
        font-weight: 600;
      }

      ul {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin: 0;
        padding: 0;
        list-style: none;
        min-width: 0;
      }

      li {
        display: flex;
        gap: 10px;
        min-width: 0;
      }

      .dot {
        flex: none;
        width: 4px;
        border-radius: 2px;
      }

      .text {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .summary {
        font-size: 17px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .when {
        font-size: 15px;
      }

      :host([size='w']) ul {
        flex-direction: row;
        gap: 18px;
      }

      :host([size='w']) li {
        flex: 1;
      }

      /* One above the other on a wide tile's paper. */
      :host([size='w']) .paper ul {
        flex-direction: column;
        justify-content: center;
        gap: 6px;
        height: 100%;
      }

      :host([size='w']) .paper li {
        flex: 0 1 auto;
      }

      .paper .when {
        white-space: nowrap;
      }

      .is-month {
        justify-content: flex-start;
      }

      .month {
        flex: 1;
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        align-content: space-evenly;
        gap: 2px;
        text-align: center;
        font-variant-numeric: tabular-nums;
      }

      .wd {
        font-size: 13px;
        font-weight: 600;
      }

      .day {
        position: relative;
        display: grid;
        place-items: center;
        aspect-ratio: 1;
        max-height: 34px;
        margin: auto;
        width: 100%;
        max-width: 34px;
        border-radius: 50%;
        font-size: 15px;
      }

      .day.today {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
        font-weight: 600;
      }

      .day.busy::after {
        content: '';
        position: absolute;
        bottom: 2px;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--lf-accent);
      }
    `,
    weekStyles,
  ];
}

define('luxframe-calendar-tile', LuxFrameCalendarTile);
