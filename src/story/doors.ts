import { css, svg } from 'lit';
import { FLOOR, box, disc, patch, pole, shape } from './parts';
import type { Tone } from './palette';
import type { Piece, Scene } from './stage';
import type { Thing, ThingNow } from './things';

// Doors with a lock on them, one for each kind there is around a house. Each
// swings, slides or lifts as far as it's open, and has a light on its lock:
// green when it's locked and orange when it isn't.

const openBy = (now: ThingNow): string => `--open: ${(now.level ?? 0).toFixed(2)}`;

/** A lock with a keypad, its middle at `cx`, and a light on it. */
export const bolt = (cx: number, y: number, now: ThingNow) => svg`
  ${box('dark', cx - 5.5, y, 11, 21, 3)}<circle class="lock-light ${now.active ? 'off' : ''}" cx=${cx} cy=${y + 5.5} r="2.6" />
  ${[0, 1].map((i) => svg`${[0, 1].map((k) => patch('f-steel', cx - 3.3 + k * 4, y + 11 + i * 4, 2.4, 2.4, 0.6))}`)}`;
const knob = (cx: number, cy: number) => svg`${disc('yellow', cx, cy, 3.6)}${box('yellow', cx - 9, cy - 1.2, 9, 2.6, 1.3)}`;

/** A bush, `r` to either side of `cx`. */
const bush = (tone: Tone, cx: number, r: number, high: number) => shape(tone, `M${cx - r} ${FLOOR}A${r} ${high} 0 0 1 ${cx + r} ${FLOOR}z`);

/** A ball of box in a pot, 24 wide. */
const topiary = (x: number) => svg`${pole('deep', x + 12, 168, 3, 36)}${disc('leaf', x + 12, 160, 13, 14)}${shape('amber', `M${x + 2} 200H${x + 22}L${x + 19} 222H${x + 5}z`)}${box('amber', x, 198, 24, 5, 1)}`;
const bushes = (first: number): Piece => ({ w: 66, first, tall: 50, draw: (x) => svg`${bush('leaf', x + 18, 22, 32)}${bush('deep', x + 46, 24, 42)}` });
const aTree = (first: number): Piece => ({ w: 70, first, tall: 128, draw: (x) => svg`${box('main', x + 31, 160, 9, 62)}${disc('leaf', x + 35, 132, 34, 40)}` });

/** One piece in the middle, and what there's room for beside it. */
const scene = (w: number, draw: (x: number) => ReturnType<typeof svg>, ...beside: Piece[]): Scene => ({ pad: 12, gap: 20, pieces: [...beside.slice(0, 1), { w, first: 1, draw }, ...beside.slice(1)] });

export const frontDoor: Thing = {
  tall: 156,
  scene: (now) =>
    scene(
      156,
      (x) => svg`
        ${topiary(x)}${topiary(x + 132)}
        ${box('pale', x + 32, 68, 92, 154, 4)}${box('deep', x + 40, 76, 76, 20, 2)}
        ${[0, 1, 2].map((i) => patch('pane', x + 42 + i * 24.7, 78, 22.6, 16, 1))}
        ${box('deep', x + 40, 100, 76, 122)}${patch('lit-window', x + 64, 108, 46, 106, 2)}${box('amber', x + 76, 176, 34, 4, 1)}${box('amber', x + 80, 180, 4, 34)}${box('amber', x + 102, 180, 4, 34)}${disc('leaf', x + 93, 166, 9, 11)}
        <g class="leaf" style=${openBy(now)}>
          ${box('red', x + 40, 100, 76, 122)}
          ${[0, 1].map((i) => svg`${box('dark', x + 48 + i * 32, 108, 28, 40, 2)}${box('red', x + 50 + i * 32, 110, 24, 36, 1)}${box('dark', x + 48 + i * 32, 176, 28, 38, 2)}${box('red', x + 50 + i * 32, 178, 24, 34, 1)}`)}
          ${box('yellow', x + 70, 154, 16, 7, 2)}
          ${bolt(x + 107, 146, now)}${knob(x + 107, 173)}
        </g>
        ${box('soft', x + 24, 217, 108, 6, 1)}
        ${box('deep', x + 139, 102, 4, 10)}${box('deep', x + 133, 110, 16, 4, 1)}${patch('f-pale shade', x + 135, 114, 12, 18, 1)}${box('deep', x + 133, 132, 16, 4, 1)}`,
      { w: 88, first: 3, tall: 128, draw: (x) => svg`${box('pale', x, 96, 88, 62, 4)}${patch('pane', x + 6, 102, 36, 50, 1)}${patch('pane', x + 46, 102, 36, 50, 1)}${box('deep', x + 2, 160, 84, 14, 2)}${[0, 1, 2, 3].map((i) => svg`${disc(i % 2 ? 'red' : 'yellow', x + 13 + i * 21, 156, 6)}${disc('leaf', x + 22 + i * 18, 159, 6, 4)}`)}` },
      bushes(2),
      aTree(4),
    ),
};

