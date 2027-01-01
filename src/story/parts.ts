import { nothing, svg } from 'lit';
import type { Tone } from './palette';
import type { RoomNow } from '../rooms/devices';

// What rooms are drawn from, flat and without outlines: shapes, and the
// furniture more than one room has. A wall is 222 high whatever the card's
// size, with the floor under it, so everything here stands on FLOOR.

export const FLOOR = 222;

// ---- Crisp edges -------------------------------------------------------------------------

/**
 * Screen pixels to a unit, while a room is being drawn. A card is any size, so
 * a unit is seldom a whole number of them, and an edge between two pixels
 * comes out as a blur. So straight edges go to the nearest pixel, counted
 * from the card's left side and from the floor.
 */
let grain = 1;

/** Draws for a screen with this many pixels to a unit, until the next time it's set. */
export const drawFor = (pixels: number): void => void (grain = pixels);

const across = (x: number): number => Math.round(x * grain) / grain;
const down = (y: number): number => FLOOR + Math.round((y - FLOOR) * grain) / grain;
/** A length that's the same wherever it is, and never nothing: for legs, handles and spines. */
const length = (n: number): number => Math.max(1, Math.round(n * grain)) / grain;
const THIN = 12;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rectangle with its edges on pixels. */
export function fitted(x: number, y: number, w: number, h: number): Rect {
  const left = across(x);
  const top = down(y);
  return {
    x: left,
    y: top,
    w: w <= THIN ? length(w) : across(x + w) - left,
    h: Math.max(1 / grain, down(y + h) - top),
  };
}

/** A rounded rectangle, colored by a class of its own. */
export function patch(cls: string, x: number, y: number, w: number, h: number, r = 0) {
  const at = fitted(x, y, w, h);
  return svg`<rect class=${cls} x=${at.x} y=${at.y} width=${at.w} height=${at.h} rx=${r} />`;
}

/** Or in one of the room's shades. */
export const box = (tone: Tone, x: number, y: number, w: number, h: number, r = 0) => patch(`f-${tone}`, x, y, w, h, r);

/** Where something `w` wide starts, to end exactly where whatever else ends at `x` does. */
export const endingAt = (x: number, w: number): number => across(x) - length(w);

/** One with its middle at `cx`: a pole, or a cord. */
export const pole = (tone: Tone, cx: number, y: number, w: number, h: number, r = 0) => box(tone, cx - length(w) / 2, y, w, h, r);

export const shape = (tone: Tone, d: string) => svg`<path class="f-${tone}" d=${d} />`;

export const disc = (tone: Tone, cx: number, cy: number, rx: number, ry = rx) =>
  svg`<ellipse class="f-${tone}" cx=${cx} cy=${cy} rx=${rx} ry=${ry} />`;

/** Something `w` wide the other way round, its edges still on pixels. */
export const mirrored = (x: number, w: number, inside: unknown) =>
  svg`<g transform="translate(${across(2 * x + w)} 0) scale(-1 1)">${inside}</g>`;

/** Something drawn in a box of its own, `w` by `h` units, which stretches to pixels at its edges. */
export function framed(x: number, y: number, w: number, h: number, inside: unknown) {
  const at = fitted(x, y, w, h);
  return svg`<svg x=${at.x} y=${at.y} width=${at.w} height=${at.h} viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${inside}</svg>`;
}

// ---- Light ---------------------------------------------------------------------------------

/** Where a lamp's light falls: a disc of it, by its middle and how far it goes. */
export type Light = [cx: number, cy: number, r: number];

/** How strong the light is, how far it goes, and its color, from the room's lamps. */
export const lampStyle = (now: RoomNow): string =>
  `--shine: ${(0.5 + 0.5 * now.lamp).toFixed(2)}; --reach: ${(0.8 + 0.2 * now.lamp).toFixed(2)}${now.glow ? `; --light: ${now.glow}` : ''}`;

/** Most of the light is on the wall, and a little over what stands in it, which keeps its color. */
export const glow = (lights: Light[], where: 'wall' | 'over') =>
  lights.map(([cx, cy, r]) => svg`<circle class="glow ${where}" cx=${cx} cy=${cy} r=${r} />`);

/** A lampshade, `top` wide at the top and `foot` at the bottom, lit from inside while the lamp's on. */
export function shade(cx: number, y: number, top: number, foot: number, h: number, tone: Tone = 'pale') {
  const [head, hem] = [down(y), down(y + h)];
  return svg`<path class="f-${tone} ${tone === 'pale' ? 'shade' : ''}" d="M${cx - top / 2} ${head}H${cx + top / 2}L${cx + foot / 2} ${hem}H${cx - foot / 2}z" />`;
}

/** A lamp on the floor, 28 wide, its shade wider. */
export const floorLamp = (x: number) => svg`
  ${pole('deep', x + 14, 116, 4, 104)}
  ${box('deep', x, 217, 28, 5, 2.5)}`;
