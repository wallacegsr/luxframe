import { css, html } from 'lit';
import { define } from '../define';
import { openView } from '../entity';
import { t } from '../i18n';
import { CardThemeWatch } from '../card-theme';
import { RED } from '../nothing/card';
import '../santa/scene';
import { tileBase } from '../theme';
import type { SantaTileConfig } from '../types';
import { goTo } from './goto';
import { SizedTile } from './sized';

/** Santa's whereabouts; a tap opens the Santa page, or the map in a sheet when there isn't one. */
export class LuxFrameSantaTile extends SizedTile {
  declare config?: SantaTileConfig;

  private _theme = new CardThemeWatch(this);

  private _open = (): void => {
    if (!goTo(this, { type: 'santa' })) openView(this, { title: t('Santa'), tile: this.config ?? { type: 'santa' } });
  };

  protected render() {
    return html`<div
      class="tile ${this._theme.storybook ? 'square' : this._theme.nothing ? 'rounded' : ''}"
      role="button"
      tabindex="0"
      aria-label=${t('Santa')}
      @click=${this._open}
      @keydown=${(e: KeyboardEvent) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        this._open();
      }}
    >
      <luxframe-santa .hass=${this.hass} .config=${this.config} ?small=${this.size === 's' || this.size === 'w'}></luxframe-santa>
    </div>`;
  }

  static styles = [
    tileBase,
    css`
      .tile {
        cursor: pointer;
        outline: none;
      }

      /* In Storybook and Nothing, corners like the other cards'. */
      .square {
        border-radius: var(--lf-page-radius, var(--luxframe-radius, 6px));
      }

      .rounded {
        --lf-accent: ${RED};
        border-radius: var(--lf-page-radius, var(--luxframe-radius, 28px));
      }

      .tile:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }
    `,
  ];
}

define('luxframe-santa-tile', LuxFrameSantaTile);
