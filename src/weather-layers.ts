import { LitElement, css, html, nothing, svg } from 'lit';
import { define } from './define';
import { moonPath, scatter, type Sky } from './sky';

// The weather moving over a pane of glass, or in Home Assistant's theme over a
// sky of its own. Everything is a few layers that only ever slide, turn or
// fade, which a tablet does without redrawing any of them.

/** A field of drops or flakes `w` by `h`, and the same again under it, so that it can slide by one of them for ever. */
function field(w: number, h: number, n: number, salt: number, each: (x: string, y: string, i: number) => string): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = [scatter(i, salt) * w, scatter(i, salt + 1) * h];
    d += each(x.toFixed(1), y.toFixed(1), i) + each(x.toFixed(1), (y + h).toFixed(1), i);
  }
  return d;
}

/** A drop, hailstone or flake, as a dot of a line with round ends. */
const dot = (x: string, y: string) => `M${x} ${y}h.01`;

/** One depth of what's falling: how many to ten thousand square pixels, how large, and how many pixels it goes in a second. */
interface Depth {
  cls: string;
  many: number;
  size: number;
  speed: number;
  long?: number;
}
const RAIN: Depth[] = [
  { cls: 'far', many: 13, size: 1, long: 13, speed: 420 },
  { cls: 'mid', many: 7, size: 1.4, long: 22, speed: 600 },
  { cls: 'near', many: 2, size: 2, long: 36, speed: 860 },
];
const SNOW: Depth[] = [
  { cls: 'far', many: 20, size: 2.6, speed: 20 },
  { cls: 'mid', many: 11, size: 4.2, speed: 32 },
  { cls: 'near', many: 3.4, size: 7, speed: 50 },
];
const HAIL: Depth[] = [
  { cls: 'far', many: 3, size: 2.6, speed: 460 },
  { cls: 'near', many: 2, size: 4.4, speed: 700 },
];

function falling(what: 'rain' | 'snow' | 'hail', much: number, w: number, h: number, lean: number) {
  // Larger than the card, as it's turned to fall at a slant.
  const [wide, high] = [Math.round(w + h * 0.7), Math.round(h * 1.3)];
  return html`<div class="falls ${what}" style="--lean: ${lean.toFixed(1)}deg; width: ${wide}px; height: ${high}px; margin: ${-high / 2}px 0 0 ${-wide / 2}px">
    ${{ rain: RAIN, snow: SNOW, hail: HAIL }[what].map(({ cls, many, size, speed, long }, i) => {
      const n = Math.min(240, Math.max(3, Math.round((wide * high * many * much) / 10_000)));
      const d = field(wide, high, n, i * 5 + 1, long ? (x, y) => `M${x} ${y}v${long}` : dot);
      return html`<div class="fall ${cls}" style="--time: ${(high / speed).toFixed(2)}s; --i: ${i}"><svg width=${wide} height=${high * 2} style="stroke-width: ${size}px"><path d=${d} /></svg></div>`;
    })}
  </div>`;
}

/** Drops that have landed on the glass: most stay where they are, and now and then one runs down it. */
function beads(much: number, w: number, h: number) {
  const still = Math.round(((w * h) / 2600) * (0.4 + much * 0.6));
  const running = Math.min(9, Math.round((w / 70) * (0.3 + much)));
  return html`
    <svg class="beads" width=${w} height=${h}>${Array.from({ length: Math.min(90, still) }, (_, i) => {
      const r = 0.9 + scatter(i, 23) ** 3 * 2.6;
      return svg`<circle cx=${(scatter(i, 21) * w).toFixed(1)} cy=${(scatter(i, 22) * h).toFixed(1)} r=${r.toFixed(1)} />`;
    })}</svg>
    ${Array.from({ length: running }, (_, i) => html`<i class="bead" style="left: ${(scatter(i, 31) * 100).toFixed(1)}%; --down: ${h + 30}px; --i: ${scatter(i, 32).toFixed(2)}; --time: ${(7 + scatter(i, 33) * 9).toFixed(1)}s"></i>`)}`;
}

