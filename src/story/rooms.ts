import { nothing, svg } from 'lit';
import type { RoomKind } from '../types';
import type { RoomNow } from '../rooms/devices';
import {
  FLOOR,
  armchair,
  bookcase,
  box,
  cat,
  ceilingFan,
  disc,
  endingAt,
  floorLamp,
  floorLampShade,
  notes,
  painting,
  plant,
  pole,
  robot,
  seedling,
  shade,
  shape,
  sideboard,
  slippers,
  sofa,
  sprig,
  steam,
  tableLamp,
  tableLampShade,
  television,
  tvGlow,
  wardrobe,
  windowed,
  zs,
  type Light,
} from './parts';
import { HIGH, drawScene, type Drawing, type Piece, type Scene, type Stage } from './stage';

// Storybook's rooms, each its own furniture in its own colors.

/** A room, and how many ceiling fans hang in it where there's the width; one unless it says. */
interface Room extends Scene {
  fans?: number;
}

// ---- Living -------------------------------------------------------------------------------

/** The television on the wall over its bench, 124 wide. */
export const cinema = (now: RoomNow): Piece => ({
  w: 124,
  first: 1,
  wall: (x) => tvGlow(x + 8, 94, !!now.tv),
  draw: (x) => svg`
    ${television(x + 8, 94, now.tv)}
    ${box('deep', x, 190, 124, 20, 4)}
    ${box('deep', x + 10, 208, 6, 14)}${box('deep', x + 108, 208, 6, 14)}
    ${box('yellow', x + 14, 178, 12, 12, 2)}
    ${sprig(x + 105, 190.5)}`,
  front: (x) => (now.speaker ? notes(x + 106, 56) : nothing),
});

const living = (now: RoomNow): Room => ({
  pad: 14,
  gap: 12,
  fans: 2,
  pieces: [
    { w: 64, first: 3, draw: bookcase },
    { w: 196, first: 1, draw: (x) => svg`${windowed(x + 22, 66, 132, 74, now)}${sofa(x)}${cat(x + 77, 189)}` },
    { w: 28, first: 1, draw: floorLamp, light: (x) => [[x + 14, 116, 62]], front: floorLampShade },
    cinema(now),
    { w: 46, first: 4, draw: (x) => plant(x) },
    { w: 84, first: 5, draw: (x) => svg`${painting(x + 14, 72, 56, 46)}${armchair(x)}` },
  ],
});

// ---- Dining -------------------------------------------------------------------------------

/** A dining chair from the side, 28 wide; `turned` to face left. */
function chair(x: number, turned: boolean) {
  const far = endingAt(x + 28, 6);
  const [back, leg] = turned ? [far, x] : [x, far];
  return svg`${box('main', back, 150, 6, 72, 3)}${box('main', x, 190, 28, 7, 2)}${box('main', leg, 190, 6, 32, 2)}`;
}

/** A bowl of fruit, its middle at `cx`, on whatever's at `y`. */
export const fruit = (cx: number, y: number) => svg`
  ${disc('leaf', cx - 6, y - 17, 6)}${disc('pale', cx + 5, y - 18, 7)}
  ${shape('peach', `M${cx - 18} ${y - 14}h36c0 9-8 14-18 14s-18-5-18-14z`)}`;

/** A dining table with a chair at each end, 188 wide. */
export const diningTable = (x: number) => svg`
  ${chair(x, false)}${chair(x + 160, true)}
  ${box('deep', x + 38, 177, 7, 45)}${box('deep', x + 143, 177, 7, 45)}
  ${box('deep', x + 22, 170, 144, 9, 4)}`;

const dining = (now: RoomNow): Room => ({
  pad: 18,
  gap: 12,
  pieces: [
    { w: 92, first: 2, draw: (x) => svg`${painting(x + 14, 80, 64, 50)}${sideboard(x)}` },
    {
      // A table laid for two, and the lamp over it. It's 188 wide, but a window fits over the second chair.
      w: 162,
      first: 1,
      draw: (x) => svg`
        ${pole('deep', x + 94, now.fan === undefined ? HIGH : 58, 2.5, now.fan === undefined ? 86 - HIGH : 28)}
        ${diningTable(x)}${fruit(x + 94, 170)}`,
      light: (x) => [[x + 94, 108, 46]],
      front: (x) => svg`
        ${shade(x + 94, 86, 23, 48, 16, 'main')}
        <circle class="f-pale shade" cx=${x + 94} cy="104" r="6" />`,
    },
    {
      w: 66,
      first: 1,
      draw: (x) => windowed(x, 66, 66, 76, now),
      front: (x) => (now.speaker ? notes(x + 34, 32) : nothing),
    },
    { w: 46, first: 3, draw: (x) => plant(x) },
    { w: 64, first: 4, draw: bookcase },
    { w: 84, first: 5, draw: armchair },
  ],
});

