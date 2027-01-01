import { LitElement, css, html, nothing, svg } from 'lit';
import { define } from '../define';
import type { Strip } from '../forecast';
import { OnScreen } from '../on-screen';
import { moonLit, scatter, type Moment, type Sky } from '../sky';
import { skyPicture } from './dots';

// The weather played on a display of dots, a few frames a second, as a
// dot-matrix sign would: everything in it is on a dot or isn't, and what
// strikes or bursts is red.

/** A dot that's off, half lit, lit, or red. */
type Level = 0 | 1 | 2 | 3;

/** How long a frame stays. */
const FRAME_MS = 110;

const CLOUD: Array<[x: number, y: number, r: number]> = [[-1.6, 0.35, 0.85], [-0.5, -0.3, 1.2], [0.85, -0.1, 1.05], [1.85, 0.5, 0.68]];
const BOLT = ['00110', '01100', '11110', '00110', '01100', '01000', '10000'];
const BATS = [['100000001', '110010011', '011111110', '000111000'], ['000000000', '001010100', '111111111', '100111001']];
const PUMPKIN = ['00000100000', '00111111100', '01111111110', '11221112211', '11222122211', '11111111111', '11212121211', '01122222110', '00111111100'];

/**
 * One frame of a sky, a level for each dot of `cols` by `rows`, from the top
 * left. `step` is how many frames in it is; the same step is the same picture.
 */
