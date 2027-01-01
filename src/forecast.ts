import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { subscribeForecast, type Forecast } from './data';
import { t } from './i18n';
import { inKmh, inMm, type Moment } from './sky';
import { formatHour } from './time';
import type { HassEntity, HomeAssistant, LiveWeatherTileConfig } from './types';

// The hours and days ahead: followed while they're on the page, put in the
// same terms as the weather now, and said in a line.

/** The hours and days ahead, followed for as long as a card that shows them is on the page. */
export class ForecastWatch implements ReactiveController {
  hourly: Forecast[] = [];
  daily: Forecast[] = [];

  private _of?: string;
  private _offs: Array<Promise<(() => void) | undefined>> = [];

  constructor(private readonly _host: ReactiveControllerHost & Element) {
    _host.addController(this);
  }

  /** Follows this weather, or nothing. */
  follow(hass: HomeAssistant | undefined, id: string | undefined): void {
    const of = this._host.isConnected && hass?.connection ? id : undefined;
    if (of === this._of) return;
    this._stop();
    this._of = of;
    if (!of) return;
    const take = (kind: 'hourly' | 'daily') => (forecast: Forecast[]) => {
      if (this._of !== of) return;
      this[kind] = forecast;
      this._host.requestUpdate();
    };
    this._offs = (['hourly', 'daily'] as const).map((kind) => subscribeForecast(hass, of, kind, take(kind)));
  }

  private _stop(): void {
    this._offs.forEach((off) => void off.then((stop) => stop?.()));
    this._offs = [];
    this._of = undefined;
    this.hourly = [];
    this.daily = [];
  }

  hostDisconnected(): void {
    this._stop();
  }
}

// ---- Now, and the hours after it ------------------------------------------------------------------

const HOUR = 3_600_000;

const number = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const blowing = (speed: number | undefined, unit: unknown): Pick<Moment, 'wind' | 'speed'> =>
  speed === undefined ? {} : { wind: `${Math.round(speed)} ${unit ?? ''}`.trim(), speed: inKmh(speed, unit) };

/** An hour of the forecast, in a weather entity's own units. */
function momentOf(f: Forecast, units: HassEntity['attributes']): Moment {
  return {
    at: Date.parse(f.datetime),
    condition: f.condition ?? 'exceptional',
    temperature: number(f.temperature),
    feels: number(f.apparent_temperature),
    humidity: number(f.humidity),
    ...blowing(number(f.wind_speed), units.wind_speed_unit),
    chance: number(f.precipitation_probability),
    fall: f.precipitation === undefined || f.precipitation === null ? undefined : inMm(Number(f.precipitation), units.precipitation_unit),
    cover: number(f.cloud_coverage),
  };
}

/** The weather now: what one's own sensors say, then the weather entity, then the forecast for this hour. */
export function momentNow(
  hass: HomeAssistant | undefined,
  s: HassEntity,
  sensors: Pick<LiveWeatherTileConfig, 'temperature' | 'feels_like' | 'humidity' | 'wind'> = {},
  forecast?: Moment,
  at = Date.now(),
): Moment {
  const a = s.attributes;
  const read = (id: string | undefined) => number(id ? hass?.states[id]?.state : undefined);
  const gust = read(sensors.wind);
  return {
    ...forecast,
    at,
    condition: s.state,
    temperature: read(sensors.temperature) ?? number(a.temperature) ?? forecast?.temperature,
    feels: read(sensors.feels_like) ?? number(a.apparent_temperature) ?? forecast?.feels,
    humidity: read(sensors.humidity) ?? number(a.humidity) ?? forecast?.humidity,
    ...(gust !== undefined
      ? blowing(gust, hass?.states[sensors.wind!]?.attributes.unit_of_measurement)
      : number(a.wind_speed) !== undefined
        ? blowing(number(a.wind_speed), a.wind_speed_unit)
        : {}),
    cover: number(a.cloud_coverage) ?? forecast?.cover,
  };
}

/** Now, then each hour after it that there's a forecast for. */
export function hoursFrom(
  hass: HomeAssistant | undefined,
  s: HassEntity,
  sensors: Parameters<typeof momentNow>[2],
  hourly: Forecast[],
  at = Date.now(),
): Moment[] {
  const all = hourly.map((f) => momentOf(f, s.attributes)).filter((m) => m.at + HOUR > at);
  const current = all.find((m) => m.at <= at);
  return [momentNow(hass, s, sensors, current, at), ...all.filter((m) => m.at > at)];
}

