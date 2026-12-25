import { css, html, unsafeCSS } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import type { Art } from './art';
import type { Point } from './map';

// Santa's reindeer at the North Pole, pottering about round the sleigh: a few
// steps, a look at us, a nose in the snow. What each does is written down here
// and made into CSS animations, so there's nothing for the tablet to work out.
//
// Each drawing is a strip of thirteen, going right: eight of a walk, then the
// poses below. They're mirrored to go left.

const WALK = 8;
const STANDING = 8;
const LOOKING = 9;
const HALFWAY = 10;
const SNIFFING = 11;
const NIBBLING = 12;
const DRAWINGS = 13;

/** How far eight drawings of a walk go, in ems, so their feet don't slide, and the seconds each is shown. */
const STRIDE = 2.08;
const STEP = 0.13;
/** Seconds to turn round, by way of facing us. */
const TURN = 0.36;

type Does = Point | [pose: 'stand' | 'look' | 'sniff', seconds: number];

interface Potterer {
  picture: string;
  /** Where it starts, and comes back to: in ems from the middle of the sleigh to its own. */
  from: Point & { left: boolean };
  /** One after another, over and over. A point is somewhere to walk to. */
  does: Does[];
  /** Left out where there's little room. */
  wide?: boolean;
}

const p = (x: number, y: number): Point => ({ x, y });
const REINDEER = 'reindeer/reindeer-home.svg';

/** The farthest away first. Each keeps to its own strip of the ice, so none has to pass through another. */
export const HERD: Potterer[] = [
  {
    picture: REINDEER,
    from: { x: 9.6, y: -0.9, left: true },
    does: [['stand', 1.6], ['look', 2.2], p(5, -1.1), ['stand', 2.4], ['look', 1.8], p(11.4, -0.7), ['sniff', 4.6], ['stand', 1.4]],
    wide: true,
  },
  {
    picture: REINDEER,
    from: { x: -9.8, y: -0.6, left: false },
    does: [['sniff', 3.2], ['stand', 1.8], p(-5.4, -0.4), ['look', 2.6], ['stand', 1.2], p(-11.4, -0.7), ['sniff', 5.4], ['look', 1.6]],
    wide: true,
  },
  {
    picture: REINDEER,
    from: { x: 6.4, y: 1.6, left: true },
    does: [['look', 1.8], ['stand', 2.6], p(8.8, 1.9), ['sniff', 5.2], ['stand', 1.6], p(5.2, 1.5), ['look', 2.4], ['sniff', 2.8]],
  },
  {
    picture: REINDEER,
    from: { x: -6.2, y: 1.9, left: false },
    does: [['stand', 3.4], p(-8.8, 2.1), ['sniff', 3.8], ['look', 2], p(-5, 1.8), ['stand', 2.2], ['sniff', 4.4], ['look', 1.4]],
  },
  {
    picture: 'reindeer/rudolph-home.svg',
    from: { x: 3, y: 3.1, left: false },
    does: [['look', 3], ['stand', 1], p(5.6, 3.2), ['sniff', 3.6], ['look', 1.8], p(-3.8, 3.4), ['stand', 1.4], ['look', 2.6], ['sniff', 4], p(0.4, 3.3), ['look', 1.6]],
  },
];

interface Pottering {
  /** Seconds, all told. */
  length: number;
  /** Where it is at each of these, going evenly from one to the next. */
  places: Array<Point & { at: number; left: boolean }>;
  /** And which drawing it is from then on. */
  drawings: Array<{ at: number; drawing: number }>;
}