/** A cloud of round ones, lit from over it. */
const PUFFS: Array<[cx: number, cy: number, r: number]> = [[34, 62, 26], [66, 44, 34], [104, 50, 30], [134, 64, 24], [84, 66, 30]];
const cloud = (x: number, y: number, size: number, i: number, cls: string, windy: number) => html`<div
  class="cloud ${cls}" style="left: ${x.toFixed(0)}px; top: ${y.toFixed(0)}px; width: ${size.toFixed(0)}px; --drift: ${((i % 2 ? 1 : -1) * (16 + windy * 46)).toFixed(0)}px; --time: ${(46 - windy * 30 + i * 5).toFixed(0)}s"
  ><svg viewBox="0 0 168 96">${PUFFS.map(([cx, cy, r]) => svg`<circle cx=${cx} cy=${cy} r=${r} />`)}<rect x="22" y="62" width="126" height="26" rx="13" /></svg></div>`;

/** As many clouds as it's clouded, the far ones first. */
function clouds({ cloud: much, storm, rain, wind }: Sky, w: number, h: number, from: number) {
  const n = Math.max(2, Math.round((w / 210 + 1.6) * (0.4 + much)));
  const size = Math.min(w * 0.62, h * 0.95, 260) * (0.66 + much * 0.4);
  // Right of the words while there's sky to see there, and all over when there isn't.
  const start = much < 0.7 ? from * 0.9 : from * 0.25;
  const all = Array.from({ length: n }, (_, i) => {
    const k = size * (i % 2 ? 0.78 : 1) * (0.9 + scatter(i, 41) * 0.25);
    return cloud(start + ((i + 0.5) / n) * (w - start) - k * 0.5, h * (much < 0.7 ? 0.2 : 0) + scatter(i, 42) * h * 0.1 - k * 0.12, k, i, `${i % 2 ? 'far' : ''} ${storm || rain > 0.6 ? 'dark' : ''}`, wind);
  });
  return html`<div class="clouds" style="--from: ${from.toFixed(0)}px">${[...all.filter((_, i) => i % 2), ...all.filter((_, i) => !(i % 2))]}</div>`;
}

/** The sun or the moon on its way over the sky, right of the words. */
function up(sky: Sky, h: number, from: number, to: number, down: number) {
  const r = Math.max(15, Math.min(40, Math.min((to - from) * 0.24, h * 0.15)));
  const turn = Math.PI * (1 - sky.along);
  const left = from + r * 1.5;
  const x = left + ((Math.cos(turn) + 1) / 2) * Math.max(0, to - left - r * 1.7);
  const [high, low] = [r * 1.9, down - r * 1.5];
  const y = low - Math.sin(turn) * Math.max(0, low - high);
  const place = `left: ${x.toFixed(0)}px; top: ${y.toFixed(0)}px; --r: ${r.toFixed(0)}px`;
  return sky.sun
    ? html`<div class="up sun" style=${place}><i class="shine"></i><i class="rays"></i><i class="disc"></i></div>`
    : html`<div class="up moon" style=${place}><i class="shine"></i><svg viewBox="-22 -22 44 44"><circle class="unlit" r="20" /><path d=${moonPath(sky.moon, 20, sky.south)} /></svg></div>`;
}

const stars = (w: number, h: number) => [0, 1, 2].map(
  (k) => html`<svg class="stars" style="--i: ${k}" width=${w} height=${h}><path d=${Array.from({ length: Math.min(40, Math.round((w * h) / 7000)) }, (_, i) =>
    dot((scatter(i, 51 + k * 2) * w).toFixed(1), (scatter(i, 52 + k * 2) ** 1.4 * h * 0.9).toFixed(1))).join('')} style="stroke-width: ${1.4 + k * 0.6}px" /></svg>`,
);

