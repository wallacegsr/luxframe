import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pack, pictures } from '../build/santa-art';
import { renderWidgetView } from '../src/detail/views';
import { checkConfig } from '../src/frame/check';
import { useLanguage } from '../src/i18n';
import { unpack, type Art } from '../src/santa/art';
import { HERD, herdStyles, potter } from '../src/santa/herd';
import { WORLD, clearOf, facing, followCamera, legPath, mixCameras, placeLabels, project, roomFor, toScreen, turnedClear, worldCamera, type Label } from '../src/santa/map';
import {
  NORTH_POLE,
  PREVIEW_SPEED,
  between,
  distanceKm,
  headingTo,
  nearestStop,
  overAt,
  previewTime,
  readRoute,
  retime,
  santaAt,
  takeoffFor,
  type LatLng,
  type Stop,
} from '../src/santa/route';
import { countdown, distanceText, factsOf, inAbout, type LuxFrameSanta } from '../src/santa/scene';
import { hitched, reachOf } from '../src/santa/team';
import { SantaTracker, tracker } from '../src/santa/tracker';
import '../src/tiles/santa';
import type { LuxFrameConfig, SantaOptions, TileSize } from '../src/types';
import { entity, hassWith } from './helpers';

const TAKEOFF = Date.UTC(2026, 11, 24, 10);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Out from the North Pole, three stops an hour apart, and home. */
const PLACES: Array<[city: string, region: string, at: LatLng]> = [
  ['North Pole', '', NORTH_POLE],
  ['Suva', 'Fiji', [-18.1, 178.4]],
  ['Apia', 'Samoa', [-13.8, -171.8]],
  ['London', 'United Kingdom', [51.5, -0.1]],
  ['North Pole', '', NORTH_POLE],
];
/** As Google publishes it, with an old year's times: he's a quarter of an hour at each stop. */
const published = (at = Date.UTC(2019, 11, 24, 10)) => ({
  destinations: PLACES.map(([city, region, [lat, lng]], i) => ({
    city,
    region,
    location: { lat, lng },
    arrival: at + i * HOUR - (i && 15 * MINUTE),
    departure: at + i * HOUR,
    presentsDelivered: i * 1000,
  })),
});
const DURATION = 4 * HOUR - 15 * MINUTE;
const stops: Stop[] = retime(readRoute(published()), TAKEOFF, DURATION);

const WAYS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
const LANDING = TAKEOFF + DURATION;
const NEXT_TAKEOFF = Date.UTC(2027, 11, 24, 10);

const home = (latitude: number, longitude: number) => hassWith(entity('zone.home', '0', { latitude, longitude })).hass;

