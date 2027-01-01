import { css, nothing, svg } from 'lit';
import type { MachineColor } from '../types';
import { FLOOR, box, disc, patch, pole, shape, sprig, steam, windowed } from './parts';
import type { Scene } from './stage';

// A coffee bar, for the xBloom page: the machine with its carafe, dripper and
// beans, and what coffee's made with by hand.

/** The worktop the machine stands on, and how large the machine is. */
const TOP = 170;
const WIDE = 58;
const HIGH = 110;

// ---- Coffee, and what it's in ------------------------------------------------------------------

const bean = (x: number, y: number, turn: number) =>
  svg`<g transform="translate(${x} ${y}) rotate(${turn})"><ellipse class="cf-brew" rx="3.1" ry="2.2" /><path class="cf-crease" d="M-2.6 0q1.3-1 2.6 0t2.6 0" /></g>`;

/** A carafe 33 wide standing on `y`, this full; `id` is for its clip, and no other's. */
function carafe(cx: number, y: number, full: number, id: string) {
  const d = `M${cx - 11} ${y - 30}h22l-1.6 6q5.6 5 5.6 13v6a5 5 0 0 1-5 5h-20a5 5 0 0 1-5-5v-6q0-8 5.6-13z`;
  return svg`
    <clipPath id=${id}><path d=${d} /></clipPath>
    <path class="cf-clear" d=${d} />
    <g clip-path="url(#${id})"><g class="cf-level" style="transform: translateY(${((1 - full) * 28).toFixed(1)}px)">
      <path class="cf-brew" d="M${cx - 40} ${y - 26}q4-1.8 8 0t8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0V${y + 2}h-80z" />
    </g></g>
    ${[0.25, 0.5, 0.75].map((at) => svg`<rect class="cf-mark" x=${cx + 7} y=${y - 1 - at * 26} width="4.5" height="0.9" />`)}
    ${box('dark', cx - 12.5, y - 32.5, 25, 3.5, 1.5)}`;
}

/** A dripper, 31 wide at the rim, standing on `y`. */
const dripper = (cx: number, y: number, wet: boolean) => svg`
  ${shape('white', `M${cx - 14} ${y - 17}h28l-8 15h-12z`)}
  ${shape('orange', `M${cx - 15.5} ${y - 19}h31v3.6h-31z`)}
  ${wet ? svg`<path class="cf-brew cf-wet" d="M${cx - 8.4} ${y - 9}h16.8l-3.6 6.6h-9.6z" />` : nothing}
  ${box('steel', cx - 8, y - 2, 16, 2.6, 1)}`;

/** A bag of coffee, 30 wide. */
const bag = (x: number, y: number) => svg`
  ${shape('orange', `M${x + 1} ${y - 38}h28v34a4 4 0 0 1-4 4h-20a4 4 0 0 1-4-4z`)}
  ${box('pale', x + 1, y - 42, 28, 6, 1)}${box('pale', x + 6, y - 27, 18, 15, 1.5)}
  ${bean(x + 15, y - 20.5, -28)}`;

/** A mug, 21 wide with its handle. */
const mug = (x: number, y: number, full = false) => svg`
  ${box('white', x + 13, y - 11, 8, 8, 3)}${patch('cf-hole', x + 14.5, y - 9.4, 4.4, 5, 1.8)}${box('white', x, y - 15, 16, 15, 3)}
  ${full ? svg`<ellipse class="cf-brew" cx=${x + 8} cy=${y - 14.4} rx="6.4" ry="1.2" />` : nothing}`;

const jar = (x: number, y: number) => svg`
  <rect class="cf-clear" x=${x} y=${y - 26} width="20" height="26" rx="3" />
  ${patch('cf-brew', x + 2, y - 16, 16, 14, 1.5)}${box('amber', x - 1, y - 29, 22, 5, 1.5)}`;

// ---- The machine ----------------------------------------------------------------------------------

/** Each color's body, the back of its recess, its foot and its knobs. */
const COLORS: Record<MachineColor, [body: string, back: string, foot: string, knob: string]> = {
  white: ['#f6fafb', '#c9d3d8', '#4f2329', '#b9b4b4'],
  black: ['#4d4852', '#38343d', '#221e25', '#221e25'],
  sage: ['#a9c0b0', '#8ba593', '#5f7a69', '#33272f'],
  'sage-gold': ['#a9c0b0', '#8ba593', '#5f7a69', '#e0a24a'],
  twilight: ['#f6fafb', '#c9d3d8', '#33272f', '#33272f'],
  blue: ['#2f62c9', '#244ea5', '#1b2b57', '#1b2440'],
};