/** Boots, and an umbrella leaning on the wall. */
const boots = (x: number) => svg`
  ${[0, 15].map((dx) => shape('yellow', `M${x + dx} 194h9v18q9 1 9 10h-18z`))}
  ${shape('water', `M${x + 38} 222L${x + 33} 172q5-8 10 0z`)}<path class="crook" d="M${x + 38} 172v-20q0-7 6-7t6 7" />`;

export const backDoor: Thing = {
  tall: 152,
  scene: (now) =>
    scene(
      92,
      (x) => svg`
        ${box('pale', x, 72, 92, 150, 4)}${box('deep', x + 7, 79, 78, 143)}${patch('lit-window', x + 34, 88, 44, 128, 2)}
        <g class="leaf" style=${openBy(now)}>
          ${box('main', x + 7, 79, 78, 143)}${box('deep', x + 15, 88, 62, 54, 3)}
          ${[0, 1].map((i) => svg`${[0, 1].map((k) => patch('pane', x + 18 + i * 29, 91 + k * 25, 27, 23, 1))}`)}
          ${box('soft', x + 15, 178, 38, 34, 4)}${box('deep', x + 20, 184, 28, 28, 3)}${box('soft', x + 23, 187, 22, 25, 2)}
          ${bolt(x + 74, 148, now)}${knob(x + 74, 176)}
        </g>
        ${box('amber', x - 2, 218, 96, 5, 1)}`,
      { w: 52, first: 2, tall: 80, draw: boots },
      { w: 84, first: 3, tall: 130, draw: (x) => svg`${box('deep', x, 104, 84, 6, 2)}${[12, 40, 66].map((dx, i) => svg`${box('deep', x + dx, 108, 3, 7)}${shape((['red', 'leaf', 'yellow'] as const)[i], `M${x + dx + 1} 112l11 9-3 ${40 - i * 9}h-17l-3-${40 - i * 9}z`)}`)}` },
      bushes(4),
    ),
};

export const patioDoor: Thing = {
  tall: 148,
  scene: (now) => {
    const pane = (x: number) => svg`${box('pale', x, 82, 78, 140, 2)}${patch('pane', x + 6, 88, 66, 128, 1)}
      <path class="gleam" d="M${x + 16} 150L${x + 46} 96M${x + 24} 160L${x + 62} 92" />`;
    return scene(
      164,
      (x) => svg`
        ${box('pale', x, 74, 164, 148, 4)}${patch('pane', x + 6, 80, 152, 140)}
        ${bush('leaf', x + 104, 22, 40)}${bush('deep', x + 136, 20, 50)}
        ${pane(x + 4)}
        <g class="slides" style=${openBy(now)}>${pane(x + 82)}${bolt(x + 86.5, 140, now)}</g>
        ${box('deep', x - 2, 218, 168, 5, 1)}`,
      { w: 52, first: 2, tall: 110, draw: (x) => svg`${shape('amber', `M${x + 8} 194H${x + 44}L${x + 39} 222H${x + 13}z`)}${[[-22, 128], [-9, 118], [8, 116], [22, 130]].map(([dx, y]) => svg`<path class="frond" d="M${x + 26} 196Q${x + 26 + dx * 0.3} ${y + 20} ${x + 26 + dx} ${y}" />`)}` },
      { w: 88, first: 3, tall: 60, draw: (x) => svg`${box('main', x, 190, 88, 9, 4)}${box('soft', x + 6, 180, 76, 12, 5)}${box('main', x, 164, 8, 32, 3)}${box('deep', x + 8, 198, 5, 24)}${box('deep', x + 76, 198, 5, 24)}` },
      bushes(4),
    );
  },
};