export const floorLampShade = (x: number) => shade(x + 14, 88, 22, 44, 30);

/** A table lamp on whatever's at `y`, its shade 30 wide. */
export const tableLamp = (cx: number, y: number) => pole('deep', cx, y - 20, 3, 21);
export const tableLampShade = (cx: number, y: number) => shade(cx, y - 38, 17, 30, 20);

// ---- The room itself -------------------------------------------------------------------------

/** A window, its curtains tied back at the sides, or drawn across as far as the blinds are closed. */
export function windowed(x: number, y: number, w: number, h: number, now: RoomNow) {
  const shut = 1 - (now.blinds ?? 1);
  const drawn = `--shut: ${shut.toFixed(2)}`;
  const [wide, high] = [w - 8, h - 8];
  const middle = high / 2;
  return svg`
    ${box('pale', x, y, w, h, 5)}
    ${framed(
      x + 4,
      y + 4,
      wide,
      high,
      svg`<rect class="pane" x="4" width=${wide - 8} height=${high} />
        ${shape('curtain', `M0 0H16Q15.5 ${middle} 6 ${high}H0z`)}
        ${shape('curtain', `M${wide} 0H${wide - 16}Q${wide - 15.5} ${middle} ${wide - 6} ${high}H${wide}z`)}
        <rect class="drape f-curtain" style=${drawn} width=${wide / 2 + 0.1} height=${high} />
        <rect class="drape right f-curtain" style=${drawn} x=${wide / 2 - 0.1} width=${wide / 2 + 0.1} height=${high} />
        <rect class="seam f-soft ${shut > 0.95 ? 'shut' : ''}" x=${wide / 2 - 0.5} width="1" height=${high} />`,
    )}`;
}

/** One with blinds, let down as far as they're closed. */
export function blinds(x: number, y: number, w: number, h: number, open: number) {
  const [wide, high] = [w - 8, h - 8];
  const n = Math.round(high / 11);
  return svg`
    ${box('pale', x, y, w, h, 5)}
    ${framed(
      x + 4,
      y + 4,
      wide,
      high,
      svg`<rect class="pane" width=${wide} height=${high} />
        <g class="slats" style="--open: ${(open * 0.94).toFixed(2)}">
          <rect class="f-soft" width=${wide} height=${high} />
          ${Array.from({ length: n }, (_, i) => svg`<rect class="f-curtain" y=${(i * high) / n} width=${wide} height=${high / n - 1.6} />`)}
        </g>
        <rect class="f-deep" width=${wide} height="5" />`,
    )}`;
}

/** A ceiling fan on its rod, from `top` down to `y`; `size` 1 is 84 across, and past that it's all larger. */
export function ceilingFan(cx: number, top: number, size: number, fan: number, y = 33) {
  const tip = 38 * size;
  const k = Math.max(1, size);
  const hub = 9 * k;
  return svg`<g class=${fan ? 'turning' : ''} style="--turn: ${(fan / 2).toFixed(2)}s">
    ${pole('deep', cx, top, 2.5 * k, y - 3 - top)}
    <ellipse class="blur f-deep" cx=${cx} cy=${y} rx=${42 * size} ry=${6 * k} />
    <g class="blades">${shape('deep', `M${cx - tip} ${y - 4 * k}L${cx - hub} ${y - k}V${y}L${cx - tip} ${y + 2 * k}zM${cx + tip} ${y - 4 * k}L${cx + hub} ${y - k}V${y}L${cx + tip} ${y + 2 * k}z`)}</g>
    ${box('deep', cx - hub, y - 5 * k, 2 * hub, 9 * k, 4 * k)}
  </g>`;
}

/** The robot, side on, crossing the floor in front from `from` to `to`; or parked at its dock. `k` 1 is 52 long. */
export function robot(from: number, to: number, y: number, doing: NonNullable<RoomNow['vacuum']>, k = 1) {
  const far = Math.max(0, to - from - 52 * k);
  return svg`
    ${doing === 'docked' ? box('deep', from - 6 * k, y - 13 * k, 8 * k, 19.5 * k, 2) : nothing}
    <g class="vacuum ${doing}" style="--far: ${far}px; --trip: ${Math.max(8, far / 9).toFixed(1)}s">
      <g class="way">
        ${box('dark', from, y - 6.5 * k, 52 * k, 13 * k, 6.5 * k)}
        ${box('yellow', from + 12.5 * k, y - 12.5 * k, 26.5 * k, 6.5 * k, 2 * k)}
        ${disc('steel', from + 8.5 * k, y, 2.5 * k)}
      </g>
    </g>`;
}

// ---- What rises ----------------------------------------------------------------------------

