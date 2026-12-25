import { css, html, svg } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import type { Art } from './art';
import type { Box, Point } from './map';

// Santa's reindeer: two pairs with Rudolph in front, galloping ahead of the
// sleigh whichever way it faces, and standing round him once he's home.
//
// Each drawing is a strip of five: four of a gallop, then one standing.
// They're drawn going right, and mirrored to go left.

/** Where things are is in ems from the middle of the sleigh, so all of it grows with him. */
export interface Deer extends Point {
  /** Its drawing in the artwork. */
  picture: string;
  /** Drawn the other way round. */
  left: boolean;
}

export interface Team {
  /** The farthest away first, to be drawn in that order. */
  deer: Deer[];
  /** An SVG path from the sleigh to Rudolph, along each side. */
  reins: string;
  /** Nearer to us than the sleigh, rather than beyond it. */
  over: boolean;
}

interface Hitching {
  /** The middle of the first pair, and how much farther on each rank after it is. */
  first: Point;
  on: Point;
  /** From the middle of a pair to the nearer of the two. */
  apart: Point;
  /** Where the reins meet the sleigh, and a reindeer, from its middle. */
  sleigh: Point;
  collar: Point;
}

const p = (x: number, y: number): Point => ({ x, y });

const HITCHED: Record<string, Hitching> = {
  n: { first: p(0, -4.4), on: p(0, -3.2), apart: p(1.6, 0), sleigh: p(0, -0.5), collar: p(0, -0.4) },
  ne: { first: p(4.7, -2.3), on: p(3.4, -2.3), apart: p(1.1, 0.6), sleigh: p(2.3, 0.8), collar: p(0.6, -0.2) },
  e: { first: p(6.2, 0.2), on: p(3.9, -0.35), apart: p(-0.7, 0.65), sleigh: p(2.6, 0.4), collar: p(0.7, 0.3) },
  se: { first: p(4.7, 2.1), on: p(3.4, 2.1), apart: p(-1.1, 0.6), sleigh: p(2.4, 0.6), collar: p(0.6, 0.3) },
  s: { first: p(0, 4.4), on: p(0, 3.2), apart: p(1.6, 0), sleigh: p(0, 1), collar: p(0, 0.2) },
};

/** The reindeer ahead of a sleigh facing `way`, one of the eight `facing` gives: Rudolph, behind him this many `pairs`. */
export function hitched(way: string, pairs: number): Team {
  const left = way.endsWith('w');
  const drawn = left ? way.replace('w', 'e') : way;
  const { first, on, apart, sleigh, collar } = HITCHED[drawn];
  const flip = left ? -1 : 1;
  /** `side` is 1 for the nearer of a pair, -1 for the farther, 0 for the middle. */
  const at = (rank: number, side: number) => p(first.x + on.x * rank + apart.x * side, first.y + on.y * rank + apart.y * side);
  const deer = Array.from({ length: pairs }, (_, rank) => [at(rank, -1), at(rank, 1)]).flat();
  const drawnAs = (name: string) => ({ x, y }: Point): Deer => ({ x: x * flip, y, picture: `reindeer/${name}-${drawn}.svg`, left });
  const rein = (side: number) => {
    // Two ends show on the sleigh only from in front or behind.
    const ends = [p(sleigh.x + (apart.y ? 0 : apart.x * side * 0.6), sleigh.y)];
    for (let rank = 0; rank <= pairs; rank++) {
      const { x, y } = at(rank, rank < pairs ? side : 0);
      ends.push(p(x + collar.x, y + collar.y));
    }
    return ends.map(({ x, y }, i) => `${i ? 'L' : 'M'}${(x * flip).toFixed(2)} ${y.toFixed(2)}`).join('');
  };
  return {
    deer: [...deer.map(drawnAs('reindeer')), drawnAs('rudolph')(at(pairs, 0))].sort((a, b) => a.y - b.y),
    reins: rein(-1) + rein(1),
    over: first.y > 0,
  };
}

