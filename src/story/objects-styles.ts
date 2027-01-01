import { css } from 'lit';

/** How the things in `objects.ts` and `outdoors.ts` look and move. */
export const objectStyles = css`
  /* ---- Figures and hands ---- */

  .digits.lights {
    fill: #ffdb80;
    font-weight: 500;
  }

  .digits.on-month {
    fill: #fff6ea;
  }

  .digits.on-day {
    fill: var(--on-paper);
  }

  .hand {
    stroke: var(--on-paper);
  }

  .hand.tick {
    opacity: 0.55;
  }

  .seconds path {
    fill: none;
    stroke: #cb623c;
    stroke-width: 1.8;
    stroke-linecap: round;
  }

  .seconds {
    animation: sweep 60s linear infinite;
  }

  @keyframes sweep {
    to {
      transform: rotate(360deg);
    }
  }

  .wedge {
    fill: none;
    stroke: color-mix(in srgb, #e58a5f, var(--night) var(--dim));
    transition: stroke-dasharray 0.6s ease;
  }

  .buzz,
  .tick-off {
    fill: none;
    stroke: var(--deep);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    animation: blink 1s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  .tick-off {
    stroke: #fff;
    stroke-width: 2;
    animation: none;
  }

  /* ---- The record player ---- */

  .vinyl {
    fill: #33272f;
  }

  .groove {
    fill: none;
    stroke: #54434d;
    stroke-width: 1;
  }

  .shine {
    fill: #fff;
    opacity: 0.16;
  }

  .record.playing {
    animation: sweep 3.6s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  .tonearm {
    fill: none;
    stroke: color-mix(in srgb, #8f8a8c, var(--night) var(--dim));
    stroke-width: 3.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* Off the record until it plays. */
  .arm {
    transform: rotate(-16deg);
    transition: transform 0.9s ease;
  }

  .arm.down {
    transform: rotate(8deg);
  }

  /* ---- The sky ---- */

  .star {
    fill: #fdf1cc;
    animation: twinkle 3.4s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * -0.9s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes twinkle {
    from {
      opacity: 0.9;
    }
    to {
      opacity: 0.35;
    }
  }

  .sun {
    fill: #fbd15b;
  }

  .moon {
    fill: #fdf1cc;
  }

  .halo {
    fill: #fff3c4;
    opacity: 0.45;
    transform-box: fill-box;
    transform-origin: center;
    animation: halo 5s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  .moon ~ .halo,
  .halo:has(+ .moon) {
    opacity: 0.12;
  }

  @keyframes halo {
    from {
      transform: scale(0.94);
    }
    to {
      transform: scale(1.06);
    }
  }

  .cloud {
    fill: #fffdf6;
    animation: drift var(--slow, 40s) ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  .cloud.grey {
    fill: #e2e6e8;
  }

  .cloud.storm {
    fill: #8d9ca6;
  }

  @keyframes drift {
    to {
      transform: translateX(var(--drift, 14px));
    }
  }

  .smoke circle {
    fill: #fffdf6;
    opacity: 0;
    animation: smoke 6s linear infinite;
    animation-delay: calc(var(--i) * -2s);
    animation-play-state: var(--lf-play, running);
  }

  @keyframes smoke {
    0% {
      opacity: 0;
      transform: translate(0, 4px);
    }
    20% {
      opacity: 0.7;
    }
    100% {
      opacity: 0;
      transform: translate(var(--puff, 12px), -26px);
    }
  }

  .lit-window {
    fill: #f7c468;
  }

  .rain .fall {
    fill: none;
    stroke: #4d83a8;
    stroke-width: 1.8;
    stroke-linecap: round;
    animation: fall 0.95s linear infinite;
    animation-delay: calc(var(--i) * -0.95s);
    animation-play-state: var(--lf-play, running);
  }

  .snow .fall {
    fill: #fff;
    animation: fall 6s linear infinite;
    animation-delay: calc(var(--i) * -6s);
    animation-play-state: var(--lf-play, running);
  }

  .rain .fall {
    --slant: -30px;
  }

  @keyframes fall {
    0% {
      opacity: 0;
      transform: translate(0, 0);
    }
    12%,
    88% {
      opacity: 0.9;
    }
    100% {
      opacity: 0;
      transform: translate(var(--slant, 8px), 112px);
    }
  }

  .bolt {
    fill: #fbd15b;
    animation: strike 6s steps(1) infinite;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes strike {
    0%,
    6%,
    12% {
      opacity: 1;
    }
    3%,
    9%,
    60% {
      opacity: 0.15;
    }
  }

  .fog {
    fill: #fff;
    opacity: 0.62;
    animation: drift 14s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * -4s);
    animation-play-state: var(--lf-play, running);
  }

  .wind path {
    fill: none;
    stroke: #fff;
    stroke-width: 3;
    stroke-linecap: round;
    animation: drift 3.6s ease-in-out infinite alternate;
    animation-play-state: var(--lf-play, running);
  }

  .way-over {
    fill: none;
    stroke: #fff;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-dasharray: 1 6;
    opacity: 0.75;
  }

  /* By night, what's out of doors is dark already. */
  .story.sky {
    --dim: 0%;
  }

  @container style(--lf-appearance: dark) {
    .story.sky:not(.night) {
      --dim: 22%;
      --ink: #290f05;
    }

    .story.sky.night {
      --dim: 18%;
    }
  }

  /* ---- Power ---- */

  .cable {
    fill: none;
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    stroke-width: 2.4;
  }

  .current {
    fill: none;
    stroke: #fbd15b;
    stroke-width: 4;
    stroke-linecap: round;
    stroke-dasharray: 0.01 10;
    animation: current 1.1s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  .current.back {
    animation-direction: reverse;
  }

  @keyframes current {
    to {
      stroke-dashoffset: -10;
    }
  }

  .grid {
    fill: none;
    stroke: color-mix(in srgb, #a9c7d6, var(--night) var(--dim));
    stroke-width: 1.2;
  }

  .pylon {
    fill: none;
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    stroke-width: 2.6;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  @media (prefers-reduced-motion: reduce) {
    .seconds {
      display: none;
    }

    .fall {
      opacity: 0.8;
      transform: translate(calc(var(--i) * -30px), calc(var(--i) * 100px));
    }

    .smoke circle {
      opacity: 0.6;
      transform: translate(calc(var(--i) * 4px), calc(var(--i) * -9px));
    }
  }
`;