// ---- Kitchen ------------------------------------------------------------------------------

const kitchen = (now: RoomNow): Room => ({
  pad: 8,
  gap: 4,
  pieces: [
    {
      // A window over the sink, its counter running on into the stove's.
      w: 118,
      first: 2,
      snug: true,
      draw: (x) => svg`${windowed(x + 16, 66, 92, 62, now)}`,
      front: (x) => svg`
        ${shape('soft', `M${x + 58} 155v-15a8 8 0 0 1 16 0v3h-4v-3a4 4 0 0 0-8 0v15z`)}
        ${sprig(x + 29, 143)}${box('orange', x + 22, 142, 14, 12, 2)}
        ${box('deep', x + 4, 160, 124, 62, 3)}
        ${box('main', x + 12, 172, 48, 42, 3)}${box('main', x + 66, 172, 48, 42, 3)}
        ${box('white', x, 154, 124, 9, 2.5)}`,
    },
    {
      w: 142,
      first: 1,
      draw: (x) => svg`
        ${box('deep', x + 4, 66, 58, 40, 3)}
        ${box('pale', x + 66, 66, 40, 23, 3)}
        ${shade(x + 86, 88, 38, 56, 14)}`,
      light: (x) => [[x + 86, 128, 42]],
      front: (x) => svg`
        ${steam(x + 86, 128)}
        ${box('orange', x + 16, 130, 8, 26, 2)}${box('white', x + 28, 138, 8, 18, 2.5)}
        ${box('red', x + 66, 140, 40, 4, 2)}${box('red', x + 72, 136, 28, 19, 4)}
        ${box('deep', x + 4, 160, 134, 62, 3)}
        ${box('main', x + 12, 172, 34, 42, 3)}${box('main', x + 112, 172, 20, 42, 3)}
        ${box('orange', x + 74, 180, 26, 3)}
        ${box('white', x, 154, 142, 9, 2.5)}`,
    },
    {
      w: 46,
      first: 1,
      draw: (x) => svg`
        ${box('pale', x, 82, 46, 140, 6)}
        ${box('soft', x, 128, 46, 3)}
        ${box('soft', x + 7, 100, 4, 20, 2)}${box('soft', x + 7, 140, 4, 30, 2)}`,
      front: (x) => (now.speaker ? notes(x + 22, 48) : nothing),
    },
    {
      // Breakfast.
      w: 108,
      first: 3,
      draw: (x) => svg`
        ${painting(x + 30, 82, 48, 38)}
        ${[28, 58].map((dx) => svg`${box('main', x + dx + 3, 198, 4, 24)}${box('main', x + dx + 17, 198, 4, 24)}${box('main', x + dx, 194, 24, 5, 2)}`)}
        ${box('deep', x + 9, 177, 6, 45)}${box('deep', x + 93, 177, 6, 45)}
        ${box('deep', x, 172, 108, 8, 3)}
        ${disc('red', x + 48, 156, 6)}${disc('yellow', x + 59, 155, 7)}
        ${shape('pale', `M${x + 38} 159h32c0 8-7 13-16 13s-16-5-16-13z`)}`,
    },
    { w: 46, first: 4, draw: (x) => plant(x) },
    { w: 64, first: 5, draw: bookcase },
  ],
});

// ---- Foyer --------------------------------------------------------------------------------

