import { LitElement, css, html, nothing } from 'lit';
import { type BadgeItem } from '../badges';
import { CardThemeWatch } from '../card-theme';
import { define } from '../define';
import { resolve } from '../entity';
import { t } from '../i18n';
import { pageStyles } from '../theme';
import type { HomeAssistant, ScenesPageConfig } from '../types';
import { addItem, editableStyles, itemControls } from './editable';
import { titleBar } from './head';

/** One-tap scenes and scripts. While editing, a tap on one opens its settings, and + adds one. */
export class LuxFrameScenes extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    badges: { attribute: false },
    editing: { type: Boolean, reflect: true },
  };

  declare hass?: HomeAssistant;
  declare config?: ScenesPageConfig;
  /** The title bar's badges, worked out by the frame. */
  declare badges?: BadgeItem[];
  declare editing?: boolean;

  private _theme = new CardThemeWatch(this);

  protected render() {
    if (!this.config) return nothing;
    return html`
      ${titleBar(this)}
      <div class="grid ${this._theme.drawn ? 'drawn' : ''}">
        ${(this.config.scenes ?? []).map(
          (scene, i) => html`<div class="cell" style="--i: ${i}">
            <luxframe-tile .hass=${this.hass} .entity=${scene} subtitle="state"></luxframe-tile>
            ${this.editing ? itemControls(this, 'scenes', i, resolve(this.hass, scene).name) : nothing}
          </div>`,
        )}
        ${this.editing ? addItem(this, 'scenes', t('Add a scene')) : nothing}
      </div>
    `;
  }

  static styles = [
    pageStyles,
    editableStyles,
    css`
      :host {
        padding-bottom: var(--lf-foot);
      }
    `,
  ];
}

define('luxframe-scenes', LuxFrameScenes);
