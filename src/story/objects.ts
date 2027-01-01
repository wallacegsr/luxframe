import { nothing, svg } from 'lit';
import type { StoryView } from './card';
import { armchair, bookcase, box, disc, notes, painting, plant, pole, shape, sideboard } from './parts';
import type { Piece, Scene } from './stage';

// Things with something of their own to show: a clock its time, a timer what's
// left of it, a record player its record.

type Drawn = Pick<StoryView, 'scene' | 'tall' | 'key'>;

const aPlant = (first: number): Piece => ({ w: 46, first, tall: 94, draw: (x) => plant(x) });
const aChair = (first: number): Piece => ({ w: 84, first, tall: 80, draw: armchair });
const books = (first: number): Piece => ({ w: 64, first, tall: 150, draw: bookcase });
const aSideboard = (first: number): Piece => ({ w: 92, first, tall: 130, draw: (x) => svg`${painting(x + 14, 92, 64, 46)}${sideboard(x)}` });

/** A clock on a cabinet, `text` in lights across it. */
export function digital(text: string): Drawn {
  // About how wide its figures are: a colon and a space take little.
  const wide = Math.max(84, [...text].reduce((sum, c) => sum + (/[:.\s]/.test(c) ? 11 : /[a-z]/i.test(c) ? 23 : 21.5), 0) + 26);
  const scene = (): Scene => ({
    pad: 14,
    gap: 22,
    pieces: [
      aSideboard(4),
      aPlant(2),
      {
        w: wide + 24,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x + 12, 206, 6, 16)}${box('deep', x + wide + 6, 206, 6, 16)}
          ${box('deep', x, 180, wide + 24, 28, 4)}
          ${box('main', x + 6, 185, wide / 2 + 3, 18, 2)}${box('main', x + wide / 2 + 15, 185, wide / 2 + 3, 18, 2)}
          ${box('dark', x + 20, 176, 12, 5, 2)}${box('dark', x + wide - 8, 176, 12, 5, 2)}
          ${box('dark', x + 12, 120, wide, 58, 11)}${box('black', x + 17, 125, wide - 10, 48, 7)}
          <text class="digits lights" x=${x + 12 + wide / 2} y="162" font-size="36">${text}</text>`,
      },
      aChair(3),
      books(5),
    ],
  });
  return { scene, tall: 106, key: ['digital', text] };
}

const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

/** A clock on the wall. `began` is how far round the second hand starts, or undefined to leave it out. */
export function analog(hours: number, minutes: number, began: number | undefined, alone: boolean): Drawn {
  const [r, cy] = [62, 146];
  const scene = (): Scene => ({
    pad: 8,
    gap: 28,
    pieces: [
      ...(alone ? [] : [aSideboard(4), aPlant(2)]),
      {
        w: 2 * r,
        first: 1,
        draw: (x) => {
          const cx = x + r;
          const hand = (deg: number, long: number, thick: number) =>
            svg`<path class="hand" stroke-width=${thick} transform="rotate(${deg.toFixed(1)} ${cx} ${cy})" d="M${cx} ${cy + 7}V${cy - long}" />`;
          return svg`
            ${disc('deep', cx, cy, r)}${disc('pale', cx, cy, r - 7)}
            ${TICKS.map((deg) => svg`<path class="hand tick" stroke-width=${deg % 90 ? 2 : 3.6} transform="rotate(${deg} ${cx} ${cy})" d="M${cx} ${cy - r + 12}v${deg % 90 ? 4 : 7}" />`)}
            ${hand(hours * 30, 27, 5)}${hand(minutes * 6, 41, 3.4)}
            ${began === undefined
              ? nothing
              : svg`<g transform="translate(${cx} ${cy})"><g class="seconds" style="animation-delay: -${began}s"><path d="M0 9V-44" /></g></g>`}
            ${disc('red', cx, cy, 4)}`;
        },
      },
      ...(alone ? [] : [aChair(3), books(5)]),
    ],
  });
  return { scene, tall: 142, key: ['analog', hours.toFixed(2), began === undefined, alone] };
}

/** A kitchen timer on its counter, what's left of it red. */
export function timer(left: number, going: boolean): Drawn {
  const share = Math.round(left * 240) / 240;
  const scene = (): Scene => ({
    pad: 16,
    gap: 24,
    pieces: [
      {
        w: 112,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x + 4, 196, 104, 26, 2)}${box('main', x + 10, 202, 44, 16, 2)}${box('main', x + 58, 202, 44, 16, 2)}${box('white', x, 189, 112, 8, 2.5)}
          ${box('red', x + 50, 90, 12, 9, 2)}${disc('red', x + 56, 143, 47)}${disc('white', x + 56, 143, 38)}
          <circle class="wedge" cx=${x + 56} cy="143" r="16" pathLength="100" stroke-width="32" stroke-dasharray="${share * 100} 100" transform="rotate(-90 ${x + 56} 143)" />
          ${TICKS.map((deg) => svg`<path class="hand tick" stroke-width="1.8" transform="rotate(${deg} ${x + 56} 143)" d="M${x + 56} 107v4" />`)}
          <g transform="translate(${x + 56} 143)"><g class="needle" style="--turned: ${(share * 360).toFixed(1)}deg"><path class="hand" stroke-width="3" d="M0 0V-26" /></g></g>
          ${disc('deep', x + 56, 143, 5)}
          ${going ? svg`<path class="buzz" d="M${x + 6} 108q-8 14-5 30M${x + 106} 108q8 14 5 30" />` : nothing}`,
      },
      aPlant(2),
      aSideboard(3),
      aChair(4),
    ],
  });
  return { scene, tall: 136, key: ['timer', share, going] };
}

