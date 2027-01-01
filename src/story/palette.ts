import { css, unsafeCSS } from 'lit';
import type { RoomKind } from '../types';

// Storybook's colors. Each room is one family: a wall, a darker floor, and
// its furniture in shades of the same. A few things are the same color
// everywhere, such as a plant. By night everything is mixed with indigo, less
// where a lamp is on; what gives light keeps its own color.

/** The shades of a room's own color. */
const TONES = ['wall', 'floor', 'deep', 'main', 'soft', 'pale', 'curtain'] as const;
type Palette = Record<(typeof TONES)[number], string>;

const palette = (wall: string, floor: string, deep: string, main: string, soft: string, pale: string, curtain: string): Palette => ({
  wall,
  floor,
  deep,
  main,
  soft,
  pale,
  curtain,
});

const PALETTES: Record<RoomKind, Palette> = {
  living: palette('#eea391', '#d78a76', '#753438', '#bc616a', '#d98a86', '#feeae3', '#feeae3'),
  dining: palette('#dcd9ae', '#b6b775', '#90905e', '#a7a767', '#c6c58e', '#f0ebd8', '#fdfef8'),
  kitchen: palette('#83b4d5', '#669bbd', '#2a5a7e', '#5a8cad', '#b3d1e2', '#edf6fb', '#fdfefb'),
  foyer: palette('#f8af48', '#df952c', '#914f13', '#a66c3c', '#f6c67c', '#fdf3d0', '#fffaf0'),
  deck: palette('#8abca1', '#70a287', '#2d5f4b', '#407257', '#a9d0b8', '#eef6ec', '#fdfefb'),
  kids: palette('#fcdfa5', '#efc169', '#98661f', '#bf955b', '#90b1aa', '#fdefd0', '#fffdf5'),
  study: palette('#78aba6', '#5c8d89', '#285956', '#528681', '#9cc4bf', '#e7f1ee', '#e7f1ee'),
  guest: palette('#d4d7e6', '#a9b1d5', '#828dad', '#929dca', '#7c87c7', '#e8ecf6', '#fefdfb'),
  master: palette('#e3d1dd', '#c7aac8', '#977d9a', '#b192b4', '#cdb3cd', '#f3e5f2', '#fefbfd'),
  washroom: palette('#8ec8d6', '#71afbc', '#28606f', '#4b8e9e', '#b5dde5', '#eff9f8', '#fdfefb'),
  plain: palette('#ddd3c6', '#c0b2a0', '#6f6053', '#a18d7a', '#c9b9a6', '#f6f0e6', '#fffdf8'),
};

/** Rooms with a card of their own, rather than a kind of room to choose. */
const OTHERS = {
  laundry: palette('#e9d9c6', '#cdb597', '#5e252c', '#8b3d44', '#b9868a', '#fbf4e9', '#fffdf8'),
};

/** Out of doors, by the light there is. */
const SKIES = {
  day: palette('#a5d3e8', '#93bd78', '#4d6f52', '#c8745a', '#7fae6b', '#fbf5e6', '#fffdf5'),
  grey: palette('#b9c8d0', '#8dab86', '#4f6a5a', '#b57564', '#7a9c79', '#f3f1ea', '#fbfaf6'),
  snow: palette('#b1c8d8', '#eef4f7', '#5d7688', '#b8705f', '#dce8ef', '#fbfcfd', '#ffffff'),
  dawn: palette('#f2c9b8', '#9fb18c', '#5f5a72', '#b86e66', '#8fa08f', '#fff1de', '#fffaf0'),
  dusk: palette('#f3b088', '#a2847f', '#5e4358', '#b4604f', '#8a6d78', '#ffeccf', '#fff6e6'),
  frost: palette('#39406e', '#5b6f9c', '#1d2747', '#6b4a63', '#8093bf', '#d9dcee', '#e8eaf5'),
  dark: palette('#39406e', '#2f4a5e', '#1d2747', '#6b4a63', '#3c5a6c', '#d9dcee', '#e8eaf5'),
};
export type Wall = RoomKind | keyof typeof OTHERS | keyof typeof SKIES;
/** Whether it's dark there whatever the time, and words are light. */
export const isNight = (wall: Wall): boolean => wall === 'dark' || wall === 'frost';
/** Whether it's sky, rather than a room's wall. */
export const isSky = (wall: Wall): boolean => wall in SKIES;
const WALLS: Record<Wall, Palette> = { ...PALETTES, ...OTHERS, ...SKIES };

/** Things that are the same color in any room. */
const THINGS = {
  yellow: '#f7c468',
  amber: '#e8a94a',
  orange: '#ec9650',
  peach: '#efa170',
  red: '#cb623c',
  leaf: '#407257',
  skin: '#e0a277',
  white: '#f6fafb',
  dark: '#4f2329',
  black: '#33272f',
  water: '#5a9cc4',
  steel: '#b9b4b4',
};
export type Tone = (typeof TONES)[number] | keyof typeof THINGS;