/** Notes, over whatever is playing. */
export const notes = (x: number, y: number) => svg`<g transform="translate(${x} ${y})">
  <path class="note" style="--i: 0" d="M4 13V3l9-2v10M4 13a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0zM13 11a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0z" />
  <path class="note" style="--i: 1" d="M-6 24v-8h4M-6 24a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z" />
  <path class="note" style="--i: 2" d="M12 27v-8h4M12 27a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z" />
</g>`;

/** Steam, off whatever's hot; or `cls` warm off a radiator, cool out of the unit over it, `gap` apart. */
export const steam = (x: number, y: number, cls = '', gap = 9.5) => svg`<g transform="translate(${x} ${y})">
  ${[-gap, 0, gap].map((dx, i) => svg`<path class="wisp ${cls}" style="--i: ${i}" d="M${dx} ${i === 1 ? -2 : 3}c-5-4.5 3.5-7 0-11.5s1-5.5 1.5-8" />`)}
</g>`;

/** The z of someone asleep, up and away from their head, as far along as `off`. */
export const zs = (x: number, y: number, off = -38) => svg`<g transform="translate(${x} ${y})" style="--off: ${off}px">
  ${[0, 1, 2].map((i) => svg`<text class="z" style="--i: ${i}">z</text>`)}
</g>`;

// ---- The television ---------------------------------------------------------------------------

/** A television's glow on the wall, for behind it. */
export const tvGlow = (x: number, y: number, on: boolean) =>
  svg`<ellipse class="tv-glow ${on ? 'on' : ''}" cx=${x + 54} cy=${y + 31} rx="84" ry="59" />`;

/** A wall television, 108 by 62: hills by day, then by evening. Without one, `on` is undefined and it's a painting. */
export const television = (x: number, y: number, on: boolean | undefined) => svg`
  ${box(on === undefined ? 'pale' : 'deep', x, y, 108, 62, 5)}
  ${framed(
    x + 3,
    y + 3,
    102,
    56,
    svg`<rect class="screen" width="102" height="56" rx="1.5" />
      <g class="show ${on === false ? '' : 'on'}">
        <rect width="102" height="56" rx="1.5" fill="#a2cdef" />
        <circle cx="75.5" cy="19" r="8.5" fill="#fdf1cc" />
        <path d="M0 41C15 29 30 29 45 35.5S82 52 102 33.5V54.5Q102 56 100.5 56H1.5Q0 56 0 54.5z" fill="#6694c6" />
        <path d="M0 54.5C12 39 32 37 50 46S86 58 102 47V54.5Q102 56 100.5 56H1.5Q0 56 0 54.5z" fill="#4777a7" />
        ${on
          ? svg`<g class="evening">
              <rect width="102" height="56" rx="1.5" fill="#f9b87f" />
              <circle cx="30" cy="19" r="8.5" fill="#fdf1cc" />
              <path d="M0 33C18 24 28 32 48 38S82 40 102 26V54.5Q102 56 100.5 56H1.5Q0 56 0 54.5z" fill="#d2705a" />
              <path d="M0 46C20 38 34 50 54 50S86 44 102 40V54.5Q102 56 100.5 56H1.5Q0 56 0 54.5z" fill="#84475c" />
            </g>`
          : nothing}
      </g>`,
  )}`;

// ---- Furniture that more than one room has ------------------------------------------------------

/** Two broad leaves out of a pot at (`x`, `y`), as far up as `size` 1's 60. */
const leaves = (x: number, y: number, size: number) => svg`<g transform="translate(${x} ${y}) scale(${size})">
  ${shape('leaf', 'M-2 1C-23-6-31-26-29-49-12-43-1-25 0 1zM-3 1C-5-26 2-48 14-60 19-37 15-12 3 1z')}</g>`;

/** A plant in a pot on the floor, 46 wide. */
export const plant = (x: number, pot: Tone = 'orange') => svg`${leaves(x + 30, 189, 1)}${box(pot, x + 17, 188, 26, 34, 2)}`;

/** A smaller one, 28 wide. */
export const seedling = (x: number, pot: Tone = 'amber') => svg`${leaves(x + 17, 195, 0.42)}${box(pot, x + 2, 194, 24, 28, 2)}`;

/** Two leaves, on a shelf or a cabinet. */
export const sprig = (x: number, y: number) =>
  svg`<g transform="translate(${x} ${y})">${shape('leaf', 'M1 0C-9-5-13-15-10.5-26-4-22 1-13 2-1zM-1 0C-4-12 0-24 6-30 8-18 6-7 2 0z')}</g>`;

/** A sofa, 196 wide. */
export const sofa = (x: number) => svg`
  ${box('main', x + 22, 146, 152, 60, 11)}
  ${box('main', x + 10, 160, 176, 40, 12)}
  ${box('main', x, 166, 22, 44, 11)}${box('main', x + 174, 166, 22, 44, 11)}
  ${box('main', x + 14, 182, 168, 24)}
  ${box('deep', x + 14, 206, 8, 16)}${box('deep', x + 174, 206, 8, 16)}
  ${box('pale', x + 40, 160, 34, 28, 7)}${box('yellow', x + 120, 160, 34, 28, 7)}`;