/** What its display shows over its three knobs: grinder, brewer, scale. */
const SCREENS = [
  ['#.#.#', '.#.#.', '#.#.#', '.#.#.', '#.#.#'],
  ['..#..', '..#..', '.###.', '#####', '.###.'],
  ['.###.', '..#..', '#####', '#####', '#####'],
];

/** What the machine is up to, as far as it shows. */
export interface Brewing {
  status: string;
  paused: boolean;
  /** How far its water has come, 0 to 1. */
  full: number;
  target: number;
  pattern: string;
  /** Beans are in it, or it isn't known. */
  beans?: boolean;
  ready: boolean;
  busy: boolean;
  color: MachineColor;
}

function machine(x: number, m: Brewing) {
  const grinding = m.status === 'grinding';
  const brewing = m.status === 'brewing';
  const pouring = brewing && !m.paused;
  const done = m.status === 'done';
  const top = TOP - HIGH;
  const cx = x + 38;
  const recess = top + 46;
  const foot = TOP - 9;
  const lit = grinding ? 0 : brewing ? 1 : done ? 2 : undefined;
  const [body, back, base, knob] = COLORS[m.color];
  return svg`<g style="--cf-body: ${body}; --cf-back: ${back}; --cf-foot: ${base}; --cf-knob: ${knob}">
    ${m.beans !== false && !done && !brewing
      ? svg`<g class=${grinding ? 'cf-shake' : ''}>${bean(x + 10, top - 5, 20)}${bean(x + 16, top - 6.5, -30)}${bean(x + 22, top - 5, 60)}${bean(x + 13, top - 2.5, -10)}${bean(x + 19, top - 2.5, 30)}</g>`
      : nothing}
    <path class="cf-clear" d="M${x + 4} ${top - 9}h24l-3 9h-18z" />
    ${patch('cf-body', x, top, WIDE, HIGH, 3.5)}
    ${patch('cf-back', x + 3, recess, WIDE - 6, foot - recess)}
    ${patch('cf-foot', x, foot, WIDE, 9, 2)}${box('steel', x + 4, foot + 1.5, WIDE - 8, 1.6, 0.8)}
    ${patch('cf-screen', x + 20, top + 6, 34, 16, 2)}
    ${SCREENS.map(
      (rows, i) => svg`<g class="cf-led ${lit === undefined || lit === i ? 'lit-up' : ''}">${rows.flatMap((row, j) =>
        [...row].flatMap((c, k) => (c === '#' ? [svg`<circle cx=${x + 23.4 + i * 10.6 + k * 1.7} cy=${top + 10.4 + j * 1.7} r="0.68" />`] : [])),
      )}</g>`,
    )}
    ${[0, 1, 2].map((i) => svg`<circle class="cf-knob" cx=${x + 26.8 + i * 10.6} cy=${top + 31} r="4" /><circle class="cf-body" cx=${x + 26.8 + i * 10.6} cy=${top + 31} r="2.3" />`)}
    ${box('steel', x + 6, top + 12, 8, 1.6, 0.8)}${box('steel', x + 6, top + 16, 8, 1.6, 0.8)}
    <path class="cf-foot" d="M${x + 13} ${recess}h12l-2.5 5h-7z" /><path class="cf-foot" d="M${cx - 4} ${recess}h8l-2 4h-4z" />
    ${grinding ? [0, 1, 2, 3].map((i) => svg`<circle class="cf-brew cf-fall" style="--i: ${i}" cx=${x + 17 + (i % 3) * 2} cy=${recess + 5} r="1.1" />`) : nothing}
    ${pouring ? svg`<path class="cf-water ${m.pattern}" d="M${cx} ${recess + 3.5}V${recess + 15}" />` : nothing}
    ${carafe(cx, foot, done ? 1 : m.full, 'cf-carafe')}
    ${pouring ? svg`<path class="cf-drip" d="M${cx} ${foot - 31}v${(4 + 24 * (1 - m.full)).toFixed(1)}" />` : nothing}
    <g class="cf-arm" style="transform: translateX(${grinding ? -19 : 0}px)">${dripper(cx, recess + 28, brewing || done)}</g>
  </g>`;
}

