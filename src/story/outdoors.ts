import { nothing, svg } from 'lit';
import type { StoryView } from './card';
import { FLOOR, box, disc, patch, pole, shape } from './parts';
import type { Wall } from './palette';
import type { Scene } from './stage';

// Out of doors: the weather, the sun's way across the sky, and the power a
// house makes and uses. Hills and sky run the width of the card, behind its
// words, and what matters is beside them.

/** A hill's line across a card `w` wide, and everything under it. */
export function hills(tone: 'soft' | 'main' | 'leaf' | 'floor' | 'deep', w: number, high: number, swell: number, long: number, along: number) {
  const at = (x: number) => (FLOOR - high - swell * Math.sin(x / long + along)).toFixed(1);
  const xs = Array.from({ length: Math.ceil((w + 40) / 16) + 1 }, (_, i) => i * 16 - 20);
  return shape(tone, `M-20 ${FLOOR + 2}L${xs.map((x) => `${x} ${at(x)}`).join('L')}V${FLOOR + 2}z`);
}

/** Stars, always the same ones, but for where words are. */
export const stars = (w: number, from: number) => svg`<g>${Array.from({ length: Math.round(w / 12) }, (_, i) => {
  const [x, y] = [(i * 61.8 + 23) % w, 74 + ((i * 37.7) % 84)];
  return x < from && y < 142 ? nothing : svg`<circle class="star" style="--i: ${i % 4}" cx=${x.toFixed(1)} cy=${y.toFixed(1)} r=${i % 3 ? 0.9 : 1.5} />`;
})}</g>`;

export const cloud = (x: number, y: number, k: number, tone: 'pale' | 'grey' | 'storm', drift: number) => svg`<g
  class="cloud ${tone}" style="--drift: ${drift}px; --slow: ${28 + Math.abs(drift)}s"
  ><path transform="translate(${x} ${y}) scale(${k})" d="M-30 12A12 12 0 0 1-27-11 19 19 0 0 1 8-15 15 15 0 0 1 29-7 10 10 0 0 1 32 12z" /></g>`;

export const sunDisc = (x: number, y: number, r: number) => svg`
  <circle class="halo" cx=${x} cy=${y} r=${r * 1.55} /><circle class="sun" cx=${x} cy=${y} r=${r} />`;
const moon = (x: number, y: number, r: number) => svg`
  <circle class="halo" cx=${x} cy=${y} r=${r * 1.6} />
  <path class="moon" transform="translate(${x} ${y}) scale(${r / 20})" d="M4-19A20 20 0 1 0 19 8 16 16 0 0 1 4-19z" />`;

/** A round tree, its trunk at `x`. */
export const tree = (x: number, k: number, tone: 'leaf' | 'deep' = 'deep') => svg`
  ${pole('main', x, FLOOR - 26 * k, 4 * k, 26 * k)}${disc(tone, x, FLOOR - 36 * k, 15 * k, 18 * k)}`;
/** A fir, for the snow. */
export const fir = (x: number, k: number) => svg`${pole('main', x, FLOOR - 9 * k, 5 * k, 9 * k)}
  ${shape('deep', `M${x} ${FLOOR - 58 * k}L${x + 13 * k} ${FLOOR - 33 * k}H${x - 13 * k}zM${x} ${FLOOR - 44 * k}L${x + 18 * k} ${FLOOR - 8 * k}H${x - 18 * k}z`)}`;

/** A cottage, 62 wide, smoke from its chimney while `warm`, light in its windows by night. */
export const cottage = (x: number, warm: boolean) => svg`
  ${box('main', x + 43, FLOOR - 58, 9, 22)}
  ${warm ? svg`<g class="smoke"><circle style="--i: 0" cx=${x + 48} cy=${FLOOR - 62} r="4" /><circle style="--i: 1" cx=${x + 48} cy=${FLOOR - 62} r="5" /><circle style="--i: 2" cx=${x + 48} cy=${FLOOR - 62} r="6" /></g>` : nothing}
  ${box('pale', x + 4, FLOOR - 34, 54, 36)}
  ${shape('main', `M${x - 3} ${FLOOR - 32}L${x + 31} ${FLOOR - 58} ${x + 65} ${FLOOR - 32}z`)}
  ${box('deep', x + 12, FLOOR - 22, 12, 24, 1)}${patch('lit-window', x + 34, FLOOR - 24, 14, 12, 1)}`;

const DROPS = [0, 0.37, 0.71, 0.19, 0.88, 0.53, 0.06, 0.62];
const falling = (w: number, from: number, what: 'rain' | 'snow', much: number) => svg`<g class=${what}>${Array.from(
  { length: Math.round(((w - from) / 20) * much) },
  (_, i, x = from + ((i * 20) / much + (i % 3) * 5)) =>
    what === 'rain'
      ? svg`<path class="fall" style="--i: ${DROPS[i % 8]}" d="M${x.toFixed(1)} 104l-3 11" />`
      : svg`<circle class="fall" style="--i: ${DROPS[i % 8]}" cx=${x.toFixed(1)} cy="100" r=${i % 3 ? 1.6 : 2.4} />`,
)}</g>`;