export function dotSky(sky: Sky, cols: number, rows: number, step: number): Uint8Array {
  const field = new Uint8Array(cols * rows);
  const at = (x: number, y: number): number => (x >= 0 && y >= 0 && x < cols && y < rows ? field[y * cols + x] : -1);
  const put = (x: number, y: number, level: Level, over = true): void => {
    const [cx, cy] = [Math.round(x), Math.round(y)];
    const was = at(cx, cy);
    if (was === 0 || (was > 0 && over)) field[cy * cols + cx] = level;
  };
  const sprite = (pixels: string[], x: number, y: number, levels: Record<string, Level>) =>
    pixels.forEach((row, dy) => [...row].forEach((c, dx) => c !== '0' && put(x + dx, y + dy, levels[c])));
  const { clear, sun, along, phase, cloud, rain, snow, hail, fog, wind, storm, season } = sky;
  const night = phase === 'night';
  // Under the lights, when they're up.
  const roof = season === 'christmas' ? 3 : 0;

  if (night && clear) {
    for (let i = 0; i < (cols * rows) / 34; i++) {
      put(scatter(i, 1) * (cols - 1), scatter(i, 2) * (rows - 2), scatter(i + Math.floor(step / 11 + scatter(i, 4) * 8), 3) > 0.62 ? 2 : 1);
    }
  }

  if (clear) {
    const r = Math.max(2.4, Math.min(rows * 0.23, cols * 0.15, 7));
    const turn = Math.PI * (1 - along);
    const margin = r + (sun ? 3.2 : 1.2);
    const cx = Math.round(margin + ((Math.cos(turn) + 1) / 2) * (cols - 1 - margin * 2));
    const low = Math.max(margin, rows - r - 2);
    const cy = Math.round(low - Math.sin(turn) * Math.max(0, low - margin - roof));
    const reach = Math.ceil(r);
    for (let y = -reach - 1; y <= reach + 1; y++) {
      for (let x = -reach - 1; x <= reach + 1; x++) {
        const far = Math.hypot(x, y);
        if (far > r + 0.25) {
          if (!sun && far < r + 1.4) put(cx + x, cy + y, 0);
        } else put(cx + x, cy + y, sun || moonLit(sky.moon, x / r, y / r, sky.south) ? 2 : 1);
      }
    }
    if (sun) {
      // Its rays take turns, long and short.
      for (let i = 0; i < 8; i++) {
        const [dx, dy] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
        const long = (i + Math.floor(step / 7)) % 2 ? 1.2 : 2.3;
        for (let d = 0; d < long; d++) put(cx + dx * (r + 2 + d), cy + dy * (r + 2 + d), 2);
      }
    }
  }

  // As low as the clouds go, which is where what falls comes from.
  let base = 0;
  if (cloud && !fog) {
    const some = cloud < 0.7;
    const k = Math.max(1.7, Math.min(rows * (some ? 0.155 : 0.115), 3.6)) * (0.85 + cloud * 0.25);
    const n = some ? (cols > 34 ? 2 : 1) : Math.max(2, Math.round(cols / (k * 3)) + 1);
    const strike = storm && step % 52 < 9;
    for (const near of [false, true]) {
      for (let i = 0; i < n; i++) {
        if (!some && (i % 2 === 0) === near) continue;
        if (some && !near) continue;
        const swing = Math.sin(step / (70 - wind * 50) + i * 2.1) * (1.6 + wind * 4);
        const cx = some ? cols * (n > 1 ? 0.3 + i * 0.42 : 0.56) + swing : ((i + 0.5) / n) * cols + swing;
        const cy = some ? rows * 0.62 : roof + k * 1.25 + (i % 2);
        for (let y = Math.floor(cy - k * 1.8); y <= cy + k * 1.1 + 1; y++) {
          for (let x = Math.floor(cx - k * 2.8); x <= cx + k * 2.9; x++) {
            const gap = Math.min(...CLOUD.map(([px, py, pr]) => Math.hypot(x - cx - px * k, y - cy - py * k) - pr * k));
            const under = y > cy + k * 1.1;
            if (gap <= 0 && !under) put(x, y, near || strike ? 2 : 1);
            // A dot's space around it, to tell it from what's behind.
            else if (gap < 1.3 && near) put(x, y, 0);
          }
        }
        if (!some) base = Math.max(base, Math.round(cy + k * 1.1));
      }
    }
  }
  const room = Math.max(1, rows - base);

  if (rain) {
    for (let i = 0; i < cols * (0.3 + rain * 0.95); i++) {
      const speed = 0.8 + scatter(i, 21) * 0.6 + rain * 0.4;
      const y = (scatter(i, 22) * (room + 4) + step * speed) % (room + 4);
      const long = rain > 0.6 ? 3 : 2;
      for (let d = 0; d < long; d++) {
        const down = Math.round(y) - d;
        if (down >= 0) put(scatter(i, 23) * (cols + rows * 0.5) - down * (0.15 + wind * 0.7), base + down, d ? 1 : 2, false);
      }
    }
  }
  if (snow) {
    const lies = (x: number) => 1 + Math.round(Math.sin(x / 4.3) * 0.5 + Math.sin(x / 9 + 1) * 0.5 + snow * 0.6);
    for (let x = 0; x < cols; x++) for (let d = 0; d < Math.min(rows * 0.2, lies(x)); d++) put(x, rows - 1 - d, 2);
    for (let i = 0; i < cols * (0.25 + snow * 0.65); i++) {
      const y = (scatter(i, 31) * room + step * (0.13 + scatter(i, 32) * 0.17)) % room;
      put((scatter(i, 33) * cols + Math.sin(step / 9 + i) * 0.9 + y * wind * 0.7) % cols, base + y, scatter(i, 34) > 0.4 ? 2 : 1, false);
    }
  }
  if (hail) {
    for (let i = 0; i < cols * (0.14 + hail * 0.3); i++) {
      const y = (scatter(i, 41) * (room + 5) + step * 1.2) % (room + 5);
      // It bounces once.
      put(scatter(i, 42) * cols - y * wind * 0.3, y < room ? base + y : rows - 1 - (y - room), 2, false);
    }
  }
  if (fog) {
    for (let y = 1; y < rows; y += 2) {
      const way = y % 4 === 1 ? 1 : -1;
      const long = 5 + Math.round(scatter(y, 51) * 9);
      for (let x = 0; x < cols; x++) {
        const along = (x + way * Math.floor(step * 0.22) + Math.floor(scatter(y, 52) * 40) + 4000) % (long + 3);
        if (along < long) put(x, y, y % 4 === 1 ? 2 : 1);
      }
    }
  }
  if (wind >= 0.55 && !rain && !snow) {
    const n = Math.max(2, Math.round(rows / 6));
    for (let i = 0; i < n; i++) {
      const long = 7 + Math.round(scatter(i, 61) * 6);
      const head = ((step * (0.7 + wind * 0.9) + scatter(i, 62) * (cols + 24)) % (cols + 24)) - 2;
      const y = Math.round(((i + 0.5) / n) * (rows - 4)) + 2;
      for (let d = 0; d < long; d++) put(head - d, y, d > long * 0.55 ? 1 : 2);
      // And curls at its end.
      for (const [dx, dy] of [[1, -1], [0, -2], [-1, -2]]) put(head + dx, y + dy, 2);
    }
  }
  if (storm) {
    const now = step % 52;
    if (now < 3 || (now > 4 && now < 9)) sprite(BOLT, Math.round(cols * (Math.floor(step / 52) % 2 ? 0.62 : 0.3)), base, { 1: 3 });
  }

  if (season === 'christmas') {
    for (let x = 0; x < cols; x++) {
      const y = Math.round(1.6 * Math.sin((Math.PI * (x % 11)) / 10));
      put(x, y, 1);
      if (x % 3 === 1) put(x, y + 1, (x + Math.floor(step / 8)) % 2 ? 3 : 2);
    }
  } else if (season === 'new-year') {
    for (let i = 0; i < Math.max(2, Math.round(cols / 15)); i++) {
      const since = step + i * 19;
      const now = since % 48;
      const go = i * 7 + Math.floor(since / 48);
      const [x, y] = [cols * (0.15 + scatter(go, 71) * 0.7), rows * (0.24 + scatter(go, 72) * 0.24)];
      if (now < 10) put(x, rows - 1 - ((rows - 1 - y) * now) / 10, 2);
      else if (now < 32) {
        const r = Math.min(rows * 0.34, (now - 9) * 0.55);
        for (let k = 0; k < 12; k++) {
          const [dx, dy] = [Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6)];
          put(x + dx * r, y + dy * r + Math.max(0, now - 24) * 0.2, now > 26 ? 1 : go % 2 ? 3 : 2);
          if (r > 2.4 && now < 24) put(x + dx * r * 0.55, y + dy * r * 0.55, go % 2 ? 2 : 3);
        }
      }
    }
  } else if (season === 'halloween') {
    for (let i = 0; i < Math.max(1, Math.round(cols / 18)); i++) {
      const x = Math.round((step * (0.34 + i * 0.08) + i * 17) % (cols + 12)) - 10;
      const y = Math.round(rows * (0.12 + i * 0.16) + Math.sin(step / 8 + i) * 1.3);
      for (let dy = -1; dy < 5; dy++) for (let dx = -1; dx < 10; dx++) put(x + dx, y + dy, 0);
      sprite(BATS[Math.floor(step / 3 + i) % 2], x, y, { 1: 2 });
    }
    if (rows >= 15 && cols >= 18) sprite(PUMPKIN, cols - 13, rows - 9, { 1: 2, 2: 3 });
  }
  return field;
}

