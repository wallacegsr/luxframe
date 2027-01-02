import { css, html, nothing, svg } from 'lit';
import { CardThemeWatch } from '../card-theme';
import { conditionLabel, conditionName, firstWeather, type Forecast } from '../data';
import { define } from '../define';
import { openDetail } from '../entity';
import { ForecastWatch, hoursFrom, marksOf, outlook, stripOf, type Strip } from '../forecast';
import { t } from '../i18n';
import { icon, type IconName } from '../icons';
import { Ruler } from '../letters';
import { DotCard, dotStyles } from '../nothing/card';
import { figure, skyPicture } from '../nothing/dots';
import { dotSkyStyles, hourColumns, skyDisplay } from '../nothing/live-weather';
import { days as dotDays, weatherDotStyles } from '../nothing/weather';
import { Story, storyStyles } from '../story/card';
import { outside, outsideStyles } from '../story/live-weather';
import { nextSun, seasonAt, skyAt, sunTimes, type Moment, type Sky } from '../sky';
import { skyIcon, skyIconStyles } from '../sky-icons';
import { controls, glass, tileBase } from '../theme';
import { formatClock, formatDate, formatHour, onMinute } from '../time';
import type { HassEntity, LiveWeatherTileConfig } from '../types';
import '../weather-layers';
import { SizedTile } from './sized';

/** How long an hour that was dragged to stays, once it's let go of. */
const STAY_MS = 6000;
/** High enough for the hours under everything else: a medium tile, on a phone as well. */
const HIGH = 262;
/** How far the first and last hours are from the ends of Storybook's strip. */
const EDGE = 32;

const degrees = (n: number | undefined): string => `${n === undefined ? '–' : Math.round(n)}°`;

/** One thing that's said of the weather, such as how humid it is. */
interface Reading {
  label: string;
  value: string;
  icon: IconName;
}

/** What a tile shows: now, or the hour that was dragged to. */
interface WeatherView {
  s: HassEntity;
  /** Now, and the hours after it. */
  hours: Moment[];
  /** The one that's shown, and whether it's another than now. */
  shown: Moment;
  chosen: boolean;
  sky: Sky;
  temperature: string;
  label: string;
  /** Where it is, or the hour it shows. */
  title?: string;
  /** What's coming, or how likely it is to rain then. */
  line?: string;
  readings: Reading[];
  daily: Forecast[];
  /** Whether it's night at an hour. */
  dark: (hour: Moment) => boolean;
}