/** How far the sleigh and its reindeer reach from its middle, in pixels of `em` to one of theirs. */
export function reachOf(deer: Deer[], em: number): Box {
  const [xs, ys] = [deer.map((d) => d.x), deer.map((d) => d.y)];
  return {
    left: Math.min(-3.6, ...xs.map((x) => x - 2.3)) * em,
    right: Math.max(3.6, ...xs.map((x) => x + 2.3)) * em,
    top: Math.min(-3, ...ys.map((y) => y - 2.6)) * em,
    bottom: Math.max(3, ...ys.map((y) => y + 2.6)) * em,
  };
}

/** Round the sleigh at the North Pole, a pair to each side of it, with Rudolph in front. */
export function atHome(pairs: number): Deer[] {
  const side = (left: boolean): Deer[] => {
    const flip = left ? 1 : -1;
    return [
      { x: 5.9 * flip, y: -0.4, picture: 'reindeer/reindeer-se.svg', left },
      { x: 9.3 * flip, y: 0.6, picture: 'reindeer/reindeer-e.svg', left },
    ].slice(0, pairs);
  };
  return [...side(false), ...side(true), { x: 3.4, y: 1.7, picture: 'reindeer/rudolph-s.svg', left: false }];
}

export const renderDeer = (art: Art, deer: Deer[]) =>
  deer.map(
    ({ x, y, picture, left }) => html`<div class="deer ${left ? 'left' : ''}" style=${styleMap({ left: `calc(50% + ${x.toFixed(2)}em)`, top: `calc(50% + ${y.toFixed(2)}em)` })}>
      <div class="gait" style=${styleMap({ backgroundImage: `url("${art.url(picture)}")` })}></div>
    </div>`,
  );

export const renderReins = (reins: string) => html`<svg class="reins" viewBox="0 0 1 1" aria-hidden="true">${svg`<path d=${reins}></path>`}</svg>`;

export const teamStyles = css`
  .deer {
    position: absolute;
    width: 5.2em;
    height: 5.9em;
    margin: -2.95em 0 0 -2.6em;
    overflow: hidden;
    will-change: transform;
    animation: deer-bob 6s infinite ease-in-out;
    animation-play-state: var(--lf-play, running);
  }

  .deer.left {
    scale: -1 1;
  }

  /* The whole strip, moved along behind its window a drawing at a time. */
  .gait {
    position: absolute;
    inset: 0 auto 0 0;
    width: 500%;
    background: 0 0 / 100% 100% no-repeat;
    will-change: transform;
    animation: gallop 640ms infinite steps(4);
    animation-play-state: var(--lf-play, running);
  }

  /* Each in its own time, as they'd run. */
  .deer:nth-of-type(2n) {
    animation-delay: -2.3s;
  }

  .deer:nth-of-type(3n) {
    animation-delay: -4.1s;
  }

  .deer:nth-of-type(2n) .gait {
    animation-delay: -160ms;
  }

  .deer:nth-of-type(3n) .gait {
    animation-delay: -320ms;
  }

  .reins {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 1em;
    height: 1em;
    overflow: visible;
    fill: none;
    stroke: #802b1f;
    stroke-width: 0.15px;
    stroke-linejoin: round;
  }

  /* Home: on their feet, breathing. */
  .home .deer {
    transform-origin: 50% 92%;
    animation-name: breathe;
    animation-duration: 3.6s;
  }

  .home .gait {
    animation: none;
    transform: translateX(-80%);
  }

  @keyframes gallop {
    to { transform: translateX(-80%); }
  }

  @keyframes deer-bob {
    0%, 100% { transform: translateY(0); }
    15% { transform: translateY(-3px); }
    30% { transform: translateY(2px); }
    50% { transform: translateY(-4px); }
    70% { transform: translateY(4px); }
    85% { transform: translateY(-2px); }
  }

  @keyframes breathe {
    0%, 100% { transform: scaleY(1); }
    50% { transform: scaleY(1.025); }
  }

  @media (prefers-reduced-motion: reduce) {
    .deer,
    .gait {
      animation: none;
    }
  }
`;
