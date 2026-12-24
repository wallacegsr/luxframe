import { LitElement, css, html, nothing } from 'lit';
import { type BadgeItem } from '../badges';
import { entitiesInArea, findArea } from '../data';
import { define } from '../define';
import { domainOf, resolve } from '../entity';
import { t } from '../i18n';
import { type Picked, pickRoomPicture, pictureStyles, renderPictures } from '../picture';
import { pageStyles } from '../theme';
import type { HassEntity, HomeAssistant, RoomPageConfig } from '../types';
import { addItem, editableStyles, itemControls } from './editable';

/**
 * A room: its title, its sensors and badges beside it, and a grid of tiles.
 * With a picture of the room, the title and badges sit over it, across the top.
 * While editing, a tap on a tile opens its settings, and + adds one.
 */
export class LuxFrameRoom extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    badges: { attribute: false },
    editing: { type: Boolean, reflect: true },
  };

  declare hass?: HomeAssistant;
  declare config?: RoomPageConfig;
  /** The title bar's badges, worked out by the frame. */
  declare badges?: BadgeItem[];
  declare editing?: boolean;

  /**
   * The picture across the top: the page's own, or its area's in Home
   * Assistant, dimmed while the room's lights are all off.
   */
  private _banner(config: RoomPageConfig): Picked | undefined {
    if (config.banner === false) return undefined;
    const named = config.area ?? config.title;
    const area = named ? findArea(this.hass, named) : undefined;
    const lights = area
      ? entitiesInArea(this.hass, area.area_id).filter((s) => domainOf(s.entity_id) === 'light')
      : (config.entities ?? [])
          .map((ref) => this.hass?.states[typeof ref === 'string' ? ref : ref?.entity])
          .filter((s): s is HassEntity => !!s && domainOf(s.entity_id) === 'light');
    const lit = !lights.length || lights.some((s) => s.state === 'on');
    return pickRoomPicture(this.hass, config, area?.picture, lit);
  }

  protected render() {
    if (!this.config) return nothing;
    const banner = this._banner(this.config);
    const pictured = !!banner?.all.length;
    return html`
      <div class="head ${pictured ? 'banner' : ''}">
        ${pictured ? renderPictures(this.hass, this, banner!) : nothing}
        <h1>${this.config.title}</h1>
        ${this.editing || this.badges?.length ? html`<luxframe-badges .hass=${this.hass} .items=${this.badges ?? []} ?editing=${this.editing}></luxframe-badges>` : nothing}
      </div>
      <div class="grid">
        ${(this.config.entities ?? []).map(
          (entity, i) => html`<div class="cell" style="--i: ${i}">
            <luxframe-tile .hass=${this.hass} .entity=${entity} subtitle="state"></luxframe-tile>
            ${this.editing ? itemControls(this, 'entities', i, resolve(this.hass, entity).name) : nothing}
          </div>`,
        )}
        ${this.editing ? addItem(this, 'entities', t('Add a tile')) : nothing}
      </div>
    `;
  }

  static styles = [
    pageStyles,
    pictureStyles,
    editableStyles,
    css`
      /* The room's picture across the top, the title and badges at its foot. */
      .head.banner {
        box-sizing: border-box;
        align-items: flex-end;
        align-content: flex-end;
        min-height: clamp(150px, 30vh, 320px);
        padding: 20px 24px;
        border-radius: var(--lf-radius);
        overflow: hidden;
        box-shadow: var(--lf-shadow);
        /* Its own layer, so the picture can sit under the title and badges
           without moving them, however the badges are placed. */
        isolation: isolate;
      }

      .head.banner > .pictures {
        z-index: -1;
      }

      .head.banner h1 {
        color: #fff;
        text-shadow: 0 1px 4px rgb(0 0 0 / 45%);
      }
    `,
  ];
}

define('luxframe-room', LuxFrameRoom);
