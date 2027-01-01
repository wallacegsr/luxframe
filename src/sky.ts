import type { HomeAssistant, LiveWeatherTileConfig, Season } from './types';

// What the sky is doing at some moment, now or hours from now, for each theme
// to draw: where the sun is, how much rain, snow, cloud and wind there is, and
// what's put up for the time of the year.

const MINUTE = 60_000;
const DAY = 86_400_000;

// ---- The time of day --------------------------------------------------------------------------

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

/** When the sun rises and sets, near enough the same a day or two either way. */
export interface SunTimes {
  rise: number;
  set: number;
  /** How long it's light before one and after the other. */
  twilight: number;
  /** It doesn't, for now: it's up, or down, all day. */
  always?: 'day' | 'night';
}

const within = (n: number, span: number): number => ((n % span) + span) % span;

export function sunTimes(hass: HomeAssistant | undefined, now = Date.now()): SunTimes | undefined {
  const s = hass?.states['sun.sun'];
  const [rise, set, dawn] = ['next_rising', 'next_setting', 'next_dawn'].map((key) => Date.parse(s?.attributes[key]));
  if (!s || Number.isNaN(rise) || Number.isNaN(set)) return undefined;
  const up = s.state === 'above_horizon';
  const always = (up ? set : rise) - now > DAY * 1.05 ? (up ? 'day' : 'night') : undefined;
  const light = Number.isNaN(dawn) ? 30 * MINUTE : within(rise - dawn, DAY);
  return { rise, set, twilight: Math.min(90 * MINUTE, Math.max(20 * MINUTE, light)), always };
}

/** How long the sun's low and its light is warm, after it rises and before it sets. */
const LOW = 45 * MINUTE;

/** What part of the day a moment is in; by the clock where there's no sun to go by. */
export function phaseAt(at: number, sun: SunTimes | undefined): Phase {
  if (!sun) {
    const hour = new Date(at).getHours();
    return hour >= 7 && hour < 19 ? 'day' : 'night';
  }
  if (sun.always) return sun.always;
  const since = within(at - sun.rise, DAY);
  const day = within(sun.set - sun.rise, DAY);
  if (since < LOW || since > DAY - sun.twilight) return 'dawn';
  if (since > day - LOW && since < day + sun.twilight) return 'dusk';
  return since < day ? 'day' : 'night';
}

/** Whether the sun's the one that's up, rather than the moon. */
export function sunIsUp(at: number, sun: SunTimes | undefined): boolean {
  if (!sun) return phaseAt(at, sun) === 'day';
  return sun.always ? sun.always === 'day' : within(at - sun.rise, DAY) < within(sun.set - sun.rise, DAY);
}

/** How far what's up is on its way over the sky: the sun from its rise to its set, or the moon through the night. */
export function alongAt(at: number, sun: SunTimes | undefined): number {
  if (!sun || sun.always) {
    const hour = within(new Date(at).getHours() + new Date(at).getMinutes() / 60 - 7, 24);
    return sun ? within(hour / 24 + 0.25, 1) : hour < 12 ? hour / 12 : (hour - 12) / 12;
  }
  const since = within(at - sun.rise, DAY);
  const day = within(sun.set - sun.rise, DAY);
  return since < day ? since / day : (since - day) / (DAY - day);
}

/** The next time the sun rises or sets, whichever is first. */
export function nextSun(at: number, sun: SunTimes | undefined): { sets: boolean; at: number } | undefined {
  if (!sun || sun.always) return undefined;
  const [toRise, toSet] = [within(sun.rise - at, DAY), within(sun.set - at, DAY)];
  return toSet < toRise ? { sets: true, at: at + toSet } : { sets: false, at: at + toRise };
}

// ---- The moon -----------------------------------------------------------------------------------

const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const LUNATION = 29.530588853 * DAY;

/** How far the moon is through its phases: 0 is new, 0.5 full. */
export const moonPhase = (at: number): number => within(at - NEW_MOON, LUNATION) / LUNATION;

/** The lit part of a moon `r` across its middle, around 0,0; the other way round south of the equator. */
export function moonPath(phase: number, r: number, south = false): string {
  const waxing = phase < 0.5 !== south;
  const turn = Math.cos(2 * Math.PI * phase);
  const [out, back] = waxing ? [1, turn > 0 ? 0 : 1] : [0, turn > 0 ? 1 : 0];
  return `M0 ${-r}A${r} ${r} 0 0 ${out} 0 ${r}A${(Math.abs(turn) * r).toFixed(2)} ${r} 0 0 ${back} 0 ${-r}z`;
}

/** Whether a place on the moon's face is lit, `x` and `y` from -1 to 1 across it. */
export function moonLit(phase: number, x: number, y: number, south = false): boolean {
  const edge = Math.cos(2 * Math.PI * phase) * Math.sqrt(Math.max(0, 1 - y * y));
  const along = south ? -x : x;
  return phase < 0.5 ? along > edge : along < -edge;
}