const GUSTS = ['M0 20H120a14 14 0 1 0-14-14', 'M0 10H150', 'M0 8H96a12 12 0 1 1-12 12'];
const gusts = (w: number, h: number, much: number) =>
  Array.from({ length: Math.round(2 + much * 3) }, (_, i) => html`<svg class="gust" viewBox="-4 -12 160 48" style="top: ${(12 + ((i * 29) % 62)).toFixed(0)}%; --across: ${w}px; --time: ${(5.4 - much * 2.4 + scatter(i, 61) * 1.6).toFixed(1)}s; --i: ${scatter(i, 62).toFixed(2)}; width: ${Math.min(170, h * 0.5).toFixed(0)}px"><path d=${GUSTS[i % 3]} /></svg>`);

// ---- The time of the year -----------------------------------------------------------------------------------

const BULBS = ['#ff5f56', '#ffd25e', '#5fd38a', '#5ab4ff', '#ff8ad4'];
/** A string of lights along the top. */
function bulbs(w: number) {
  const n = Math.max(2, Math.round(w / 150));
  const each = w / n;
  const sag = 10;
  const wire = `M0 0${Array.from({ length: n }, (_, i) => `Q${(i + 0.5) * each} ${sag * 2} ${(i + 1) * each} 0`).join('')}`;
  const many = Math.round(each / 27);
  return html`<svg class="strung" width=${w} height="40"><path d=${wire} />${Array.from({ length: n * many }, (_, i) => {
    const at = (i + 0.5) / many;
    const t = at % 1;
    const [x, y] = [at * each, sag * 4 * t * (1 - t)];
    return svg`<g class="bulb" style="--i: ${i % 5}; --glow: ${BULBS[i % 5]}"><circle cx=${x.toFixed(1)} cy=${(y + 7).toFixed(1)} r="9" opacity=".28" /><ellipse cx=${x.toFixed(1)} cy=${(y + 7).toFixed(1)} rx="3.4" ry="4.8" /></g>`;
  })}</svg>`;
}

/** Rockets that burst one after the other. */
const fireworks = (w: number, h: number, from: number) =>
  Array.from({ length: Math.min(6, Math.max(3, Math.round(w / 200))) }, (_, i) => html`<svg class="burst" viewBox="-50 -50 100 100"
    style="left: ${(from * 0.6 + scatter(i, 71) * (w - from * 0.6)).toFixed(0)}px; top: ${(h * 0.12 + scatter(i, 72) * h * 0.34).toFixed(0)}px; --size: ${Math.min(150, h * (0.42 + scatter(i, 73) * 0.3)).toFixed(0)}px; --glow: ${BULBS[(i * 2) % 5]}; --i: ${(i / 5).toFixed(2)}"
    ><path d=${Array.from({ length: 14 }, (_, k) => {
      const [x, y] = [Math.cos((k * Math.PI) / 7), Math.sin((k * Math.PI) / 7)];
      return `M${(x * 16).toFixed(1)} ${(y * 16).toFixed(1)}L${(x * (k % 2 ? 36 : 46)).toFixed(1)} ${(y * (k % 2 ? 36 : 46)).toFixed(1)}`;
    }).join('')} /></svg>`);

const BAT = 'M0 3C-3-1-6 0-8-2c-1 3-4 1-7 5-4-4-6-9-5-13C-14-9-9-12-4-6l1-3 3 2 3-2 1 3C9-12 14-9 20-10c1 4-1 9-5 13-3-4-6-2-7-5-2 2-5 1-8 5z';
const bats = (w: number, h: number) =>
  [0, 1, 2].map((i) => html`<svg class="bat" viewBox="-22 -14 44 24" style="top: ${(h * (0.1 + i * 0.1)).toFixed(0)}px; width: ${34 - i * 8}px; --across: ${w + 60}px; --time: ${14 + i * 5}s; --i: ${(i * 0.37).toFixed(2)}"><path d=${BAT} /></svg>`);

// ---- All of it ------------------------------------------------------------------------------------------------

/** How a sky is lit, as a class: by its phase, or by what's in the way. */
export const lightOf = ({ phase, storm, rain, snow, hail, fog, cloud: much }: Sky): string => {
  if (phase === 'night') return 'night';
  if (storm || rain > 0.7) return 'stormy';
  if (snow || hail) return 'snowy';
  if (rain || fog || much >= 0.7) return 'grey';
  return phase;
};