/** The display itself: a sky on `cols` by `rows` dots, each with `cell` pixels. */
export class LuxFrameDotSky extends LitElement {
  static properties = {
    sky: { attribute: false },
    cols: { type: Number },
    rows: { type: Number },
    cell: { type: Number },
    dense: { type: Number },
  };

  declare sky?: Sky;
  declare cols: number;
  declare rows: number;
  declare cell: number;
  declare dense: number;

  private _timer?: number;
  private _step = 30;
  private _drawn = '';
  private _screen = new OnScreen(this, () => this._run());

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this._timer);
    this._timer = undefined;
  }

  protected updated(): void {
    this._drawn = '';
    this._draw();
    this._run();
  }

  /** Plays while it can be seen, unless it's to keep still. */
  private _run(): void {
    window.clearInterval(this._timer);
    this._timer = undefined;
    if (!this.isConnected || !this._screen.shown || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this._timer = window.setInterval(() => {
      if (document.hidden) return;
      this._step++;
      this._draw();
    }, FRAME_MS);
  }

  private _draw(): void {
    const { sky, cols, rows, cell, dense } = this;
    const canvas = this.renderRoot.querySelector('canvas');
    const pen = canvas?.getContext?.('2d');
    if (!sky || !pen || !cols || !rows) return;
    const style = getComputedStyle(this);
    const [fg, faint, red] = ['--fg', '--faint', '--red'].map((name) => style.getPropertyValue(name).trim());
    const field = dotSky(sky, cols, rows, this._step);
    // A cloud hangs still for a while, and so does this.
    const picture = `${fg}${field.join('')}`;
    if (picture === this._drawn) return;
    this._drawn = picture;
    const size = cell * dense;
    pen.clearRect(0, 0, cols * size, rows * size);
    ([[0, faint, 1], [1, fg, 0.4], [2, fg, 1], [3, red, 1]] as const).forEach(([level, color, alpha]) => {
      pen.globalAlpha = alpha;
      pen.fillStyle = color;
      pen.beginPath();
      field.forEach((on, i) => {
        if (on !== level) return;
        const [x, y] = [((i % cols) + 0.5) * size, (Math.floor(i / cols) + 0.5) * size];
        const r = size * (level ? 0.42 : 0.3);
        pen.moveTo(x + r, y);
        pen.arc(x, y, r, 0, Math.PI * 2);
      });
      pen.fill();
    });
  }

  protected render() {
    const { cols, rows, cell, dense } = this;
    if (!cols || !rows) return nothing;
    return html`<canvas width=${Math.round(cols * cell * dense)} height=${Math.round(rows * cell * dense)} style="width: ${cols * cell}px; height: ${rows * cell}px" aria-hidden="true"></canvas>`;
  }

  static styles = css`
    :host,
    canvas {
      display: block;
    }
  `;
}

