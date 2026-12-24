import { LitElement, css, html, nothing, svg } from 'lit';
import { define } from './define';
import { t } from './i18n';
import { cssUrl } from './theme';

// What's playing, as a cassette: the artwork is its label, the title is
// written on the strip across the top, and the reels turn while it plays,
// the tape winding from one to the other as the song goes on.

/** A reel's hub: a ring with teeth that grip the spindle. */
const HUB = svg`<svg class="hub" viewBox="-50 -50 100 100" aria-hidden="true">
  <circle r="47" class="ring" />
  <circle r="29" class="hole" />
  ${[0, 60, 120, 180, 240, 300].map((deg) => svg`<rect x="-5" y="-31" width="10" height="11" rx="2" class="tooth" transform="rotate(${deg})" />`)}
  <circle r="47" class="rim" />
</svg>`;

/**
 * A cassette showing what's playing. `progress` (0–1) winds the tape from
 * the left reel to the right; without it, the reels hold half each.
 */
export class LuxFrameCassette extends LitElement {
  static properties = {
    art: {},
    song: {},
    artist: {},
    playing: { type: Boolean, reflect: true },
    progress: { type: Number },
  };

  declare art?: string;
  /** The song's title, written on the label. */
  declare song: string;
  declare artist?: string;
  declare playing: boolean;
  declare progress?: number;

  constructor() {
    super();
    this.song = '';
    this.playing = false;
  }

  protected render() {
    const done = typeof this.progress === 'number' && Number.isFinite(this.progress) ? Math.max(0, Math.min(1, this.progress)) : 0.5;
    return html`
      <div class="shell">
        <span class="screw tl"></span><span class="screw tr"></span>
        <span class="screw bl"></span><span class="screw br"></span>
        <div class="label ${this.art ? 'art' : 'plain'}" style=${this.art ? `background-image: ${cssUrl(this.art)}` : ''}>
          <div class="strip">
            <div class="words">
              <div class="title">${this.song}</div>
              ${this.artist ? html`<div class="artist">${this.artist}</div>` : nothing}
            </div>
            <span class="side" aria-hidden="true">A</span>
          </div>
          <div class="window" aria-hidden="true">
            <div class="reel" style="--tape: ${(1 - done).toFixed(3)}"><div class="pack"></div>${HUB}</div>
            <div class="reel" style="--tape: ${done.toFixed(3)}"><div class="pack"></div>${HUB}</div>
            <div class="sheen"></div>
          </div>
        </div>
        <div class="mouth" aria-hidden="true">
          <span class="hole round"></span><span class="hole square"></span>
          <span class="screw middle"></span>
          <span class="hole square"></span><span class="hole round"></span>
        </div>
      </div>
    `;
  }

