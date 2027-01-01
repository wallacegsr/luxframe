import { css, nothing, svg } from 'lit';
import type { Load, Phase } from '../laundry';
import type { StoryView } from './card';
import { FLOOR, box, disc, patch, plant, pole, seedling, shade, shape, sprig, windowed } from './parts';
import { HIGH } from './stage';

// The laundry: a washer and a dryer side by side in the middle, cabinets and
// a worktop on either side of them for as far as the card goes, and over them
// a shelf and a lamp, which is lit while there's something to see to.

/** A machine is this wide, and there's this much between two. */
const WIDE = 72;
const APART = 2;
/** The middle of its door, and how high over the floor the top of it is. */
const DOOR = 164;
const TOP = 112;
/** One cabinet's width, with the line beside it. */
const UNIT = 46;
const SHELF = 96;

/** Three things to wear, or a tangle of them as it turns; round the middle of a drum. */
const clothes = svg`
  ${disc('yellow', -9, 8, 9, 7)}${disc('red', 8, 9, 10, 7.5)}${disc('soft', 1, 14, 11, 6)}${disc('pale', -2, 5, 7, 5.5)}`;
const tangle = svg`
  ${disc('yellow', -10, -4, 7.5, 6)}${disc('red', 6, -9, 8, 6)}${disc('pale', 9, 6, 7, 6)}${disc('soft', -5, 10, 8, 6)}`;

/** What's in the drum: nothing, a load on the move, or one that's lying there. */
function inside(washer: boolean, phase: Phase) {
  const wet = washer && (phase === 'running' || phase === 'paused');
  if (phase === 'off') return [60, 180, 300].map((turn) => svg`<rect class="rib" x="-2.5" y="-20" width="5" height="10" rx="2.5" transform="rotate(${turn})" />`);
  return svg`
    ${phase === 'running' ? svg`<g class="tumble ${washer ? 'wash' : ''}">${tangle}</g>` : clothes}
    ${wet
      ? svg`<path class="suds ${phase === 'running' ? 'slosh' : ''}" d="M-46 4q5.75-5 11.5 0t11.5 0 11.5 0 11.5 0 11.5 0 11.5 0 11.5 0 11.5 0V24H-46z" />
          ${phase === 'running' ? [[-9, 0], [3, 1], [10, 2]].map(([dx, i]) => svg`<circle class="bubble" style="--i: ${i}" cx=${dx} cy="12" r=${2.4 - i * 0.4} />`) : nothing}`
      : nothing}`;
}

/** A washer or a dryer from its left edge, 72 wide. */
function machine(x: number, { machine: which, phase }: Load) {
  const washer = which === 'washer';
  const cx = x + WIDE / 2;
  return svg`
    ${phase === 'done' ? patch('ring', x - 4, TOP - 4, WIDE + 8, FLOOR - TOP + 4, 7) : nothing}
    ${box('white', x, TOP, WIDE, FLOOR - TOP, 4)}
    ${box('steel', x, 197, WIDE, 1)}${box('steel', x + 25, 204, 22, 3, 1.5)}
    ${washer ? box('steel', x + 7, 117, 16, 7, 2) : svg`${box('steel', x + 7, 118, 16, 2, 1)}${box('steel', x + 7, 122, 10, 2, 1)}`}
    ${disc('steel', cx - 2, 121, 5.5)}${disc('white', cx - 2, 121, 3.4)}
    ${box('black', x + 47, 116, 18, 10, 2)}
    <circle class="light ${phase}" cx=${x + 52} cy="121" r="1.8" />
    ${phase === 'running' || phase === 'paused' ? patch('light running', x + 56, 120, 6, 2, 1) : nothing}
    ${disc('black', cx, DOOR, 28)}${disc('steel', cx, DOOR, 23.5)}
    <circle class="drum ${!washer && phase === 'running' ? 'hot' : ''}" cx=${cx} cy=${DOOR} r="22" />`;
}

/**
 * Behind its door, and how it's doing. Drawn after everything that keeps
 * still: on some screens a browser is a fraction of a pixel out with whatever
 * comes after something that moves.
 */
function door(x: number, { machine: which, phase }: Load) {
  const id = `drum-${which}`;
  return svg`
    <clipPath id=${id}><circle r="22" /></clipPath>
    <g transform="translate(${x + WIDE / 2} ${DOOR})">
      <g clip-path="url(#${id})">${inside(which === 'washer', phase)}</g>
      <path class="gloss" d="M-17.5-6A18.5 18.5 0 0 1-6-17.5" />
      ${phase === 'done'
        ? svg`<circle class="ok" r="14" /><path class="tick" d="M-6.5 .5l4.5 4.5L6.5-5" />`
        : phase === 'error'
          ? svg`${disc('red', 0, 0, 14)}<path class="tick" d="M0-7V2M0 6.8V7" />`
          : nothing}
    </g>
    ${phase === 'done' ? svg`<path class="halo" d="M${x - 6.5} ${FLOOR}V${TOP + 3}a9.5 9.5 0 0 1 9.5-9.5h${WIDE - 6}a9.5 9.5 0 0 1 9.5 9.5V${FLOOR}" />` : nothing}`;
}