/** The clock on the wall, which goes round once to the recipe's water rather than in an hour. */
function clock(cx: number, cy: number, r: number, full: number) {
  const turn = Math.min(0.9999, full) * 2 * Math.PI;
  const [x, y] = [cx + (r - 3) * Math.sin(turn), cy - (r - 3) * Math.cos(turn)];
  return svg`
    ${disc('deep', cx, cy, r)}${disc('white', cx, cy, r - 2.6)}
    ${full > 0.004 ? svg`<path class="cf-gone" d="M${cx} ${cy}V${cy - r + 3}A${r - 3} ${r - 3} 0 ${turn > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}z" />` : nothing}
    ${[0, 1, 2, 3].map((i) => svg`<rect class="f-deep" x=${cx - 0.6} y=${cy - r + 4.2} width="1.2" height="3" transform="rotate(${i * 90} ${cx} ${cy})" />`)}
    <path class="cf-hand" d="M${cx} ${cy}L${(cx + (x - cx) * 0.78).toFixed(2)} ${(cy + (y - cy) * 0.78).toFixed(2)}" />${disc('deep', cx, cy, 1.8)}`;
}

/** Cabinets with a white worktop, from one side of the card to the other. */
function cabinets(w: number) {
  const n = Math.max(1, Math.round(w / 46));
  const each = w / n;
  return svg`${box('deep', -1, TOP + 3, w + 2, FLOOR - TOP - 3)}
    ${Array.from({ length: n }, (_, i) => svg`${box('main', i * each + 1, TOP + 7, each - 2, FLOOR - TOP - 13)}${box('amber', i * each + each / 2 - 9, TOP + 12, 18, 3, 1.5)}`)}
    ${box('white', -3, TOP, w + 6, 7)}`;
}

/** The machine on its bar, in the middle of what the card's words leave it. */
export const bar = (m: Brewing): Scene => ({
  pad: 8,
  gap: 0,
  pieces: [
    {
      w: WIDE,
      first: 1,
      draw: (x) => machine(x, m),
      front: (x) => (m.status === 'done' ? steam(x + 38, TOP - 46, '', 6) : nothing),
    },
  ],
  behind: (w, from) => {
    const room = w - from;
    const x = from + (room - WIDE) / 2;
    return svg`
      <circle class="cf-halo ${m.busy || m.ready ? 'there on' : 'there'}" cx=${x + WIDE / 2} cy="112" r="74" />
      ${clock(w - 30, 32, 21, m.target ? m.full : 0)}
      ${room > 160 ? svg`${box('white', w - 50, 92, 62, 4.5, 1)}${mug(w - 44, 92)}${sprig(w - 12, 81)}${box('orange', w - 19, 80, 14, 12, 2)}` : nothing}
      ${room > 190 && !from ? svg`${box('white', -8, 108, 46, 4.5, 1)}${jar(8, 108)}` : nothing}
      ${cabinets(w)}
      ${room > 140 ? bag(x - 38, TOP) : nothing}
      ${room > 134 ? mug(x + WIDE + 14, TOP, m.status === 'done') : nothing}`;
  },
});

/** A shelf of what goes with it, for where there are no bags to choose. */
export const larder = (): Scene => ({
  pad: 10,
  gap: 14,
  pieces: [
    { w: 32, first: 1, draw: (x) => bag(x, FLOOR) },
    { w: 24, first: 1, draw: (x) => mug(x, FLOOR) },
    { w: 24, first: 2, draw: (x) => jar(x + 1, FLOOR) },
    { w: 24, first: 3, draw: (x) => mug(x, FLOOR) },
    { w: 30, first: 4, draw: (x) => svg`${sprig(x + 15, FLOOR - 13)}${box('orange', x + 8, FLOOR - 14, 15, 14, 2)}` },
  ],
});

// ---- By hand ----------------------------------------------------------------------------------------

