import { LitElement, css, html, svg } from 'lit';
import { define } from '../define';
import { OnScreen } from '../on-screen';
import { DotCard, dotStyles } from '../nothing/card';
import { figure } from '../nothing/dots';
import { face } from '../nothing/gauges';
import { Story, storyStyles } from '../story/card';
import { analog, digital } from '../story/objects';
import { glass, tileBase } from '../theme';
import { formatDate, formatTime, onMinute } from '../time';
import type { HomeAssistant, TileSize } from '../types';

/** Re-renders at the top of every minute while on screen. */
class MinuteTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    size: { reflect: true },
  };

  declare hass?: HomeAssistant;
  declare size: TileSize;

  protected _story = new Story(this);
  protected _dots = new DotCard(this);
  private _off?: () => void;

  constructor() {
    super();
    this.size = 's';
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._off = onMinute(() => this.requestUpdate());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._off?.();
  }
}

const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

/**
 * An analog clock drawn straight on the background, with no glass behind it.
 * The second hand is a CSS animation, so it costs no script per second.
 */
export class LuxFrameAnalogClockTile extends MinuteTile {
  /** Off screen the second hand stops, and starts again at the right second. */
  private _screen = new OnScreen(this, () => this.requestUpdate());
  /**
   * How far round the minute the second hand began. Set once each time it
   * starts: the animation counts on from there, so changing it as the clock
   * redraws would push the hand ahead.
   */
  private _began?: number;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._began = undefined;
  }

  protected render() {
    const now = new Date();
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    const hours = (now.getHours() % 12) + minutes / 60;
    this._began = this._screen.shown ? (this._began ?? now.getSeconds() + now.getMilliseconds() / 1000) : undefined;

    if (this._story.on) {
      return this._story.tile({ wall: 'kids', ...analog(hours, minutes, this._began, this.size === 's') }, formatTime(this.hass, now));
    }

    if (this._dots.on) {
      return this._dots.tile(html`<div class="nt-face">${face(hours, minutes, this._began)}</div>`, formatTime(this.hass, now), undefined, 'deep still');
    }

    return html`
      <div class="tile" role="img" aria-label=${formatTime(this.hass, now)}>
        <svg viewBox="0 0 100 100">
          ${TICKS.map(
            (deg) => svg`<line x1="50" y1="6" x2="50" y2="15" transform="rotate(${deg} 50 50)"
              class="tick" />`,
          )}
          <line x1="50" y1="50" x2="50" y2="27" class="hour" transform="rotate(${hours * 30} 50 50)" />
          <line x1="50" y1="50" x2="50" y2="12" class="minute"
            transform="rotate(${minutes * 6} 50 50)" />
          <g class="second ${this._began === undefined ? '' : 'going'}" style="animation-delay: -${this._began ?? 0}s">
            <line x1="50" y1="58" x2="50" y2="10" />
          </g>
          <circle cx="50" cy="50" r="2.4" class="pin" />
        </svg>
      </div>
    `;
  }

  static styles = [
    tileBase,
    storyStyles,
    dotStyles,
    css`
      /*
       * One cell exactly the tile's size, so the face fits whichever side is
       * shorter: a row sized by the drawing would grow as tall as the tile is
       * wide, and a wide, short tile would clip the bottom of the face.
       */
      .tile {
        display: grid;
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
        padding: 6px;
      }

      .tile > svg {
        width: 100%;
        height: 100%;
        overflow: visible;
      }

      .tile line {
        stroke: currentColor;
        stroke-linecap: round;
      }

      .tile .tick {
        stroke-width: 2.6;
      }

      .hour {
        stroke-width: 4.5;
      }

      .minute {
        stroke-width: 3;
      }

      .nt-face {
        flex: 1;
        min-width: 0;
      }

      .nt-face svg {
        display: block;
        width: 100%;
        height: 100%;
      }

      .nt-face path {
        fill: none;
        stroke: var(--fg);
        stroke-width: 4.6;
        stroke-linecap: round;
      }

      .nt-face .minutes {
        stroke: var(--faint);
        stroke-width: 2;
      }

      .nt-face .hours {
        stroke-width: 3;
      }

      .nt-face .long {
        stroke-width: 3.4;
      }

      .nt-face .second path {
        stroke: var(--red);
      }

      .second {
        transform-origin: 50px 50px;
      }

      .second.going {
        animation: sweep 60s linear infinite;
      }

      .second line {
        stroke: var(--lf-accent);
        stroke-width: 1.2;
      }

      .pin {
        fill: var(--lf-accent);
      }

      @keyframes sweep {
        to {
          transform: rotate(360deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .second {
          display: none;
        }
      }
    `,
  ];
}

/** The time and date on glass. */
export class LuxFrameClockTile extends MinuteTile {
  protected render() {
    const now = new Date();
    const date =
      this.size === 's'
        ? formatDate(this.hass, now, { weekday: 'short', day: 'numeric' })
        : formatDate(this.hass, now);
    if (this._story.on) {
      const time = formatTime(this.hass, now);
      return this._story.tile({ wall: 'guest', ...digital(time), state: date }, `${time}, ${date}`);
    }
    if (this._dots.on) {
      const time = formatTime(this.hass, now);
      const { w, h, pad, dense, low, roomy } = this._dots.size;
      const across = w - pad * 2;
      const day = this._dots.name(date, low ? across * 0.4 : across, low ? 1 : 2);
      // One over the other, on a card higher than it's wide.
      const parts = roomy && w < h * 0.9 ? time.split(':') : [time];
      const high = low ? h - pad * 2 : h - pad * 2 - day.high - (roomy ? 28 : 16);
      return this._dots.tile(
        html`<div class="nt-main ${low ? 'low' : ''}"><div class="nt-time">${parts.map((part) => figure(part, low ? across * 0.55 : across, (high - 18 * (parts.length - 1)) / parts.length, dense, { marks: ':' }))}</div>${day.words}</div>`,
        `${time}, ${date}`,
        undefined,
        'deep still',
      );
    }
    return html`
      <div class="tile glass">
        <div class="time">${formatTime(this.hass, now)}</div>
        <div class="muted">${date}</div>
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    dotStyles,
    css`
      .tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 12px;
        text-align: center;
      }

      .nt-time {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .time {
        font-size: 38px;
        font-weight: 300;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
      }

      :host([size='m']) .time,
      :host([size='l']) .time {
        font-size: clamp(56px, 8vw, 110px);
        font-weight: 200;
      }

      .muted {
        font-size: 15px;
      }

      :host([size='m']) .muted,
      :host([size='l']) .muted {
        font-size: 20px;
      }
    `,
  ];
}

define('luxframe-analog-clock-tile', LuxFrameAnalogClockTile);
define('luxframe-clock-tile', LuxFrameClockTile);