/** A smooth line through points. */
function curve(points: Array<[number, number]>): string {
  const px = (n: number) => n.toFixed(1);
  let d = `M${px(points[0][0])} ${px(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [before, from, to, after] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const out = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const into = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    d += `C${px(out[0])} ${px(out[1])} ${px(into[0])} ${px(into[1])} ${px(to[0])} ${px(to[1])}`;
  }
  return d;
}

/**
 * The weather as it is outside, moving: rain as heavy as it's raining, the sun
 * or the moon where it is in the sky. A finger along the hours ahead takes the
 * whole tile to one of them, and it comes back to now by itself. On LuxFrame's
 * glass the weather goes over the card, in Storybook it's over a cottage in
 * the hills, and in Nothing it's played on a display of dots.
 */
export class LuxFrameLiveWeatherTile extends SizedTile {
  static properties = { ...SizedTile.properties, _at: { state: true } };

  declare config?: LiveWeatherTileConfig;
  /** The hour that was dragged to, or none for now. */
  declare _at?: number;

  private _theme = new CardThemeWatch(this);
  private _story = new Story(this, true);
  private _dots = new DotCard(this);
  private _letters = new Ruler(this);
  private _ahead = new ForecastWatch(this);
  private _offMinute?: () => void;
  private _back?: number;

  connectedCallback(): void {
    super.connectedCallback();
    this._offMinute = onMinute(() => this.requestUpdate());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._offMinute?.();
    window.clearTimeout(this._back);
    this._at = undefined;
  }

  protected willUpdate(): void {
    this._ahead.follow(this.hass, firstWeather(this.hass, this.config?.entity)?.entity_id);
  }

  // ---- What it shows -----------------------------------------------------------------------------

  private _view(s: HassEntity): WeatherView {
    const { hass, config } = this;
    const now = Date.now();
    const sun = sunTimes(hass, now);
    const hours = hoursFrom(hass, s, config!, this._ahead.hourly, now);
    const found = this._at === undefined ? 0 : Math.max(0, hours.findIndex((h) => h.at === this._at));
    const shown = hours[found];
    const chosen = found > 0;
    const season = seasonAt(shown.at, config);
    const sky = skyAt(shown, sun, { south: (hass?.config?.latitude ?? 0) < 0, season });
    const date = new Date(shown.at);
    const hour = formatHour(hass, date);
    const next = nextSun(shown.at, sun);
    const { feels, humidity, wind, chance } = shown;
    // Some forecasts have it sunny at night.
    const clear = shown.condition === 'sunny' && sky.phase === 'night';
    const readings: Array<Reading | undefined> = [
      feels === undefined ? undefined : { label: t('Feels like'), value: degrees(feels), icon: 'range' },
      humidity === undefined ? undefined : { label: t('Humidity'), value: `${Math.round(humidity)}%`, icon: 'drop' },
      wind === undefined ? undefined : { label: t('Wind'), value: wind, icon: 'fan' },
      next && { label: next.sets ? t('Sunset') : t('Sunrise'), value: formatClock(hass, new Date(next.at)), icon: next.sets ? 'sunset' : 'sunrise' },
    ];
    return {
      s,
      hours,
      shown,
      chosen,
      sky,
      temperature: degrees(shown.temperature),
      label: clear ? t('Clear') : chosen ? (conditionName(shown.condition) ?? shown.condition) : conditionLabel(hass, s),
      title: chosen ? (date.getDate() === new Date(now).getDate() ? hour : `${t('Tomorrow')}, ${hour}`) : config!.name,
      line: chosen ? (chance === undefined ? undefined : t('Chance of rain {n}%', { n: Math.round(chance) })) : outlook(hass, hours),
      readings: readings.filter((r) => !!r),
      daily: this._ahead.daily,
      dark: (h) => skyAt(h, sun).phase === 'night',
    };
  }

  private _said = ({ title, label, temperature, line, readings }: WeatherView): string =>
    [title, label, temperature, line, ...readings.map((r) => `${r.label} ${r.value}`)].filter(Boolean).join(', ');

  private _open = (): void => void openDetail(this, firstWeather(this.hass, this.config?.entity)!.entity_id);

  // ---- Dragging along the hours ------------------------------------------------------------------

  private _to(strip: Strip, i: number): void {
    window.clearTimeout(this._back);
    const at = Math.min(strip.hours.length - 1, Math.max(0, i));
    this._at = at ? strip.hours[at].at : undefined;
  }

  /** Back to now after a while. */
  private _letGo = (): void => {
    window.clearTimeout(this._back);
    if (this._at !== undefined) this._back = window.setTimeout(() => (this._at = undefined), STAY_MS);
  };

  /** The hours ahead, which a finger goes along; `face` is how a theme draws them, `inset` from its ends. */
  private _hours(view: WeatherView, strip: Strip, face: unknown, cls = '', inset = 0) {
    const at = Math.max(0, strip.hours.indexOf(view.shown));
    const under = (e: PointerEvent) => {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const n = strip.hours.length;
      // Its first and last are this far from the ends, or else each has as much of it as the next.
      const along = (e.clientX - rect.left - inset) / (rect.width - inset * 2 || 1);
      this._to(strip, inset ? Math.round(along * (n - 1)) : Math.floor(along * n));
    };
    const { label, temperature, title } = view;
    return html`<div class="hours ${cls}" role="slider" tabindex="0" aria-label=${t('Hours ahead')} aria-valuemin="0" aria-valuemax=${strip.hours.length - 1}
      aria-valuenow=${at} aria-valuetext=${[at ? title : t('Now'), label, temperature].join(', ')}
      @click=${(e: Event) => e.stopPropagation()}
      @pointerdown=${(e: PointerEvent) => {
        if (e.button !== 0) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        under(e);
      }}
      @pointermove=${(e: PointerEvent) => {
        if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) under(e);
      }}
      @pointerup=${this._letGo}
      @pointercancel=${this._letGo}
      @keydown=${(e: KeyboardEvent) => {
        const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + 6, PageDown: at - 6, Home: 0, Escape: 0, End: Infinity }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        this._to(strip, to);
        this._letGo();
      }}>${face}</div>`;
  }

  /** An hour's name: "Now", or "5 PM". */
  private _named = (i: number, hour: Moment): string => (i ? formatHour(this.hass, new Date(hour.at)) : t('Now|short'));

  // ---- LuxFrame's glass, and Home Assistant's theme -------------------------------------------------

  private _renderGlass(view: WeatherView) {
    const [w, h] = this._story.box ?? [285, 202];
    const high = h >= HIGH;
    const pad = high && w >= 420 ? 22 : h < 170 || w < 200 ? 13 : 16;
    const [across, down] = [w - pad * 2, h - pad * 2];
    const beside = !high && w >= 430;
    const split = high && w >= 900 && view.daily.length > 1;
    const wide = Math.round(split ? across * 0.58 : beside ? across * 0.4 : across);
    const size = Math.round(Math.max(38, Math.min(h * (high ? 0.22 : 0.27), wide * 0.25, 104)));
    const { title, label, temperature, line, readings, daily } = view;
    const type = size > 76 ? 24 : size > 46 ? 19 : 17;
    const named = title || (high ? t('Now') : undefined);
    // What there's the height for, the most useful first.
    let left = down - size - type * 1.3 - (named ? 24 : 0);
    const takes = (px: number, some: unknown = true) => !!some && left >= px && ((left -= px), true);
    const strip = high && takes(116) ? stripOf(view.hours, wide) : beside && down >= 110 ? stripOf(view.hours, across - wide - pad) : undefined;
    const says = takes(24, line && line.length * 7.4 < wide) ? line : undefined;
    const many = Math.min(readings.length, Math.max(wide < 200 ? 1 : 2, Math.floor(wide / 112)));
    const rows = Math.max(1, Math.min(Math.ceil(readings.length / many), many > 1 ? 2 : 3, Math.floor((left - 14) / 46)));
    const facts = high && takes(14 + 46 * rows, readings.length);
    const short = !high && !says && left >= 22 && readings.length ? `${readings[0].label} ${readings[0].value}` : undefined;
    const week = split ? 7 : high && daily.length > 1 ? Math.min(7, Math.floor((left - 10) / 36)) : 0;
    const from = pad + Math.min(wide * 0.56, Math.max(size * 1.7, label.length * type * 0.5));
    const theme = this._theme.theme === 'ha' ? 'ha' : '';
    return html`<div class="tile glass live ${theme} ${high ? 'high' : ''}" style="--pad: ${pad}px; --size: ${size}px; --type: ${type}px" role="button" tabindex="0" aria-label=${this._said(view)}
      @click=${this._open}
      @keydown=${(e: KeyboardEvent) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        this._open();
      }}>
      <luxframe-glass-weather .sky=${view.sky} .wide=${w} .high=${h} .from=${from} .to=${beside ? wide + pad : split ? wide : w} .down=${high ? h - pad - (strip ? 116 : 0) - (facts ? 18 + 46 * rows : 0) - (week > 2 && !split ? week * 36 : 0) : h * 0.62} .solid=${!!theme}></luxframe-glass-weather>
      <div class="now" style="width: ${wide}px">
        <div class="head">
          ${named ? html`<div class="title ${view.chosen ? 'chosen' : ''}">${named}</div>` : nothing}
          <div class="temp">${temperature}</div>
          <div class="label">${label}</div>
          ${says || short ? html`<div class="line">${says ?? short}</div>` : nothing}
        </div>
        ${facts
          ? this._facts(readings.slice(0, many * rows), many)
          : nothing}
        ${strip && high ? this._hours(view, strip, this._glassHours(view, strip, wide, 104)) : nothing}
        ${week > 2 && !split ? this._glassDays(daily.slice(0, week), wide < 200 ? 'slim' : '') : nothing}
      </div>
      ${strip && beside ? this._hours(view, strip, this._glassHours(view, strip, across - wide - pad, down), 'beside') : nothing}
      ${split ? this._glassDays(daily.slice(0, week), 'beside') : nothing}
    </div>`;
  }

  /** The hours as a line of how warm it gets, over how likely it is to rain. */
  private _glassHours(view: WeatherView, strip: Strip, width: number, high: number) {
    const { hours, line, each } = strip;
    const [top, foot] = [22, 44];
    const room = high - top - foot - 6;
    const place = ([x, y]: [number, number]): [number, number] => [x * width, top + (1 - y) * room];
    const points = line.map(place);
    const at = Math.max(0, hours.indexOf(view.shown));
    const [cx, cy] = points[at];
    const ends: Array<[number, number]> = [[0, points[0][1]], ...points, [width, points[points.length - 1][1]]];
    const base = top + room + 4;
    const wet = Math.min(46, room * 0.8);
    const pill = Math.min(width - 24, Math.max(24, cx));
    return html`
      <svg class="line" width=${width} height=${high} aria-hidden="true">
        ${hours.map((h, i) =>
          h.chance && h.chance >= 10
            ? svg`<rect class="chance" x=${(points[i][0] - each * width * 0.36).toFixed(1)} width=${(each * width * 0.72).toFixed(1)} y=${(base - (h.chance / 100) * wet).toFixed(1)} height=${((h.chance / 100) * wet).toFixed(1)} rx="2.5" />`
            : nothing,
        )}
        <path class="under" d="${curve(ends)}V${base}H0z" /><path class="warm" d=${curve(ends)} />
        ${view.chosen ? svg`<path class="stem" d="M${cx.toFixed(1)} ${cy.toFixed(1)}V${base}" />` : nothing}
        <circle class="here" cx=${cx.toFixed(1)} cy=${cy.toFixed(1)} r=${view.chosen ? 6.5 : 5} />
      </svg>
      ${marksOf(strip, at).map(({ i, hour }) => {
        const [x, y] = points[i];
        const picked = view.chosen && i === at;
        return html`<div class="mark ${picked ? 'picked' : ''}" style="left: ${(picked ? pill : x).toFixed(1)}px">
          <span class="warmth" style="top: ${(y - 21).toFixed(1)}px">${degrees(hour.temperature)}</span>
          ${skyIcon(hour.condition, view.dark(hour), 24)}<span class="hour">${this._named(i, hour)}</span>
        </div>`;
      })}`;
  }

  private _glassDays(daily: Forecast[], cls = '') {
    const lows = daily.map((d) => d.templow ?? d.temperature ?? 0);
    const highs = daily.map((d) => d.temperature ?? 0);
    const least = Math.min(...lows);
    const span = Math.max(1, Math.max(...highs) - least);
    return html`<ol class="days ${cls}">${daily.map(
      (d, i) => html`<li title=${conditionName(d.condition) ?? ''}>
        <span>${i ? formatDate(this.hass, new Date(d.datetime), { weekday: 'short' }) : t('Today|short')}</span>
        ${skyIcon(d.condition, false, 24)}
        <span class="low">${degrees(d.templow)}</span>
        <span class="range"><i style="left: ${(((lows[i] - least) / span) * 100).toFixed(1)}%; right: ${(100 - ((highs[i] - least) / span) * 100).toFixed(1)}%"></i></span>
        <span>${degrees(d.temperature)}</span>
      </li>`,
    )}</ol>`;
  }

  // ---- Storybook ------------------------------------------------------------------------------------

  private _renderStory(view: WeatherView) {
    const [w, h] = this._story.box ?? [285, 202];
    const { title, label, temperature, line, readings, daily } = view;
    const words = { name: label, big: temperature };
    const said = this._said(view);
    if (h >= HIGH) {
      // The hours on paper under the hills, and the days beside them or under them.
      const pad = w >= 420 ? 16 : 10;
      const split = w >= 860 && daily.length > 1;
      const wide = Math.round(split ? (w - pad * 3) * 0.6 : w - pad * 2);
      const strip = stripOf(view.hours, wide, 62);
      const many = Math.min(readings.length, Math.max(wide < 200 ? 1 : 2, Math.floor(wide / 116)));
      const facts = h >= 360 ? readings.slice(0, h >= 440 ? Math.max(2, many * 2) : many) : [];
      const head = (line || view.chosen ? 26 : 0) + Math.ceil(facts.length / many) * 46;
      const base = pad * 2 + head + (strip ? 100 : 0);
      const week = split ? Math.floor((base - pad * 2 - 12) / 32) : Math.min(7, Math.floor((h * 0.62 - base - 24) / 32));
      const days = week > 2 && daily.length > 1 ? this._paperDays(daily.slice(0, week), w >= 400, w < 200) : nothing;
      return this._story.tile(
        {
          ...outside(view.sky),
          ...words,
          note: title ?? t('Now'),
          rows: html`<div class="below ${split ? 'split' : ''}" style="--pad: ${pad}px">
            <div class="ahead" style="width: ${wide}px">
              ${head ? html`<div class="story-state">${line ?? ''}</div>` : nothing}
              ${facts.length ? this._facts(facts, many) : nothing}
              ${strip ? this._hours(view, strip, this._paperHours(view, strip, wide), 'paper', EDGE) : nothing}
            </div>${days}
          </div>`,
          rowsHigh: base + (!split && days !== nothing ? week * 32 + 24 : 0),
        },
        said,
        this._open,
        'outside',
      );
    }
    const how = readings[0] && `${readings[0].label} ${readings[0].value}`;
    if (w >= 430 && h >= 150) {
      // The hours in a line along the bottom, each sky beside how warm it is, and what's coming at the top right.
      const { scale } = this._letters;
      const warmest = Math.max(...view.hours.slice(0, 25).map((hour) => this._letters.width(degrees(hour.temperature), 16, 600)));
      const strip = stripOf(view.hours, w - 20, Math.ceil(warmest) + 32);
      if (strip) {
        const high = Math.round(8 + Math.max(24, 20 * scale) + 18 * scale);
        const { air, coming } = this._over(view, strip, w, [line, how]);
        return this._story.tile(
          {
            ...outside(view.sky, air),
            ...words,
            note: title,
            corner: coming.length ? html`<div class="coming">${coming.map((text) => (text === line ? html`<b>${text}</b>` : html`<span>${text}</span>`))}</div>` : undefined,
            rows: this._hours(view, strip, this._paperHours(view, strip, w - 20, 24), 'paper brief', EDGE),
            rowsHigh: high + 16,
          },
          said,
          this._open,
          'outside',
        );
      }
    }
    const fits = line && this._letters.width(line, 16, 600) < w - 24;
    return this._story.tile(
      {
        ...outside(view.sky),
        ...words,
        note: title,
        state: fits ? line : how,
        place: w > 220 && fits ? how : undefined,
      },
      said,
      this._open,
      'outside',
    );
  }

  /** What there's the width for at the top right, and the part of the sky between that and the words at the left. */
  private _over(view: WeatherView, strip: Strip, w: number, lines: Array<string | undefined>) {
    const bold = (text: string | undefined, size: number) => this._letters.width(text ?? '', size, 600);
    // As wide as it gets along all of the hours, so that the sky stays where it is as they're dragged through.
    const left = 18 + Math.max(bold(view.temperature, 34), bold(view.title, 14), ...[view.label, ...strip.hours.map((hour) => conditionName(hour.condition))].map((name) => bold(name, 17)));
    const coming = lines.filter((text) => !!text).filter((text) => bold(text, 15) < w - left - 30);
    const right = coming.length ? 18 + Math.max(...[...coming, outlook(this.hass, view.hours)].map((text) => bold(text, 15))) : 0;
    const air: [number, number] = [(left + 8) / w, 1 - (right + 8) / w];
    return { coming, air: (air[1] - air[0]) * w > 90 ? air : undefined };
  }

  /** A few readings, each with what it is over it. */
  private _facts = (readings: Reading[], many: number) => html`<dl style="--many: ${many}">${readings.map(
    (r) => html`<div>${icon(r.icon, 20)}<dt>${r.label}</dt><dd>${r.value}</dd></div>`,
  )}</dl>`;

  /** The hours side by side on paper, the one that's shown in yellow. */
  private _paperHours(view: WeatherView, strip: Strip, width: number, size = 30) {
    const { hours } = strip;
    const at = Math.max(0, hours.indexOf(view.shown));
    const x = (i: number) => EDGE + (i / (hours.length - 1)) * (width - EDGE * 2);
    return html`${marksOf(strip, at).map(({ i, hour }) => html`<div class="mark ${i === at ? 'picked' : ''}" style="left: ${x(i).toFixed(1)}px">
      <span class="warm-at"><b>${degrees(hour.temperature)}</b>${skyIcon(hour.condition, view.dark(hour), size)}</span><span class="hour">${this._named(i, hour)}</span>
    </div>`)}`;
  }

  /** The days on paper, with what each will be like where there's the width to say. */
  private _paperDays(daily: Forecast[], said: boolean, slim: boolean) {
    return html`<ol class="days paper ${slim ? 'slim' : ''}">${daily.map(
      (d, i) => html`<li title=${conditionName(d.condition) ?? ''}>
        <span>${i ? formatDate(this.hass, new Date(d.datetime), { weekday: 'short' }) : t('Today|short')}</span>
        ${skyIcon(d.condition, false, 26)}<span class="what">${said ? conditionName(d.condition) ?? '' : ''}</span>
        <span class="low">${degrees(d.templow)}</span><b>${degrees(d.temperature)}</b>
      </li>`,
    )}</ol>`;
  }

  // ---- Nothing ---------------------------------------------------------------------------------------

  private _renderDots(view: WeatherView) {
    const { w, h, pad, dense, low } = this._dots.size;
    const { title, label, temperature, line, readings, daily } = view;
    const [across, down] = [w - pad * 2, h - pad * 2];
    const said = this._said(view);
    const how = readings[0] && `${readings[0].label} ${readings[0].value}`;
    const words = (width: number, lines: Array<string | undefined>, rows = 1) => {
      const { words: name } = this._dots.name(label, width, rows);
      return html`<div class="nt-words">${name}${lines.filter(Boolean).map((text) => html`<div class="nt-says">${text}</div>`)}</div>`;
    };
    if (low) {
      const badge = skyPicture(view.shown.condition, 28, dense);
      return this._dots.tile(this._dots.front({ badge, big: temperature, name: label, state: title ?? line ?? how }), said, this._open);
    }
    const columns = (strip: Strip, width: number, high: number) =>
      hourColumns(strip, Math.max(0, strip.hours.indexOf(view.shown)), width, high, dense, { dark: view.dark, named: this._named });
    const week = (height: number) => dotDays(this._dots, this.hass, daily, height);

    if (h < HIGH) {
      // The sky at the top right, and the hours beside that on a wide one.
      const beside = w >= 430;
      const plate = Math.round(across * 0.54);
      const strip = beside ? stripOf(view.hours, plate - 20, 50) : undefined;
      const wide = strip ? across - plate - pad : across;
      const art = Math.round(wide * 0.56);
      const foot = h > 170 ? 62 : 46;
      const sky = skyDisplay(view.sky, art + (strip ? 0 : pad * 0.5), down - foot + pad * 0.5, dense, `left: ${pad + wide - art}px; top: ${Math.round(pad * 0.5)}px`);
      return this._dots.tile(
        html`<div class="nt-main nt-weather ${strip ? 'nt-air' : ''}" style=${strip ? `width: ${wide}px` : nothing}>
            <div class="nt-first">${figure(temperature, wide - art - 8, Math.min(49, h * 0.24), dense)}${words(wide, h > 170 ? [title ?? line, line && !title ? undefined : how] : [title])}</div>
          </div>
          ${sky}
          ${strip ? html`<div class="nt-ahead">${this._hours(view, strip, columns(strip, plate - 20, down - 20))}</div>` : nothing}`,
        said,
        this._open,
      );
    }

    const split = w >= 860 && daily.length > 1;
    const wide = Math.round(split ? across * 0.6 : across);
    const strip = stripOf(view.hours, wide, 50);
    const many = Math.min(readings.length, Math.max(wide < 200 ? 1 : 2, Math.floor(wide / 104)));
    const bars = strip ? Math.round(Math.max(104, Math.min(136, h * (wide < 400 ? 0.24 : 0.28)))) : 0;
    const facts = h >= 380;
    // Over the words on a narrow one, and beside them on any other.
    const over = wide < 400;
    const days = !split && daily.length > 1 && h >= 560 ? Math.min(7, Math.floor((h * 0.42) / 30)) * 30 : 0;
    const first = down - bars - (facts ? 54 : 0) - (bars ? 14 : 0) - (days ? days + 14 : 0);
    const tall = over ? 42 : Math.min(70, h * 0.16);
    // Where there isn't the height over the temperature, it's beside that.
    const atop = over && first - tall - 90 + pad * 0.5 > 60;
    const artHigh = atop ? first - tall - 90 + pad * 0.5 : first - (over ? 80 : 0) + pad * 0.5;
    const artWide = atop ? wide + pad : Math.round(wide * 0.56 + pad * 0.5);
    return this._dots.tile(
      html`<div class="nt-main nt-weather" style=${split ? `flex: none; width: ${wide}px` : nothing}>
          <div class="nt-first ${over ? 'low-down' : ''}">
            ${figure(temperature, atop ? wide : wide * 0.4, tall, dense)}
            ${words(over ? wide : wide * 0.42, [title ?? t('Now'), line], over ? 1 : 2)}
          </div>
          ${facts ? this._facts(readings.slice(0, many), many) : nothing}
          ${strip ? html`<div style="height: ${bars}px">${this._hours(view, strip, columns(strip, wide, bars))}</div>` : nothing}
          ${days ? week(days) : nothing}
        </div>
        ${artHigh > 60 ? skyDisplay(view.sky, artWide, artHigh, dense, atop ? `left: ${Math.round(pad * 0.5)}px; top: ${Math.round(pad * 0.5)}px` : `left: ${pad + wide - artWide + Math.round(pad * 0.5)}px; top: ${Math.round(pad * 0.5)}px`) : nothing}
        ${split ? week(down) : nothing}`,
      said,
      this._open,
    );
  }

  protected render() {
    if (!this.config) return nothing;
    const s = firstWeather(this.hass, this.config.entity);
    if (!s) {
      const none = t('No weather');
      if (this._dots.on) return this._dots.message(none);
      return this._story.on ? this._story.message(none) : html`<div class="tile glass missing muted">${none}</div>`;
    }
    const view = this._view(s);
    if (this._dots.on) return this._renderDots(view);
    return this._story.on ? this._renderStory(view) : this._renderGlass(view);
  }

  static styles = [
    tileBase,
    glass,
    controls,
    storyStyles,
    outsideStyles,
    dotStyles,
    weatherDotStyles,
    skyIconStyles,
    css`
      .missing {
        display: grid;
        place-items: center;
        padding: 14px;
        text-align: center;
      }

      /* ---- The hours ahead ---- */

      .hours {
        position: relative;
        flex: none;
        min-width: 0;
        touch-action: pan-y;
        cursor: ew-resize;
        outline: none;
        -webkit-user-select: none;
        user-select: none;
      }

      .hours:focus-visible {
        outline: 3px solid var(--lf-accent);
        outline-offset: 3px;
        border-radius: 10px;
      }

      /* ---- LuxFrame's glass ---- */

      .live {
        display: flex;
        gap: var(--pad);
        padding: var(--pad);
        cursor: pointer;
        outline: none;
        isolation: isolate;
      }

      .live:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      .live > luxframe-glass-weather {
        z-index: -1;
      }

      /* Over a sky of its own, whatever color the theme's cards are. */
      .ha {
        --lf-text: #fff;
        --lf-muted: rgb(255 255 255 / 86%);
        color: #fff;
      }

      .now {
        flex: none;
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-width: 0;
      }

      .now .head {
        flex: 1;
        min-height: 0;
      }

      .live:not(.high) .head {
        display: flex;
        flex-direction: column;
        justify-content: center;
      }

      .title {
        display: flex;
        align-items: center;
        height: 24px;
        font-size: 15px;
        font-weight: 600;
        color: var(--lf-muted);
        white-space: nowrap;
      }

      .title.chosen {
        color: var(--lf-text);
      }

      .temp {
        margin-left: -0.03em;
        font-size: var(--size);
        font-weight: 300;
        line-height: 1;
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
      }

      .label {
        overflow: hidden;
        font-size: var(--type);
        font-weight: 600;
        line-height: 1.3;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .line {
        overflow: hidden;
        margin-top: 2px;
        font-size: 15px;
        line-height: 22px;
        color: var(--lf-muted);
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      dl {
        flex: none;
        display: grid;
        grid-template-columns: repeat(var(--many), minmax(0, 1fr));
        gap: 8px;
        margin: 0;
      }

      dl > div {
        display: grid;
        grid-template: auto auto / 20px minmax(0, 1fr);
        column-gap: 9px;
        align-items: center;
      }

      dl svg {
        grid-row: 1 / 3;
        color: var(--lf-muted);
      }

      dt,
      dd {
        overflow: hidden;
        margin: 0;
        line-height: 19px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      dt {
        font-size: 13px;
        color: var(--lf-muted);
      }

      dd {
        font-size: 16px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }

      .live .hours {
        height: 104px;
      }

      .live .hours.beside {
        flex: 1;
        height: 100%;
      }

      .line:is(svg) {
        position: absolute;
        inset: 0;
        margin: 0;
        overflow: visible;
      }

      .chance {
        fill: #86ccff;
        opacity: 0.42;
      }

      .under {
        fill: var(--lf-text);
        opacity: 0.1;
      }

      .warm,
      .stem {
        fill: none;
        stroke: var(--lf-text);
        stroke-width: 2.5;
        stroke-linecap: round;
      }

      .stem {
        stroke-width: 1.5;
        opacity: 0.6;
      }

      circle.here {
        fill: var(--lf-text);
        stroke: rgb(0 0 0 / 26%);
        stroke-width: 2;
      }

      .mark {
        position: absolute;
        top: 0;
        bottom: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        gap: 2px;
        width: 64px;
        margin-left: -32px;
      }

      .warmth {
        position: absolute;
        font-size: 14px;
        font-weight: 600;
        line-height: 16px;
        font-variant-numeric: tabular-nums;
      }

      .hour {
        padding: 0 7px;
        border-radius: 999px;
        font-size: 13px;
        line-height: 18px;
        color: var(--lf-muted);
        white-space: nowrap;
      }

      .picked .hour {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
        font-weight: 600;
      }

      .ha .picked .hour {
        color: #1c2733;
        background: #fff;
      }

      .days {
        flex: none;
        display: flex;
        flex-direction: column;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .days.beside {
        flex: 1;
        justify-content: space-evenly;
        min-width: 0;
        padding-left: var(--pad);
        border-left: 1px solid color-mix(in srgb, var(--lf-text) 16%, transparent);
      }

      .days li {
        display: grid;
        grid-template-columns: 3em 26px 2.4em minmax(0, 1fr) 2.2em;
        align-items: center;
        gap: 10px;
        height: 36px;
        font-size: 16px;
        font-variant-numeric: tabular-nums;
      }

      .days li > span:last-child {
        text-align: right;
        font-weight: 600;
      }

      .days .low {
        text-align: right;
        color: var(--lf-muted);
      }

      .range {
        position: relative;
        height: 5px;
        border-radius: 3px;
        background: color-mix(in srgb, var(--lf-text) 18%, transparent);
      }

      .range i {
        position: absolute;
        inset: 0;
        min-width: 5px;
        border-radius: 3px;
        background: linear-gradient(90deg, #8ccbff, #ffd76a);
      }

      /* ---- Storybook ---- */

      .below {
        display: flex;
        flex-direction: column;
        gap: 12px var(--pad);
        box-sizing: border-box;
        height: 100%;
        padding: var(--pad);
      }

      .below.split {
        flex-direction: row;
      }

      .ahead {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        min-width: 0;
      }

      .ahead .story-state {
        flex: none;
        height: 26px;
        font-size: 17px;
      }

      .story dl {
        grid-auto-rows: 40px;
        gap: 6px 8px;
        padding-bottom: 6px;
      }

      .story :is(dt, dl svg) {
        color: inherit;
        opacity: 0.86;
      }

      .story .sky-icon {
        --i-sun: #f2b632;
        --i-moon: #8a92c4;
        --i-cloud: #a9bcc8;
        --i-dark: #7f929e;
        --i-drop: #3f86b5;
      }

      .story .hours.paper {
        display: block;
        height: 98px;
        margin-top: auto;
        padding: 0;
        border-radius: 10px;
        overflow: visible;
      }

      .story .mark {
        top: 6px;
        bottom: 6px;
        justify-content: flex-end;
        font-size: 16px;
        line-height: 20px;
        font-variant-numeric: tabular-nums;
      }

      .warm-at {
        position: absolute;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        top: 0;
        margin-top: 4px;
      }

      .story .mark .hour {
        padding: 0;
        color: inherit;
        background: none;
        line-height: 24px;
      }

      .story .mark.picked {
        border-radius: 9px;
        color: #2b1a0e;
        background: #ffdb80;
      }

      .story .picked .sky-icon {
        --i-sun: #e08a1e;
        --i-cloud: #fffaf0;
        --i-line: #9c6a1c;
        --i-dark: #b9a98a;
        --i-moon: #6a6fa8;
      }

      .story .days.paper {
        flex: 1;
        height: auto;
        min-width: 0;
        min-height: 0;
        justify-content: space-evenly;
        gap: 0;
        padding: 6px 16px;
        border-radius: 10px;
      }

      .story .days li {
        grid-template-columns: 3em 28px minmax(0, 1fr) auto 2.4em;
        width: 100%;
        height: 32px;
        padding: 0;
      }

      .story .days b {
        text-align: right;
      }

      /* No room for more than the day, its sky, and its low and high. */
      .days.slim li {
        grid-template-columns: 2.4em 24px minmax(0, 1fr) 1.9em;
        gap: 6px;
        font-size: 15px;
      }

      .slim :is(.range, .what) {
        display: none;
      }

      .story .days.slim {
        padding: 6px 8px;
      }

      .days .what {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .nt .hours {
        height: 100%;
      }

      .nt-ahead {
        flex: 1;
        min-width: 0;
        box-sizing: border-box;
        padding: 10px;
        border-radius: 18px;
        background: var(--plate);
      }

      /* On a low, wide card they're two lines along the bottom, under all of the view. */
      .story .hours.brief {
        position: absolute;
        inset: 8px 10px;
        height: auto;
        margin: 0;
      }

      .brief .mark {
        top: 4px;
        bottom: 4px;
        gap: 0;
      }

      .brief .warm-at {
        position: static;
        flex-direction: row-reverse;
        margin: 0;
      }

      .story .brief .mark .hour {
        line-height: 18px;
      }

      .coming {
        flex: none;
        display: flex;
        flex-direction: column;
        font-size: 13px;
        line-height: 18px;
        text-align: right;
        white-space: nowrap;
      }

      .coming b {
        font-size: 15px;
        font-weight: 600;
        line-height: 20px;
      }
    `,
    dotSkyStyles,
  ];
}

define('luxframe-live-weather-tile', LuxFrameLiveWeatherTile);