/** Room at the right, for paper with writing on it. */
const forPaper: Piece = { w: 190, first: 1, draw: () => nothing };

/** A calendar to tear off, on the wall: the month and the day. `beside` leaves room for a page beside it. */
export function tearOff(month: string, day: number, beside = false): Drawn {
  const scene = (): Scene => ({
    pad: 16,
    gap: 26,
    pieces: [
      ...(beside ? [] : [aPlant(2)]),
      {
        w: 104,
        first: 1,
        draw: (x) => svg`
          ${pole('deep', x + 28, 78, 5, 12, 2)}${pole('deep', x + 76, 78, 5, 12, 2)}
          ${box('soft', x + 5, 90, 98, 108, 6)}${box('white', x, 84, 104, 108, 6)}
          ${box('red', x, 84, 104, 30, 6)}${box('red', x, 100, 104, 14)}
          <text class="digits on-month" x=${x + 52} y="106" font-size="16">${month}</text>
          <text class="digits on-day" x=${x + 52} y="172" font-size="56">${day}</text>`,
      },
      ...(beside ? [forPaper] : [aSideboard(3), aChair(4)]),
    ],
  });
  return { scene, tall: 146, key: ['tear-off', month, day, beside] };
}

/** A list on a clipboard, `left` lines of it still to do. */
export function clipboard(left: number, beside = false): Drawn {
  const scene = (): Scene => ({
    pad: 16,
    gap: 26,
    pieces: [
      {
        w: 92,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x, 88, 92, 118, 7)}${box('white', x + 7, 98, 78, 101, 3)}${box('steel', x + 28, 82, 36, 14, 4)}
          ${[0, 1, 2, 3].map((i) => {
            const [y, todo] = [111 + i * 21, i < left];
            return svg`${box(todo ? 'yellow' : 'leaf', x + 15, y, 12, 12, 3)}
              ${todo ? nothing : svg`<path class="tick-off" d="M${x + 18} ${y + 6}l2.5 3 4-5.5" />`}
              ${box('soft', x + 33, y + 3.5, [44, 34, 40, 28][i], 5, 2.5)}`;
          })}`,
      },
      ...(beside ? [forPaper] : [aPlant(2), aSideboard(3), aChair(4)]),
    ],
  });
  return { scene, tall: 142, key: ['clipboard', Math.min(left, 4), beside] };
}

/** A signpost, the way that's chosen in yellow: which of `n` it is. */
export function signpost(at: number, n: number): Drawn {
  const ways = Math.max(2, Math.min(4, n));
  const lit = n <= 4 ? at : Math.round((at / Math.max(1, n - 1)) * (ways - 1));
  const scene = (): Scene => ({
    pad: 16,
    gap: 26,
    pieces: [
      {
        w: 112,
        first: 1,
        draw: (x) => svg`
          ${pole('deep', x + 56, 82, 9, 140, 2)}${disc('deep', x + 56, 222, 22, 5)}${disc('deep', x + 56, 82, 7)}
          ${Array.from({ length: ways }, (_, i) => {
            const y = 94 + i * 27;
            const tone = i === lit ? 'yellow' : 'pale';
            return i % 2
              ? shape(tone, `M${x + 96} ${y}H${x + 14}L${x + 2} ${y + 10}L${x + 14} ${y + 20}H${x + 96}z`)
              : shape(tone, `M${x + 16} ${y}H${x + 98}L${x + 110} ${y + 10}L${x + 98} ${y + 20}H${x + 16}z`);
          })}`,
      },
      aPlant(2),
      { w: 40, first: 3, tall: 100, draw: (x) => svg`${pole('deep', x + 20, 176, 6, 46)}${disc('leaf', x + 20, 156, 20, 25)}` },
      aPlant(4),
    ],
  });
  return { scene, tall: 148, key: ['signpost', lit, ways] };
}

/** A record player on its cabinet, its record going round; `art` is the sleeve leaning beside it. */
export function recordPlayer(playing: boolean, art: string | undefined): Drawn {
  const scene = (): Scene => ({
    pad: 14,
    gap: 22,
    pieces: [
      {
        w: 206,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x + 14, 212, 7, 10)}${box('deep', x + 185, 212, 7, 10)}${box('deep', x, 176, 206, 38, 4)}
          ${[0, 1, 2, 3].map((i) => box('main', x + 7 + i * 48.5, 182, 46.5, 26, 2))}
          ${['orange', 'white', 'red', 'yellow', 'white', 'orange'].map((tone, i) => box(tone as 'red', x + 60 + i * 6.4, 186, 4.4, 22))}
          ${box('orange', x + 86, 162, 112, 14, 3)}${box('dark', x + 94, 176, 10, 3)}${box('dark', x + 180, 176, 10, 3)}
          <g transform="translate(${x + 136} 118)">
            <circle class="vinyl" r="42" /><circle class="groove" r="34" /><circle class="groove" r="26" />
            <g class="record ${playing ? 'playing' : ''}">
              ${disc('yellow', 0, 0, 16)}
              ${art ? svg`<clipPath id="label"><circle r="16" /></clipPath><image href=${art} x="-16" y="-16" width="32" height="32" preserveAspectRatio="xMidYMid slice" clip-path="url(#label)" />` : shape('red', 'M0-16A16 16 0 0 1 16 0H0zM0 16A16 16 0 0 1-16 0H0z')}
              <path class="shine" d="M-29-29A41 41 0 0 1-12-39L-7-22A23 23 0 0 0-16-16zM29 29A41 41 0 0 1 12 39L7 22A23 23 0 0 0 16 16z" />
            </g>
            <circle class="f-pale" r="2.5" />
          </g>
          <g class="arm ${playing ? 'down' : ''}" style="transform-origin: ${x + 190}px 92px">
            ${disc('steel', x + 190, 92, 8)}<path class="tonearm" d="M${x + 190} 92V132L${x + 178} 146" />
          </g>
          ${box('white', x + 10, 118, 60, 58, 1.5)}
          ${art ? svg`<image href=${art} x=${x + 12} y="120" width="56" height="56" preserveAspectRatio="xMidYMid slice" />` : svg`${box('main', x + 12, 120, 56, 56)}${disc('yellow', x + 40, 148, 18)}${disc('red', x + 40, 148, 8)}`}`,
        front: (x) => (playing ? notes(x + 78, 82) : nothing),
      },
      aPlant(2),
      aChair(3),
      books(4),
    ],
  });
  return { scene, tall: 146, key: ['record', playing, art] };
}

/** Nothing but a wall and a floor, with something growing at the end of a wide one, clear of what hangs there. */
export const bare = (): Drawn => ({ scene: () => ({ pieces: [], pad: 0, gap: 0 }), tall: 140, key: ['bare'] });
