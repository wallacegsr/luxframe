// Where Santa is at any moment, worked out from his route: the stops he makes,
// when he reaches and leaves each, and how many presents he has delivered by
// then. Adapted from Google Santa Tracker, Copyright Google LLC, and Santa
// Tracker for Home Assistant, Copyright 2026 Shaun Lim, both Apache License
// 2.0; see art/santa/NOTICE.md.

/** Latitude and longitude, in degrees. */
export type LatLng = readonly [number, number];

export interface Stop {
  city: string;
  region: string;
  at: LatLng;
  /** When he gets there and when he leaves, in ms. */
  arrival: number;
  departure: number;
  /** Presents delivered in all by the time he leaves. */
  presents: number;
}

export interface Santa {
  status: 'before' | 'flying' | 'stopped' | 'landed';
  at: LatLng;
  /** The way he's going, in degrees clockwise from north. */
  heading: number;
  presents: number;
  /** The last stop he left, and the one he's flying to or is at, by their places in the route. */
  from: number;
  to: number;
}

export const NORTH_POLE: LatLng = [84.6, 168];

/** A 25-hour flight, if Google doesn't say. */
export const FLIGHT_MS = 90_000_000;

/** Of the presents for a stop, how many are dropped on the way and how many once there. */
const ON_THE_WAY = 0.3;

const EARTH_KM = 6378.137;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;

/** The angle between two places seen from the middle of the Earth, in radians. */
function angle([lat1, lng1]: LatLng, [lat2, lng2]: LatLng): number {
  const [a, b] = [rad(lat1), rad(lat2)];
  const across = Math.sin(rad(lng1 - lng2) / 2);
  return 2 * Math.asin(Math.min(1, Math.sqrt(Math.sin((a - b) / 2) ** 2 + Math.cos(a) * Math.cos(b) * across ** 2)));
}

export const distanceKm = (a: LatLng, b: LatLng): number => angle(a, b) * EARTH_KM;

/** The way to set off from one place to another, in degrees from 0 to 360. */
export function headingTo([lat1, lng1]: LatLng, [lat2, lng2]: LatLng): number {
  const [a, b, dLng] = [rad(lat1), rad(lat2), rad(lng2 - lng1)];
  const heading = Math.atan2(
    Math.sin(dLng) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(dLng),
  );
  return (deg(heading) + 360) % 360;
}

/** Part of the way from one place to another, over the shortest way round the globe. */
export function between(from: LatLng, to: LatLng, part: number): LatLng {
  const whole = angle(from, to);
  const sin = Math.sin(whole);
  if (sin < 1e-6) return part < 1 ? from : to;
  const [p1, l1, p2, l2] = [rad(from[0]), rad(from[1]), rad(to[0]), rad(to[1])];
  const a = Math.sin((1 - part) * whole) / sin;
  const b = Math.sin(part * whole) / sin;
  const x = a * Math.cos(p1) * Math.cos(l1) + b * Math.cos(p2) * Math.cos(l2);
  const y = a * Math.cos(p1) * Math.sin(l1) + b * Math.cos(p2) * Math.sin(l2);
  const z = a * Math.sin(p1) + b * Math.sin(p2);
  return [deg(Math.atan2(z, Math.hypot(x, y))), deg(Math.atan2(y, x))];
}

/** The route as Google publishes it: one year's times, moved to this year's by `retime`. */
export function readRoute(published: unknown): Stop[] {
  const list = (published as { destinations?: unknown } | undefined)?.destinations;
  if (!Array.isArray(list) || list.length < 3) throw new Error('Santa’s route has no stops');
  return list.map((d) => {
    const stop: Stop = {
      city: String(d.city),
      region: String(d.region),
      at: [Number(d.location?.lat), Number(d.location?.lng)],
      arrival: Number(d.arrival),
      departure: Number(d.departure),
      presents: Number(d.presentsDelivered),
    };
    if ([...stop.at, stop.arrival, stop.departure, stop.presents].some((n) => !Number.isFinite(n))) {
      throw new Error(`Santa’s route has a stop that can’t be read: ${stop.city}`);
    }
    return stop;
  });
}

