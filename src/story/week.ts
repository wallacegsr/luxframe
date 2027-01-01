import { svg } from 'lit';
import type { StoryView } from './card';
import { armchair, box, cat, disc, pole, seedling, sideboard } from './parts';
import type { Piece, Scene } from './stage';

// Under the days, which hang from a line across the wall: what's on the floor
// of a study, low enough to stay clear of them.

const PIECES: Piece[] = [
  { w: 42, first: 6, draw: (x) => cat(x, 222) },
  { w: 92, first: 2, draw: sideboard },
  { w: 30, first: 4, draw: (x) => seedling(x) },
  { w: 84, first: 1, draw: armchair },
  {
    // A stool with a pile of books on it.
    w: 52,
    first: 3,
    draw: (x) => svg`${box('red', x + 7, 176, 38, 7, 1)}${box('pale', x + 10, 183, 34, 6, 1)}${box('yellow', x + 5, 189, 42, 7, 1)}
      ${box('deep', x, 196, 52, 7, 2)}${box('deep', x + 6, 203, 5, 19)}${box('deep', x + 41, 203, 5, 19)}`,
  },
  {
    // A globe.
    w: 40,
    first: 5,
    draw: (x) => svg`${disc('water', x + 20, 182, 19)}<path class="f-leaf" d="M${x + 10} 170q9-6 13 1t-4 9q-9 3-9-10zM${x + 24} 184q9-3 10 3t-7 8q-6-3-3-11z" />
      ${pole('deep', x + 20, 201, 5, 14)}${box('deep', x + 6, 214, 28, 8, 3)}`,
  },
];

/** The floor's things, `scale` of the card's pixels to a unit, spread out over its width. */
export function underLine(wide: number, wall: number, scale: number): Pick<StoryView, 'scene' | 'tall' | 'key'> {
  const gap = Math.round(Math.max(26, (wide / scale) * 0.055));
  return { scene: (): Scene => ({ pad: 24, gap, pieces: PIECES }), tall: wall / scale, key: ['week', gap] };
}

/** What to do with a day that has nothing on it: a cup of tea, a kite, a boat or a book. */
export function doodle(day: number) {
  const ink = '#2f6f6a';
  const pictures = [
    svg`<path fill=${ink} d="M22 30h44v16a20 20 0 0 1-20 20h-4a20 20 0 0 1-20-20z" /><path fill="none" stroke=${ink} stroke-width="5" d="M66 36h6a8 8 0 0 1 0 16h-7" />
      <rect x="14" y="69" width="62" height="5" rx="2.5" fill="#e8a23d" /><path fill="none" stroke="#c9a787" stroke-width="3.5" stroke-linecap="round" d="M36 23q-5-5 0-10t0-9M50 23q-5-5 0-10t0-9" />`,
    svg`<path fill="#d4633a" d="M58 4 80 28 52 52 36 22z" /><path fill="#e8a23d" d="M58 4 36 22 66 27 80 28z" />
      <path fill="none" stroke=${ink} stroke-width="2.5" stroke-linecap="round" d="M52 52q-14 2-16 12T12 74" /><path fill=${ink} d="m38 54 9 5-10 4zM22 66l8 5-9 4z" />`,
    svg`<path fill="#d4633a" d="M47 6v44h30Q74 22 47 6z" /><path fill="#e8a23d" d="M42 14v36H20Q24 28 42 14z" /><path fill=${ink} d="M12 55h68q-5 15-18 15H30Q17 70 12 55z" />
      <path fill="none" stroke="#6fa9c9" stroke-width="4" stroke-linecap="round" d="M6 76q7-5 13 0t13 0 13 0 13 0 13 0 13 0" />`,
    svg`<path fill=${ink} d="M6 20h78v50H6z" /><path fill="#f7efdf" d="M10 16q20-5 35 5 15-10 35-5v48q-20-5-35 5-15-10-35-5z" /><path fill="none" stroke="#c9a787" stroke-width="3" d="M45 21v48M18 29q10-1 19 3M18 39q10-1 19 3M18 49q10-1 19 3M53 32q9-4 19-3M53 42q9-4 19-3" />
      <path fill="#d4633a" d="M62 14h9v24l-4.5-5-4.5 5z" />`,
  ];
  return svg`<svg class="wk-doodle" viewBox="0 0 90 80" aria-hidden="true">${pictures[day % pictures.length]}</svg>`;
}
