import { html, nothing, svg } from 'lit';

// What Nothing's cards show a level with: bars, slats, rings of dots and
// matrices of them.

const between = (least: number, n: number, most: number): number => Math.min(most, Math.max(least, n));
const dot = (x: number, y: number): string => `M${x.toFixed(2)} ${y.toFixed(2)}h.01`;
const turned = (radius: number, turn: number): [number, number] => [50 + radius * Math.sin(turn * 2 * Math.PI), 50 - radius * Math.cos(turn * 2 * Math.PI)];

/** A bar that fills from the bottom, 0 to 100, as the finger that sets it moves. */
export const bar = (level: number, lit: boolean) =>
  html`<div class="bar ${lit ? 'lit' : ''}" aria-hidden="true"><div class="bar-fill" style="height: ${between(0, level, 100)}%"></div></div>`;

/** A bar in steps, for something with only so many speeds. */
export function steps(level: number, count: number, lit: boolean) {
  const on = Math.round((between(0, level, 100) / 100) * count);
  return html`<div class="steps ${lit ? 'lit' : ''}" aria-hidden="true">${Array.from({ length: count }, (_, i) => html`<i class=${count - i <= on ? 'on' : ''}></i>`)}</div>`;
}

/** Slats let down over a window, the lower the less it's open; `sides` for curtains, drawn from both. */
export function slats(open: number, sides: boolean, count = sides ? 6 : 9) {
  const shut = Math.round((1 - between(0, open, 100) / 100) * count);
  const down = (i: number): boolean => (sides ? Math.min(i, count - 1 - i) * 2 < shut - (i < count / 2 ? 0 : 1) || shut === count : i < shut);
  return html`<div class="slats ${sides ? 'sides' : ''}" aria-hidden="true">${Array.from({ length: count }, (_, i) => html`<i class=${down(i) ? 'on' : ''}></i>`)}</div>`;
}

/** Cells in a row, as a battery has: this many of them lit. */
export const cells = (fraction: number, count = 10, cls = '') => {
  const on = Math.ceil(between(0, fraction, 1) * count);
  return html`<div class="cells ${cls}" aria-hidden="true">${Array.from({ length: count }, (_, i) => html`<i class=${i < on ? 'on' : ''}></i>`)}</div>`;
};

/** A light for each of a few choices, the chosen one lit. */
export const pips = (count: number, chosen: number) =>
  html`<div class="pips" aria-hidden="true">${Array.from({ length: count }, (_, i) => html`<i class=${i === chosen ? 'on' : ''}></i>`)}</div>`;

/** A ring of dots, lit clockwise from the top as far as `fraction`; `going` has one run round it. */
export function ring(fraction: number, { count = 48, going = false, size = 4.4, cls = '' } = {}) {
  const on = Math.round(between(0, fraction, 1) * count);
  let [lit, unlit] = ['', ''];
  for (let i = 0; i < count; i++) {
    const at = dot(...turned(47, i / count));
    if (i < on) lit += at;
    else unlit += at;
  }
  return html`<svg class="ring ${going ? 'going' : ''} ${cls}" viewBox="0 0 100 100" style="--dot: ${size}" aria-hidden="true">
    <path class="unlit" d=${unlit} /><path class="lit" d=${lit} />
    ${going ? svg`<path class="runner" d=${[0, 1, 2].map((i) => dot(...turned(47, -i / count))).join('')} />` : nothing}
  </svg>`;
}

/** A light bulb, and its rays: 1 for glass, 2 for its base, 3 for a ray. */
const BULB = [
  '0000000003000000000',
  '0030000003000000300',
  '0003000000000003000',
  '0000000111110000000',
  '0000001111111000000',
  '0000011111111100000',
  '0000011111111100000',
  '3330011111111100333',
  '0000011111111100000',
  '0000011111111100000',
  '0000001111111000000',
  '0000001111111000000',
  '0003000111110003000',
  '0030000111110000300',
  '0000000000000000000',
  '0000000222220000000',
  '0000000022200000000',
];
/** Its glass, from the lowest row up. */
const GLASS = BULB.flatMap((line, y) => (line.includes('1') ? [y] : [])).reverse();
export const BULB_SHAPE = BULB[0].length / BULB.length;

/** A bulb in dots, full as far as the lights are up, 0 to 1; its rays are out while they're all off. */
export function bulb(level: number) {
  const full = level > 0 ? Math.max(1, Math.round(between(0, level, 1) * GLASS.length)) : 0;
  const lit = new Set(GLASS.slice(0, full));
  let [hot, unlit, base] = ['', '', ''];
  BULB.forEach((line, y) =>
    [...line].forEach((cell, x) => {
      const at = dot(x * 10 + 5, y * 10 + 5);
      if (cell === '2') base += at;
      else if (cell === '3' ? full : cell === '1' && lit.has(y)) hot += at;
      else if (cell !== '0') unlit += at;
    }),
  );
  return html`<svg class="matrix bulb" viewBox="0 0 ${BULB[0].length * 10} ${BULB.length * 10}" aria-hidden="true">
    <path class="unlit" d=${unlit} /><path class="hot" d=${hot} /><path d=${base} />
  </svg>`;
}