type Sky = 'day' | 'grey' | 'snow' | 'dusk' | 'dark';

/** The sky behind a condition of Home Assistant's; `night` if it's dark out. */
export function skyFor(condition: string, night: boolean): Sky {
  if (night || condition === 'clear-night') return 'dark';
  if (/snow|hail/.test(condition)) return 'snow';
  return /rain|pour|light|cloudy|fog|except/.test(condition) && condition !== 'partlycloudy' ? 'grey' : 'day';
}

/** The weather over a cottage, in a view the card's words stand in front of. */
export function weather(condition: string, night: boolean): Pick<StoryView, 'scene' | 'tall' | 'key' | 'behind' | 'wall'> {
  const wall: Wall = skyFor(condition, night);
  const dark = wall === 'dark';
  const some = condition === 'partlycloudy' || condition === 'windy' || condition === 'windy-variant';
  const clouded = /cloudy|rain|pour|snow|light|hail|fog|except/.test(condition) && !some;
  const wet = /rain|pour|light/.test(condition) || condition === 'snowy-rainy';
  const white = /snow|hail/.test(condition);
  const scene = (): Scene => ({
    pad: 0,
    gap: 0,
    pieces: [],
    behind: (w, from) => {
      // The sun's and the clouds' own part of the sky, right of the words.
      const mid = from + (w - from) * 0.62;
      const heavy = wet ? 'storm' : 'grey';
      const spread = Math.max(1, Math.round((w - from) / 150));
      return svg`
        ${dark ? stars(w, from) : nothing}
        ${clouded ? nothing : dark ? moon(mid, 104, 19) : sunDisc(mid, 106, 20)}
        ${some ? svg`${cloud(mid + 16, 118, 0.86, dark ? 'grey' : 'pale', -14)}${spread > 1 ? cloud(from + (w - from) * 0.24, 100, 0.6, dark ? 'grey' : 'pale', 18) : nothing}` : nothing}
        ${clouded
          ? Array.from({ length: spread + 1 }, (_, i) => cloud(from + ((i + 0.6) * (w - from)) / (spread + 1), 92 + (i % 2) * 14, 1.05 - (i % 3) * 0.12, i % 2 ? 'grey' : heavy, i % 2 ? 16 : -16))
          : nothing}
        ${hills('soft', w, 40, 9, 58, 0.6)}
        ${hills('floor', w, 17, 7, 74, 2.4)}`;
    },
    over: (w, from) => {
      const home = Math.max(from + 6, w * 0.5);
      return svg`
        ${white ? svg`${fir(home - 22, 0.9)}${fir(home + 86, 1.1)}` : svg`${tree(home - 20, 0.9)}${tree(home + 86, 1.15)}`}
        ${w > 420 ? (white ? svg`${fir(from + 26, 1)}${fir(from + 58, 0.7)}` : svg`${tree(from + 26, 1.05, 'leaf')}${tree(from + 56, 0.75)}`) : nothing}
        ${cottage(home, dark || white || wet)}`;
    },
    strung: (w, from) => svg`
      ${wet ? falling(w, from, 'rain', /pour|light/.test(condition) ? 1.7 : 1) : nothing}
      ${white ? falling(w, from, 'snow', 1.2) : nothing}
      ${/light/.test(condition) ? svg`<path class="bolt" d="M${from + (w - from) * 0.4} 104l-9 22h8l-6 20 18-26h-9l8-16z" />` : nothing}
      ${/fog/.test(condition) ? [0, 1, 2].map((i) => svg`<rect class="fog" style="--i: ${i}" x=${from + 6 + i * 22} y=${150 + i * 17} width=${(w - from) * 0.62} height="8" rx="4" />`) : nothing}
      ${/wind/.test(condition) ? svg`<g class="wind" transform="translate(${from + (w - from) * 0.16} 138)"><path d="M0 0H44a8 8 0 1 0-8-8M10 10H66a8 8 0 1 1-8 8M-6 20H28" /></g>` : nothing}`,
  });
  return { wall, scene, tall: 150, behind: true, key: ['weather', condition, night] };
}

/** The sun's way across today's sky, `progress` along it, or the moon when it's down. */
export function daylight(progress: number | undefined): Pick<StoryView, 'scene' | 'tall' | 'key' | 'behind' | 'wall'> {
  const low = progress !== undefined && (progress < 0.1 || progress > 0.88);
  const wall: Wall = progress === undefined ? 'dark' : low ? 'dusk' : 'day';
  const scene = (): Scene => ({
    pad: 0,
    gap: 0,
    pieces: [],
    behind: (w, from) => {
      const [cx, rx, ry] = [from + (w - from) * 0.5, Math.min((w - from) * 0.42, 190), 84];
      const angle = Math.PI * (1 - (progress ?? 0));
      const base = FLOOR - 30;
      return svg`
        ${wall === 'dark' ? svg`${stars(w, from)}${moon(cx + rx * 0.35, 112, 18)}` : nothing}
        <path class="way-over" d="M${cx - rx} ${base}A${rx} ${ry} 0 0 1 ${cx + rx} ${base}" />
        ${progress === undefined ? nothing : sunDisc(cx + rx * Math.cos(angle), base - ry * Math.sin(angle), 15)}
        ${hills('soft', w, 32, 7, 58, 0.6)}
        ${hills('floor', w, 14, 6, 74, 2.4)}`;
    },
    over: () => svg`${tree(24, 1)}${tree(48, 0.7, 'leaf')}`,
  });
  return { wall, scene, tall: 150, behind: true, key: ['sun', progress === undefined ? '' : Math.round(progress * 60)] };
}

