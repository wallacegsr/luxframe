import { css, nothing, svg } from 'lit';
import { moonPath, scatter, type Sky } from '../sky';
import type { StoryView } from './card';
import { cottage, fir, hills, stars, sunDisc, tree } from './outdoors';
import type { Wall } from './palette';
import { FLOOR, box, disc, shape } from './parts';
import type { Drawing, Scene } from './stage';

// The weather over a cottage in the hills, as it is: the sun and the moon go
// over, clouds come as there are, and trees bend as far as the wind has them.
// What's out in front changes with it: flowers, puddles, a snowman, a kite.

/** The sky there is, by the light and what's falling. */
export function wallFor({ phase, cloud, rain, snow, hail, fog, storm }: Sky): Wall {
  const white = snow > 0 || hail > 0;
  if (phase === 'night') return white ? 'frost' : 'dark';
  if (white) return 'snow';
  if (rain || fog || storm || cloud >= 0.7) return 'grey';
  return phase;
}

const px = (n: number): string => n.toFixed(1);

/** The moon as much of it as is lit, `r` across its middle. */
const moon = (x: number, y: number, r: number, sky: Sky) => svg`
  <circle class="new-moon" cx=${px(x)} cy=${px(y)} r=${r} /><circle class="halo" cx=${px(x)} cy=${px(y)} r=${r * 1.6} />
  <path class="moon" transform="translate(${px(x)} ${px(y)})" d=${moonPath(sky.moon, r, sky.south)} />`;

const CLOUD = 'M-30 12A12 12 0 0 1-27-11 19 19 0 0 1 8-15 15 15 0 0 1 29-7 10 10 0 0 1 32 12z';
/** As many clouds as it's clouded, the darker the more there's in them. */
function clouds({ cloud: much, rain, storm, wind, phase }: Sky, left: number, right: number): Drawing {
  const n = Math.max(2, Math.round(((right - left) / 92 + 0.6) * (0.35 + much)));
  const tones = storm || rain > 0.7 ? ['storm', 'grey'] : rain || much > 0.85 || phase === 'night' ? ['grey', 'pale'] : ['pale', 'pale'];
  return Array.from({ length: n }, (_, i) => {
    const k = (much < 0.7 ? 0.62 : 0.84) + scatter(i, 3) * 0.34;
    const x = left + ((i + 0.5) / n) * (right - left);
    const y = (much < 0.7 ? 100 : 88) + scatter(i, 4) * 22;
    const drift = (i % 2 ? 1 : -1) * (9 + wind * 22);
    return svg`<g class="cloud ${tones[i % 2]}" style="--drift: ${drift.toFixed(0)}px; --slow: ${Math.round(40 - wind * 30 + i * 3)}s"><path transform="translate(${px(x)} ${px(y)}) scale(${k.toFixed(2)})" d=${CLOUD} /></g>`;
  });
}

/** What's falling, over the width there is. */
function falling(what: 'rain' | 'snow' | 'hail', much: number, left: number, right: number, wind: number): Drawing {
  const n = Math.round(((right - left) / 11) * (0.35 + much * 0.9));
  return svg`<g class=${what} style="--slant: ${(what === 'snow' ? 8 + wind * 50 : -8 - wind * 44).toFixed(0)}px">${Array.from({ length: n }, (_, i) => {
    const x = left + ((i + scatter(i, 5)) / n) * (right - left);
    const style = `--i: ${scatter(i, 6).toFixed(2)}`;
    return what === 'rain'
      ? svg`<path class="fall" style=${style} d="M${px(x)} 100l${px(-1 - wind * 4)} ${px(8 + much * 6)}" />`
      : svg`<circle class="fall" style=${style} cx=${px(x)} cy="96" r=${what === 'hail' ? 1.9 : 1.3 + scatter(i, 7) * 1.5} />`;
  })}</g>`;
}

/** Something that bends with the wind, from where it stands. */
const bending = (inside: Drawing, wind: number, i: number) =>
  wind < 0.12 ? inside : svg`<g class="bends" style="--bend: ${(wind * 7).toFixed(1)}deg; --slow: ${(3.4 - wind * 2).toFixed(1)}s; --i: ${i}">${inside}</g>`;

const FLOWERS = ['yellow', 'red', 'pale', 'orange'] as const;
const flower = (x: number, i: number) => svg`<path class="stalk" d="M${px(x)} 224v${-7 - (i % 3) * 2}" />${disc(FLOWERS[i % 4], x, 216 - (i % 3) * 2, 2.6)}`;
const puddle = (x: number, r: number, i: number) => svg`<ellipse class="puddle" cx=${px(x)} cy="221" rx=${r} ry="2.6" /><ellipse class="ripple" style="--i: ${i}" cx=${px(x)} cy="221" rx=${r * 0.7} ry="1.8" />`;