beforeEach(() => void useLanguage(undefined));
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe('the route', () => {
  test('is moved to this year, start to finish', () => {
    expect(stops[0].departure).toBe(TAKEOFF);
    expect(stops[4].arrival).toBe(TAKEOFF + DURATION);
    expect(stops[1].departure - stops[1].arrival).toBe(15 * MINUTE);
    // Twice as long a flight is twice as long at each stop.
    expect(retime(stops, 0, DURATION * 2)[1].arrival).toBe(90 * MINUTE);
  });

  test.each([
    ['nothing', undefined],
    ['something else', { destinations: 'none' }],
    ['too few stops', { destinations: published().destinations.slice(0, 2) }],
    ['a stop that’s nowhere', { destinations: published().destinations.map((d) => ({ ...d, location: undefined })) }],
  ])('isn’t taken from %s', (_, route) => {
    expect(() => readRoute(route)).toThrow('Santa’s route');
  });

  test('takes off when Google says, unless that was last year', () => {
    const now = Date.UTC(2026, 10, 1);
    expect(takeoffFor(TAKEOFF + 1485, now)).toBe(TAKEOFF + 1485);
    expect(takeoffFor(Date.UTC(2025, 11, 24, 9), now)).toBe(TAKEOFF);
    expect(takeoffFor(undefined, now)).toBe(TAKEOFF);
  });

  test('is over at midnight, but never before he’s been seen home', () => {
    const at = (...time: [number, number, number, number?]) => new Date(2026, 11, ...time).getTime();
    // Home before dawn in America, after lunch in Europe, and late in the evening in Asia.
    expect(overAt(at(25, 3, 0))).toBe(at(26, 0, 0));
    expect(overAt(at(25, 12, 0))).toBe(at(26, 0, 0));
    expect(overAt(at(25, 20, 59))).toBe(at(26, 0, 0));
    expect(overAt(at(25, 21, 0))).toBe(at(27, 0, 0));
    expect(overAt(at(26, 0, 59))).toBe(at(27, 0, 0));
  });

  test('is next year’s once this year’s is over', () => {
    const over = overAt(LANDING);
    const google = TAKEOFF + 1485;
    expect(takeoffFor(google, over - 1, DURATION)).toBe(google);
    expect(takeoffFor(google, over, DURATION)).toBe(NEXT_TAKEOFF);
    expect(takeoffFor(undefined, over, DURATION)).toBe(NEXT_TAKEOFF);
    // Google's own as soon as it has one, before the new year or in it.
    const [soon, january] = [NEXT_TAKEOFF - 1485, new Date(2027, 0, 1).getTime()];
    expect([takeoffFor(soon, over, DURATION), takeoffFor(soon, january, DURATION)]).toEqual([soon, soon]);
    expect(takeoffFor(google, january, DURATION)).toBe(NEXT_TAKEOFF);
  });

  test('has him at each of its moments, to the millisecond', () => {
    const at = (t: number) => {
      const { status, from, to, presents } = santaAt(stops, t);
      return [status, from, to, presents];
    };
    const [, first, second] = stops;
    expect(at(TAKEOFF - 1)).toEqual(['before', 0, 1, 0]);
    expect(at(TAKEOFF)).toEqual(['flying', 0, 1, 0]);
    // Three in ten of a stop's presents are dropped on the way there.
    expect(at(first.arrival - 1)).toEqual(['flying', 0, 1, 300]);
    expect(at(first.arrival)).toEqual(['stopped', 0, 1, 300]);
    expect(at(first.departure - 1)).toEqual(['stopped', 0, 1, 1000]);
    expect(at(first.departure)).toEqual(['flying', 1, 2, 1000]);
    expect(at(second.arrival)).toEqual(['stopped', 1, 2, 1300]);
    expect(at(TAKEOFF + DURATION - 1)[0]).toBe('flying');
    expect(at(TAKEOFF + DURATION)).toEqual(['landed', 4, 4, 4000]);
    expect(at(TAKEOFF + 5 * 24 * HOUR)[0]).toBe('landed');
  });

  test('goes the short way round, over the date line too', () => {
    const [suva, apia] = [stops[1].at, stops[2].at];
    const [, lng] = between(suva, apia, 0.5);
    expect(Math.abs(lng)).toBeGreaterThan(171);
    expect(headingTo(suva, apia)).toBeGreaterThan(45);
    expect(headingTo(suva, apia)).toBeLessThan(90);
    expect(distanceKm(suva, apia)).toBeCloseTo(1146, -2);
    expect(between(suva, suva, 0.5)).toEqual(suva);
  });

  test('has a stop nearest home, never his own', () => {
    expect(nearestStop(stops, [48.9, 2.4]).city).toBe('London');
    expect(nearestStop(stops, [84, 168]).city).not.toBe('North Pole');
  });

  test('is flown over and over in a preview', () => {
    const round = 20_000 + DURATION / PREVIEW_SPEED + 30_000;
    const start = Math.ceil(TAKEOFF / round) * round;
    const status = (after: number) => santaAt(stops, previewTime(start + after, TAKEOFF, DURATION)).status;
    expect([status(0), status(19_999), status(20_000), status(round - 30_000), status(round - 1), status(round)]).toEqual([
      'before', 'before', 'flying', 'landed', 'landed', 'before',
    ]);
  });
});