/** Cabinets under a worktop, `n` of them from `x`, and as many over it from `high` down, where there are any. */
const cabinets = (x: number, n: number, high?: number) => svg`
  ${box('deep', x, 146, n * UNIT, FLOOR - 146)}
  ${high ? box('deep', x, high, n * UNIT, 101 - high) : nothing}
  ${Array.from({ length: n }, (_, i) => {
    const at = x + i * UNIT;
    return svg`
      ${box('main', at + 1, 149, UNIT - 2, 66)}${box('amber', at + 14, 154, 18, 3, 1.5)}
      ${high ? svg`${box('main', at + 1, high, UNIT - 2, 100 - high)}${box('amber', at + 14, 93, 18, 3, 1.5)}` : nothing}`;
  })}
  ${box('white', x, 142, n * UNIT, 6)}`;

/** Folded towels, 32 wide, on whatever's at `y`. */
const towels = (x: number, y: number) => svg`
  ${box('soft', x, y - 7, 32, 7, 3)}${box('pale', x + 1, y - 14, 30, 7, 3)}${box('soft', x + 3, y - 21, 27, 7, 3)}`;

/** Bottles in a basket, 40 wide. */
const bottles = (x: number, y: number) => svg`
  ${box('white', x + 6, y - 27, 8, 16, 2)}${box('deep', x + 8, y - 30, 4, 4, 1)}
  ${box('leaf', x + 17, y - 24, 7, 14, 2)}${box('white', x + 27, y - 28, 8, 17, 2)}${box('red', x + 29, y - 31, 4, 4, 1)}
  ${box('orange', x, y - 15, 40, 15, 3)}${box('amber', x + 4, y - 11, 32, 2, 1)}${box('amber', x + 4, y - 6, 32, 2, 1)}`;

/** A jar with a lid, 14 wide. */
const jar = (x: number, y: number) => svg`${box('pale', x, y - 17, 14, 17, 3)}${box('orange', x - 1, y - 20, 16, 4, 1.5)}`;

/** Something leafy in a pot, 24 wide. */
const bush = (x: number, y: number) => svg`<g transform="translate(${x + 12} ${y - 9})">
  ${shape('leaf', 'M-1 2C-9 3-14-1-13-8-8-9-3-5-1 0-5-7-5-13 0-17 5-13 5-7 1 0 3-5 8-9 13-8 14-1 9 3 1 2z')}</g>${box('orange', x + 5, y - 10, 14, 10, 2)}`;

/** The shelf between the cabinets, and what's on it where there's the width. */
const shelf = (x: number, w: number) => svg`
  ${box('white', x, SHELF, w, 5, 1.5)}
  ${jar(x + 9, SHELF)}
  ${w > 100 ? svg`${towels(x + 32, SHELF)}${bush(x + 73, SHELF)}` : nothing}
  ${box('deep', x + w - 41, SHELF - 21, 34, 21, 3)}${box('main', x + w - 37, SHELF - 16, 26, 2, 1)}${box('main', x + w - 37, SHELF - 10, 26, 2, 1)}`;

/** Washing to be done, in its basket; 46 wide. */
const hamper = (x: number) => svg`
  ${disc('pale', x + 15, 187, 11, 9)}${disc('soft', x + 30, 188, 12, 9)}${disc('white', x + 23, 183, 9, 7)}
  ${shape('orange', `M${x} 187h46l-5 35h-36z`)}
  ${[194, 202, 210].map((y, i) => box('amber', x + 5 + i, y, 36 - 2 * i, 3, 1.5))}`;

/** An ironing board and its iron, 108 wide. */
const ironing = (x: number) => svg`
  <path class="legs" d="M${x + 30} 168L${x + 78} 221M${x + 78} 168L${x + 30} 221" />
  ${shape('soft', `M${x} 166q0-7 16-7h88q4 0 4 4v3q0 3-4 3h-92q-12 0-12-3z`)}
  ${shape('red', `M${x + 50} 159q2-13 18-13h10v13z`)}${box('deep', x + 62, 142, 16, 4, 2)}`;

/** Past the cabinets there's this much wall before something else stands there. */
const ROOM = 64;
/** How many cabinets there are on a side `w` wide, and how much is left past them. */
function fill(w: number): [cabinets: number, left: number] {
  const n = w - 3 * UNIT < ROOM ? Math.ceil(w / UNIT) : 3;
  return [n, Math.max(0, w - n * UNIT)];
}

/**
 * The laundry with these machines in it. Over the cabinets there's bare wall
 * for the card's name, and for a lamp if that leaves it room. A `small` card
 * has lower ones, and a `low` one none at all.
 */