/** Grounds under a magnifying glass, as coarse as they're set, 0 to 1. */
function loupe(cx: number, cy: number, r: number, size: number) {
  const each = 1.1 + size * 3.4;
  const step = each * 2.5;
  const grounds: unknown[] = [];
  let i = 0;
  for (let y = -r; y <= r; y += step) {
    for (let x = -r; x <= r; x += step) {
      i++;
      const [dx, dy] = [x + Math.sin(i * 12.9) * step * 0.3, y + Math.cos(i * 7.3) * step * 0.3];
      if (Math.hypot(dx, dy) < r - each - 1) {
        grounds.push(svg`<path class="cf-brew" d="M-1-.5L.2-1L1-.1L.5.9L-.7.6z"
          transform="translate(${(cx + dx).toFixed(1)} ${(cy + dy).toFixed(1)}) rotate(${(i * 47) % 360}) scale(${(each * (0.8 + 0.3 * Math.abs(Math.sin(i)))).toFixed(2)})" />`);
      }
    }
  }
  return svg`<path class="cf-handle" d="M${cx + r * 0.7} ${cy + r * 0.7}l${r * 0.62} ${r * 0.62}" />${disc('deep', cx, cy, r + 3.5)}${disc('white', cx, cy, r)}${grounds}`;
}

const BEANS = [[18, 100], [28, 102], [38, 100], [22, 108], [32, 109], [41, 108], [26, 115], [35, 116], [14, 93], [46, 93], [24, 94], [34, 93]];

/** A grinder full of beans, and what it makes of them. */
export const grinding = (size: number): Scene => ({
  pad: 6,
  gap: 14,
  pieces: [
    {
      w: 62,
      first: 1,
      draw: (x) => svg`
        <path class="cf-clear" d="M${x + 6} 78h50l-10 44h-30z" />
        ${BEANS.map(([dx, y], i) => bean(x + dx, y, i * 41))}
        ${box('deep', x + 3, 72, 56, 7, 2)}${box('deep', x + 12, 121, 38, 78, 4)}${disc('yellow', x + 31, 142, 9)}${box('deep', x + 30, 134, 2, 8, 1)}
        ${shape('dark', `M${x + 20} 165h22l-4 9h-14z`)}${box('deep', x + 4, 210, 54, 12, 3)}
        <path class="cf-clear" d="M${x + 18} 186h26l-2 24h-22z" /><path class="cf-brew" d="M${x + 20} 200q11-7 22 0l-.8 10h-20.4z" />`,
    },
    { w: 88, first: 1, draw: (x) => loupe(x + 38, 142, 34, size) },
  ],
});

/** The bed of coffee from above, and the way the water goes over it. */
function bed(cx: number, cy: number, r: number, pattern: string) {
  const spiral = Array.from({ length: 64 }, (_, i) => {
    const [turn, out] = [(i / 64) * Math.PI * 6, (i / 64) * r * 0.74];
    return `${(cx + out * Math.cos(turn)).toFixed(1)} ${(cy + out * Math.sin(turn)).toFixed(1)}`;
  }).join('L');
  return svg`${disc('white', cx, cy, r + 4)}<circle class="cf-brew" cx=${cx} cy=${cy} r=${r} />
    ${pattern === 'centered'
      ? svg`<circle class="cf-way still" cx=${cx} cy=${cy} r="5" />`
      : pattern === 'circular'
        ? svg`<circle class="cf-way" cx=${cx} cy=${cy} r=${r * 0.56} />`
        : svg`<path class="cf-way" d="M${spiral}" />`}`;
}

/** A kettle pouring through a dripper, and how, from above. */
export const pouring = (pattern: string): Scene => ({
  pad: 4,
  gap: 12,
  pieces: [
    {
      w: 132,
      first: 1,
      draw: (x) => svg`
        <g transform="translate(0 27) rotate(9 ${x + 32} 122)">
          ${shape('red', `M${x + 8} 122q2-26 24-26t24 26l3 22a5 5 0 0 1-5 6H${x + 10}a5 5 0 0 1-5-6z`)}${box('deep', x + 20, 90, 24, 6, 2)}${disc('deep', x + 32, 88, 4)}
          <path class="cf-spout" d="M${x + 52} 138q14 0 16-16t14-18" /><path class="cf-grip" d="M${x + 8} 110q-16 2-10 30" /></g>
        <path class="cf-water" d="M${x + 85} 140q5 8 5 42" />
        ${carafe(x + 92, FLOOR, 0.45, 'cf-by-hand')}${dripper(x + 92, 191, true)}`,
    },
    { w: 62, first: 1, draw: (x) => bed(x + 32, 168, 29, pattern) },
  ],
});

