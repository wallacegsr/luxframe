import { LitElement, css, html } from 'lit';
import { define } from './define';
import { glass, tileBase } from './theme';
import type { HomeAssistant } from './types';

// While Home Assistant hasn't sent its states yet, tiles show their shape,
// softly shimmering, rather than "Not found".

/** Whether Home Assistant's states have yet to arrive. */
export function isLoading(hass: HomeAssistant | undefined): boolean {
  return !hass?.states || Object.keys(hass.states).length === 0;
}

/** The shimmer on a placeholder's bars; give the bars the class `bone`. */
export const shimmer = css`
  .bone {
    position: relative;
    overflow: hidden;
    border-radius: 8px;
    background: color-mix(in srgb, var(--lf-text) 9%, transparent);
  }

  .bone::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      100deg,
      transparent 20%,
      color-mix(in srgb, var(--lf-text) 9%, transparent) 50%,
      transparent 80%
    );
    transform: translateX(-100%);
    animation: lf-shimmer 1.6s ease-in-out infinite;
  }

  @keyframes lf-shimmer {
    to {
      transform: translateX(100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bone::after {
      animation: none;
      display: none;
    }
  }
`;

/** Bars for lines of text still to come: `n` of them, the last one shorter. */
export const boneLines = (n: number) =>
  html`<div class="bones" aria-hidden="true">
    ${Array.from({ length: n }, (_, i) => html`<div class="bone line" style="width: ${i === n - 1 ? 55 : 85}%"></div>`)}
  </div>`;

/** Styles for `boneLines`, with the shimmer. */
export const boneLineStyles = [
  shimmer,
  css`
    .bones {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
    }

    .bone.line {
      height: 14px;
    }
  `,
];

/**
 * A tile still loading: an icon's place and two lines of text, in the tile's
 * glass, shimmering. With `bare` it's only the inside, for a tile that draws
 * its own glass.
 */
export class LuxFrameSkeleton extends LitElement {
  static properties = {
    bare: { type: Boolean, reflect: true },
  };

  declare bare: boolean;

  constructor() {
    super();
    this.bare = false;
  }

  protected render() {
    return html`<div class="tile ${this.bare ? '' : 'glass'}" role="status" aria-label="Loading">
      <div class="bone chip"></div>
      <div class="words">
        <div class="bone name"></div>
        <div class="bone state"></div>
      </div>
    </div>`;
  }

  static styles = [
    tileBase,
    glass,
    shimmer,
    css`
      :host {
        container: lf-skeleton / size;
      }

      .tile {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        /* As tall as a tile, where nothing else sets its height: a room's list. */
        min-height: 88px;
        padding: 16px 18px;
      }

      .chip {
        width: 40px;
        height: 40px;
        border-radius: 14px;
      }

      .words {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .name {
        width: 62%;
        height: 14px;
      }

      .state {
        width: 38%;
        height: 18px;
      }

      /* A short tile has room for the words alone. */
      @container lf-skeleton (max-height: 110px) {
        .chip {
          display: none;
        }
      }
    `,
  ];
}

define('luxframe-skeleton', LuxFrameSkeleton);
