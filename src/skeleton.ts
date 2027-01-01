import { LitElement, css, html } from 'lit';
import { define } from './define';
import { t } from './i18n';
import { DotCard, dotStyles } from './nothing/card';
import { EMPTY, Story, storyStyles } from './story/card';
import { glass, tileBase } from './theme';
import type { HomeAssistant } from './types';

// While Home Assistant hasn't sent its states yet, tiles show their shape,
// softly shimmering, rather than "Not found".

/** Whether Home Assistant's states have yet to arrive. */
export function isLoading(hass: HomeAssistant | undefined): boolean {
  if (!hass?.states) return true;
  // Every tile asks on every update, so stop at the first state.
  for (const _ in hass.states) return false;
  return true;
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

/** A tile still loading: an icon's place and two lines of text, in the tile's glass, shimmering. */
export class LuxFrameSkeleton extends LitElement {
  private _story = new Story(this);
  private _dots = new DotCard(this);

  protected render() {
    if (this._story.on) {
      const lines = html`<div class="words"><div class="bone name"></div><div class="bone state"></div></div>`;
      return this._story.tile({ wall: 'plain', scene: () => EMPTY, tall: 100, key: ['loading'], page: lines }, t('Loading'));
    }
    if (this._dots.on) {
      return this._dots.tile(
        html`<div class="nt-main"><div class="nt-bone chip"></div><div class="words"><div class="nt-bone name"></div><div class="nt-bone state"></div></div></div>`,
        t('Loading'),
        undefined,
        'still',
      );
    }
    return html`<div class="tile glass" role="img" aria-label=${t('Loading')}>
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
    storyStyles,
    dotStyles,
    css`
      /* At least a tile's height, so it holds its place where nothing else
         sets its height, as in a room's list. */
      :host {
        min-height: 120px;
      }

      .tile {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 16px 18px;
      }

      .story {
        --lf-text: var(--ink);
      }

      /* Rows of dots still to be lit, brightening in turn. */
      .nt-bone {
        background: radial-gradient(circle, var(--faint) 2px, transparent 2.5px) 0 0 / 6px 6px;
        animation: nt-breathe 1.6s ease-in-out infinite;
        animation-play-state: var(--lf-play, running);
      }

      .nt-bone.chip {
        border-radius: 50%;
      }

      .nt-bone.name {
        height: 18px;
        animation-delay: 0.2s;
      }

      .nt-bone.state {
        height: 12px;
        animation-delay: 0.4s;
      }

      @keyframes nt-breathe {
        50% {
          opacity: 0.35;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .nt-bone {
          animation: none;
        }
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
    `,
  ];
}

define('luxframe-skeleton', LuxFrameSkeleton);