// ---- The weather ----------------------------------------------------------------------------------

/** What's said of one moment. What isn't known is left out. */
export interface Moment {
  at: number;
  /** One of Home Assistant's. */
  condition: string;
  temperature?: number;
  feels?: number;
  humidity?: number;
  /** As it's shown, with its unit, and in km/h. */
  wind?: string;
  speed?: number;
  /** Of rain or snow, in percent, and how much in an hour, in mm. */
  chance?: number;
  fall?: number;
  /** How much of the sky is clouded, in percent. */
  cover?: number;
}

/** What there is of each kind of weather, 0 (none) to 1. */
export interface Sky {
  phase: Phase;
  /** The sun or the moon can be seen, and which. */
  clear: boolean;
  sun: boolean;
  /** How far over the sky it is, from where it rises to where it sets. */
  along: number;
  /** Where the moon is in its phases, and which way round it's seen. */
  moon: number;
  south: boolean;
  cloud: number;
  rain: number;
  snow: number;
  hail: number;
  fog: number;
  wind: number;
  storm: boolean;
  season?: Season;
}

const KMH: Record<string, number> = { 'km/h': 1, kmh: 1, 'm/s': 3.6, mph: 1.609, kn: 1.852, 'ft/s': 1.097 };
/** A wind's speed in km/h, from whatever it's in. */
export const inKmh = (speed: number, unit: unknown): number => speed * (KMH[String(unit ?? '').trim()] ?? 1);
/** How much rain fell in millimeters. */
export const inMm = (amount: number, unit: unknown): number => (String(unit ?? '').startsWith('in') ? amount * 25.4 : amount);

const clamp = (n: number, least = 0, most = 1): number => Math.min(most, Math.max(least, n));
const round = (n: number): number => Math.round(n * 20) / 20;
/** A drizzle is a quarter, and 7 mm in an hour is all there can be. */
const heavy = (mm: number): number => clamp(0.25 + 0.25 * Math.log2(1 + mm));

/** What the sky is like at a moment, never less than what its condition says it is. */
export function skyAt(now: Moment, sun: SunTimes | undefined, { south = false, season }: { south?: boolean; season?: Season } = {}): Sky {
  const { condition, at, fall, cover, speed } = now;
  const is = (...names: string[]) => names.includes(condition);
  const phase = phaseAt(at, sun);
  const falls = (usual: number, least = 0.25) => round(fall ? Math.max(least, heavy(fall)) : usual);
  const some = is('partlycloudy', 'windy-variant');
  const clear = is('sunny', 'clear-night', 'windy', 'exceptional') || some;
  return {
    phase,
    clear,
    sun: sunIsUp(at, sun),
    along: Math.round(alongAt(at, sun) * 48) / 48,
    moon: Math.round(moonPhase(at) * 60) / 60,
    south,
    cloud: round(some ? clamp((cover ?? 40) / 100, 0.25, 0.7) : clear ? 0 : clamp((cover ?? 100) / 100, 0.7)),
    rain: is('pouring') ? falls(0.95, 0.85) : is('lightning-rainy') ? falls(0.75, 0.5) : is('rainy') ? falls(0.5) : is('snowy-rainy') ? falls(0.35) : 0,
    snow: is('snowy') ? falls(0.55) : is('snowy-rainy') ? falls(0.35) : 0,
    hail: is('hail') ? falls(0.6, 0.4) : 0,
    fog: is('fog') ? 1 : 0,
    wind: round(Math.max(is('windy', 'windy-variant') ? 0.6 : 0, clamp((speed ?? 10) / 60))),
    storm: is('lightning', 'lightning-rainy'),
    season,
  };
}

// ---- The time of the year ---------------------------------------------------------------------------

const SEASONS: Season[] = ['christmas', 'new-year', 'halloween'];

/** What's put up at a moment: lights through December, fireworks as the year turns, pumpkins at the end of October. */
export function seasonAt(at: number, { seasonal }: Pick<LiveWeatherTileConfig, 'seasonal'> = {}): Season | undefined {
  if (seasonal === false) return undefined;
  if (typeof seasonal === 'string' && SEASONS.includes(seasonal)) return seasonal;
  const date = new Date(at);
  const [month, day, hour] = [date.getMonth() + 1, date.getDate(), date.getHours()];
  if ((month === 12 && day === 31 && hour >= 18) || (month === 1 && day === 1 && hour < 2)) return 'new-year';
  if (month === 12 || (month === 1 && day <= 6)) return 'christmas';
  return month === 10 && day >= 25 ? 'halloween' : undefined;
}

// ---- For drawing it -----------------------------------------------------------------------------------

/** The same number from 0 to 1 every time, for where the `i`th of something goes: a star, a drop. */
export function scatter(i: number, salt = 0): number {
  const n = Math.sin(i * 127.1 + salt * 311.7 + 1.3) * 43758.5453;
  return n - Math.floor(n);
}