// ---- Power --------------------------------------------------------------------------------------

/** Watts from each source, the way they flow: over 0 into the home. */
export interface Flow {
  solar?: number;
  grid?: number;
  battery?: number;
  home?: number;
}

/** A run of power along `d`, its dots going the way it flows. */
const run = (d: string, w: number | undefined) =>
  svg`<path class="cable" d=${d} />${w && Math.abs(w) >= 1 ? svg`<path class="current ${w < 0 ? 'back' : ''}" d=${d} />` : nothing}`;

/** A house with what powers it: panels on its roof, a battery at its side, a pylon. `label` writes each one's power by it. */
export function powered(flow: Flow, has: { solar: boolean; grid: boolean; battery: boolean }, night: boolean, label?: (w: number | undefined) => string): Pick<StoryView, 'scene' | 'tall' | 'key' | 'wall'> {
  const said = (x: number, y: number, w: number | undefined) => (label ? svg`<text class="digits" x=${x} y=${y} font-size="11">${label(w)}</text>` : nothing);
  const lit = (flow.solar ?? 0) >= 1;
  const width = 128 + (has.battery ? 48 : 0) + (has.grid ? 74 : 0);
  const scene = (): Scene => ({
    pad: 14,
    gap: 20,
    behind: (w, from) => svg`${night ? svg`${stars(w, from)}${lit ? nothing : moon(w - 40, 88, 13)}` : nothing}${hills('soft', w, 26, 8, 58, 0.6)}`,
    pieces: [
      {
        w: width,
        first: 1,
        draw: (x) => {
          const house = x + (has.battery ? 48 : 0);
          return svg`
            ${has.solar && lit ? sunDisc(house + 112, 86, 15) : nothing}
            ${has.solar && lit ? run(`M${house + 100} 96L${house + 78} 122`, flow.solar) : nothing}
            ${box('pale', house + 12, 158, 100, 64)}
            ${shape('main', `M${house} 162L${house + 30} 116H${house + 94}L${house + 124} 162z`)}
            ${has.solar
              ? svg`${shape('deep', `M${house + 27} 154L${house + 42} 124H${house + 88}L${house + 100} 154z`)}
                  <path class="grid" d="M${house + 34.5} 139H${house + 94}M${house + 55} 124L${house + 49} 154M${house + 70} 124L${house + 74} 154" />`
              : nothing}
            ${box('deep', house + 24, 184, 20, 38, 2)}${patch('lit-window', house + 58, 178, 18, 18, 1.5)}${patch('lit-window', house + 84, 178, 18, 18, 1.5)}
            ${has.battery
              ? svg`${box('deep', x + 8, 174, 26, 48, 4)}${box('leaf', x + 13, 194, 16, 22, 2)}${box('deep', x + 15, 170, 12, 6, 2)}
                  ${run(`M${x + 34} 208H${house + 12}`, flow.battery)}${said(x + 21, 164, flow.battery)}`
              : nothing}
            ${has.grid
              ? svg`<path class="pylon" d="M${house + 156} 222L${house + 166} 124 ${house + 176} 222M${house + 148} 142H${house + 184}M${house + 152} 158H${house + 180}M${house + 159} 192L${house + 174} 206M${house + 173} 192L${house + 158} 206" />
                  ${run(`M${house + 152} 158Q${house + 132} 172 ${house + 112} 168`, flow.grid)}${said(house + 166, 118, flow.grid)}`
              : nothing}
            ${has.solar && lit && label ? said(house + 146, 90, flow.solar) : nothing}`;
        },
      },
      { w: 40, first: 2, tall: 60, draw: (x) => tree(x + 20, 1.1) },
      { w: 30, first: 3, tall: 50, draw: (x) => tree(x + 15, 0.8, 'leaf') },
      { w: 40, first: 4, tall: 70, draw: (x) => tree(x + 20, 1.3) },
    ],
  });
  return { wall: night ? 'dark' : 'day', scene, tall: has.solar && lit ? 152 : 118, key: ['power', flow, has, night, !!label] };
}

/** A sensor's last day as hills across the card, from `points` of 0 to 1. */
export function history(points: Array<[along: number, high: number]>, most: number): NonNullable<Scene['behind']> {
  return (w) =>
    points.length < 2
      ? nothing
      : shape('soft', `M-2 ${FLOOR + 2}V${(FLOOR - 8 - points[0][1] * most).toFixed(1)}L${points.map(([x, y]) => `${(x * w).toFixed(1)} ${(FLOOR - 8 - y * most).toFixed(1)}`).join('L')}H${w + 2}V${FLOOR + 2}z`);
}