/** A cup on a kitchen scale, which says what it weighs. */
export const weighing = (weight: string): Scene => ({
  pad: 8,
  gap: 8,
  pieces: [
    {
      w: 128,
      first: 1,
      draw: (x) => svg`
        ${box('deep', x, 176, 128, 46, 6)}${box('main', x + 6, 182, 116, 34, 4)}${box('black', x + 30, 187, 68, 24, 3)}
        <text class="cf-digits" x=${x + 64} y="204.5">${weight} g</text>
        ${pole('deep', x + 64, 166, 26, 12)}${box('steel', x + 8, 160, 112, 8, 4)}
        ${box('white', x + 72, 126, 24, 20, 8)}${patch('cf-hole', x + 76, 130, 15, 12, 5)}${box('white', x + 36, 116, 46, 44, 8)}<ellipse class="cf-brew" cx=${x + 59} cy="118" rx="19" ry="3" />`,
      front: (x) => steam(x + 59, 112, '', 9),
    },
  ],
});

/** A cup on a café table, in front of a window. */
export const served = (): Scene => ({
  pad: 8,
  gap: 6,
  pieces: [
    {
      w: 112,
      first: 1,
      wall: (x) => windowed(x + 16, 40, 80, 92, { on: 0, lamp: 0, asleep: false }),
      draw: (x) => svg`
        ${box('deep', x, 176, 112, 7, 3.5)}${pole('deep', x + 56, 183, 6, 34)}${box('deep', x + 30, 217, 52, 5, 2.5)}
        ${box('white', x + 30, 172, 52, 4, 2)}
        ${box('white', x + 66, 150, 15, 14, 6)}${patch('cf-hole', x + 69, 153, 8.5, 8, 4)}${shape('white', `M${x + 38} 144h34v16a12 12 0 0 1-12 12h-10a12 12 0 0 1-12-12z`)}
        <ellipse class="cf-brew" cx=${x + 55} cy="145" rx="14.5" ry="2" />
        ${sprig(x + 97, 163)}${box('orange', x + 90, 162, 15, 14, 2)}`,
      front: (x) => steam(x + 55, 140, '', 7),
    },
  ],
});

/** What a recipe is for, 62 to 104 wide with `cx` its middle: a pod, a dripper over its carafe, a cold glass, or tea. */
export function made(cup: number, cx: number, id: string) {
  switch (cup) {
    case 1:
      return svg`${shape('steel', `M${cx - 24} 166h48l-6 42a6 6 0 0 1-6 5h-24a6 6 0 0 1-6-5z`)}${shape('orange', `M${cx - 28} 158h56v9h-56z`)}${box('deep', cx - 20, 213, 40, 9, 3)}${bean(cx - 4, 186, 20)}${bean(cx + 6, 192, -30)}`;
    case 3:
      return svg`<path class="cf-clear" d="M${cx - 20} 158h40l-5 60a4 4 0 0 1-4 4h-22a4 4 0 0 1-4-4z" />
        <path class="cf-brew" d="M${cx - 18.6} 175h37.2l-3.7 42a4 4 0 0 1-4 4h-21.8a4 4 0 0 1-4-4z" />
        <rect class="cf-ice" x=${cx - 13} y="170" width="13" height="13" rx="2" transform="rotate(-12 ${cx - 6} 176)" /><rect class="cf-ice" x=${cx + 2} y="174" width="12" height="12" rx="2" transform="rotate(16 ${cx + 8} 180)" />
        <path class="cf-straw" d="M${cx + 4} 190l12-52" />`;
    case 4:
      return svg`${box('white', cx - 22, 184, 44, 38, 12)}${box('white', cx + 16, 190, 18, 18, 8)}${patch('cf-hole', cx + 19, 194, 10, 10, 5)}
        <path class="cf-string" d="M${cx - 6} 186q-10 4-10 20" />${box('yellow', cx - 22, 204, 11, 13, 1)}${steam(cx, 180, '', 8)}`;
    default:
      return svg`<g transform="translate(${cx} ${FLOOR}) scale(1.35) translate(${-cx} ${-FLOOR})">${carafe(cx, FLOOR, 0.62, id)}${dripper(cx, 191, true)}${mug(cx - 40, FLOOR, true)}</g>`;
  }
}