// ---- In a line --------------------------------------------------------------------------------------

type Wet = 'rain' | 'snow' | 'storm';

/** What's coming down in a condition, if anything is. */
export function wetIn(condition: string): Wet | undefined {
  if (condition.startsWith('lightning') || condition === 'hail') return 'storm';
  if (condition.startsWith('snowy')) return 'snow';
  return condition === 'rainy' || condition === 'pouring' ? 'rain' : undefined;
}

const AHEAD = 24;

/** What turns, and when: "Rain from 5 PM to 7 PM", "Snow until 9 AM", or that nothing does. */
export function outlook(hass: HomeAssistant | undefined, hours: Moment[]): string | undefined {
  const ahead = hours.slice(0, AHEAD + 1);
  if (ahead.length < 3) return undefined;
  const from = ahead.findIndex((h) => wetIn(h.condition));
  const n = ahead.length - 1;
  if (from < 0) return t('Dry for the next {n} hours', { n });
  const wet = ahead.slice(from);
  // Whatever it is for most of it, unless it thunders.
  const kinds = wet.slice(0, wet.findIndex((h) => !wetIn(h.condition)) + 1 || undefined).map((h) => wetIn(h.condition));
  const kind: Wet = kinds.includes('storm') ? 'storm' : kinds.filter((k) => k === 'snow').length * 2 > kinds.filter(Boolean).length ? 'snow' : 'rain';
  const dry = wet.findIndex((h) => !wetIn(h.condition));
  const starts = formatHour(hass, new Date(ahead[from].at));
  const ends = dry < 0 ? undefined : formatHour(hass, new Date(wet[dry].at));
  if (!from) {
    if (!ends) return kind === 'snow' ? t('Snow for the next {n} hours', { n }) : kind === 'storm' ? t('Storms for the next {n} hours', { n }) : t('Rain for the next {n} hours', { n });
    return kind === 'snow' ? t('Snow until {time}', { time: ends }) : kind === 'storm' ? t('Storms until {time}', { time: ends }) : t('Rain until {time}', { time: ends });
  }
  if (!ends) return kind === 'snow' ? t('Snow from {time}', { time: starts }) : kind === 'storm' ? t('Storms from {time}', { time: starts }) : t('Rain from {time}', { time: starts });
  const when = { from: starts, to: ends };
  return kind === 'snow' ? t('Snow from {from} to {to}', when) : kind === 'storm' ? t('Storms from {from} to {to}', when) : t('Rain from {from} to {to}', when);
}

// ---- As a strip to drag along -------------------------------------------------------------------------

/** One hour of a strip that's written out, and where: across, from 0 to 1, and how warm of them all. */
export interface Mark {
  i: number;
  hour: Moment;
  x: number;
  y: number;
}

export interface Strip {
  hours: Moment[];
  /** One in this many is written out. */
  step: number;
  /** Every hour's place, as in a mark. */
  line: Array<[x: number, y: number]>;
  /** How wide one is, of the whole. */
  each: number;
}

/** As many hours as there's width for, one in so many of them to be written out. */
export function stripOf(hours: Moment[], width: number, least = 52): Strip | undefined {
  const most = width >= 400 ? 25 : width >= 250 ? 13 : 9;
  const there = Math.min(most, hours.length);
  if (there < 4) return undefined;
  const fits = Math.max(1, Math.floor(width / least));
  const step = [1, 2, 3, 4, 6, 8, 12].find((n) => Math.ceil(there / n) <= fits) ?? 12;
  // So that it ends with one that's written out.
  const some = hours.slice(0, there > step ? Math.floor((there - 1) / step) * step + 1 : there);
  const warm = some.map((h) => h.temperature ?? 0);
  const [low, high] = [Math.min(...warm), Math.max(...warm)];
  const line = some.map((_, i): [number, number] => [(i + 0.5) / some.length, high - low < 1 ? 0.5 : (warm[i] - low) / (high - low)]);
  return { hours: some, step, line, each: 1 / some.length };
}

/**
 * The hours of a strip that are written out while this one's shown, which is
 * always among them: as it's dragged along they all go with it, as far apart
 * as ever, rather than make way for it.
 */
export const marksOf = ({ hours, step, line }: Strip, at = 0): Mark[] =>
  hours.flatMap((hour, i) => ((i - at) % step ? [] : [{ i, hour, x: line[i][0], y: line[i][1] }]));
