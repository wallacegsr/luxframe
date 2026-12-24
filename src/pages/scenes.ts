import { LitElement, html, nothing } from 'lit';
import { type BadgeItem } from '../badges';
import { define } from '../define';
import { resolve } from '../entity';
import { t } from '../i18n';
import { pageStyles } from '../theme';
import type { HomeAssistant, ScenesPageConfig } from '../types';
import { addItem, editableStyles, itemControls } from './editable';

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

  protected render() {
    if (!this.config) return nothing;
    return html`
      <div class="head"><h1>${this.config.title ?? t('Scenes')}</h1>
        ${this.editing || this.badges?.length ? html`<luxframe-badges .hass=${this.hass} .items=${this.badges ?? []} ?editing=${this.editing}></luxframe-badges>` : nothing}
      </div>
      <div class="grid">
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

  static styles = [pageStyles, editableStyles];
}

define('luxframe-scenes', LuxFrameScenes);