/** A wall's shades, for its card's style; under a dark sky, words are light. */
export const paletteStyle = (wall: Wall): string =>
  TONES.map((tone) => `--${tone}: ${WALLS[wall][tone]}`).join('; ') + (isNight(wall) ? '; --ink: #fbeedd' : '');

const fills = [...TONES, ...Object.keys(THINGS)]
  .map((tone) => `.f-${tone} { fill: color-mix(in srgb, var(--${tone}), var(--night) var(--dim)); }`)
  .join('\n');

export const sceneStyles = css`
  .story {
    ${unsafeCSS(Object.entries(THINGS).map(([name, color]) => `--${name}: ${color};`).join(' '))}
    --night: #14153a;
    --dim: 0%;
    --pane: #c8dce3;
    --ink: #453528;
    --light: #ffefc5;
    --shade: #fff2d0;
    --paper: #fffaf0;
    --on-paper: #3a2a1f;
    background: color-mix(in srgb, var(--wall), var(--night) var(--dim));
  }

  /* Words stand out more in the light, and small ones have to. */
  .story:not(.room),
  .story.lit {
    --ink: #290f05;
  }

  @container style(--lf-appearance: dark) {
    .story,
    .story:not(.room) {
      --dim: 64%;
      --pane: #1b2450;
      --ink: #fbeedd;
      --light: #ffdf9a;
      --paper: #4a4766;
      --on-paper: #fbeedd;
    }

    .story.lit {
      --dim: 44%;
      --ink: #fff4e4;
      --paper: #6a6580;
    }

    /* Only a room is mostly drawing; the rest have small words to read. */
    .story.lit:not(.room) {
      --dim: 55%;
    }
  }

  .scene {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  ${unsafeCSS(fills)}

  .story,
  .scene :is(rect, path, circle, ellipse, polygon) {
    transition:
      fill 0.6s ease,
      background-color 0.6s ease;
  }

  .pane {
    fill: var(--pane);
  }

  /* ---- Light ---- */

  /* A flat disc of it, as far and as strong as the lamp is bright. */
  .glow.wall {
    --most: 0.36;
  }

  .glow.over {
    --most: 0.25;
  }

  .glow {
    fill: var(--light);
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    transform: scale(0.8);
    transition:
      opacity 0.6s ease,
      transform 0.6s ease,
      fill 0.6s ease;
  }

  .lit .glow {
    opacity: calc(var(--shine, 1) * var(--most));
    transform: scale(var(--reach, 1));
  }

  .lit .shade {
    fill: var(--shade);
  }

  /* ---- The fan, seen from the side: its blades swing past in a blur ---- */

  .blur {
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  .turning .blur {
    opacity: 0.3;
  }

  .blades {
    transform-box: fill-box;
    transform-origin: center;
  }

  .turning .blades {
    animation: swing var(--turn, 1.2s) ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes swing {
    from {
      transform: scaleX(1);
    }
    25%,
    to {
      opacity: 0;
      transform: scaleX(0.5);
    }
  }

  /* ---- Curtains, drawn across from each side ---- */

  .drape {
    transform-box: fill-box;
    transform-origin: 0 0;
    transform: scaleX(var(--shut, 0));
    transition: transform 1.2s ease;
  }

  .drape.right {
    transform-origin: 100% 0;
  }

  .seam {
    opacity: 0;
    transition: opacity 0.4s ease 0.8s;
  }

  .seam.shut {
    opacity: 1;
  }

  /* ---- The television: one picture, then another ---- */

  .screen {
    fill: #33272f;
  }

  .show {
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  .show.on {
    opacity: 1;
  }

  .tv-glow {
    fill: #d5e6ee;
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  .tv-glow.on {
    opacity: 0.32;
  }

  .show .evening {
    animation: evening 24s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes evening {
    0%,
    46% {
      opacity: 0;
    }
    50%,
    96% {
      opacity: 1;
    }
  }

  /* ---- What rises: notes, steam, and the sleeper's z ---- */

  .note,
  .wisp,
  .z {
    opacity: 0;
    animation: rise 4.5s linear infinite;
    animation-delay: calc(var(--i) * -1.5s);
    animation-play-state: var(--lf-play, running);
  }

  .note {
    stroke: var(--ink);
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
  }

  .wisp {
    stroke: #fff;
    stroke-width: 2.2;
    stroke-linecap: round;
    fill: none;
    animation-duration: 3.6s;
    animation-delay: calc(var(--i) * -1.2s);
  }

  .z {
    --rise: -30px;
    --drift: var(--off, -38px);
    fill: color-mix(in srgb, var(--soft), var(--ink) 18%);
    font: 700 14px var(--lf-font);
    animation-duration: 6s;
    animation-delay: calc(var(--i) * -2s);
  }

  @keyframes rise {
    0% {
      opacity: 0;
      transform: translate(0, 5px);
    }
    25%,
    55% {
      opacity: 0.95;
    }
    100% {
      opacity: 0;
      transform: translate(var(--drift, 0), var(--rise, -12px));
    }
  }

  /* ---- Lines that bend: a string of lights, a shower's pipe ---- */

  .wire,
  .pipe {
    fill: none;
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    stroke-width: 2;
  }

  .pipe {
    stroke-width: 2.5;
  }

  .lids {
    fill: none;
    stroke: #6b3a1c;
    stroke-width: 1.1;
    stroke-linecap: round;
  }

  /* ---- What opens and shuts: blinds, a garage, a door on its hinges, a lock ---- */

  .slats,
  .panels {
    transform-box: fill-box;
    transform: translateY(calc(var(--open, 0) * -100%));
    transition: transform 1.6s ease;
  }

  .panels {
    transform: translateY(calc(var(--open, 0) * -88%));
  }

  .leaf {
    transform-box: fill-box;
    transform-origin: 0 0;
    transform: scaleX(calc(1 - 0.68 * var(--open, 0)));
    transition: transform 0.9s ease;
  }

  .shackle {
    fill: none;
    stroke: color-mix(in srgb, var(--steel), var(--night) var(--dim));
    stroke-width: 6;
    transform: translateY(0);
    transition: transform 0.4s ease;
  }

  .shackle.open {
    transform: translateY(-9px);
  }

  /* ---- What moves with a reading: a needle, a level ---- */

  .needle {
    transform: rotate(var(--turned, 0deg));
    transition: transform 0.6s ease;
  }

  .hand {
    fill: none;
    stroke: var(--ink);
    stroke-linecap: round;
  }

  .arc {
    fill: none;
    stroke-width: 9;
    stroke-linecap: round;
    stroke: color-mix(in srgb, var(--soft), var(--night) var(--dim));
    transition: stroke-dasharray 0.6s ease;
  }

  .arc.now {
    stroke: var(--mode, var(--yellow));
  }

  .digits {
    fill: var(--ink);
    font-family: var(--lf-font);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    text-anchor: middle;
    stroke: none;
  }

  /* ---- A speaker's cone, a push button ---- */

  .cone {
    transform-box: fill-box;
    transform-origin: center;
  }

  .cone.going {
    animation: beat 0.6s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes beat {
    from {
      transform: scale(0.96);
    }
    to {
      transform: scale(1.07);
    }
  }

  .push {
    transition: transform 0.15s ease;
  }

  .push.down {
    transform: translateY(7px);
  }

  .blink {
    animation: blink 1.2s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes blink {
    to {
      opacity: 0.35;
    }
  }

  /* ---- Warmth off a radiator, or cold from the unit over it ---- */

  .wisp.warm {
    stroke: #c4552a;
  }

  .wisp.cool {
    --rise: 14px;
    stroke: #2f7fb5;
  }

  .there {
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  .there.on {
    opacity: 1;
  }

  /* ---- Water, and what floats in it ---- */

  .drop {
    opacity: 0;
    animation: drop 1.3s linear infinite;
    animation-delay: calc(var(--i) * -1.3s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes drop {
    0% {
      opacity: 0.9;
      transform: translateY(0);
    }
    100% {
      opacity: 0.25;
      transform: translateY(84px);
    }
  }

  .bob {
    animation: bob 3.2s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes bob {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(2px);
    }
  }

  /* ---- A flame, while its lamp's lit ---- */

  .flame {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: 50% 100%;
    transition: opacity 0.4s ease;
  }

  .lit :is(.flame, .bright) .f-yellow {
    fill: #f7c25f;
  }

  .lit .flame {
    opacity: 1;
    animation: flicker 2.4s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes flicker {
    0%,
    60% {
      transform: scale(1, 1);
    }
    30% {
      transform: scale(0.94, 1.05);
    }
    100% {
      transform: scale(1.04, 0.94);
    }
  }

  /* ---- The vacuum, over the floor and back ---- */

  .vacuum.cleaning,
  .vacuum.cleaning .way {
    animation: there var(--trip, 20s) ease-in-out infinite;
    animation-play-state: var(--lf-play, running);
  }

  .vacuum.stopped {
    transform: translateX(calc(var(--far) * 0.5));
  }

  .vacuum .way {
    transform-box: fill-box;
    transform-origin: center;
  }

  .vacuum.cleaning .way {
    animation-name: way;
    animation-timing-function: step-end;
  }

  @keyframes there {
    0%,
    100% {
      transform: translateX(0);
    }
    48%,
    50% {
      transform: translateX(var(--far));
    }
    98% {
      transform: translateX(0);
    }
  }

  @keyframes way {
    0%,
    100% {
      transform: scaleX(-1);
    }
    49% {
      transform: scaleX(1);
    }
    99% {
      transform: scaleX(-1);
    }
  }

  /* ---- Whoever's asleep, breathing ---- */

  .breath {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: breath 4s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes breath {
    from {
      transform: scaleY(1);
    }
    to {
      transform: scaleY(1.07);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .scene * {
      animation: none !important;
      transition: none !important;
    }

    .note,
    .wisp,
    .z {
      opacity: 0.8;
    }

    /* Spread out rather than on top of one another. */
    .z {
      transform: translate(calc(var(--i) / 3 * var(--drift)), calc(var(--i) * -11px));
    }

    .drop {
      opacity: 0.6;
      transform: translateY(calc(var(--i) * 70px));
    }
  }
`;