export const coffeeStyles = css`
  .cf-brew {
    fill: color-mix(in srgb, #6f3f25, var(--night) calc(var(--dim) * 0.6));
  }

  .cf-wet {
    opacity: 0.5;
  }

  .cf-crease {
    fill: none;
    stroke: color-mix(in srgb, #d9a679, var(--night) var(--dim));
    stroke-width: 0.8;
  }

  /* Glass: what's behind it shows. */
  .cf-clear {
    fill: color-mix(in srgb, color-mix(in srgb, #fff, var(--night) var(--dim)) 44%, transparent);
  }

  .cf-hole {
    fill: color-mix(in srgb, var(--wall), var(--night) var(--dim));
  }

  .cf-body {
    fill: color-mix(in srgb, var(--cf-body), var(--night) var(--dim));
  }

  .cf-back {
    fill: color-mix(in srgb, var(--cf-back), var(--night) var(--dim));
  }

  .cf-foot {
    fill: color-mix(in srgb, var(--cf-foot), var(--night) var(--dim));
  }

  .cf-knob {
    fill: color-mix(in srgb, var(--cf-knob), var(--night) var(--dim));
  }

  .cf-screen {
    fill: color-mix(in srgb, #2a2029, var(--night) var(--dim));
  }

  .cf-led circle {
    fill: #7b6a6f;
  }

  .cf-led.lit-up circle {
    fill: #ffdb80;
  }

  /* Light on the wall behind the machine, while it's ready or at work. */
  .cf-halo {
    fill: #fff2d0;
  }

  .cf-halo.on {
    opacity: 0.34;
  }

  .cf-mark {
    fill: #fff;
    opacity: 0.85;
  }

  .cf-gone {
    fill: #f7c468;
  }

  .cf-hand {
    stroke: #4f2329;
    stroke-width: 2;
    stroke-linecap: round;
  }

  :is(.cf-water, .cf-drip, .cf-way, .cf-spout, .cf-grip, .cf-straw, .cf-string, .cf-handle) {
    fill: none;
    stroke-linecap: round;
  }

  .cf-water {
    stroke: #d5efff;
    stroke-width: 2.4;
  }

  .cf-drip {
    stroke: color-mix(in srgb, #6f3f25, var(--night) calc(var(--dim) * 0.6));
    stroke-width: 1.5;
  }

  .cf-way {
    stroke: #bfe4fa;
    stroke-width: 3;
  }

  .cf-way.still {
    fill: #bfe4fa;
    stroke: none;
  }

  .cf-spout {
    stroke: color-mix(in srgb, var(--red), var(--night) var(--dim));
    stroke-width: 6;
  }

  .cf-grip {
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    stroke-width: 5;
  }

  .cf-straw {
    stroke: color-mix(in srgb, var(--red), var(--night) var(--dim));
    stroke-width: 3;
  }

  .cf-string {
    stroke: #fff;
    stroke-width: 1.2;
  }

  .cf-handle {
    stroke: color-mix(in srgb, var(--orange), var(--night) var(--dim));
    stroke-width: 9;
  }

  .cf-ice {
    fill: #e4f3fb;
    opacity: 0.85;
  }

  .cf-digits {
    fill: #ffdb80;
    font: 600 15px var(--lf-font);
    font-variant-numeric: tabular-nums;
    text-anchor: middle;
  }

  .scene :is(.cf-level, .cf-arm) {
    transition: transform 0.6s ease;
  }

  /* The water goes round over the coffee, which from the side is back and forth. */
  .cf-water:is(.spiral, .circular) {
    transform-box: fill-box;
    transform-origin: top;
    animation: cf-sway 1.3s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes cf-sway {
    from {
      transform: rotate(-13deg);
    }
    to {
      transform: rotate(13deg);
    }
  }

  .cf-shake {
    animation: cf-shake 0.16s linear infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes cf-shake {
    to {
      transform: translate(0.8px, -1px);
    }
  }

  .cf-fall {
    animation: cf-fall 0.55s linear infinite;
    animation-delay: calc(var(--i) * -0.14s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes cf-fall {
    to {
      transform: translateY(9px);
    }
  }
`;
