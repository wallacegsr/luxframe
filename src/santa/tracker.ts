import { FLIGHT_MS, PREVIEW_SPEED, overAt, previewTime, readRoute, retime, takeoffFor, type Stop } from './route';

// Santa's route, from Google's public Santa Tracker API, which any browser may
// ask. It's asked only while there's a Santa on the dashboard, and told
// nothing about the house: how far he is from home is worked out here. The
// last route is kept on the tablet, so he flies on when the internet doesn't.

const INFO_URL = 'https://santa-api.appspot.com/info?client=web&language=en';
const KEY = 'luxframe:santa';
/** How often to ask when he takes off: in December, and the rest of the year. */
const DECEMBER_MS = 30 * 60_000;
const OTHERWISE_MS = 6 * 3_600_000;
/** After asking goes wrong: a minute, then twice as long each time. */
const RETRY_MS = 60_000;
/** The route itself is large, and rarely changes. */
const ROUTE_MS = 24 * 3_600_000;

/** What's kept on the tablet. */
interface Kept {
  url: string;
  /** When the route was fetched. */
  at: number;
  takeoff?: number;
  duration: number;
  /** As published, a list for each stop to keep it small. */
  stops: Array<[city: string, region: string, lat: number, lng: number, arrival: number, departure: number, presents: number]>;
}

/** Santa's clock: the time on it, and how fast it goes. */
export interface Clock {
  t: number;
  speed: number;
}

const ask = async (url: string): Promise<unknown> => {
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`Santa’s tracker answered ${response.status}`);
  return response.json();
};

const number = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

export class SantaTracker {
  /** His stops, timed for this year, or the next once he's been; undefined until his route is known. */
  stops?: Stop[];
  takeoff = takeoffFor(undefined, Date.now());
  duration = FLIGHT_MS;
  /** Google couldn't be asked, and there's no route kept from before. */
  lost = false;

  /** How far the tablet's own clock is behind. */
  private _behind = 0;
  private _kept?: Kept;
  private _listeners = new Set<() => void>();
  private _timer?: number;
  private _failed = 0;
  private _asking = false;
  /** When to ask next. */
  private _due = 0;

  /** Follows Santa until the function returned is called; `changed` runs when his route does. */
  follow(changed: () => void): () => void {
    this._listeners.add(changed);
    if (this._listeners.size === 1) {
      if (!this._kept) this._restore();
      // Straight away, unless this is a card Home Assistant has only moved.
      this._timer = window.setTimeout(() => void this._refresh(), Math.max(0, this._due - Date.now()));
    }
    return () => {
      this._listeners.delete(changed);
      if (this._listeners.size) return;
      window.clearTimeout(this._timer);
      this._timer = undefined;
    };
  }

  /** The time for Santa. Reading it also moves `stops` on to next year's flight when this one's over. */
  clock(preview: boolean): Clock {
    const now = Date.now() + this._behind;
    if (this._kept && now >= overAt(this.takeoff + this.duration)) this._use(this._kept, now);
    return preview ? { t: previewTime(now, this.takeoff, this.duration), speed: PREVIEW_SPEED } : { t: now, speed: 1 };
  }

  private async _refresh(): Promise<void> {
    window.clearTimeout(this._timer);
    if (this._asking) return;
    this._asking = true;
    try {
      const info = (await ask(INFO_URL)) as Record<string, unknown>;
      const now = number(info.now);
      if (info.status !== 'OK' || now === undefined) throw new Error('Santa’s tracker isn’t answering as it did');
      this._behind = now - Date.now();
      await this._update(info, now);
      this._failed = 0;
      this.lost = false;
    } catch (e) {
      if (!this._failed) console.warn('LuxFrame: couldn’t ask where Santa is.', e);
      this._failed++;
      this.lost = !this.stops;
    }
    this._asking = false;
    const usual = new Date().getMonth() === 11 ? DECEMBER_MS : OTHERWISE_MS;
    const wait = this._failed ? Math.min(RETRY_MS * 2 ** (this._failed - 1), usual) : usual;
    this._due = Date.now() + wait;
    if (!this._listeners.size) return;
    this._timer = window.setTimeout(() => void this._refresh(), wait);
    this._tell();
  }

  /** Takes up what Google says, fetching the route when it's another one or a day old. */
  private async _update(info: Record<string, unknown>, now: number): Promise<void> {
    const kept = this._kept;
    const said = Array.isArray(info.route) ? info.route[0] : undefined;
    const url = typeof said === 'string' && said.startsWith('https://') ? said : kept?.url;
    if (!url) throw new Error('Santa’s tracker has no route');
    let { stops, at } = kept?.url === url ? kept : { stops: undefined, at: 0 };
    if (!stops || now - at > ROUTE_MS) {
      try {
        stops = readRoute(await ask(url)).map((s) => [s.city, s.region, ...s.at, s.arrival, s.departure, s.presents]);
        at = now;
      } catch (e) {
        // Yesterday's will do.
        if (!stops) throw e;
      }
    }
    this._use({ url, at, stops, takeoff: number(info.takeoff), duration: number(info.duration) ?? FLIGHT_MS }, now);
    try {
      localStorage.setItem(KEY, JSON.stringify(this._kept));
    } catch {
      // Blocked or full storage: it's fetched again next time.
    }
  }

  private _use(kept: Kept, now: number): void {
    const stops = kept.stops.map(
      ([city, region, lat, lng, arrival, departure, presents]): Stop => ({ city, region, at: [lat, lng], arrival, departure, presents }),
    );
    const takeoff = takeoffFor(kept.takeoff, now, kept.duration);
    const timed = retime(stops, takeoff, kept.duration);
    this._kept = kept;
    this.takeoff = takeoff;
    this.duration = kept.duration;
    // The same route is the same list, so nothing is drawn again for it.
    if (JSON.stringify(timed) !== JSON.stringify(this.stops)) this.stops = timed;
  }

  private _restore(): void {
    try {
      const text = localStorage.getItem(KEY);
      if (text) this._use(JSON.parse(text) as Kept, Date.now());
    } catch {
      // Not there, or not readable: it's fetched.
    }
  }

  private _tell(): void {
    for (const changed of this._listeners) changed();
  }
}

/** One for every Santa on the dashboard. */
export const tracker = new SantaTracker();