/** An armchair, 84 wide. */
export const armchair = (x: number) => svg`
  ${box('main', x + 12, 142, 60, 60, 11)}
  ${box('main', x, 168, 22, 42, 10)}${box('main', x + 62, 168, 22, 42, 10)}
  ${box('main', x + 14, 182, 56, 24)}
  ${box('deep', x + 14, 206, 7, 16)}${box('deep', x + 63, 206, 7, 16)}
  ${box('yellow', x + 27, 160, 30, 26, 6)}`;

type Book = [tone: Tone, x: number, h: number];
const SHELVES: Book[][] = [
  [['orange', 8, 22], ['white', 16, 25], ['red', 24, 21], ['orange', 32, 23]],
  [['red', 10, 21], ['white', 18, 25], ['orange', 46, 23]],
  [['white', 8, 24], ['orange', 16, 21], ['red', 40, 23], ['white', 48, 20]],
];

/** A bookcase, 64 wide. */
export const bookcase = (x: number) => svg`
  ${box('deep', x, 72, 64, 150, 3.5)}
  ${[78, 114, 150, 186].map((y) => box('main', x + 5, y, 54, 31, 1))}
  ${SHELVES.map((books, i) => books.map(([tone, dx, h]) => box(tone, x + dx, 109 + i * 36 - h, 6, h, 0.5)))}
  ${box('pale', x + 10, 196, 42, 21, 2)}`;

/** A wardrobe, 74 wide. */
export const wardrobe = (x: number) => svg`
  ${box('deep', x + 7, 214, 6, 8)}${box('deep', x + 61, 214, 6, 8)}
  ${box('deep', x, 72, 74, 143, 4)}
  ${box('main', x + 5, 78, 30, 131, 2)}${box('main', x + 39, 78, 30, 131, 2)}
  ${box('pale', x + 29, 136, 3, 14, 1.5)}${box('pale', x + 42, 136, 3, 14, 1.5)}`;

/** A sideboard with something growing on it, 92 wide. */
export const sideboard = (x: number) => svg`
  ${box('deep', x + 8, 210, 6, 12)}${box('deep', x + 78, 210, 6, 12)}
  ${box('deep', x, 170, 92, 42, 4)}
  ${box('main', x + 6, 176, 37, 30, 2)}${box('main', x + 49, 176, 37, 30, 2)}
  ${box('pale', x + 36, 187, 3, 8, 1.5)}${box('pale', x + 53, 187, 3, 8, 1.5)}
  ${sprig(x + 21, 157)}${box('orange', x + 13, 156, 15, 14, 2)}`;

/** A picture on the wall, `w` across: hills in the room's own colors. */
export const painting = (x: number, y: number, w: number, h: number) => svg`
  ${box('pale', x, y, w, h, 3)}
  ${framed(
    x + 4,
    y + 4,
    w - 8,
    h - 8,
    svg`<rect class="f-soft" width=${w - 8} height=${h - 8} />
      ${disc('yellow', (w - 8) * 0.7, (h - 8) * 0.34, 5)}
      ${shape('main', `M0 ${h * 0.6}C${w * 0.2} ${h * 0.36} ${w * 0.4} ${h * 0.5} ${w * 0.55} ${h * 0.58}S${w * 0.8} ${h * 0.6} ${w - 8} ${h * 0.46}V${h - 8}H0z`)}`,
  )}`;

/** A cat, asleep on whatever's at `y`; 42 wide. */
export const cat = (x: number, y: number) => svg`<g transform="translate(${x} ${y})">
  <g class="breath">${shape('orange', 'M7 0C7-13 15-19 26-19 37-19 42-11 42 0z')}</g>
  <rect class="f-amber" x="17" y="-5" width="25" height="5" rx="2.5" />
  ${shape('amber', 'M1.5-18.5L8-15H11L17.5-18.5 18-8A8.5 8 0 0 1 9.5 0 8.5 8 0 0 1 1-8z')}
  <path class="lids" d="M4-8q1.5 1.5 3 0M12-8q1.5 1.5 3 0" />
</g>`;

/** A pair of slippers, side on; 38 wide. */
export const slippers = (x: number, y: number) =>
  [0, 21].map(
    (dx) => svg`${shape('pale', `M${x + dx} ${down(y - 2)}V${y - 6}Q${x + dx + 2} ${y - 10} ${x + dx + 8} ${y - 7}T${x + dx + 17} ${down(y - 2)}z`)}
      ${box('deep', x + dx, y - 2, 17, 2, 1)}`,
  );