export const gate: Thing = {
  tall: 128,
  scene: (now) => {
    const post = (x: number) => svg`${box('steel', x, 126, 24, 96, 2)}${box('white', x - 3, 120, 30, 8, 2)}${disc('white', x + 12, 112, 9)}${[146, 168, 190].map((y, i) => box('white', x + (i % 2 ? 2 : 10), y, 12, 5, 1))}`;
    return scene(
      196,
      (x) => svg`
        ${bush('leaf', x + 66, 46, 72)}${bush('deep', x + 130, 46, 82)}${shape('amber', `M${x + 78} 222L${x + 92} 190H${x + 106}L${x + 122} 222z`)}
        <g class="leaf" style=${openBy(now)}>
          ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => shape('pale', `M${x + 30 + i * 18} 217V${150 - Math.round(Math.sin(((i + 0.5) / 8) * Math.PI) * 14)}l5-8 5 8V217z`))}
          ${box('pale', x + 27, 160, 142, 7, 1)}${box('pale', x + 27, 198, 142, 7, 1)}
          ${bolt(x + 160, 168, now)}
        </g>
        ${post(x)}${post(x + 172)}`,
      bushes(2),
      bushes(3),
      aTree(4),
    );
  },
};

/** A car from the front, 78 wide. */
export const car = (x: number) => svg`
  ${box('black', x + 6, 204, 13, 18, 3)}${box('black', x + 59, 204, 13, 18, 3)}
  ${shape('red', `M${x + 12} 182L${x + 20} 162Q${x + 22} 158 ${x + 27} 158H${x + 51}Q${x + 56} 158 ${x + 58} 162L${x + 66} 182z`)}
  ${shape('water', `M${x + 19} 181L${x + 25} 164H${x + 53}L${x + 59} 181z`)}
  ${box('red', x, 180, 78, 30, 8)}
  ${disc('yellow', x + 13, 192, 6)}${disc('yellow', x + 65, 192, 6)}
  ${box('black', x + 25, 189, 28, 7, 3)}`;

/** One with its lights on while it's unlocked, and its doors out while they're open. */
export const parked: Thing = {
  tall: 122,
  scene: (now) =>
    scene(
      168,
      (x) => svg`
        ${now.active ? svg`<path class="beams" d="M${x + 48} 180L${x - 6} 222H${x + 70}zM${x + 120} 180L${x + 98} 222H${x + 174}z" />` : ''}
        <g transform=${`translate(${x + 25.5} ${FLOOR}) scale(1.5) translate(0 ${-FLOOR})`}>
          ${now.level ? svg`${shape('red', 'M3 184L-14 176V200L3 206z')}${shape('red', 'M75 184L92 176V200L75 206z')}${shape('water', 'M8 182L-12 174L-6 162L16 166z')}${shape('water', 'M70 182L90 174L84 162L62 166z')}` : ''}
          ${car(0)}
        </g>
        <circle class="lock-light ${now.active ? 'off' : ''}" cx=${x + 84} cy="166" r="3.4" />`,
      aTree(2),
      bushes(3),
      aTree(4),
    ),
};