/** A snowman, 30 wide. */
const snowman = (x: number) => svg`
  <path class="twig" d=${`M${x + 6} 190L${x - 7} 180M${x + 24} 190L${x + 37} 178`} />
  <circle class="snowball" cx=${x + 15} cy="209" r="15" /><circle class="snowball" cx=${x + 15} cy="187" r="10.5" /><circle class="snowball" cx=${x + 15} cy="171" r="8" />
  ${box('red', x + 7, 177, 16, 4, 2)}${box('red', x + 18, 179, 4, 11, 1.5)}
  ${box('black', x + 6, 162, 18, 3, 1)}${box('black', x + 9, 150, 12, 13, 1)}
  ${disc('black', x + 12, 169.5, 1.1)}${disc('black', x + 18, 169.5, 1.1)}${shape('orange', `M${x + 15} 171.5l9 2-9 1.2z`)}
  ${disc('black', x + 15, 186, 1.1)}${disc('black', x + 15, 191, 1.1)}`;

const kite = (x: number, y: number, home: number) => svg`<g class="kite">
  <path class="string" d="M${px(x)} ${px(y + 15)}Q${px((x + home) / 2)} ${px(y + 64)} ${px(home)} 214" />
  ${shape('red', `M${px(x)} ${px(y - 15)}l11 13-11 17-11-17z`)}${shape('yellow', `M${px(x)} ${px(y - 15)}l11 13h-11z`)}${shape('yellow', `M${px(x)} ${px(y + 15)}v-17h-11z`)}</g>`;
/** Leaves on the wind. */
const leaves = (w: number, much: number) => svg`<g class="leaves" style="--across: ${Math.round(w + 40)}px">${Array.from({ length: Math.round(3 + much * 5) }, (_, i) => svg`
  <path class="leaf f-${i % 2 ? 'orange' : 'amber'}" style="--i: ${scatter(i, 8).toFixed(2)}; --slow: ${(5 - much * 2 + scatter(i, 9) * 2).toFixed(1)}s" d="M-20 ${px(150 + scatter(i, 10) * 56)}q5-5 10 0-5 5-10 0z" />`)}</g>`;

// ---- The time of the year ---------------------------------------------------------------------------

const BULBS = ['#e8523f', '#ffd25e', '#58b368', '#5a9ce0', '#f08bb4'];
const bulb = (x: number, y: number, i: number) => svg`<circle class="fairy" style="--i: ${i % 5}; fill: ${BULBS[i % 5]}" cx=${px(x)} cy=${px(y)} r="2.2" />`;

/** Lights along a cottage's eaves, and its tree with a star on. */
const christmas = (home: number, treeAt: number) => svg`
  ${Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return bulb(home - 2 + t * 66, FLOOR - 31 - (1 - Math.abs(t - 0.5) * 2) * 26, i);
  })}
  ${[[0, -46, 0], [-7, -33, 1], [6, -30, 2], [-3, -20, 3], [10, -15, 4], [-11, -13, 0]].map(([dx, dy, i]) => bulb(treeAt + dx, FLOOR + dy * 1.1, i))}
  ${shape('yellow', `M${treeAt} ${FLOOR - 72}l2.2 5 5.4.5-4 3.6 1.2 5.3-4.8-2.8-4.8 2.8 1.2-5.3-4-3.6 5.4-.5z`)}`;

const fireworks = (left: number, right: number) => Array.from({ length: Math.min(6, Math.max(3, Math.round((right - left) / 80))) }, (_, i) => {
  const [x, y, r] = [left + ((i * 0.618 + 0.3) % 1) * (right - left), 88 + scatter(i, 12) * 40, 17 + scatter(i, 13) * 10];
  return svg`<g class="burst" style="--i: ${(i / 6).toFixed(2)}; stroke: ${BULBS[(i * 2 + 1) % 5]}"><path d=${Array.from({ length: 12 }, (_, k) => {
    const [cx, cy] = [Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6)];
    return `M${px(x + cx * r * 0.4)} ${px(y + cy * r * 0.4)}L${px(x + cx * r)} ${px(y + cy * r)}`;
  }).join('')} /></g>`;
});

const pumpkin = (x: number, k: number, face: boolean) => svg`<g transform="translate(${px(x)} ${FLOOR}) scale(${k})">
  ${box('leaf', -1.5, -FLOOR + 203, 3, 5, 1)}
  <g transform="translate(0 -${FLOOR})">${disc('orange', -6, 214.5, 6.5, 8)}${disc('orange', 6, 214.5, 6.5, 8)}${disc('amber', 0, 214.5, 6, 8.5)}</g>
  ${face ? svg`<path class="lit-window" d="M-7-11l4 0-2-4zM7-11l-4 0 2-4zM-7-7q7 6 14 0l-2.5 0-1.5 1.5-1.5-1.500h-3l-1.5 1.5-1.5-1.500z" />` : nothing}</g>`;