define('luxframe-dot-sky', LuxFrameDotSky);

/** A sky as large as fits in this, its dots on the screen's own pixels. */
export function skyDisplay(sky: Sky, width: number, height: number, dense: number, place: string) {
  const cell = Math.max(5, Math.round(Math.min(8.5, Math.max(5.5, height / 24)) * dense) / dense);
  const [cols, rows] = [Math.floor(width / cell), Math.floor(height / cell)];
  return html`<luxframe-dot-sky style=${place} .sky=${sky} .cols=${cols} .rows=${rows} .cell=${cell} .dense=${dense}></luxframe-dot-sky>`;
}

const dot = (x: number, y: number): string => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`;

/** The hours as columns of dots, the warmer the higher, the one that's shown in red. */
export function hourColumns(
  { hours, marks, line, each }: Strip,
  at: number,
  width: number,
  high: number,
  dense: number,
  { dark, named }: { dark: (hour: Moment) => boolean; named: (i: number, hour: Moment) => string },
) {
  const [top, foot] = [20, 46];
  const share = each * width;
  const cell = Math.min(8, share / Math.max(1, Math.floor((share - 3) / 7)));
  const across = Math.max(1, Math.floor((share - 3) / cell));
  const most = Math.max(2, Math.floor((high - top - foot) / cell));
  const tall = (i: number) => 1 + Math.round(line[i][1] * (most - 1));
  const column = (i: number): string => {
    const left = (i + 0.5) * share - ((across - 1) * cell) / 2;
    let d = '';
    for (let x = 0; x < across; x++) for (let y = 0; y < tall(i); y++) d += dot(left + x * cell, high - foot - cell * (y + 0.5));
    return d;
  };
  const shown = hours[at];
  const mark = (i: number, hour: Moment, cls: string) => html`<div class="mark ${cls}" style="left: ${((i + 0.5) * share).toFixed(1)}px">
    <span class="warmth" style="bottom: ${foot + tall(i) * cell + 2}px">${hour.temperature === undefined ? '–' : Math.round(hour.temperature)}°</span>
    ${skyPicture(dark(hour) && /sunny|partly/.test(hour.condition) ? 'clear-night' : hour.condition, 14, dense)}<span class="hour">${named(i, hour)}</span>
  </div>`;
  const near = (i: number) => i !== at && Math.abs(i - at) * share < 44;
  return html`
    <svg class="columns" width=${width} height=${high} style="stroke-width: ${(cell * 0.84).toFixed(1)}px" aria-hidden="true">
      <path d=${hours.map((_, i) => (i === at ? '' : column(i))).join('')} />${svg`<path class="hot" d=${column(at)} />`}
    </svg>
    ${marks.map(({ i, hour }) => mark(i, hour, i === at || near(i) ? 'hidden' : ''))}${mark(at, shown, 'shown')}`;
}

export const dotSkyStyles = css`
  .nt luxframe-dot-sky {
    position: absolute;
  }

  .nt-air {
    flex: none;
  }

  .nt-weather {
    justify-content: flex-start;
    gap: 14px;
  }

  .nt-weather .nt-first {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
  }

  .nt-weather .nt-first > .figure {
    flex: none;
  }

  .nt-weather .nt-first.low-down {
    justify-content: flex-end;
  }

  .nt dl svg {
    display: none;
  }

  .nt dl > div {
    grid-template-columns: minmax(0, 1fr);
  }

  .nt dt {
    color: var(--dim);
  }

  .columns {
    position: absolute;
    inset: 0;
    fill: none;
    stroke: var(--fg);
    stroke-linecap: round;
  }

  .columns path:first-child {
    opacity: 0.34;
  }

  .columns .hot {
    stroke: var(--red);
  }

  .nt .mark .dots {
    color: var(--fg);
  }

  .nt .mark {
    gap: 7px;
  }

  .nt .mark.hidden,
  .nt .mark.hidden > * {
    opacity: 0;
  }

  .nt .mark .hour {
    padding: 0;
    color: var(--dim);
    line-height: 16px;
  }

  .nt .mark.shown .hour,
  .nt .mark.shown .warmth {
    color: var(--fg);
    font-weight: 600;
  }

  .nt .mark .hour {
    background: none;
  }

  .nt .hours.plate {
    box-sizing: border-box;
    border-radius: 18px;
    background: var(--plate);
  }

  .nt-weather ~ .nt-days {
    flex: 1;
    justify-content: space-evenly;
    min-width: 0;
    padding-left: var(--pad);
  }
`;
