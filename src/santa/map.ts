import { between, type LatLng } from './route';

// The map under Santa: places on the globe to points on the screen, what the
// map is looking at, which names fit on it, and the line behind the sleigh.
// Adapted from Google Santa Tracker, Copyright Google LLC, and Santa Tracker
// for Home Assistant, Copyright 2026 Shaun Lim, both Apache License 2.0; see
// art/santa/NOTICE.md.

/** The map is this many units across and down (Web Mercator), as `land` in the artwork is drawn. */
export const WORLD = 1024;
/** Mercator goes on for ever; the map ends here. */
const MAX_LAT = 85;
/** How much of the globe shows across the screen while following Santa. */
const FOLLOW_DEGREES = 65;
/** The top and bottom of the whole world, as far as he goes. */
const WORLD_LATS = [80, -60];

export interface Point {
  x: number;
  y: number;
}

/** What's in the middle of the screen, in map units, and how many pixels one of them is. */
export interface Camera extends Point {
  scale: number;
}

export function project([lat, lng]: LatLng): Point {
  const phi = rad(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)));
  return {
    x: ((lng + 180) / 360) * WORLD,
    y: WORLD / 2 - (WORLD / (2 * Math.PI)) * Math.log(Math.tan(Math.PI / 4 + phi / 2)),
  };
}

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** `x` moved round the world, a whole turn at a time, to be as near to `to` as it gets. */
export const nearestTurn = (x: number, to: number): number => x + Math.round((to - x) / WORLD) * WORLD;

/** Where a point of the map is on a screen of `w` by `h`. */
export function toScreen(p: Point, cam: Camera, w: number, h: number): Point {
  return { x: (nearestTurn(p.x, cam.x) - cam.x) * cam.scale + w / 2, y: (p.y - cam.y) * cam.scale + h / 2 };
}

/**
 * The whole world across the screen, `middle` degrees east in the middle of
 * it. A screen too short for all of it, less what's under the `clear` pixels
 * from its top, shows the part `at` is in.
 */
export function worldCamera(w: number, h: number, middle: number, at?: LatLng, clear = h): Camera {
  const scale = w / WORLD;
  const x = project([0, middle]).x;
  const [top, bottom] = WORLD_LATS.map((lat) => project([lat, 0]).y);
  const room = clear / scale;
  if (at && room < bottom - top) {
    const y = Math.min(bottom - room / 2, Math.max(top + room / 2, project(at).y));
    return { x, y: y + (h - clear) / 2 / scale, scale };
  }
  // On a screen taller than the map, the map goes in the middle.
  return { x, y: Math.min(top + h / 2 / scale, (top + WORLD) / 2), scale };
}

/** The world turned as far as it takes for Santa not to be behind the panel in the bottom left corner. */
export function turnedClear(cam: Camera, at: LatLng, panel: Edges | undefined, w: number, h: number, half: Point): Camera {
  const { x, y } = toScreen(project(at), cam, w, h);
  const hidden = panel && y > panel.top - half.y ? panel.right + half.x - x : 0;
  return hidden > 0 ? { ...cam, x: cam.x - hidden / cam.scale } : cam;
}

/** Santa in the middle of the screen, or `offset` pixels from it. */
export function followCamera(w: number, at: LatLng, offset: Point): Camera {
  const { x, y } = project(at);
  const scale = w / ((FOLLOW_DEGREES / 360) * WORLD);
  return { x: x - offset.x / scale, y: y - offset.y / scale, scale };
}

/** Part of the way from one camera to another. */
export function mixCameras(a: Camera, b: Camera, part: number): Camera {
  return {
    x: a.x + (nearestTurn(b.x, a.x) - a.x) * part,
    y: a.y + (b.y - a.y) * part,
    scale: a.scale * (b.scale / a.scale) ** part,
  };
}

/** The panel's right and top edges, in pixels. */
export interface Edges {
  right: number;
  top: number;
}

/** Part of the screen, in pixels. */
export interface Box extends Edges {
  left: number;
  bottom: number;
}

/**
 * How far from the middle of the screen to keep Santa so the panel in the
 * bottom left corner doesn't cover him: beside it if the sleigh fits there,
 * else above it, else as far over as the screen goes.
 */