const bats = (left: number, right: number) => [0, 1, 2].map((i) => svg`<g class="bat" style="--i: ${i}" transform="translate(${px(left + (0.24 + i * 0.27) * (right - left))} ${96 + ((i * 17) % 30)}) scale(${0.72 - i * 0.12})"><path d="M0 3C-3-1-6 0-8-2c-1 3-4 1-7 5-4-4-6-9-5-13C-14-9-9-12-4-6l1-3 3 2 3-2 1 3C9-12 14-9 20-10c1 4-1 9-5 13-3-4-6-2-7-5-2 2-5 1-8 5z" /></g>`);

// ---- All of it ---------------------------------------------------------------------------------------

/** The weather over the cottage; `air` is the part of the card's width with no words over it, from 0 to 1, for what's up in the sky. */
export function outside(sky: Sky, air?: readonly [from: number, to: number]): Pick<StoryView, 'scene' | 'tall' | 'key' | 'behind' | 'wall'> {
  const { phase, clear, sun, along, cloud, rain, snow, hail, fog, wind, storm, season } = sky;
  const wall = wallFor(sky);
  const night = phase === 'night';
  const white = snow > 0 || hail > 0;
  const fine = phase === 'day' && clear && !white && wind < 0.6;
  /** Where the sky's own part of the card is, clear of the words, and where the cottage goes. */
  const places = (w: number, from: number) => {
    const home = Math.min(w - 84, Math.max(from + 22, w * 0.52));
    return { left: air ? w * air[0] : Math.min(from + 8, w * 0.5), right: w * (air?.[1] ?? 1), home: Math.round(Math.max(20, home)) };
  };
  /** How far clouds keep from words beside them, as they drift. */
  const berth = 14 + wind * 18;
  const scene = (): Scene => ({
    pad: 0,
    gap: 0,
    pieces: [],
    behind: (w, from) => {
      const { left, right } = places(w, from);
      const turn = Math.PI * (1 - along);
      const r = sun ? 19 : 17;
      const [x, y] = [left + r + ((Math.cos(turn) + 1) / 2) * (right - left - r * 2.4), 166 - Math.sin(turn) * 66];
      return svg`
        ${night && clear ? stars(w, w) : nothing}
        ${clear ? (sun ? sunDisc(x, y, r) : moon(x, y, r, sky)) : nothing}
        ${season === 'new-year' ? fireworks(left, right) : nothing}
        ${cloud && !fog ? clouds(sky, air ? left + berth : cloud < 0.7 ? left : left * 0.4, air ? right - berth : right) : nothing}
        ${season === 'halloween' ? bats(left, right) : nothing}
        ${wind >= 0.6 && phase !== 'night' && !rain && !white ? kite(left + (right - left) * 0.22, 112, w - 14) : nothing}
        ${hills('soft', w, 40, 9, 58, 0.6)}${hills('floor', w, 17, 7, 74, 2.4)}`;
    },
    over: (w, from) => {
      const { home, left } = places(w, from);
      const plant = (x: number, k: number, i: number, tone?: 'leaf') => bending(white || (season === 'christmas' && x > home) ? fir(x, k) : tree(x, k, tone), wind, i);
      const rest = Math.max(0, home - 40);
      return svg`
        ${rest > 120 ? svg`${plant(rest * 0.16, 0.8, 0)}${plant(rest * 0.16 + 32, 1.05, 1, 'leaf')}` : nothing}
        ${rest > 240 ? svg`${plant(rest * 0.56, 0.95, 2)}` : nothing}
        ${plant(home - 17, 0.9, 3)}
        ${w - home > 110 ? plant(home + 86, 1.15, 4) : nothing}
        <g style="--puff: ${(6 + wind * 44).toFixed(0)}px">${cottage(home, night || white || rain > 0 || fog > 0)}</g>
        ${white ? svg`<path class="capped" d="M${home - 5} ${FLOOR - 31}L${home + 31} ${FLOOR - 61} ${home + 67} ${FLOOR - 31}q-5 4-9-1t-9-5-8-7-10-5q-6 1-10 5t-8 7-9 5-9 1z" />` : nothing}
        ${season === 'christmas' && w - home > 110 ? christmas(home, home + 86) : season === 'christmas' ? christmas(home, -100) : nothing}
        ${snow >= 0.3 && home - left > 52 ? snowman(home - 58) : nothing}
        ${fine ? Array.from({ length: Math.round(w / 34) }, (_, i) => flower(12 + i * 34 + scatter(i, 14) * 20, i)) : nothing}
        ${rain >= 0.4 ? [0.14, 0.44, 0.9].map((at, i) => puddle(at * w, 13 + i * 4, i)) : nothing}
        ${season === 'halloween' ? svg`${pumpkin(home - 2, 1.1, true)}${pumpkin(home + 72, 0.8, true)}${pumpkin(home + 92, 1.2, false)}` : nothing}`;
    },
    strung: (w, from) => {
      const { left, right } = places(w, from);
      return svg`
        ${storm ? svg`<path class="bolt" d="M${px(left + (right - left) * 0.4)} 104l-9 22h8l-6 20 18-26h-9l8-16z" />` : nothing}
        ${rain ? falling('rain', rain, 0, w + 16, wind) : nothing}
        ${snow ? falling('snow', snow, -20, w, wind) : nothing}
        ${hail ? falling('hail', hail, 0, w + 16, wind) : nothing}
        ${fog ? [0, 1, 2, 3].map((i) => svg`<rect class="fog" style="--i: ${i}" x=${px(-10 + ((i * 47) % 60))} y=${134 + i * 21} width=${px(w * (0.62 + (i % 2) * 0.2))} height="10" rx="5" />`) : nothing}
        ${wind >= 0.55 && !rain && !white ? leaves(w, wind) : nothing}`;
    },
  });
  return { wall, scene, tall: 150, behind: true, key: ['outside', sky, air] };
}