const foyer = (now: RoomNow): Room => ({
  pad: 16,
  gap: 14,
  pieces: [
    {
      // The front door, 70 wide with its frame.
      w: 70,
      first: 2,
      draw: (x) => svg`
        ${box('pale', x, 72, 70, 150, 4)}
        ${box('main', x + 6, 78, 58, 144, 2)}
        ${windowed(x + 14, 86, 42, 42, now)}
        ${box('deep', x + 14, 172, 42, 34, 2)}
        ${disc('yellow', x + 56, 152, 3.5)}`,
    },
    {
      // A lamp lit in its niche.
      w: 84,
      first: 1,
      draw: (x) => svg`
        ${shape('deep', `M${x + 6} 178V112C${x + 6} 86 ${x + 28} 77 ${x + 42} 66 ${x + 56} 77 ${x + 78} 86 ${x + 78} 112V178z`)}
        <path class="f-soft shade" d="M${x + 15} 178V112C${x + 15} 94 ${x + 30} 88 ${x + 42} 80 ${x + 54} 88 ${x + 69} 94 ${x + 69} 112V178z" />
        ${box('deep', x + 8, 182, 8, 40)}${box('deep', x + 68, 182, 8, 40)}`,
      light: (x) => [[x + 42, 125, 54]],
      front: (x) => svg`
        <g class="flame">
          ${shape('yellow', `M${x + 41.5} 130C${x + 45} 137 ${x + 47} 141 ${x + 47} 147S${x + 45} 156 ${x + 42} 156 ${x + 37} 153 ${x + 37} 147 ${x + 39.5} 138 ${x + 41.5} 130z`)}
          <path class="shade f-pale" d="M${x + 42} 143C${x + 44} 147 ${x + 44.5} 149 ${x + 44.5} 151S${x + 43.5} 155.5 ${x + 42} 155.5 ${x + 39.5} 153 ${x + 39.5} 151 ${x + 40.5} 147 ${x + 42} 143z" />
        </g>
        ${shape('red', `M${x + 28} 158h28c0 7-6 12-14 12s-14-5-14-12z`)}
        ${box('pale', x, 176, 84, 9, 2)}
        ${now.speaker ? notes(x + 60, 44) : nothing}`,
    },
    {
      // Coats over a bench, and what came off at the door.
      w: 92,
      first: 3,
      draw: (x) => svg`
        ${box('deep', x + 4, 88, 84, 6, 3)}
        ${shape('red', `M${x + 14} 97Q${x + 24} 90 ${x + 34} 97L${x + 39} 148H${x + 9}z`)}
        ${shape('pale', `M${x + 48} 97Q${x + 55} 91 ${x + 62} 97L${x + 65} 136H${x + 45}z`)}
        ${box('main', x + 76, 94, 3, 20)}${box('yellow', x + 68, 112, 18, 20, 3)}
        ${box('deep', x + 7, 196, 6, 26)}${box('deep', x + 79, 196, 6, 26)}
        ${box('deep', x, 190, 92, 8, 3)}
        ${box('red', x + 24, 215, 16, 7, 3)}${box('red', x + 44, 215, 16, 7, 3)}`,
    },
    { w: 46, first: 4, draw: (x) => plant(x, 'pale') },
    { w: 92, first: 5, draw: (x) => svg`${painting(x + 14, 80, 64, 50)}${sideboard(x)}` },
  ],
});

// ---- Deck ---------------------------------------------------------------------------------

/** How high the string of lights hangs, `x` along. */
const string = (x: number) => 67.5 - 7.5 * Math.cos(((x - 97) / 60) * Math.PI);
/** Where its bulbs are, along a card `w` wide, or from `from` along it. */
const bulbs = (w: number, from = 0): Light[] =>
  Array.from({ length: Math.max(1, Math.round((w - from - 12) / 30)) }, (_, i): Light => [from + 22 + i * 30, string(from + 22 + i * 30) + 5, 15]).filter(([x]) => x < w - 6);