export const shed: Thing = {
  tall: 146,
  scene: (now) =>
    scene(
      164,
      (x) => svg`
        ${box('main', x + 12, 124, 140, 98)}${shape('main', `M${x + 12} 126L${x + 82} 84 ${x + 152} 126z`)}
        ${[26, 40, 54, 110, 124, 138].map((dx) => box('deep', x + dx, 122, 1.5, 100))}
        ${shape('deep', `M${x} 130L${x + 82} 80 ${x + 164} 130V118L${x + 82} 69 ${x} 118z`)}
        ${box('dark', x + 52, 130, 60, 92)}<path class="crook" d="M${x + 94} 222V150M${x + 88} 150h12M${x + 104} 222V158" />${shape('steel', `M${x + 99} 146h10v14q-5 6-10 0z`)}
        <g class="leaf" style=${openBy(now)}>
          ${box('amber', x + 52, 130, 60, 92)}${[67, 82, 97].map((dx) => box('deep', x + dx, 130, 1.5, 92))}
          ${box('deep', x + 52, 140, 60, 8)}${box('deep', x + 52, 204, 60, 8)}${shape('deep', `M${x + 54} 204L${x + 100} 148H${x + 110}L${x + 64} 204z`)}
          ${bolt(x + 103, 166, now)}
        </g>
        ${box('pale', x + 22, 142, 20, 20, 1)}${patch('pane', x + 24, 144, 16, 16)}`,
      bushes(2),
      bushes(3),
      aTree(4),
    ),
};

export const safe: Thing = {
  tall: 128,
  scene: (now) =>
    scene(
      124,
      (x) => svg`
        ${box('deep', x + 10, 214, 14, 8, 1)}${box('deep', x + 100, 214, 14, 8, 1)}${box('deep', x, 102, 124, 114, 8)}
        ${box('dark', x + 12, 114, 100, 90, 3)}${box('deep', x + 12, 158, 100, 4)}
        ${[0, 1, 2].map((i) => box('yellow', x + 56 + i * 15, 150, 13, 8, 1))}${[0, 1].map((i) => box('yellow', x + 63 + i * 15, 142, 13, 8, 1))}${box('red', x + 58, 184, 10, 20, 1)}${box('water', x + 70, 180, 10, 24, 1)}${box('leaf', x + 82, 186, 10, 18, 1)}
        <g class="leaf" style=${openBy(now)}>
          ${box('steel', x + 12, 114, 100, 90, 4)}${box('soft', x + 19, 121, 86, 76, 3)}
          ${disc('deep', x + 50, 159, 23)}${disc('pale', x + 50, 159, 18)}${disc('steel', x + 50, 159, 7)}
          ${[0, 60, 120].map((turn) => svg`<rect class="f-deep" x=${x + 48.5} y="139" width="3" height="40" rx="1.5" transform=${`rotate(${turn + (now.active ? 30 : 0)} ${x + 50} 159)`} />`)}
          ${bolt(x + 91, 148, now)}
        </g>`,
      { w: 46, first: 3, tall: 84, draw: (x) => svg`${box('amber', x, 176, 46, 46, 2)}${box('deep', x, 190, 46, 3)}${box('pale', x + 16, 182, 14, 5, 1)}${box('pale', x + 16, 202, 14, 5, 1)}${box('red', x + 8, 156, 7, 20, 1)}${box('leaf', x + 16, 160, 7, 16, 1)}${box('yellow', x + 24, 154, 8, 22, 1)}` },
      { w: 84, first: 2, tall: 136, draw: (x) => svg`${box('deep', x, 98, 84, 56, 3)}${box('pale', x + 5, 103, 74, 46, 1)}${shape('soft', `M${x + 5} 149L${x + 30} 118 ${x + 46} 136 ${x + 58} 124 ${x + 79} 149z`)}${disc('yellow', x + 62, 114, 5)}` },
    ),
};

export const doorStyles = css`
  .lock-light {
    fill: #6fd08c;
    transition: fill 0.4s ease;
  }

  .lock-light.off {
    fill: #ff9a3d;
  }

  .slides {
    transform-box: fill-box;
    transform: translateX(calc(var(--open, 0) * -78%));
    transition: transform 1.2s ease;
  }

  .gleam,
  .crook,
  .frond {
    fill: none;
    stroke: #fff;
    stroke-width: 2.4;
    stroke-linecap: round;
    opacity: 0.5;
  }

  .crook {
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    opacity: 1;
  }

  .frond {
    stroke: color-mix(in srgb, var(--leaf), var(--night) var(--dim));
    stroke-width: 6;
    opacity: 1;
  }

  .beams {
    fill: #ffe9a8;
    opacity: 0.42;
  }
`;