/** Works out what one does, moment by moment, ending as it began. */
export function potter({ from, does }: Potterer): Pottering {
  let at = 0;
  let here = from;
  const places: Pottering['places'] = [{ at, ...here }];
  const drawings: Pottering['drawings'] = [];
  const note = () => {
    const last = places[places.length - 1];
    if (last.at !== at || last.x !== here.x || last.y !== here.y || last.left !== here.left) places.push({ at, ...here });
  };
  const show = (drawing: number, seconds: number) => {
    drawings.push({ at, drawing });
    at += seconds;
  };
  const face = (left: boolean) => {
    if (left === here.left) return;
    show(LOOKING, TURN / 2);
    note();
    here = { ...here, left };
    note();
    at += TURN / 2;
  };
  const go = ({ x, y }: Point) => {
    face(x < here.x);
    note();
    const steps = Math.max(WALK / 2, Math.round((Math.hypot(x - here.x, y - here.y) / STRIDE) * WALK));
    for (let i = 0; i < steps; i++) show(i % WALK, STEP);
    here = { ...here, x, y };
    note();
  };
  const sniff = (seconds: number) => {
    show(HALFWAY, 0.16);
    for (const end = at + seconds; at < end; ) {
      show(SNIFFING, 0.9);
      show(NIBBLING, 0.3);
    }
    show(HALFWAY, 0.16);
  };
  for (const next of does) {
    if (!Array.isArray(next)) go(next);
    else if (next[0] === 'sniff') sniff(next[1]);
    else show(next[0] === 'look' ? LOOKING : STANDING, next[1]);
  }
  if (here.x !== from.x || here.y !== from.y) go(from);
  face(from.left);
  note();
  return { length: at, places, drawings };
}

const placed = ({ x, y, left }: Pottering['places'][number]) => `transform: translate(${x}em, ${y}em) scaleX(${left ? -1 : 1})`;
const drawn = (drawing: number) => `transform: translateX(${((-100 * drawing) / DRAWINGS).toFixed(3)}%)`;

/** The keyframes for one, and what it's like with no animation. */
function stylesOf(one: Potterer, i: number): string {
  const { length, places, drawings } = potter(one);
  // Two at the same moment, as it turns, are a hair apart: the later one would take the other's place.
  let last = -1;
  const frames = places.map((place) => {
    last = Math.max(last + 0.001, (100 * place.at) / length);
    return `${Math.min(100, last).toFixed(3)}% { ${placed(place)}; }`;
  });
  return `
    @keyframes wander-${i} { ${frames.join(' ')} }
    @keyframes pose-${i} { ${drawings.map(({ at, drawing }) => `${((100 * at) / length).toFixed(3)}% { ${drawn(drawing)}; }`).join(' ')} }
    .potterer-${i} { ${placed(places[0])}; animation-name: wander-${i}; }
    .potterer-${i} .strip { ${drawn(drawings[0].drawing)}; animation-name: pose-${i}; }
    .potterer-${i}, .potterer-${i} .strip { animation-duration: ${length.toFixed(2)}s; }`;
}

/** Those beyond the sleigh, or the nearer ones, which are drawn over it. */
export const renderHerd = (art: Art, near: boolean, narrow: boolean) =>
  HERD.map((one, i) =>
    one.from.y > 0 !== near || (narrow && one.wide)
      ? undefined
      : html`<div class="potterer potterer-${i}"><div class="strip" style=${styleMap({ backgroundImage: `url("${art.url(one.picture)}")` })}></div></div>`,
  );

export const herdStyles = css`
  .potterer {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 6.94em;
    height: 5.9em;
    margin: -2.95em 0 0 -3.47em;
    overflow: hidden;
    will-change: transform;
    animation: 1s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  .strip {
    position: absolute;
    inset: 0 auto 0 0;
    width: ${DRAWINGS * 100}%;
    background: 0 0 / 100% 100% no-repeat;
    will-change: transform;
    animation: 1s step-end infinite;
    animation-play-state: var(--lf-play, running);
  }

  ${unsafeCSS(HERD.map(stylesOf).join('\n'))}

  @media (prefers-reduced-motion: reduce) {
    .potterer.potterer,
    .potterer .strip.strip {
      animation: none;
    }
  }
`;