export const deck = (now: RoomNow): Room => ({
  pad: 12,
  gap: 14,
  // Both run from one side of the card to the other.
  lights: bulbs,
  over: (w, from) => svg`
    ${Array.from({ length: Math.ceil(w / 20) + 1 }, (_, i) => box('deep', 8 + i * 20, 168, 4, 54))}
    ${box('deep', -4, 166, w + 8, 5)}
    <path class="wire" d="M${from ? `${from} ${HIGH}L` : ''}${Array.from({ length: Math.ceil((w - from) / 6) + 2 }, (_, i) => from + (i - (from ? 0 : 1)) * 6)
      .map((x) => `${x} ${string(x).toFixed(1)}`)
      .join('L')}" />`,
  strung: (w, from) => svg`${bulbs(w, from).map(([x, y]) => svg`<circle class="f-pale shade" cx=${x} cy=${y} r="5" />`)}`,
  pieces: [
    { w: 46, first: 1, draw: (x) => plant(x, 'red') },
    {
      // Somewhere to lie in the sun.
      w: 104,
      first: 2,
      draw: () => nothing,
      front: (x) => svg`
        ${box('orange', x + 22, 200, 6, 22)}${box('orange', x + 88, 200, 6, 22)}
        ${shape('pale', `M${x + 2} 152l10-5 26 44h-12z`)}
        ${box('pale', x + 24, 188, 78, 9, 4)}
        ${box('orange', x + 14, 197, 90, 5, 2)}
        ${shape('yellow', `M${x + 5} 157l10-5 10 17-10 5z`)}`,
    },
    { w: 28, first: 1, draw: (x) => seedling(x), front: (x) => (now.speaker ? notes(x + 12, 128) : nothing) },
    {
      // A barbecue.
      w: 56,
      first: 3,
      draw: () => nothing,
      front: (x) => svg`
        ${box('dark', x + 14, 184, 4, 38)}${box('dark', x + 38, 184, 4, 38)}${box('dark', x + 14, 206, 28, 3)}
        ${shape('dark', `M${x + 4} 172h48c0 12-10 18-24 18s-24-6-24-18z`)}
        ${shape('red', `M${x + 4} 169c0-14 10-22 24-22s24 8 24 22z`)}
        ${box('pale', x + 22, 143, 12, 4, 2)}`,
    },
    { w: 46, first: 4, draw: (x) => plant(x, 'orange') },
    {
      // A table for two.
      w: 96,
      first: 5,
      draw: () => nothing,
      front: (x) => svg`
        ${chair(x, false)}${chair(x + 68, true)}
        ${pole('deep', x + 48, 180, 5, 42)}${box('deep', x + 36, 218, 24, 4, 2)}
        ${box('pale', x + 22, 175, 52, 7, 3)}
        ${box('orange', x + 42, 164, 12, 11, 2)}`,
    },
    { w: 28, first: 6, draw: (x) => seedling(x, 'red') },
  ],
});

// ---- Kids ---------------------------------------------------------------------------------

const bunk = (x: number, asleep: boolean) => svg`
  ${box('peach', x + 8, 114, 130, 19, 5)}${box('pale', x + 12, 106, 34, 14, 6.5)}
  ${box('main', x + 4, 130, 138, 12)}
  ${asleep
    ? svg`${disc('skin', x + 26, 105, 8)}<g class="breath">${shape('soft', `M${x + 42} 115v-4q28-15 72 0v4z`)}</g>`
    : nothing}
  ${box('soft', x + 8, 178, 130, 19, 5)}${box('pale', x + 12, 170, 34, 14, 6.5)}
  ${box('main', x + 4, 194, 138, 12)}
  ${box('main', x + 114, 140, 4, 82)}
  ${[156, 172, 212].map((y) => box('main', x + 116, y, 24, 4))}
  ${box('main', x, 92, 7, 130, 2)}${box('main', x + 138, 92, 7, 130, 2)}`;

const teddy = (x: number) => svg`
  ${disc('main', x + 11, 160, 7)}${disc('main', x + 34, 160, 7)}
  ${disc('main', x + 6, 217, 5.5)}${disc('main', x + 40, 217, 5.5)}
  ${disc('main', x + 23, 203, 19, 20)}${disc('main', x + 23, 170, 15)}
  ${disc('pale', x + 23, 206, 10, 12)}
  ${disc('pale', x + 18, 169, 2)}${disc('pale', x + 28, 169, 2)}`;