describe('the map', () => {
  const [w, h] = [1280, 800];

  test('has the whole world across the screen, home in the middle', () => {
    const cam = worldCamera(w, h, -105);
    expect(cam.scale).toBe(w / WORLD);
    expect(toScreen(project([0, -105]), cam, w, h).x).toBeCloseTo(w / 2);
    // Fiji is nearer going west than all the way round east.
    expect(toScreen(project([-18, 178]), cam, w, h).x).toBeLessThan(w / 2);
  });

  test('keeps him in sight on a screen too short for it all', () => {
    for (const lat of [70, 40, 0, -33, -54]) {
      const at: LatLng = [lat, 20];
      const { y } = toScreen(project(at), worldCamera(400, 170, 0, at, 120), 400, 170);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(120);
    }
  });

  test('puts him clear of the panel', () => {
    const half = { x: 60, y: 63 };
    const panel = { right: 700, top: 300 };
    const seen = toScreen(project([10, 20]), followCamera(w, [10, 20], clearOf(panel, w, h, half)), w, h);
    expect(seen.x - half.x).toBeGreaterThanOrEqual(panel.right);
    // On a phone there's no room beside it, so above.
    const phone = { right: 300, top: 560 };
    expect(clearOf({ right: 380, top: 380 }, 390, 844, half)).toEqual({ x: 0, y: -232 });
    expect(clearOf(phone, 390, 844, half)).toEqual({ x: 0, y: 0 });
    // The whole world is turned for the same.
    const low: LatLng = [-50, -170];
    const world = worldCamera(w, h, 0);
    expect(toScreen(project(low), world, w, h).x).toBeLessThan(panel.right);
    const turned = toScreen(project(low), turnedClear(world, low, panel, w, h, half), w, h);
    expect(turned.x).toBeCloseTo(panel.right + half.x);
  });

  test('zooms over the date line, not back across the world', () => {
    const [a, b] = [followCamera(w, [0, 175], { x: 0, y: 0 }), followCamera(w, [0, -175], { x: 0, y: 0 })];
    expect(mixCameras(a, b, 0.5).x).toBeCloseTo(WORLD);
  });

  test('draws his line on past its edge', () => {
    const cam = followCamera(w, [-16, 180], { x: 0, y: 0 });
    const xs = [...legPath(stops[1].at, stops[2].at, cam, w, h).matchAll(/[ML](-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(xs).toHaveLength(13);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(w);
  });

  test('names no two places in the same spot', () => {
    const label = (name: string, lat: number, lng: number, min = 0): Label => ({ name, lat, lng, min, kind: 'country' });
    const labels = [label('France', 46, 2), label('Andorra', 45.9, 2.5), label('Chile', -30, -71), label('Malta', 36, 14, 9)];
    const named = (taken?: Parameters<typeof placeLabels>[4]) => placeLabels(labels, worldCamera(w, h, 0), w, h, taken).map((l) => l.name);
    expect(named()).toEqual(['France', 'Chile']);
    // Nor in one that's taken.
    expect(named({ left: 0, right: w, top: 0, bottom: h / 2 })).toEqual(['Chile']);
  });

  test('makes room for the reindeer, clear of the panel too', () => {
    const panel = { right: 360, top: 500 };
    for (const way of WAYS) {
      const reaches = reachOf(hitched(way, 2).deer, 12);
      const { x, y } = roomFor(clearOf(panel, w, h, { x: 72, y: 63 }), reaches, panel, w, h);
      const [left, right, top, bottom] = [w / 2 + x + reaches.left, w / 2 + x + reaches.right, h / 2 + y + reaches.top, h / 2 + y + reaches.bottom];
      expect(Math.min(left, w - right, top, h - bottom), way).toBeGreaterThanOrEqual(0);
      expect(left >= panel.right || bottom <= panel.top, way).toBe(true);
    }
    // He stays where he is when there's room for them already, and with none it's the last reindeer that's cut off, not him.
    expect(roomFor({ x: 0, y: 0 }, { left: -40, right: 40, top: -40, bottom: 40 }, undefined, w, h)).toEqual({ x: 0, y: 0 });
    const tight = roomFor({ x: 0, y: 0 }, { left: -30, right: 200, top: -30, bottom: 30 }, undefined, 160, 100);
    expect(80 + tight.x - 30).toBe(0);
  });

  test('turns the sleigh to one of its eight sides', () => {
    expect([0, 44, 90, 200, 337, 338, 359, -90].map(facing)).toEqual(['n', 'ne', 'e', 's', 'nw', 'n', 'n', 'w']);
  });
});

describe('his reindeer', () => {
  test('are ahead of him whichever way he flies, Rudolph first', () => {
    const ahead: Record<string, [number, number]> = { n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0], nw: [-1, -1] };
    for (const way of WAYS) {
      const { deer } = hitched(way, 2);
      const [dx, dy] = ahead[way];
      const lead = ({ x, y }: { x: number; y: number }) => x * dx + y * dy;
      expect(deer, way).toHaveLength(5);
      expect(Math.min(...deer.map(lead)), way).toBeGreaterThan(2);
      const [first, ...others] = [...deer].sort((a, b) => lead(b) - lead(a));
      expect(first.picture, way).toBe(`reindeer/rudolph-${way.replace('w', 'e')}.svg`);
      expect(others.filter((d) => d.picture.includes('rudolph')), way).toEqual([]);
      // The nearer ones are drawn over the farther.
      expect(deer.map((d) => d.y), way).toEqual(deer.map((d) => d.y).sort((a, b) => a - b));
    }
  });

  test('go left as they go right, the other way round', () => {
    for (const [left, right] of [['w', 'e'], ['nw', 'ne'], ['sw', 'se']]) {
      const [a, b] = [hitched(left, 2), hitched(right, 2)];
      expect(a.deer).toEqual(b.deer.map((d) => ({ ...d, x: -d.x, left: true })));
      expect(a.over).toBe(b.over);
    }
  });

  test('are fewer where there’s no room', () => {
    expect(hitched('e', 1).deer).toHaveLength(3);
  });

  test('potter about at the North Pole, and end where they began', () => {
    for (const one of HERD) {
      const { length, places, drawings } = potter(one);
      expect(places.at(-1)).toEqual({ ...places[0], at: length });
      expect(length).toBeGreaterThan(20);
      // They walk, look at us and have their noses in the snow, and they're on their feet doing nothing much for most of it.
      expect(new Set(drawings.map((d) => d.drawing))).toEqual(new Set(Array.from({ length: 13 }, (_, i) => i)));
      const walking = drawings.filter((d) => d.drawing < 8).length * 0.13;
      expect(walking / length).toBeGreaterThan(0.15);
      expect(walking / length).toBeLessThan(0.5);
      // Never backwards, nor sliding along as they stand.
      for (const [i, to] of places.slice(1).entries()) {
        const from = places[i];
        if (to.x === from.x) continue;
        expect(to.x < from.x).toBe(to.left);
        expect(Math.hypot(to.x - from.x, to.y - from.y) / (to.at - from.at)).toBeCloseTo(2, 0);
      }
    }
    // Each in its own time, so it's never the same scene twice.
    expect(new Set(HERD.map((one) => potter(one).length.toFixed(1))).size).toBe(HERD.length);
  });

  test('stay on the ice, the nearer ones in front', () => {
    // The floe's edge, in ems from the middle of the sleigh.
    const edge = pictures()['floe.svg'].match(/<path d="M([\d ]+)z" fill="#fff"/)![1].trim().split(' ').map(Number);
    const ice = Array.from({ length: edge.length / 2 }, (_, i) => [(edge[2 * i] - 150) / 10, (edge[2 * i + 1] - 78) / 10]);
    const onIce = (x: number, y: number) =>
      ice.reduce((inside, [ax, ay], i) => {
        const [bx, by] = ice[(i + 1) % ice.length];
        return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside;
      }, false);
    const rows = HERD.map((one) => potter(one).places);
    for (const { x, y } of rows.flat()) for (const foot of [-1.4, 1.4]) expect(onIce(x + foot, y + 2.4), `${x}, ${y}`).toBe(true);
    // Those on the same side never pass through each other.
    const among = (side: typeof rows) => side.map((places) => places.map((place) => place.y));
    for (const [farther, nearer] of [among([rows[0], rows[2]]), among([rows[1], rows[3]]), among([rows[2], rows[4]]), among([rows[3], rows[4]])]) {
      expect(Math.max(...farther)).toBeLessThan(Math.min(...nearer));
    }
  });

  test('are animated in order, start to finish', () => {
    const frames = [...herdStyles.cssText.matchAll(/@keyframes (?:wander|pose)-\d \{(.*)\}/g)].map((m) => [...m[1].matchAll(/([\d.]+)% \{/g)].map((n) => Number(n[1])));
    expect(frames).toHaveLength(2 * HERD.length);
    for (const at of frames) {
      expect(at[0]).toBe(0);
      expect(at.at(-1)).toBeLessThanOrEqual(100);
      for (let i = 1; i < at.length; i++) expect(at[i]).toBeGreaterThan(at[i - 1]);
    }
  });
});

describe('what’s said about him', () => {
  const real = { t: 0, speed: 1 };
  const say = (t: number, hass = home(51.5, -0.1), speed = 1) => factsOf(hass, stops, santaAt(stops, t), { t, speed });
  const labels = (facts: ReturnType<typeof say>) => [...facts.main, ...(facts.next ?? [])].map((f) => f.label);

  test('counts down to takeoff', () => {
    const facts = say(TAKEOFF - 90 * MINUTE);
    expect(facts.main[0]).toEqual({ label: 'Takeoff in', value: '1:30:00' });
    expect(facts.next).toBeUndefined();
    expect([countdown(59_000), countdown(3 * 24 * HOUR + 2 * HOUR + MINUTE)]).toEqual(['0:59', '3d 2h 1m']);
  });

  test('says when he’s near, until it’s time to be asleep', () => {
    const london = stops[3].arrival;
    expect(say(london - 2.5 * HOUR).main[0]).toEqual({ label: 'Near you', value: 'in about 2.5 hours' });
    expect(labels(say(london - 11 * MINUTE))).toContain('Near you');
    expect(labels(say(london - 10 * MINUTE))).not.toContain('Near you');
    expect(labels(say(london))).not.toContain('Near you');
    expect(labels(say(stops[3].departure + 1))).not.toContain('Near you');
    expect([inAbout(HOUR), inAbout(MINUTE), inAbout(25 * MINUTE)]).toEqual(['in about 1 hour', 'in about 1 minute', 'in about 25 minutes']);
  });

  test('says where he’s going, then where he is', () => {
    expect(say(TAKEOFF).next).toEqual([
      { label: 'Next stop', value: 'Suva, Fiji' },
      { label: 'Arriving in', value: '45:00' },
    ]);
    expect(say(stops[1].arrival).next).toEqual([
      { label: 'Current stop', value: 'Suva, Fiji' },
      { label: 'Leaving in', value: '15:00' },
    ]);
    // A preview counts in the viewer's own time.
    expect(say(TAKEOFF, undefined, 60).next?.[1].value).toBe('0:45');
  });

  test('says how far, in the house’s units, if it knows where home is', () => {
    const hass = home(51.5, -0.1);
    expect(distanceText(hass, 1609.344)).toBe('1,609 km');
    expect(distanceText({ ...hass, config: { unit_system: { length: 'mi' } } }, 1609.344)).toBe('1,000 mi');
    expect(labels(say(TAKEOFF, hassWith().hass))).toEqual(['Gifts delivered', 'Next stop', 'Arriving in']);
  });

  test('is goodbye once he’s home', () => {
    expect(factsOf(undefined, stops, santaAt(stops, TAKEOFF + DURATION), real)).toEqual({
      main: [{ label: 'Gifts delivered', value: '4,000' }],
      note: 'See you next year!',
    });
  });
});

describe('the tracker', () => {
  const ROUTE = 'https://example.test/route.json';
  const info = (now: number, more = {}) => ({ status: 'OK', now, takeoff: TAKEOFF, duration: DURATION, route: [ROUTE], ...more });
  /** A Google that answers with these, by the start of the address. */
  function google(answers: { info?: unknown; route?: unknown }) {
    const fetched = vi.fn(async (url: string, _init?: RequestInit) => {
      const answer = url === ROUTE ? answers.route : answers.info;
      if (answer === undefined) throw new TypeError('Failed to fetch');
      return { ok: true, json: async () => answer } as Response;
    });
    vi.stubGlobal('fetch', fetched);
    return fetched;
  }
  const NOW = TAKEOFF - HOUR;
  const soon = () => vi.advanceTimersByTimeAsync(10);

  beforeEach(() => void vi.useFakeTimers({ now: NOW }));

  test('asks Google, and goes by its clock', async () => {
    const fetched = google({ info: info(NOW + 5 * MINUTE), route: published() });
    const santa = new SantaTracker();
    const changed = vi.fn();
    const off = santa.follow(changed);
    await soon();
    expect(changed).toHaveBeenCalled();
    expect(santa.stops?.map((s) => s.city)).toEqual(PLACES.map(([city]) => city));
    expect(santa.stops?.[0].departure).toBe(TAKEOFF);
    expect(santa.clock(false).t - Date.now()).toBeGreaterThan(4 * MINUTE);
    // Nothing of the house goes with it.
    for (const [url, init] of fetched.mock.calls) {
      expect(url).toMatch(/^https:\/\/(santa-api\.appspot\.com\/info\?client=web&language=en|example\.test\/route\.json)$/);
      expect(init).toEqual({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    }
    // The route again only the next day; no more once nobody's looking.
    await vi.advanceTimersByTimeAsync(31 * MINUTE);
    expect(fetched.mock.calls.filter(([url]) => url === ROUTE)).toHaveLength(1);
    expect(fetched).toHaveBeenCalledTimes(3);
    off();
    await vi.advanceTimersByTimeAsync(24 * HOUR);
    expect(fetched).toHaveBeenCalledTimes(3);
  });

  test('doesn’t ask again for a card that’s only been moved', async () => {
    const fetched = google({ info: info(NOW), route: published() });
    const santa = new SantaTracker();
    santa.follow(() => {})();
    const off = santa.follow(() => {});
    await soon();
    off();
    santa.follow(() => {})();
    santa.follow(() => {});
    await soon();
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  test('flies on by the route it kept when the internet’s gone', async () => {
    google({ info: info(NOW), route: published() });
    new SantaTracker().follow(() => {})();
    const first = new SantaTracker();
    first.follow(() => {});
    await soon();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    google({});
    const santa = new SantaTracker();
    santa.follow(() => {});
    expect(santa.stops).toEqual(first.stops);
    await soon();
    expect(santa.stops).toEqual(first.stops);
    expect(santa.lost).toBe(false);
  });

  test('goes on to next year’s flight at midnight, with the internet or without', async () => {
    google({ info: info(NOW), route: published() });
    const santa = new SantaTracker();
    const off = santa.follow(() => {});
    await soon();
    off();
    const over = overAt(LANDING);
    vi.setSystemTime(over - 1000);
    const { stops: flown } = santa;
    expect(santaAt(flown!, santa.clock(false).t).status).toBe('landed');
    expect(santa.stops).toBe(flown);
    vi.setSystemTime(over + 1000);
    const { t } = santa.clock(false);
    expect(santa.takeoff).toBe(NEXT_TAKEOFF);
    expect(santaAt(santa.stops!, t).status).toBe('before');
    expect(santa.stops?.[4].arrival).toBe(NEXT_TAKEOFF + DURATION);
    // The tablet started again, with Google out of reach.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    google({});
    const restarted = new SantaTracker();
    restarted.follow(() => {});
    await soon();
    expect(restarted.stops).toEqual(santa.stops);
  });

  test('says he’s lost with no route at all, and tries again', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    google({});
    const santa = new SantaTracker();
    santa.follow(() => {});
    await soon();
    expect([santa.lost, santa.stops]).toEqual([true, undefined]);
    google({ info: info(NOW), route: published() });
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect([santa.lost, santa.stops?.length]).toEqual([false, 5]);
    expect(warned).toHaveBeenCalledOnce();
  });
});

describe('the scene', () => {
  const SIZE = { w: 1280, h: 800 };
  /** The real artwork, remembering what's asked of it. */
  const asked = new Set<string>();
  const have = pictures();
  const art: Art = { village: '', land: 'M0 0h1024v1024z', labels: [], url: (path) => (asked.add(path), `blob:${path}`) };

  async function sceneAt(now: number, config: SantaOptions = {}, { page = true, small = false } = {}) {
    vi.useFakeTimers({ now });
    tracker.stops = stops;
    tracker.takeoff = TAKEOFF;
    tracker.duration = DURATION;
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = document.createElement('luxframe-santa') as LuxFrameSanta;
    Object.assign(el, { hass: home(51.5, -0.1), config, page, small, _art: art, _size: SIZE });
    document.body.append(el);
    await el.updateComplete;
    const $ = (selector: string) => el.renderRoot.querySelector<HTMLElement>(selector);
    return { el, $, $$: (selector: string) => [...el.renderRoot.querySelectorAll(selector)], said: () => $('.panel')?.textContent?.replace(/\s+/g, ' ') ?? '' };
  }

  test('is the village before takeoff', async () => {
    const { $, said } = await sceneAt(TAKEOFF - HOUR);
    expect($('.stage')).toBeTruthy();
    expect($('.world')).toBeNull();
    expect(said()).toContain('Takeoff in');
  });

  test('has a panel no bigger than its words over the village, and an elf who sits still', async () => {
    const { $, $$ } = await sceneAt(TAKEOFF - HOUR);
    expect($('.panel.fit')).toBeTruthy();
    // By the original he flickers for five seconds in every fifteen, which looks broken.
    const drawn = () => $$('.stage [class*=glitch]').map((el) => el.outerHTML);
    const before = drawn();
    expect(before).toHaveLength(1);
    for (let s = 0; s < 15; s++) {
      await vi.advanceTimersByTimeAsync(1000);
      expect(drawn()).toEqual(before);
    }
    const flying = await sceneAt(stops[2].departure + MINUTE);
    expect(flying.$('.panel')).toBeTruthy();
    expect(flying.$('.panel.fit')).toBeNull();
  });

  test('has its panel as far up as the last row of any other page', async () => {
    const { el } = await sceneAt(TAKEOFF - 60_000);
    el.style.setProperty('--lf-foot', '77px');
    expect(getComputedStyle(el).getPropertyValue('--santa-bottom')).toContain('77px');
    // In a sheet there are no dots or bar under it.
    const sheet = document.createElement('div');
    render(renderWidgetView(undefined, { type: 'santa' }), sheet);
    expect((sheet.firstElementChild as HTMLElement).style.getPropertyValue('--lf-foot')).toBe('0px');
  });

  test('goes between his village and the North Pole while he’s home', async () => {
    const { el, $, $$, said } = await sceneAt(TAKEOFF - HOUR);
    expect($('.turn')?.textContent).toContain('North Pole');
    $('.turn')!.click();
    await el.updateComplete;
    expect($('.stage')).toBeNull();
    expect($('.ride.home')).toBeTruthy();
    expect($$('.potterer')).toHaveLength(HERD.length);
    expect(said()).toContain('Takeoff in');
    expect($('.turn')?.getAttribute('aria-label')).toBe('Santa’s Village');
    $('.root')!.click();
    await el.updateComplete;
    expect($('.stage')).toBeTruthy();
    // On a tile, a tap opens the page instead.
    const tile = await sceneAt(TAKEOFF - HOUR, {}, { page: false });
    expect(tile.$('.turn')).toBeNull();
    tile.$('.root')!.click();
    await tile.el.updateComplete;
    expect(tile.$('.stage')).toBeTruthy();
  });

  test('forgets a tap once he takes off or lands', async () => {
    const { el, $ } = await sceneAt(TAKEOFF - 1500);
    $('.turn')!.click();
    await el.updateComplete;
    expect($('.ride.home')).toBeTruthy();
    await vi.advanceTimersByTimeAsync(2500);
    expect($('.turn')?.textContent).toContain('Whole world');
    $('.turn')!.click();
    await el.updateComplete;
    expect($('.turn')?.textContent).toContain('Follow Santa');
    vi.setSystemTime(LANDING + MINUTE);
    await vi.advanceTimersByTimeAsync(1000);
    expect($('.ride.home')).toBeTruthy();
  });

  test('has his reindeer pulling the sleigh, but not on a roof', async () => {
    const { el, $, $$ } = await sceneAt(stops[2].departure + 20 * MINUTE);
    expect($$('.ride:not(.home) > .deer')).toHaveLength(5);
    expect($('.reins path')?.getAttribute('d')).toMatch(/^M.+M/);
    el._size = { w: 200, h: 170 };
    await el.updateComplete;
    expect($$('.deer')).toHaveLength(3);
    vi.setSystemTime(stops[3].arrival + MINUTE);
    await vi.advanceTimersByTimeAsync(1000);
    expect($('.chimney')).toBeTruthy();
    expect($$('.deer, .reins')).toHaveLength(0);
  });

  test('is the sleigh over the map while he flies, and a tap shows the whole world', async () => {
    const { el, $, $$, said } = await sceneAt(stops[2].departure + 20 * MINUTE);
    expect($('.sleigh.flying')).toBeTruthy();
    expect($$('.marker')).toHaveLength(2);
    expect($('.next')?.textContent).toBe('London');
    expect($$('.stop')).toHaveLength(0);
    expect(said()).toContain('London, United Kingdom');
    expect($('.turn')?.textContent).toContain('Whole world');
    $('.root')!.click();
    await el.updateComplete;
    expect($('.turn')?.textContent).toContain('Follow Santa');
    expect($$('.stop')).toHaveLength(3);
    expect($$('.stop.done')).toHaveLength(2);
    $('.turn')!.click();
    await el.updateComplete;
    expect($('.turn')?.textContent).toContain('Whole world');
  });

  test('moves him on without drawing the map again', async () => {
    const { $ } = await sceneAt(stops[2].departure + 20 * MINUTE);
    const [land, before] = [$('.land'), $('.world')!.style.transform];
    await vi.advanceTimersByTimeAsync(950);
    expect($('.world')!.style.transform).not.toBe(before);
    expect($('.land')).toBe(land);
  });

  test('stops at a chimney, and goes on by itself', async () => {
    const { $, said } = await sceneAt(stops[1].departure - 1500);
    expect($('.chimney')).toBeTruthy();
    expect(said()).toContain('Current stop');
    await vi.advanceTimersByTimeAsync(2500);
    expect($('.chimney')).toBeNull();
    expect($('.sleigh.flying')).toBeTruthy();
    expect(said()).toContain('Next stop');
  });

  test('is him parked at the North Pole afterwards', async () => {
    const { el, $, $$, said } = await sceneAt(TAKEOFF + DURATION + HOUR);
    expect($('.sleigh.landed')).toBeTruthy();
    expect($$('.stop, .trail')).toHaveLength(0);
    expect(said()).toContain('See you next year!');
    // With his reindeer round him, on ice of their own, and fewer where there's no room.
    expect($$('.ride.home > .potterer')).toHaveLength(5);
    expect($('.ride.home > :last-child .strip')?.style.backgroundImage).toContain('rudolph');
    el._size = { w: 200, h: 170 };
    await el.updateComplete;
    expect($$('.ride.home > .potterer')).toHaveLength(3);
    expect($('.floe')).toBeTruthy();
    expect($('.cloud')).toBeNull();
  });

  test('is the village again the day after, by itself', async () => {
    const kept = { url: '', at: 0, takeoff: TAKEOFF, duration: DURATION, stops: stops.map((s) => [s.city, s.region, ...s.at, s.arrival, s.departure, s.presents]) };
    localStorage.setItem('luxframe:santa', JSON.stringify(kept));
    const { el, $, said } = await sceneAt(overAt(LANDING) - 1500);
    expect(said()).toContain('See you next year!');
    // Whichever of the two was up.
    $('.turn')!.click();
    await el.updateComplete;
    expect($('.stage')).toBeTruthy();
    await vi.advanceTimersByTimeAsync(2500);
    expect($('.stage')).toBeTruthy();
    expect($('.world')).toBeNull();
    expect(said()).toMatch(/Takeoff in ?36\dd/);
  });

  test('has a line of its own on a small tile, and stays as it’s set', async () => {
    const flying = stops[2].departure + MINUTE;
    const small = await sceneAt(flying, {}, { page: false, small: true });
    expect(small.$$('.fact')).toHaveLength(2);
    expect(small.$('.turn')).toBeNull();
    const world = await sceneAt(flying, { view: 'world' });
    expect(world.$$('.stop')).toHaveLength(3);
    const village = await sceneAt(flying, { view: 'village' });
    expect(village.$('.stage')).toBeTruthy();
    expect(village.said()).toContain('London');
    expect(village.$('.turn')).toBeNull();
    const home = await sceneAt(LANDING + HOUR, { view: 'village' });
    expect(home.$('.stage')).toBeTruthy();
    expect(home.$('.turn')?.textContent).toContain('North Pole');
  });

  test('says what to do when its pictures aren’t there', async () => {
    const { el, $ } = await sceneAt(TAKEOFF);
    el._missing = true;
    await el.updateComplete;
    expect($('.missing')?.textContent).toContain('luxframe-santa.js');
  });

  test('asks only for pictures there are', async () => {
    // Every side of the sleigh and the reindeer, and both chimneys, beside what the scenes above drew.
    const sides = WAYS.flatMap((way) => [
      ...['back', 'santa', 'front'].map((part) => `sleigh/sleigh-${way}-${part}.svg`),
      ...hitched(way, 2).deer.map((d) => d.picture),
    ]);
    const names = [...asked, ...sides, ...HERD.map((one) => one.picture), 'sleigh/chimney0.gif', 'sleigh/chimney1.gif'];
    expect(asked.size).toBeGreaterThan(20);
    expect(names.filter((name) => !(name in have))).toEqual([]);
  });
});

describe('the artwork’s file', () => {
  test('is data alone, with its credits', () => {
    const file = pack();
    expect(file).toMatch(/^\/\*![\s\S]+Google LLC, CC BY 4\.0[\s\S]+\*\/\nexport default \{/);
    const data = JSON.parse(file.slice(file.indexOf('export default ') + 15, file.lastIndexOf(';')));
    expect(Object.keys(data)).toEqual(['pictures', 'village', 'land', 'labels']);
    expect(data.labels.length).toBeGreaterThan(100);
    // Nothing in it runs, or is fetched from anywhere.
    for (const [name, picture] of Object.entries(data.pictures as Record<string, string>)) {
      if (name.endsWith('.svg')) expect(picture, name).not.toMatch(/<script|\son\w+=|href="http|url\(["']?http/i);
    }
    expect(data.village).not.toMatch(/@import|url\(["']?http/);
  });

  test('becomes pictures with addresses', async () => {
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => `blob:${blobs.push(blob as Blob)}`);
    const { url } = unpack({ pictures: { 'a.svg': '<svg/>', 'b.png': btoa('\x89PNG') }, village: '', land: '', labels: [] });
    expect([url('a.svg'), url('b.png'), url('c.gif')]).toEqual(['blob:1', 'blob:2', '']);
    expect(blobs.map((b) => [b.type, b.size])).toEqual([['image/svg+xml', 6], ['image/png', 4]]);
  });
});

test('a Santa page is one LuxFrame knows', () => {
  expect(() => checkConfig({ type: 'custom:luxframe-card', pages: [{ type: 'santa' }] } as LuxFrameConfig)).not.toThrow();
});

test('a tile goes to the Santa page, or opens him in a sheet', async () => {
  const tile = document.createElement('luxframe-santa-tile') as HTMLElement & { size: TileSize; updateComplete: Promise<boolean> };
  document.body.append(tile);
  await tile.updateComplete;
  const box = tile.shadowRoot!.querySelector<HTMLElement>('.tile')!;
  const opened = vi.fn();
  tile.addEventListener('luxframe-open-detail', opened);
  box.click();
  expect(opened).toHaveBeenCalledOnce();
  // The frame says it went there.
  tile.addEventListener('luxframe-goto', (e) => e.preventDefault());
  box.click();
  expect(opened).toHaveBeenCalledOnce();
});