/** A clock's face in dots: its hands at these hours and minutes, the second going round from `began`. */
export function face(hours: number, minutes: number, began: number | undefined) {
  const hand = (turn: number, from: number, to: number, each: number) => {
    let path = '';
    for (let r = from; r <= to; r += each) path += dot(...turned(r, turn));
    return path;
  };
  const marks = Array.from({ length: 60 }, (_, i) => i);
  return html`<svg viewBox="0 0 100 100" aria-hidden="true">
    <path class="minutes" d=${marks.filter((i) => i % 5).map((i) => dot(...turned(47, i / 60))).join('')} />
    <path class="hours" d=${marks.filter((i) => i % 5 === 0).map((i) => dot(...turned(47, i / 60))).join('')} />
    <path class="short" d=${hand(hours / 12, 0, 24, 5)} />
    <path class="long" d=${hand(minutes / 60, 0, 37, 4)} />
    <g class="second ${began === undefined ? '' : 'going'}" style="animation-delay: -${began ?? 0}s"><path d=${dot(50, 10)} /></g>
  </svg>`;
}

/** Where a dial's scale starts and how far round it goes: open at the bottom. */
const DIAL_FROM = -0.375;
const DIAL_ROUND = 0.75;

/** How far along a dial a finger is, `x` and `y` from its middle: at the nearer end in the opening, and undefined too near the middle to tell. */
export function alongDial(x: number, y: number, radius: number): number | undefined {
  if (Math.hypot(x, y) < radius * 0.3) return undefined;
  return between(0, (Math.atan2(x, -y) / (2 * Math.PI) - DIAL_FROM) / DIAL_ROUND, 1);
}

/**
 * A dial's ticks, lit as far as it's set, with a longer one where it is now:
 * both 0 to 1, or undefined for neither.
 */
export function dial(set: [from: number, to: number] | undefined, now: number | undefined, count = 61) {
  const tick = (at: number, from: number, to: number) => {
    const turn = DIAL_FROM + at * DIAL_ROUND;
    const [[x1, y1], [x2, y2]] = [turned(from, turn), turned(to, turn)];
    return `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  let [lit, unlit] = ['', ''];
  for (let i = 0; i < count; i++) {
    const at = i / (count - 1);
    if (set && at >= set[0] - 1e-6 && at <= set[1] + 1e-6) lit += tick(at, 42, 49);
    else unlit += tick(at, 43.5, 49);
  }
  return html`<svg class="ticks" viewBox="0 0 100 100" aria-hidden="true">
    <path class="unlit" d=${unlit} /><path class="lit" d=${lit} />
    ${now === undefined ? nothing : svg`<path class="now" d=${tick(between(0, now, 1), 39, 49)} />`}
  </svg>`;
}

/** The same scale laid flat, where there isn't the height for a dial. */
export function scale(set: [from: number, to: number] | undefined, now: number | undefined, count: number) {
  const nearest = now === undefined ? -1 : Math.round(between(0, now, 1) * (count - 1));
  return html`<div class="scale" aria-hidden="true">${Array.from({ length: count }, (_, i) => {
    const at = i / (count - 1);
    return html`<i class="${set && at >= set[0] - 1e-6 && at <= set[1] + 1e-6 ? 'on' : ''} ${i === nearest ? 'now' : ''}"></i>`;
  })}</div>`;
}

/** Columns of lights, each as high as its value, 0 to 1, and the last of them the accent's. */
export function matrix(values: Array<number | undefined>, width: number, height: number, cell: number) {
  const rows = Math.max(3, Math.floor(height / cell));
  const columns = values.length;
  const [lit, unlit, last]: string[][] = [[], [], []];
  values.forEach((value, x) => {
    const high = value === undefined ? 0 : 1 + Math.round(between(0, value, 1) * (rows - 1));
    for (let y = 0; y < rows; y++) {
      const at = dot(x * 10 + 5, (rows - 1 - y) * 10 + 5);
      (y >= high ? unlit : x === columns - 1 ? last : lit).push(at);
    }
  });
  return html`<svg class="matrix" viewBox="0 0 ${columns * 10} ${rows * 10}" width=${Math.min(width, columns * cell)} height=${rows * cell} aria-hidden="true">
    <path class="unlit" d=${unlit.join('')} /><path class="lit" d=${lit.join('')} /><path class="hot" d=${last.join('')} />
  </svg>`;
}

/** The sun's way over in dots, this many pixels across and up, lit as far as it's come; undefined at night, when it's under the line. */
export function arc(progress: number | undefined, width: number, height: number) {
  const count = Math.max(9, Math.round((width + height) / 11) | 1);
  const [across, up] = [width / 2 - 8, height - 16];
  const at = (i: number): [number, number] => {
    const angle = Math.PI * (1 - i / (count - 1));
    return [width / 2 + across * Math.cos(angle), 8 + up - up * Math.sin(angle)];
  };
  const here = progress === undefined ? -1 : Math.round(between(0, progress, 1) * (count - 1));
  let [lit, unlit] = ['', ''];
  for (let i = 0; i < count; i++) {
    if (i < here) lit += dot(...at(i));
    else if (i !== here) unlit += dot(...at(i));
  }
  return html`<svg class="sky-arc" viewBox="0 0 ${width} ${height}" width=${width} height=${height} aria-hidden="true">
    <path class="unlit" d=${unlit} /><path class="lit" d=${lit} />
    <path class="ground" d=${Array.from({ length: Math.floor(width / 7) }, (_, i) => dot(3.5 + i * 7, height - 2)).join('')} />
    ${here < 0 ? nothing : svg`<path class="sun" d=${dot(...at(here))} />`}
  </svg>`;
}