/**
 * The weather over a card, `wide` by `high` pixels, whose words end `from`
 * its left. An element of its own, so that its layers are only made again
 * when the sky's another, not each time something in the house changes.
 */
export class LuxFrameGlassWeather extends LitElement {
  static properties = {
    sky: { attribute: false, hasChanged: (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b) },
    wide: { type: Number },
    high: { type: Number },
    from: { type: Number },
    to: { type: Number },
    down: { type: Number },
    solid: { type: Boolean, reflect: true },
  };

  declare sky?: Sky;
  declare wide: number;
  declare high: number;
  declare from: number;
  /** As far over and down as the sun goes, where there's something else past that. */
  declare to: number;
  declare down: number;
  /** A sky of its own, rather than a little of its color over what's behind it. */
  declare solid: boolean;

  protected render() {
    const { sky, wide: w, high: h, from } = this;
    if (!sky || !w || !h) return nothing;
    const { clear, phase, rain, snow, hail, fog, wind, storm, season } = sky;
    const lean = Math.min(26, wind * 34);
    const wet = Math.max(rain, hail * 0.5);
    return html`<div class="weather ${lightOf(sky)}" aria-hidden="true">
      ${phase === 'night' && clear ? stars(w, h) : nothing}
      ${clear ? up(sky, h, from, this.to || w, this.down || h * 0.8) : nothing}
      ${season === 'new-year' ? fireworks(w, h, from) : nothing}
      ${sky.cloud && !fog ? clouds(sky, w, h, from) : nothing}
      ${storm ? html`<svg class="bolt" viewBox="0 0 40 80" style="left: ${(from + (w - from) * 0.42).toFixed(0)}px; height: ${Math.min(150, h * 0.5).toFixed(0)}px"><path d="M24 0L6 42h13L10 80l26-48H22L32 0z" /></svg><div class="flash"></div>` : nothing}
      ${rain ? falling('rain', rain, w, h, lean) : nothing}
      ${hail ? falling('hail', hail, w, h, lean) : nothing}
      ${snow ? falling('snow', snow, w, h, lean * 0.5) : nothing}
      ${wind >= 0.55 && !rain && !snow ? gusts(w, h, wind) : nothing}
      ${fog ? [0, 1, 2, 3].map((i) => html`<i class="fog" style="--i: ${i}"></i>`) : nothing}
      ${wet ? beads(wet, w, h) : nothing}
      ${snow ? html`<svg class="lying" viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 20V11Q40 3 90 9T190 7 290 10 400 6V20z" /></svg>` : nothing}
      ${season === 'christmas' ? bulbs(w) : season === 'halloween' ? bats(w, h) : nothing}
    </div>`;
  }

  static styles = css`
    :host {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
    }

    .weather {
      position: absolute;
      inset: 0;
      overflow: hidden;
      border-radius: inherit;
      pointer-events: none;
      --white: 255 255 255;
      --tint-top: 120 185 255;
      --tint-foot: 160 210 255;
      --much: 0.26;
      background: linear-gradient(rgb(var(--tint-top) / var(--much)), rgb(var(--tint-foot) / calc(var(--much) * 0.3)));
    }

    .weather.dawn {
      --tint-top: 120 110 190;
      --tint-foot: 255 168 120;
      background: linear-gradient(rgb(var(--tint-top) / 26%), rgb(var(--tint-foot) / 34%));
    }

    .weather.dusk {
      --tint-top: 84 62 150;
      --tint-foot: 255 120 84;
      background: linear-gradient(rgb(var(--tint-top) / 36%), rgb(var(--tint-foot) / 32%));
    }

    .weather.night {
      --tint-top: 14 18 62;
      --tint-foot: 32 40 96;
      --much: 0.5;
    }

    .weather.grey {
      --tint-top: 96 112 132;
      --tint-foot: 120 134 150;
      --much: 0.34;
    }

    .weather.stormy {
      --tint-top: 34 42 58;
      --tint-foot: 66 78 98;
      --much: 0.52;
    }

    .weather.snowy {
      --tint-top: 120 146 176;
      --tint-foot: 170 190 212;
      --much: 0.34;
    }

    /* Home Assistant's cards are plain, so it has a sky of its own, dark enough for white. */
    :host([solid]) .weather {
      --sky-top: #2a66ab;
      --sky-foot: #4583bf;
      background: linear-gradient(var(--sky-top), var(--sky-foot));
    }

    :host([solid]) .dawn {
      --sky-top: #4b4c8c;
      --sky-foot: #b0655c;
    }

    :host([solid]) .dusk {
      --sky-top: #3a3374;
      --sky-foot: #b2564b;
    }

    :host([solid]) .night {
      --sky-top: #0f1735;
      --sky-foot: #28346a;
    }

    :host([solid]) .grey {
      --sky-top: #495768;
      --sky-foot: #64748a;
    }

    :host([solid]) .stormy {
      --sky-top: #28313e;
      --sky-foot: #46525f;
    }

    :host([solid]) .snowy {
      --sky-top: #4c6480;
      --sky-foot: #6a829c;
    }

    .weather :is(i, svg, .cloud, .up, .falls, .fall, .flash) {
      position: absolute;
    }

    .weather svg {
      display: block;
      overflow: visible;
      fill: none;
      stroke-linecap: round;
    }

    .weather :is(.fall, .falls.snow, .bead, .cloud, .rays, .shine, .stars, .gust, .fog, .bolt, .flash, .bulb, .burst, .bat, .bat path) {
      animation-play-state: var(--lf-play, running);
    }

    /* ---- The sun and the moon ---- */

    .up {
      transition:
        left 0.5s var(--lf-ease),
        top 0.5s var(--lf-ease);
    }

    .up > * {
      left: calc(var(--k, 1) * var(--r) * -1);
      top: calc(var(--k, 1) * var(--r) * -1);
      width: calc(var(--k, 1) * var(--r) * 2);
      height: calc(var(--k, 1) * var(--r) * 2);
      border-radius: 50%;
    }

    .up .shine {
      --k: 4.4;
      background: radial-gradient(closest-side, rgb(255 226 140 / 62%), rgb(255 214 120 / 20%) 42%, transparent);
      animation: breathe 6s ease-in-out infinite alternate;
    }

    .up .disc {
      background: radial-gradient(circle at 38% 34%, #fff6d0, #ffd75a 58%, #ffc233);
    }

    :is(.dawn, .dusk) .up .disc {
      background: radial-gradient(circle at 38% 34%, #ffe9c0, #ffae5c 58%, #ff8a4a);
    }

    :is(.dawn, .dusk) .up .shine {
      background: radial-gradient(closest-side, rgb(255 176 110 / 66%), rgb(255 140 90 / 20%) 42%, transparent);
    }

    .up .rays {
      --k: 2.5;
      background: repeating-conic-gradient(rgb(255 240 190 / 60%) 0 5deg, transparent 9deg 26deg, rgb(255 240 190 / 60%) 30deg);
      -webkit-mask: radial-gradient(closest-side, transparent 46%, #000 48%, transparent 92%);
      mask: radial-gradient(closest-side, transparent 46%, #000 48%, transparent 92%);
      animation: turn 90s linear infinite;
    }

    .up.moon .shine {
      --k: 3.4;
      background: radial-gradient(closest-side, rgb(214 226 255 / 40%), rgb(200 214 255 / 12%) 46%, transparent);
    }

    .up.moon path {
      fill: #f6f1dc;
    }

    .up.moon .unlit {
      fill: rgb(var(--white) / 10%);
    }

    @keyframes breathe {
      from {
        transform: scale(0.9);
      }
      to {
        transform: scale(1.06);
      }
    }

    @keyframes turn {
      to {
        transform: rotate(1turn);
      }
    }

    .stars path {
      stroke: #fff;
    }

    .stars {
      animation: twinkle 5s ease-in-out infinite alternate;
      animation-delay: calc(var(--i) * -2.3s);
    }

    @keyframes twinkle {
      from {
        opacity: 0.25;
      }
      to {
        opacity: 0.95;
      }
    }

    /* ---- Clouds ---- */

    /* All of them see-through together, so that two in one place aren't brighter; and less so behind the words. */
    .clouds {
      position: absolute;
      inset: 0;
      opacity: 0.58;
      -webkit-mask: linear-gradient(90deg, rgb(0 0 0 / 34%) calc(var(--from) * 0.6), #000 calc(var(--from) * 1.5));
      mask: linear-gradient(90deg, rgb(0 0 0 / 34%) calc(var(--from) * 0.6), #000 calc(var(--from) * 1.5));
    }

    .cloud {
      filter: blur(4px);
      -webkit-mask: linear-gradient(#000 34%, transparent 94%);
      mask: linear-gradient(#000 34%, transparent 94%);
      animation: float var(--time) ease-in-out infinite alternate;
    }

    .weather .cloud svg {
      position: static;
      width: 100%;
      fill: rgb(var(--white));
    }

    .cloud.far svg {
      fill: #c9d3df;
    }

    .cloud.dark svg {
      fill: #b4bfce;
    }

    .cloud.dark.far svg {
      fill: #8b98ab;
    }

    .night .cloud svg {
      fill: #a9b6d6;
    }

    .night .cloud:is(.far, .dark) svg {
      fill: #7784a6;
    }

    @keyframes float {
      from {
        transform: translateX(calc(var(--drift) * -1));
      }
      to {
        transform: translateX(var(--drift));
      }
    }

    /* ---- What falls ---- */

    .falls {
      left: 50%;
      top: 50%;
      transform: rotate(var(--lean));
    }

    .fall {
      inset: 0;
      animation: fall var(--time) linear infinite;
    }

    .fall svg {
      left: 0;
      bottom: 0;
      stroke: rgb(var(--white));
    }

    .rain .far {
      opacity: 0.3;
    }

    .rain .mid {
      opacity: 0.38;
    }

    .rain .near {
      opacity: 0.44;
    }

    .snow .far {
      opacity: 0.62;
    }

    .snow .mid {
      opacity: 0.9;
    }

    .snow .near {
      opacity: 0.6;
      filter: blur(1px);
    }

    .hail .fall {
      opacity: 0.85;
    }

    .falls.snow {
      animation: sway 7s ease-in-out infinite alternate;
    }

    @keyframes fall {
      from {
        transform: none;
      }
      to {
        transform: translateY(100%);
      }
    }

    @keyframes sway {
      from {
        transform: rotate(var(--lean)) translateX(-14px);
      }
      to {
        transform: rotate(var(--lean)) translateX(14px);
      }
    }

    /* Drops on the glass itself. */
    .beads circle {
      fill: rgb(var(--white) / 26%);
      stroke: rgb(var(--white) / 34%);
      stroke-width: 0.5;
    }

    .bead {
      top: -26px;
      width: 6px;
      height: 8px;
      border-radius: 50% 50% 48% 48%;
      background: radial-gradient(circle at 36% 30%, rgb(var(--white) / 95%), rgb(var(--white) / 38%) 55%, rgb(var(--white) / 60%));
      opacity: 0;
      animation: run var(--time) linear infinite;
      animation-delay: calc(var(--i) * var(--time) * -1);
    }

    /* What it leaves behind it. */
    .bead::before {
      content: '';
      position: absolute;
      left: 2px;
      bottom: 5px;
      width: 2px;
      height: 46px;
      border-radius: 2px;
      background: linear-gradient(transparent, rgb(var(--white) / 40%));
    }

    @keyframes run {
      0% {
        opacity: 0;
        transform: translateY(0);
      }
      4%,
      34% {
        opacity: 0.9;
        transform: translateY(calc(var(--down) * 0.22));
      }
      42%,
      58% {
        transform: translateY(calc(var(--down) * 0.44));
      }
      78% {
        opacity: 0.9;
      }
      84%,
      100% {
        opacity: 0;
        transform: translateY(var(--down));
      }
    }

    .lying {
      left: 0;
      bottom: 0;
      width: 100%;
      height: 12px;
      fill: rgb(var(--white) / 72%) !important;
    }

    /* ---- Fog, wind and lightning ---- */

    .fog {
      left: -30%;
      top: calc(6% + var(--i) * 23%);
      width: 160%;
      height: 34%;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(var(--white) / 44%), transparent);
      animation: float 24s ease-in-out infinite alternate;
      animation-delay: calc(var(--i) * -9s);
      --drift: 9%;
    }

    .fog:nth-of-type(even) {
      animation-direction: alternate-reverse;
    }

    .gust {
      left: -180px;
      stroke: rgb(var(--white) / 62%);
      stroke-width: 3px;
      animation: gust var(--time) cubic-bezier(0.4, 0.1, 0.7, 0.9) infinite;
      animation-delay: calc(var(--i) * var(--time) * -1);
    }

    @keyframes gust {
      0% {
        opacity: 0;
        transform: none;
      }
      30%,
      60% {
        opacity: 1;
      }
      100% {
        opacity: 0;
        transform: translateX(calc(var(--across) + 180px));
      }
    }

    .bolt {
      top: 16%;
      fill: #ffe07a !important;
      opacity: 0;
      animation: strike 7s linear infinite;
    }

    .flash {
      inset: 0;
      background: rgb(232 240 255);
      opacity: 0;
      animation: flash 7s linear infinite;
    }

    @keyframes strike {
      0%,
      1.5%,
      2.6%,
      52%,
      53.2%,
      56%,
      100% {
        opacity: 0;
      }
      0.6%,
      3.4%,
      5%,
      52.6% {
        opacity: 1;
      }
      7% {
        opacity: 0;
      }
    }

    @keyframes flash {
      0%,
      1.8%,
      2.4%,
      6%,
      52%,
      54%,
      100% {
        opacity: 0;
      }
      0.6%,
      3%,
      52.6% {
        opacity: 0.34;
      }
    }

    /* ---- The time of the year ---- */

    .strung {
      left: 0;
      top: 0;
    }

    .strung > path {
      stroke: rgb(0 0 0 / 46%);
      stroke-width: 1.5px;
    }

    .bulb {
      fill: var(--glow);
      animation: glimmer 2.4s ease-in-out infinite alternate;
      animation-delay: calc(var(--i) * -0.9s);
    }

    @keyframes glimmer {
      from {
        opacity: 0.38;
      }
      to {
        opacity: 1;
      }
    }

    .burst {
      width: var(--size);
      height: var(--size);
      margin: calc(var(--size) / -2);
      stroke: var(--glow);
      stroke-width: 3px;
      opacity: 0;
      animation: burst 3.6s cubic-bezier(0.1, 0.7, 0.3, 1) infinite;
      animation-delay: calc(var(--i) * -3.6s);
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
        opacity: 0.9;
        transform: scale(1);
      }
      80%,
      100% {
        opacity: 0;
        transform: scale(1.08) translateY(7px);
      }
    }

    .bat {
      left: -50px;
      fill: rgb(238 230 255 / 62%) !important;
      animation: flit var(--time) linear infinite;
      animation-delay: calc(var(--i) * var(--time) * -1);
    }

    .bat path {
      animation: flap 0.34s ease-in-out infinite alternate;
    }

    @keyframes flit {
      25% {
        transform: translate(calc(var(--across) * 0.25), 16px);
      }
      50% {
        transform: translate(calc(var(--across) * 0.5), -6px);
      }
      75% {
        transform: translate(calc(var(--across) * 0.75), 14px);
      }
      100% {
        transform: translate(var(--across), 0);
      }
    }

    @keyframes flap {
      to {
        transform: scaleY(0.5);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .weather *,
      .weather .bead {
        animation: none !important;
      }

      .up {
        transition: none;
      }

      .burst,
      .bead,
      .bolt {
        opacity: 0.8;
      }

      .bead {
        transform: translateY(calc(var(--down) * var(--i)));
      }

      .burst:nth-of-type(n) {
        transform: none;
      }

      .bat {
        left: calc(20% + var(--i) * 60%);
      }
    }
  `;
}

define('luxframe-glass-weather', LuxFrameGlassWeather);