export function laundry(loads: Load[], size: 'low' | 'small' | 'full'): Pick<StoryView, 'scene' | 'tall' | 'key' | 'now' | 'wall'> {
  const across = loads.length * WIDE + (loads.length - 1) * APART;
  const busy = loads.some((l) => l.phase !== 'off');
  const now = { on: busy ? 1 : 0, lamp: busy ? 1 : 0, asleep: false };
  const high = { low: undefined, small: 74, full: 64 }[size];
  /** Where the machines start and end: in the middle, as the stage puts its only piece. */
  const middle = (w: number, from: number): [start: number, end: number] => {
    const start = Math.round((w - from - across) / 2) + Math.round(from);
    return [start, start + across];
  };
  const hangs = (w: number, name: number) => high && name < w / 2 - 34;
  return {
    wall: 'laundry',
    now,
    tall: FLOOR - (high ?? 106),
    key: ['laundry', loads.map((l) => [l.machine, l.phase]), size],
    scene: () => ({
      pad: 8,
      gap: 0,
      pieces: [
        {
          w: across,
          first: 1,
          draw: (x) => loads.map((load, i) => machine(x + i * (WIDE + APART), load)),
          front: (x) => loads.map((load, i) => door(x + i * (WIDE + APART), load)),
        },
      ],
      lights: (w, _, name) => (hangs(w, name) ? [[w / 2, 50, 52]] : []),
      behind: (w, from) => {
        const [x, end] = middle(w, from);
        const [left, spareLeft] = fill(x - from);
        const [right, spareRight] = fill(w - end);
        return svg`
          ${spareLeft > 150 && high ? windowed(from + spareLeft / 2 - 56, high, 112, 78, now) : nothing}
          ${spareLeft ? plant(from + spareLeft - 54, 'red') : nothing}
          ${spareRight > 130 ? ironing(w - spareRight / 2 - 54) : spareRight ? plant(w - spareRight + 8) : nothing}
          ${cabinets(x - left * UNIT, left, high)}${cabinets(end, right, high)}
          ${x - from > 44 ? towels(x - 42, 142) : nothing}
          ${w - end > 52 ? bottles(end + 10, 142) : nothing}${w - end > 90 ? jar(end + 62, 142) : nothing}
          ${x - from > 120 ? svg`${sprig(x - 104, 132)}${box('orange', x - 111, 131, 14, 11, 2)}` : nothing}`;
      },
      over: (w, from, name) => {
        const [x] = middle(w, from);
        return svg`
          ${high ? shelf(x, across) : nothing}
          ${x - from > 60 ? hamper(x - 58) : x - from > 32 ? seedling(x - 32) : nothing}
          ${hangs(w, name) ? svg`${pole('deep', w / 2, HIGH, 2.5, 34 - HIGH)}${box('deep', w / 2 - 6, 33, 12, 7, 2)}${shade(w / 2, 39, 15, 58, 21)}` : nothing}`;
      },
    }),
  };
}

export const laundryStyles = css`
  .drum {
    fill: color-mix(in srgb, #5f7480, var(--night) var(--dim));
    transition: fill 0.6s ease;
  }

  .drum.hot {
    fill: #a9583a;
  }

  .rib {
    fill: color-mix(in srgb, #8397a2, var(--night) var(--dim));
  }

  .gloss,
  .tick,
  .legs {
    fill: none;
    stroke: #fff;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .gloss {
    stroke-width: 3;
    opacity: 0.4;
  }

  .tick {
    stroke-width: 4;
  }

  .legs {
    stroke: color-mix(in srgb, var(--steel), var(--night) var(--dim));
    stroke-width: 4;
  }

  /* What gives light is the same by night. */
  .ok,
  .light.done {
    fill: #4fae68;
  }

  .light {
    fill: #6d6268;
  }

  .light.running,
  .light.paused {
    fill: #ffdb80;
  }

  .light.error {
    fill: #ff7a5c;
  }

  .ring {
    fill: #6fd08a;
  }

  /* And it glows, as a light left on would. */
  .halo {
    fill: none;
    stroke: #6fd08a;
    stroke-width: 5;
    opacity: 0.35;
    animation: done 2.4s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes done {
    from {
      opacity: 0;
    }
    to {
      opacity: 0.6;
    }
  }

  .suds {
    fill: #6cb2dc;
    opacity: 0.8;
  }

  .slosh {
    animation: slosh 1.9s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes slosh {
    to {
      transform: translateX(23px);
    }
  }

  .tumble {
    animation: tumble 2.6s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  /* A washer turns one way, then the other. */
  .tumble.wash {
    animation: tumble 5s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes tumble {
    to {
      transform: rotate(360deg);
    }
  }

  .bubble {
    fill: #fff;
    opacity: 0;
    animation: bubble 2.7s linear infinite;
    animation-delay: calc(var(--i) * -0.9s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes bubble {
    20% {
      opacity: 0.9;
    }
    80% {
      opacity: 0.7;
    }
    100% {
      opacity: 0;
      transform: translateY(-22px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bubble {
      opacity: 0.8;
      transform: translateY(calc(var(--i) * -5px));
    }
  }
`;