const kids = (now: RoomNow): Room => ({
  pad: 14,
  gap: 14,
  pieces: [
    { w: 64, first: 3, draw: bookcase },
    {
      w: 145,
      first: 1,
      draw: (x) => bunk(x, now.asleep),
      // A moon for a night light.
      light: (x) => [[x + 76, 82, 34]],
      front: (x) => svg`<circle class="f-pale shade" cx=${x + 76} cy="82" r="7" />${now.asleep ? zs(x + 32, 92, -12) : nothing}`,
    },
    {
      w: 88,
      first: 1,
      draw: (x) => svg`
        ${windowed(x, 66, 80, 68, now)}
        ${teddy(x + 1)}
        ${box('peach', x + 50, 200, 22, 22, 2)}${box('soft', x + 72, 200, 16, 22, 2)}${box('pale', x + 56, 180, 20, 20, 2)}`,
      front: (x) => (now.speaker ? notes(x + 74, 150) : nothing),
    },
    {
      // A tent to play in.
      w: 96,
      first: 2,
      draw: (x) => svg`
        ${shape('main', `M${x + 44} 84h4l5 14h-3l-2-6-2 6h-7z`)}
        ${shape('pale', `M${x + 48} 94L${x + 96} 222H${x}z`)}
        ${shape('peach', `M${x + 33} 134h30l5.5 14h-41z`)}
        ${shape('deep', `M${x + 48} 150L${x + 66} 222H${x + 30}z`)}`,
    },
    { w: 46, first: 4, draw: (x) => plant(x) },
    { w: 74, first: 5, draw: wardrobe },
  ],
});

// ---- Study --------------------------------------------------------------------------------

/** A desk under the window, with a lamp on it; 140 wide. */
export const desk = (now: RoomNow): Piece => ({
  w: 140,
  first: 1,
  draw: (x) => svg`
    ${windowed(x + 4, 62, 104, 56, now)}
    ${box('deep', x + 46, 130, 58, 30, 3)}${box('deep', x + 72, 158, 6, 10)}
    ${box('deep', x + 8, 172, 7, 50)}${box('deep', x + 125, 172, 7, 50)}
    ${box('deep', x, 166, 140, 8, 2)}
    ${box('orange', x + 24, 146, 9, 35, 2)}${box('orange', x + 31, 178, 39, 7, 1)}
    ${box('orange', x + 48, 184, 5, 28)}${box('orange', x + 36, 211, 30, 6, 1)}
    ${tableLamp(x + 122, 166)}`,
  light: (x) => [[x + 122, 140, 40]],
  front: (x) => svg`${tableLampShade(x + 122, 166)}${now.speaker ? notes(x + 124, 84) : nothing}`,
});

const study = (now: RoomNow): Room => ({
  pad: 12,
  gap: 10,
  pieces: [
    { w: 84, first: 2, draw: (x) => svg`${painting(x + 14, 80, 56, 46)}${armchair(x)}` },
    desk(now),
    { w: 64, first: 1, draw: bookcase },
    { w: 46, first: 3, draw: (x) => plant(x) },
    { w: 92, first: 4, draw: (x) => svg`${painting(x + 14, 80, 64, 50)}${sideboard(x)}` },
    { w: 64, first: 5, draw: bookcase },
  ],
});

// ---- Guest --------------------------------------------------------------------------------

export const single = (x: number, asleep: boolean) => svg`
  ${box('deep', x + 146, 206, 6, 16)}
  ${box('deep', x + 6, 185, 150, 25, 4)}
  ${box('main', x + 8, 170, 146, 22, 8)}
  ${box('pale', x + 12, 158, 41, 18, 7)}
  ${asleep
    ? svg`${disc('skin', x + 26, 158, 9)}
        <g class="breath">${shape('soft', `M${x + 44} 171V166Q${x + 80} 146 ${x + 122} 166V171z`)}</g>`
    : nothing}
  ${box('deep', x, 142, 10, 80, 3)}`;

/** A bedside table, 28 wide, and its lamp. */
export const bedside = (x: number, y: number) => svg`${tableLamp(x + 14, y)}${box('deep', x, y, 28, FLOOR - y, 3)}`;

const guest = (now: RoomNow): Room => ({
  pad: 14,
  gap: 12,
  pieces: [
    { w: 74, first: 3, draw: wardrobe },
    {
      w: 156,
      first: 1,
      draw: (x) => single(x, now.asleep),
      front: (x) => svg`${now.asleep ? zs(x + 56, 124) : nothing}${slippers(x + 32, FLOOR + 12)}`,
    },
    {
      w: 28,
      first: 1,
      draw: (x) => svg`${windowed(x - 60, 62, 86, 72, now)}${bedside(x, 186)}`,
      light: (x) => [[x + 14, 158, 40]],
      front: (x) => svg`${tableLampShade(x + 14, 186)}${now.speaker ? notes(x + 34, 118) : nothing}`,
    },
    { w: 46, first: 2, draw: (x) => plant(x, 'pale') },
    { w: 84, first: 4, draw: (x) => svg`${painting(x + 14, 72, 56, 46)}${armchair(x)}` },
    { w: 64, first: 5, draw: bookcase },
  ],
});