export const outsideStyles = css`
  .new-moon {
    fill: #fdf1cc;
    opacity: 0.12;
  }

  /* By night clouds are dark, as the words over them are light. */
  .night .cloud.pale {
    fill: #6672a4;
  }

  .night .cloud.grey {
    fill: #525e92;
  }

  .night .cloud.storm {
    fill: #434d7d;
  }

  .stalk,
  .string,
  .twig {
    fill: none;
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    stroke-width: 1.4;
    stroke-linecap: round;
  }

  .twig {
    stroke: #6b4a33;
    stroke-width: 1.8;
  }

  .string {
    stroke: #fffdf6;
    stroke-width: 0.9;
  }

  .snowball,
  .capped {
    fill: #fbfdff;
  }

  .night :is(.snowball, .capped) {
    fill: #c9d4ee;
  }

  .snowball {
    stroke: rgb(70 100 130 / 22%);
    stroke-width: 1;
  }

  .puddle {
    fill: #7fa5bd;
  }

  .night .puddle {
    fill: #4f6c96;
  }

  .ripple {
    fill: none;
    stroke: #d9e9f2;
    stroke-width: 0.8;
    transform-box: fill-box;
    transform-origin: center;
    animation: ripple 1.6s ease-out infinite;
    animation-delay: calc(var(--i) * -0.55s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes ripple {
    from {
      opacity: 0.9;
      transform: scale(0.2);
    }
    to {
      opacity: 0;
      transform: scale(1.2);
    }
  }

  .bends {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: bends var(--slow) ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * -0.7s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes bends {
    from {
      transform: rotate(calc(var(--bend) * 0.15));
    }
    to {
      transform: rotate(var(--bend));
    }
  }

  .hail .fall {
    fill: #fff;
    animation: fall 0.8s linear infinite;
    animation-delay: calc(var(--i) * -0.8s);
    animation-play-state: var(--lf-play, running);
  }

  .kite {
    animation: kite 4.4s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes kite {
    to {
      transform: translate(9px, -10px);
    }
  }

  .leaf {
    animation: blown var(--slow) linear infinite;
    animation-delay: calc(var(--i) * var(--slow) * -1);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes blown {
    40% {
      transform: translate(calc(var(--across) * 0.4), -16px);
    }
    70% {
      transform: translate(calc(var(--across) * 0.7), 6px);
    }
    100% {
      transform: translate(var(--across), -8px);
    }
  }

  .fairy {
    animation: fairy 1.8s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * -0.72s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes fairy {
    from {
      opacity: 0.45;
    }
  }

  .burst {
    fill: none;
    stroke-width: 2.4;
    stroke-linecap: round;
    transform-box: fill-box;
    transform-origin: center;
    opacity: 0;
    animation: burst 3.6s cubic-bezier(0.1, 0.7, 0.3, 1) infinite;
    animation-delay: calc(var(--i) * -3.6s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes burst {
    0% {
      opacity: 0;
      transform: scale(0.1);
    }
    8% {
      opacity: 1;
    }
    45% {
      opacity: 1;
      transform: scale(1);
    }
    80%,
    100% {
      opacity: 0;
      transform: scale(1.08);
    }
  }

  .bat path {
    fill: #2a2140;
    transform-box: fill-box;
    transform-origin: center;
    animation: flutter 0.36s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * -0.13s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes flutter {
    to {
      transform: scaleY(0.55) translateY(-2px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ripple,
    .burst,
    .leaf {
      opacity: 0.9;
    }

    .leaf {
      transform: translateX(calc(var(--across) * var(--i)));
    }
  }
`;