  static styles = css`
    /* Every size is a share of the cassette's width, so it draws the same at any size. */
    :host {
      display: block;
      container-type: inline-size;
      min-width: 0;
    }

    .shell {
      position: relative;
      aspect-ratio: 100 / 63;
      border-radius: 4.5cqw;
      background: linear-gradient(170deg, #34343a, #202024 55%, #1a1a1d);
      box-shadow:
        inset 0 0.3cqw 0 rgb(255 255 255 / 9%),
        inset 0 -0.4cqw 0 rgb(0 0 0 / 35%),
        0 2.5cqw 6cqw rgb(0 0 0 / 32%);
      overflow: hidden;
    }

    /* Screws: a dimple with a cross cut in it. */
    .screw {
      position: absolute;
      width: 3.4cqw;
      height: 3.4cqw;
      border-radius: 50%;
      background:
        linear-gradient(45deg, transparent 44%, #0d0d0f 44% 56%, transparent 56%),
        linear-gradient(-45deg, transparent 44%, #0d0d0f 44% 56%, transparent 56%),
        radial-gradient(circle at 35% 30%, #56565e, #2a2a2f 70%);
      box-shadow: 0 0.15cqw 0.3cqw rgb(0 0 0 / 50%);
    }

    .tl,
    .tr {
      top: 1.8cqw;
    }

    .bl,
    .br {
      bottom: 1.8cqw;
    }

    .tl,
    .bl {
      left: 1.8cqw;
    }

    .tr,
    .br {
      right: 1.8cqw;
    }

    /* The label: the artwork, or when there's none, the frame's picture for that or ruled paper. */
    .label {
      position: absolute;
      top: 6cqw;
      left: 7cqw;
      right: 7cqw;
      height: 39cqw;
      border-radius: 1.6cqw;
      background: center / cover no-repeat;
      box-shadow:
        0 0 0 0.35cqw rgb(0 0 0 / 35%),
        inset 0 0 3cqw rgb(0 0 0 / 22%);
    }

    /* Ruled paper, under the frame's picture for no artwork if it has one (media_image). */
    .label.plain {
      background:
        var(--lf-media-image, none) center / cover no-repeat,
        linear-gradient(var(--lf-accent, #e0663a), var(--lf-accent, #e0663a)) 0 78% / 100% 1.6cqw no-repeat,
        repeating-linear-gradient(transparent 0 3.6cqw, rgb(60 80 120 / 18%) 3.6cqw 3.8cqw),
        #ece6d6;
    }

    .strip {
      position: absolute;
      top: 2.2cqw;
      left: 2.6cqw;
      right: 2.6cqw;
      display: flex;
      align-items: center;
      gap: 2cqw;
      padding: 1.3cqw 2.4cqw;
      border-radius: 1cqw;
      background: rgb(246 241 228 / 93%);
      box-shadow: 0 0.2cqw 0.6cqw rgb(0 0 0 / 18%);
      color: #222;
      font-family: var(--lf-font, sans-serif);
      text-align: left;
    }

    .words {
      flex: 1;
      min-width: 0;
    }

    .title,
    .artist {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .title {
      font-size: max(13px, 4cqw);
      font-weight: 700;
      line-height: 1.2;
    }

    .artist {
      margin-top: 0.3cqw;
      font-size: max(11px, 2.7cqw);
      color: #55524a;
    }

    .side {
      flex: none;
      font-size: max(16px, 6cqw);
      font-weight: 700;
      line-height: 1;
      color: #c2412f;
    }

    /* The window onto the reels. */
    .window {
      position: absolute;
      left: 50%;
      bottom: 3.6cqw;
      width: 58cqw;
      height: 19cqw;
      transform: translateX(-50%);
      border-radius: 9.5cqw;
      overflow: hidden;
      background: #121214;
      box-shadow:
        0 0 0 0.6cqw rgb(18 18 20 / 85%),
        inset 0 0.6cqw 1.6cqw rgb(0 0 0 / 70%);
    }

    /* Each reel in a box as wide as its fullest pack, centered on its spindle. */
    .reel {
      position: absolute;
      top: 50%;
      display: grid;
      place-items: center;
      width: 26cqw;
      height: 26cqw;
      transform: translateY(-50%);
    }

    .reel:first-of-type {
      left: 0.5cqw;
    }

    .reel:nth-of-type(2) {
      right: 0.5cqw;
    }

    /* The tape wound on a reel: as wide as what's left on it. */
    .pack,
    .hub {
      grid-area: 1 / 1;
    }

    .pack {
      width: calc(11cqw + 15cqw * var(--tape));
      aspect-ratio: 1;
      border-radius: 50%;
      background:
        radial-gradient(circle, transparent 60%, rgb(0 0 0 / 30%) 100%),
        repeating-radial-gradient(circle, #5b3a26 0 0.3cqw, #4a2e1d 0.3cqw 0.6cqw);
      transition: width 1s linear;
    }

    .hub {
      width: 11cqw;
      height: 11cqw;
      animation: turn 2.6s linear infinite;
      animation-play-state: var(--lf-play, running);
      animation-play-state: paused;
    }

    :host([playing]) .hub {
      animation-play-state: running;
    }

    .ring {
      fill: #ddd8cb;
    }

    .hole {
      fill: #121214;
    }

    .tooth {
      fill: #ddd8cb;
    }

    .rim {
      fill: none;
      stroke: rgb(0 0 0 / 28%);
      stroke-width: 3;
    }

    /* Light catching the window's plastic. */
    .sheen {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: linear-gradient(115deg, rgb(255 255 255 / 10%) 0 22%, transparent 22% 60%, rgb(255 255 255 / 5%) 60% 68%, transparent 68%);
      pointer-events: none;
    }

    @keyframes turn {
      to {
        transform: rotate(-360deg);
      }
    }

    /* The bottom edge, where the tape meets the heads. */
    .mouth {
      position: absolute;
      left: 17cqw;
      right: 17cqw;
      bottom: 0;
      height: 13.5cqw;
      display: flex;
      align-items: center;
      justify-content: space-evenly;
      padding-top: 3cqw;
      box-sizing: border-box;
      clip-path: polygon(6% 0, 94% 0, 100% 100%, 0 100%);
      background: linear-gradient(#2a2a2f, #232327);
      box-shadow: inset 0 0.3cqw 0 rgb(255 255 255 / 6%);
    }

    .mouth .hole {
      background: #0c0c0e;
      box-shadow: inset 0 0.3cqw 0.4cqw rgb(0 0 0 / 70%);
    }

    .mouth .hole.round {
      width: 3.4cqw;
      height: 3.4cqw;
      border-radius: 50%;
    }

    .mouth .hole.square {
      width: 2.8cqw;
      height: 3cqw;
      border-radius: 0.6cqw;
    }

    .mouth .screw.middle {
      position: static;
      margin-top: -4cqw;
    }

    @media (prefers-reduced-motion: reduce) {
      .hub {
        animation: none;
      }

      .pack {
        transition: none;
      }
    }
  `;
}

define('luxframe-cassette', LuxFrameCassette);

/** What the deck is doing, for the readout under the tape. */
export function deckStatus(state: string | undefined): string {
  switch (state) {
    case 'playing':
      return t('Playing');
    case 'paused':
      return t('Paused');
    case 'off':
      return t('Off');
    case 'unavailable':
      return t('Unavailable');
    default:
      return t('Stopped');
  }
}

/**
 * The readout under a tape, as on a deck's display: small capitals over
 * each reading, the time large. Give it a \`.readout\` of \`.cell\`s, each a
 * \`.tag\` (\`.lit\` while playing) over a \`.clock\` or a \`.value\`.
 */
export const deckStyles = css`
  .readout {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    min-width: 0;
    padding-bottom: 10px;
    border-bottom: 1px solid color-mix(in srgb, var(--lf-text) 14%, transparent);
  }

  .readout .cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .readout .cell.end {
    align-items: flex-end;
    text-align: right;
  }

  .readout .tag {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--lf-muted);
  }

  .readout .tag.lit {
    color: var(--lf-accent);
  }

  .readout .clock {
    font-size: 30px;
    font-weight: 600;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  .readout .clock small {
    margin-left: 8px;
    font-size: 17px;
    font-weight: 500;
    color: var(--lf-muted);
  }

  .readout .value {
    max-width: 100%;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;