export function clearOf(panel: Edges | undefined, w: number, h: number, half: Point): Point {
  if (!panel || panel.top >= h / 2 + half.y || panel.right <= w / 2 - half.x) return { x: 0, y: 0 };
  const x = Math.min((panel.right + w) / 2, w - half.x);
  if (x - half.x >= panel.right || panel.top < 2 * half.y) return { x: Math.max(0, x - w / 2), y: 0 };
  return { x: 0, y: panel.top / 2 - h / 2 };
}

/** Where to stand between `lo` and `hi` to have room `before` and `after`, as near to `at` as can be. Short of room, the longer side is cut. */
function fit(at: number, before: number, after: number, lo: number, hi: number): number {
  const [min, max] = [lo - before, hi - after];
  if (min > max) return -before > after ? max : min;
  return Math.min(max, Math.max(min, at));
}

/** `clearOf`'s offset, moved as far as it takes for what `reaches` out round Santa to be on the screen and clear of the panel too. */
export function roomFor(offset: Point, reaches: Box, panel: Edges | undefined, w: number, h: number): Point {
  const left = offset.x > 0 && panel ? panel.right : 0;
  const bottom = offset.y < 0 && panel ? panel.top : h;
  return {
    x: fit(w / 2 + offset.x, reaches.left, reaches.right, left, w) - w / 2,
    y: fit(h / 2 + offset.y, reaches.top, reaches.bottom, 0, bottom) - h / 2,
  };
}

// ---- Names -------------------------------------------------------------------

export interface Label {
  name: string;
  lat: number;
  lng: number;
  /** How far in the map has to be for it to show, as map tiles count it. */
  min: number;
  kind: 'country' | 'ocean';
}

export type PlacedLabel = Label & Point;

/** Pixels a letter takes, about; and a line's height and the room around it. */
const LETTER = { country: 6.4, ocean: 9 };
const LINE = 14;
const ROOM = 4;
/** Oceans are named on anything bigger than a small tile. */
const OCEAN_ZOOM = 0.7;

/** The names that fit on a screen of `w` by `h`, the bigger places first, and none in what's `taken`. */
export function placeLabels(labels: Label[], cam: Camera, w: number, h: number, taken?: Box): PlacedLabel[] {
  const zoom = Math.log2((WORLD * cam.scale) / 256);
  const placed: Array<PlacedLabel & { half: number }> = [];
  for (const label of labels) {
    if ((label.kind === 'ocean' ? OCEAN_ZOOM : label.min) > zoom) continue;
    const { x, y } = toScreen(project([label.lat, label.lng]), cam, w, h);
    const half = (label.name.length * LETTER[label.kind]) / 2 + ROOM;
    if (x + half < 0 || x - half > w || y + LINE < 0 || y - LINE > h) continue;
    if (taken && x + half > taken.left && x - half < taken.right && y + LINE / 2 > taken.top && y - LINE / 2 < taken.bottom) continue;
    if (placed.some((p) => Math.abs(p.x - x) < p.half + half && Math.abs(p.y - y) < LINE)) continue;
    placed.push({ ...label, x, y, half });
  }
  return placed;
}

// ---- The line behind him -------------------------------------------------------

/** Points to a leg, for the curve the shortest way round makes on a flat map. */
const BENDS = 12;

/** The way flown between two places, as an SVG path on the screen. */
export function legPath(from: LatLng, to: LatLng, cam: Camera, w: number, h: number): string {
  let last: number | undefined;
  return Array.from({ length: BENDS + 1 }, (_, i) => {
    const p = project(between(from, to, i / BENDS));
    // Over the edge of the map it goes on, rather than back across it.
    last = nearestTurn(p.x, last ?? cam.x);
    const x = (last - cam.x) * cam.scale + w / 2;
    const y = (p.y - cam.y) * cam.scale + h / 2;
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('');
}

const FACING = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

/** Which of the eight drawings of the sleigh faces this way. */
export const facing = (heading: number): string => FACING[Math.round((((heading % 360) + 360) % 360) / 45) % 8];