// ---- Master -------------------------------------------------------------------------------

const double = (x: number, asleep: boolean) => svg`
  ${box('deep', x + 6, 128, 150, 70, 10)}
  ${box('deep', x + 6, 196, 150, 26, 10)}
  ${box('pale', x + 18, 150, 56, 28, 7)}${box('pale', x + 88, 150, 56, 28, 7)}
  ${asleep ? disc('skin', x + 46, 162, 10) : nothing}
  ${box('main', x, 178, 162, 36, 8)}
  ${asleep ? svg`<g class="breath">${shape('pale', `M${x + 10} 178Q${x + 46} 156 ${x + 82} 178z`)}</g>` : nothing}
  ${box('pale', x, 172, 162, 12, 6)}`;

const master = (now: RoomNow): Room => ({
  pad: 14,
  gap: 14,
  pieces: [
    { w: 74, first: 2, draw: wardrobe },
    {
      // The bed between its two tables.
      w: 226,
      first: 1,
      draw: (x) => svg`
        ${windowed(x + 82, 56, 92, 64, now)}
        ${bedside(x, 184)}${bedside(x + 198, 184)}${double(x + 32, now.asleep)}`,
      light: (x) => [[x + 14, 157, 36], [x + 212, 157, 36]],
      front: (x) => svg`
        ${tableLampShade(x + 14, 184)}${tableLampShade(x + 212, 184)}
        ${now.asleep ? zs(x + 74, 120) : nothing}${now.speaker ? notes(x + 218, 104) : nothing}`,
    },
    { w: 46, first: 3, draw: (x) => plant(x, 'pale') },
    { w: 84, first: 4, draw: (x) => svg`${painting(x + 14, 72, 56, 46)}${armchair(x)}` },
    { w: 92, first: 5, draw: (x) => svg`${painting(x + 14, 80, 64, 50)}${sideboard(x)}` },
  ],
});

// ---- Washroom -----------------------------------------------------------------------------

/** Falling water: how far along each drop is, and when it starts. */
const DROPS: Array<[number, number]> = [[0, 0], [7, 0.45], [14, 0.2], [3, 0.7], [11, 0.9]];

const washroom = (now: RoomNow): Room => ({
  pad: 10,
  gap: 14,
  pieces: [
    {
      // Basin and mirror.
      w: 88,
      first: 2,
      draw: (x) => svg`
        ${windowed(x + 6, 66, 76, 58, now)}
        ${shape('deep', `M${x + 40} 161v-14a6 6 0 0 1 12 0v2h-4v-2a2 2 0 0 0-4 0v14z`)}
        ${box('main', x + 5, 166, 78, 56, 3)}
        ${box('soft', x + 11, 176, 30, 38, 2)}${box('soft', x + 47, 176, 30, 38, 2)}
        ${box('orange', x + 12, 146, 8, 16, 2)}${box('white', x + 23, 150, 7, 12, 2)}
        ${box('white', x, 160, 88, 9, 2.5)}`,
    },
    {
      w: 112,
      first: 1,
      draw: (x) => svg`
        <path class="pipe" d="M${x + 82} 70C${x + 90} 70 ${x + 94} 75 ${x + 94} 84V172" />
        ${box('deep', x + 64, 66, 18, 8, 2.5)}
        <g>${DROPS.map(([dx, delay]) => svg`<rect class="drop f-deep" style="--i: ${delay}" x=${x + 65 + dx} y="78" width="2.5" height="11" rx="1.25" />`)}</g>
        <g class="bob">
          ${shape('yellow', `M${x + 25} 174C${x + 24} 166 ${x + 29} 163 ${x + 31.5} 160 ${x + 32} 154 ${x + 35} 151.5 ${x + 40} 151.5 ${x + 46} 151.5 ${x + 49} 156 ${x + 49} 160.5 ${x + 49} 163 ${x + 54} 165 ${x + 55} 174z`)}
          ${shape('red', `M${x + 48} 158L${x + 55.5} 161 ${x + 48} 163z`)}
          ${disc('dark', x + 42, 158, 1.6)}
        </g>`,
      light: (x) => [[x + 30, 104, 40]],
      front: (x) => svg`
        ${disc('deep', x + 30, 104, 22, 28)}${disc('pale', x + 30, 104, 17, 23)}
        ${box('deep', x + 22, 212, 8, 10, 2)}${box('deep', x + 82, 212, 8, 10, 2)}
        ${shape('pale', `M${x + 5} 176H${x + 107}L${x + 98.5} 207Q${x + 96} 215 ${x + 88} 215H${x + 24}Q${x + 16} 215 ${x + 13.5} 207z`)}
        ${box('pale', x, 170, 112, 9, 4)}
        ${now.speaker ? notes(x + 106, 100) : nothing}`,
    },
    {
      // Towels on a rail.
      w: 56,
      first: 3,
      draw: (x) => svg`
        ${box('deep', x, 96, 56, 5, 2.5)}
        ${box('pale', x + 6, 96, 20, 48, 2)}${box('soft', x + 6, 132, 20, 4)}
        ${box('peach', x + 31, 96, 19, 36, 2)}
        ${box('main', x + 8, 188, 40, 34, 5)}${box('soft', x + 5, 184, 46, 8, 4)}`,
    },
    { w: 46, first: 4, draw: (x) => plant(x, 'pale') },
    { w: 74, first: 5, draw: wardrobe },
  ],
});