/** The route set to take off at `takeoff` and land `duration` later. */
export function retime(stops: Stop[], takeoff: number, duration: number): Stop[] {
  const start = stops[0].departure;
  const span = stops[stops.length - 1].arrival - start;
  const moved = (time: number) => Math.round(takeoff + ((time - start) / span) * duration);
  return stops.map((s) => ({ ...s, arrival: moved(s.arrival), departure: moved(s.departure) }));
}

/** Once he's home he's seen for the rest of the day, or of the next where he lands at bedtime. */
const SEEN_MS = 3 * 3_600_000;

/** When a flight that lands at `landing` is over and done with: midnight on the tablet, and it's his village again. */
export function overAt(landing: number): number {
  return new Date(landing + SEEN_MS).setHours(24, 0, 0, 0);
}

/** The takeoff to show, this year's until that's over: Google's when it's for the same year, else 10:00 UTC on Christmas Eve. */
export function takeoffFor(published: number | undefined, now: number, duration = FLIGHT_MS): number {
  const inYear = (year: number) =>
    published !== undefined && new Date(published).getUTCFullYear() === year ? published : Date.UTC(year, 11, 24, 10);
  const year = new Date(now).getFullYear();
  const takeoff = inYear(year);
  return now < overAt(takeoff + duration) ? takeoff : inYear(year + 1);
}

/** How far `t` is from `a` to `b`, from 0 to 1. */
const part = (a: number, b: number, t: number) => (b <= a ? 1 : Math.min(1, Math.max(0, (t - a) / (b - a))));

/** The first stop he hasn't left at `t`. */
function heading(stops: Stop[], t: number): number {
  let low = 0;
  let high = stops.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (stops[mid].departure > t) high = mid;
    else low = mid + 1;
  }
  return low;
}

/** Where Santa is at `t`, and what he's doing. */
export function santaAt(stops: Stop[], t: number): Santa {
  const last = stops.length - 1;
  if (t >= stops[last].arrival) {
    return { status: 'landed', at: stops[last].at, heading: 180, presents: stops[last].presents, from: last, to: last };
  }
  const to = heading(stops, t);
  if (to === 0) return { status: 'before', at: NORTH_POLE, heading: 180, presents: 0, from: 0, to: 1 };
  const [left, next] = [stops[to - 1], stops[to]];
  const there = t >= next.arrival;
  const flown = there ? 1 : part(left.departure, next.arrival, t);
  const given = there ? ON_THE_WAY + part(next.arrival, next.departure, t) * (1 - ON_THE_WAY) : flown * ON_THE_WAY;
  return {
    status: there ? 'stopped' : 'flying',
    at: there ? next.at : between(left.at, next.at, flown),
    heading: headingTo(left.at, next.at),
    presents: Math.round(left.presents + (next.presents - left.presents) * given),
    from: to - 1,
    to,
  };
}

/** The stop nearest to home, leaving out his own at either end. */
export function nearestStop(stops: Stop[], home: LatLng): Stop {
  return stops.slice(1, -1).reduce((best, s) => (distanceKm(home, s.at) < distanceKm(home, best.at) ? s : best));
}

// ---- A preview, for the rest of the year -------------------------------------

/** How many times faster than the real thing a preview goes: 25 hours in 25 minutes. */
export const PREVIEW_SPEED = 60;
/** How long a preview shows the village before, and the landing after. */
const PREVIEW_BEFORE_MS = 20_000;
const PREVIEW_AFTER_MS = 30_000;

/**
 * The time on Santa's clock while previewing: the whole flight over and over,
 * from the time of day alone, so every tablet shows the same one.
 */
export function previewTime(now: number, takeoff: number, duration: number): number {
  const round = PREVIEW_BEFORE_MS + duration / PREVIEW_SPEED + PREVIEW_AFTER_MS;
  return takeoff + ((now % round) - PREVIEW_BEFORE_MS) * PREVIEW_SPEED;
}