// ---- Any other ----------------------------------------------------------------------------

/** A room that could be any: somewhere to sit, and a lamp to read by. */
const plain = (now: RoomNow): Room => ({
  pad: 14,
  gap: 14,
  pieces: [
    { w: 64, first: 3, draw: bookcase },
    { w: 84, first: 1, draw: (x) => svg`${windowed(x - 2, 62, 88, 70, now)}${armchair(x)}` },
    { w: 28, first: 1, draw: floorLamp, light: (x) => [[x + 14, 116, 56]], front: floorLampShade },
    {
      w: 64,
      first: 2,
      draw: (x) => svg`
        ${painting(x + 4, 88, 56, 46)}
        ${box('deep', x + 6, 182, 6, 40)}${box('deep', x + 52, 182, 6, 40)}
        ${box('deep', x, 178, 64, 8, 3)}
        ${sprig(x + 21, 166)}${box('orange', x + 14, 165, 15, 13, 2)}`,
      front: (x) => (now.speaker ? notes(x + 44, 152) : nothing),
    },
    { w: 46, first: 4, draw: (x) => plant(x) },
    { w: 92, first: 5, draw: (x) => svg`${painting(x + 14, 80, 64, 50)}${sideboard(x)}` },
  ],
});

const ROOMS: Record<RoomKind, (now: RoomNow) => Room> = {
  living,
  dining,
  kitchen,
  foyer,
  deck,
  kids,
  study,
  guest,
  master,
  washroom,
  plain,
};

/** The fans, in the clear stretch of ceiling between the card's name and its temperature. */
function fans(now: RoomNow, stage: Stage, most: number, [from, to]: [number, number]): Drawing {
  if (now.fan === undefined) return nothing;
  const clear = to - from;
  const count = clear >= 100 * most ? most : 1;
  const size = Math.max(0.5, Math.min(1, (clear - 8) / 84));
  const middle = (from + to) / 2;
  return Array.from({ length: count }, (_, i) => ceilingFan(middle + (i - (count - 1) / 2) * 100, stage.top, size, now.fan!));
}

/**
 * A room, drawn doing what it's doing. `clear` is the stretch of its top
 * that no words are in, and `floor` how far along the floor its buttons start.
 */
export function renderScene(kind: RoomKind, now: RoomNow, stage: Stage, clear: [number, number], floor: number) {
  const room = ROOMS[kind](now);
  return drawScene(room, now, stage, {
    extra: () => [
      svg`${fans(now, stage, room.fans ?? 1, clear)}`,
      now.vacuum ? robot(20, Math.max(floor - 10, 90), FLOOR + (stage.bottom - FLOOR) * 0.435, now.vacuum) : nothing,
    ],
  });
}
