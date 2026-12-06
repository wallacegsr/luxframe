import { LitElement, css, html, nothing } from 'lit';
import { define } from './define';
import {
  domainOf,
  isActive,
  isMomentary,
  kindColor,
  kindLabel,
  levelOf,
  openDetail,
  resolve,
  runScene,
  setLevel,
  stateLabel,
  tapAction,
  trackedOn,
} from './entity';
import { stateIcon } from './icon';
import { Pending } from './pending';
import { pickPicture, pictureStyles, renderPictures } from './picture';
import { isLoading } from './skeleton';
import { glass, tileBase } from './theme';
import type { EntityRef, HassEntity, HomeAssistant, TileSize } from './types';

const HOLD_MS = 1000;
const MOVE_TOLERANCE = 10;

type Region = 'icon' | 'body';

/**
 * One entity as a glass tile: icon centered over the name and its area.
 *   - tap the icon: toggle it (scenes and scripts run from anywhere on the tile)
 *   - tap anywhere else: open its detail view
 *   - drag up or down on a light, shade or fan: set its level
 *   - hold: fires `luxframe-hold`; a grid page starts editing, otherwise details
 * A sideways swipe is left to the frame, which turns the page.
 *
 * With `toggles` it's a light switch: a tap anywhere turns it on or off, and
 * a dimmable light that's on shows its level as a fill from the bottom.
 */
export class LuxFrameTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    entity: { attribute: false },
    size: { reflect: true },
    subtitle: {},
    toggles: { type: Boolean, reflect: true },
    _flash: { state: true },
  };

  declare hass?: HomeAssistant;
  declare entity?: EntityRef;
  declare size: TileSize;
  /** `area` (grid pages) or `state` (room pages, where the area is the page). */
  declare subtitle: 'area' | 'state';
  /** A light switch: a tap anywhere toggles it, rather than opening details. */
  declare toggles: boolean;
  declare _flash: boolean;

  private _press?: {
    x: number;
    y: number;
    region: Region;
    startLevel: number | null;
    level: number;
    height: number;
    dragging: boolean;
    held: boolean;
    timer: number;
  };
  /** The level being dragged to, then held until the device reports it. */
  private _level = new Pending<number>(this);

  constructor() {
    super();
    this.size = 's';
    this.subtitle = 'area';
    this.toggles = false;
    this._flash = false;
  }

  private get _stateObj(): HassEntity | undefined {
    return this.entity ? resolve(this.hass, this.entity).stateObj : undefined;
  }

  private _down(e: PointerEvent): void {
    if (e.button !== 0) return;
    const icon = this.renderRoot.querySelector('.icon');
    const tile = e.currentTarget as HTMLElement;
    const press = {
      x: e.clientX,
      y: e.clientY,
      region: (icon && e.composedPath().includes(icon) ? 'icon' : 'body') as Region,
      startLevel: levelOf(this._stateObj),
      level: 0,
      height: tile.getBoundingClientRect().height,
      dragging: false,
      held: false,
      timer: 0,
    };
    press.timer = window.setTimeout(() => {
      press.held = true;
      // A grid page claims the hold to start editing; elsewhere it opens details.
      const hold = new CustomEvent('luxframe-hold', { bubbles: true, composed: true, cancelable: true });
      if (this.dispatchEvent(hold)) this._detail();
    }, HOLD_MS);
    this._press = press;
  }

  private _move(e: PointerEvent): void {
    const press = this._press;
    if (!press) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;

    if (!press.dragging) {
      if (Math.hypot(dx, dy) <= MOVE_TOLERANCE) return;
      window.clearTimeout(press.timer);
      if (press.startLevel === null || press.held || Math.abs(dy) < Math.abs(dx)) {
        this._press = undefined;
        return;
      }
      press.dragging = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    // A full-height drag sweeps the whole range.
    const level = press.startLevel! - (dy / press.height) * 100;
    press.level = Math.round(Math.max(0, Math.min(100, level)));
    this._level.hold(press.level);
  }

  private _up(): void {
    const press = this._press;
    if (!press) return;
    window.clearTimeout(press.timer);
    this._press = undefined;

    if (press.dragging) {
      const stateObj = this._stateObj;
      if (this.hass && stateObj) {
        setLevel(this.hass, stateObj, press.level);
        this._level.release(press.level);
      } else {
        this._level.clear();
      }
      return;
    }
    if (!press.held) this._tap(press.region);
  }

  private _cancel(): void {
    if (this._press) window.clearTimeout(this._press.timer);
    if (this._press?.dragging) {
      this._level.clear();
      this.requestUpdate();
    }
    this._press = undefined;
  }

  /** Its own options, when it's given as an object rather than an id. */
  private get _own() {
    return typeof this.entity === 'object' ? this.entity : undefined;
  }

  /** A scene or script that stays on, by what tracks it: its options, else undefined. */
  private _tracking(stateObj: HassEntity | undefined) {
    const own = this._own;
    const domain = stateObj ? domainOf(stateObj.entity_id) : undefined;
    return own?.active && (domain === 'scene' || domain === 'script') ? own : undefined;
  }

  private _tap(region: Region): void {
    const stateObj = this._stateObj;
    if (region === 'body' && !isMomentary(stateObj) && !this.toggles) return this._detail();
    const tracking = this._tracking(stateObj);
    if (this.hass && stateObj && tracking) runScene(this.hass, stateObj.entity_id, tracking);
    else if (!this.hass || !tapAction(this.hass, stateObj)) return this._detail();
    this._level.clear();
    this._flash = true;
    window.setTimeout(() => (this._flash = false), 350);
  }

  /** Its controls: in a popover beside the tile when they fit in one, else the detail view. */
  private _detail(): void {
    if (this.entity) openDetail(this, resolve(this.hass, this.entity).id, this);
  }

  private _key(region: Region, e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this._tap(region);
  }

  protected render() {
    if (!this.entity) return nothing;
    // Before Home Assistant's states arrive, its shape rather than "Not found".
    if (isLoading(this.hass)) return html`<luxframe-skeleton></luxframe-skeleton>`;
    const { name, icon, area, stateObj } = resolve(this.hass, this.entity);
    const shownLevel = this._level.get(levelOf(stateObj) ?? undefined);
    const level = shownLevel ?? levelOf(stateObj);
    // A scene that stays on is on while what tracks it is.
    const tracked = trackedOn(this.hass, this._tracking(stateObj));
    const active = shownLevel !== undefined ? shownLevel > 0 : (tracked ?? isActive(stateObj));
    const momentary = isMomentary(stateObj);
    const dragging = this._level.holding;
    const status = tracked === undefined ? stateLabel(this.hass, stateObj) : tracked ? 'On' : 'Off';

    const dimmed = active && level !== null && level > 0 && level < 100;
    let sub: string;
    if (dragging) sub = `${level}%`;
    else if (this.toggles) sub = dimmed ? `${level}%` : status;
    else if (this.subtitle === 'state' || !area) sub = status;
    else sub = active && level !== null && level > 0 && level < 100 ? `${area} · ${level}%` : area;

    // tile_style: state reads top to bottom as where (or what) it is, its
    // name, then its state in large type.
    const big = dragging || dimmed ? `${level}%` : status;
    const kind = this.subtitle === 'state' || !area ? kindLabel(stateObj) : area;
    // A scene's state is "Scene" already.
    const eyebrow = kind === big ? '' : kind;
    // The glow behind it follows a light's brightness.
    const glow = active ? 0.35 + 0.65 * ((level ?? 100) / 100) : 0;

    const spinning = stateObj && domainOf(stateObj.entity_id) === 'fan' && active;
    const spin = spinning ? `--spin: ${(3 - 2.4 * ((level ?? 100) / 100)).toFixed(2)}s` : '';
    const own = this._own;
    // Its own icon, or its own for off while it's off.
    const iconTemplate = stateIcon(this.hass, stateObj, !active && own?.icon_off ? own.icon_off : icon, name, this);
    // Pictures of its own: a photo behind the words, or a cut-out in place of the icon.
    const picked = pickPicture(own, stateObj?.state, active, this.hass);
    const fit = own?.image_fit === 'contain' ? 'contain' : 'cover';
    const photo = !!picked.all.length && fit === 'cover';
    const cutout = !!picked.all.length && fit === 'contain';

    return html`
      <div
        class="tile glass ${active ? 'active' : ''} ${this._flash ? 'flash' : ''} ${photo ? 'pictured' : ''} ${stateObj
          ? ''
          : 'missing'}"
        style="touch-action: ${levelOf(stateObj) === null ? 'pan-x pan-y' : 'pan-x'}; --tile-color: ${kindColor(stateObj?.entity_id)}"
        role="group"
        aria-label="${name}, ${status}"
        @pointerdown=${this._down}
        @pointermove=${this._move}
        @pointerup=${this._up}
        @pointercancel=${this._cancel}
        @lostpointercapture=${this._up}
        @contextmenu=${(e: Event) => e.preventDefault()}
      >
        ${photo ? renderPictures(this.hass, this, picked, 'cover') : nothing}
        ${dragging || (this.toggles && active && level !== null)
          ? html`<div class="fill ${dragging ? '' : 'resting'}" style="height: ${level}%"></div>`
          : nothing}
        <div class="glow" style="opacity: ${glow.toFixed(2)}"></div>
        <div
          class="icon ${spinning ? 'spin' : ''} ${cutout ? 'cutout' : ''}"
          style=${spin}
          role="button"
          tabindex="0"
          aria-label="${momentary ? 'Run' : 'Toggle'} ${name}"
          @keydown=${(e: KeyboardEvent) => this._key('icon', e)}
        >
          ${cutout ? renderPictures(this.hass, this, picked, 'contain') : iconTemplate}
        </div>
        <div
          class="label"
          role="button"
          tabindex="0"
          aria-label=${this.toggles ? `${momentary ? 'Run' : 'Toggle'} ${name}` : `${name} details`}
          @keydown=${(e: KeyboardEvent) => this._key('body', e)}
        >
          ${eyebrow ? html`<div class="eyebrow muted">${eyebrow}</div>` : nothing}
          <div class="name">${name}</div>
          <div class="sub muted">${sub}</div>
          <div class="big">${big}</div>
        </div>
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    pictureStyles,
    css`
      .tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        min-height: 120px;
        padding: 14px 12px;
        text-align: center;
        cursor: pointer;
        user-select: none;
        transition:
          background var(--lf-move),
          color var(--lf-move),
          transform var(--lf-fast);
      }

      .tile.flash {
        transform: scale(0.96);
      }

      /* Over a photo, the words sit at the bottom like a caption, clear of what's pictured. */
      .tile.pictured {
        justify-content: flex-end;
      }

      .tile.missing {
        opacity: 0.5;
      }

      .fill {
        position: absolute;
        inset: auto 0 0 0;
        background: color-mix(in srgb, var(--tile-color, var(--lf-accent)) 30%, transparent);
        pointer-events: none;
      }

      .fill.resting {
        transition: height var(--lf-move) var(--lf-ease);
      }

      .icon {
        position: relative;
        display: grid;
        place-items: center;
        width: 52px;
        height: 52px;
        margin: -6px;
        border-radius: 50%;
        color: var(--lf-text);
        outline: none;
        --mdc-icon-size: 34px;
        --state-icon-color: currentColor;
      }

      .active .icon {
        color: var(--tile-color, var(--lf-accent));
        --state-icon-color: var(--tile-color, var(--lf-accent));
      }

      .icon:active {
        background: color-mix(in srgb, currentColor 14%, transparent);
      }

      .icon.spin > * {
        animation: spin var(--spin, 2s) linear infinite;
      }

      /* A cut-out picture in place of the icon, larger than an icon. */
      .tile .icon.cutout {
        width: 84px;
        height: 84px;
        margin: -6px;
        border-radius: 12px;
        background: none;
      }

      :host([size='m']) .tile .icon.cutout,
      :host([size='l']) .tile .icon.cutout {
        width: 150px;
        height: 150px;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }

      .glyph {
        font-size: 24px;
        font-weight: 600;
      }

      .label {
        position: relative;
        max-width: 100%;
        outline: none;
        border-radius: 8px;
      }

      .icon:focus-visible,
      .label:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      .name {
        font-size: 17px;
        font-weight: 600;
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }

      .sub {
        margin-top: 2px;
        font-size: 15px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      :host([size='m']) .icon,
      :host([size='l']) .icon {
        width: 72px;
        height: 72px;
        --mdc-icon-size: 48px;
      }

      :host([size='m']) .name,
      :host([size='l']) .name {
        font-size: 20px;
      }

      /*
       * tile_style: corner, as Apple's Home app lays its tiles out: the icon
       * in a circle at the top left, the name and state at the bottom left.
       */
      @container style(--lf-tile-style: corner) {
        .tile,
        .tile.pictured {
          align-items: flex-start;
          justify-content: space-between;
          text-align: left;
          padding: 14px 16px;
        }

        .icon {
          margin: -4px 0 0 -4px;
          background: var(--lf-control);
        }

        .active .icon {
          background: color-mix(in srgb, var(--tile-color, var(--lf-accent)) 18%, transparent);
        }

        .label {
          width: 100%;
        }

        .name {
          -webkit-line-clamp: 1;
        }
      }

      .eyebrow,
      .big,
      .glow {
        display: none;
      }

      /*
       * tile_style: state. An icon chip at the top left; where it is (or what
       * it is, on a room page) over its name; and its state in large type at
       * the bottom. Something that's on glows in its color behind it.
       */
      @container style(--lf-tile-style: state) {
        .tile,
        .tile.pictured {
          container: lf-tile / size;
          align-items: stretch;
          justify-content: flex-start;
          gap: 0;
          padding: 14px 16px 12px;
          text-align: left;
        }

        /* Laid out in a row (room pages, the quick panel), a tile grows to
           fit its words, so it can't be a size container: a long name wraps
           and the tile grows rather than cutting off the state. */
        :host([subtitle='state']) .tile {
          container-type: normal;
          min-height: 156px;
        }

        /* Its placeholder, as tall as it will be. */
        :host([subtitle='state']) luxframe-skeleton {
          min-height: 156px;
        }

        .glow {
          display: block;
          position: absolute;
          top: -45%;
          right: -35%;
          width: 110%;
          aspect-ratio: 1;
          border-radius: 50%;
          background: radial-gradient(
            closest-side,
            color-mix(in srgb, var(--tile-color, var(--lf-accent)) 55%, transparent),
            transparent
          );
          pointer-events: none;
          transition: opacity var(--lf-move);
        }

        .icon {
          flex: none;
          width: 44px;
          height: 44px;
          margin: 0;
          border-radius: 14px;
          background: var(--lf-control);
          --mdc-icon-size: 26px;
        }

        .active .icon {
          background: color-mix(in srgb, var(--tile-color, var(--lf-accent)) 22%, transparent);
        }

        .label {
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          margin-top: 10px;
        }

        .eyebrow {
          display: block;
          font-size: 13px;
          line-height: 1.3;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .name {
          font-size: 16px;
          -webkit-line-clamp: 2;
        }

        .sub {
          display: none;
        }

        .big {
          display: block;
          margin-top: auto;
          padding-top: 4px;
          font-size: 26px;
          font-weight: 600;
          line-height: 1.1;
          letter-spacing: -0.01em;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        :host([size='m']) .icon,
        :host([size='l']) .icon {
          width: 56px;
          height: 56px;
          border-radius: 18px;
          --mdc-icon-size: 34px;
        }

        :host([size='m']) .name,
        :host([size='l']) .name {
          font-size: 20px;
        }

        :host([size='m']) .big,
        :host([size='l']) .big {
          font-size: 40px;
        }

        .tile .icon.cutout {
          width: 60px;
          height: 60px;
          margin: -4px 0 0 -4px;
        }

        :host([size='m']) .tile .icon.cutout,
        :host([size='l']) .tile .icon.cutout {
          width: 110px;
          height: 110px;
        }
      }

      /* A short tile, as on a phone, keeps the name and the state. */
      @container style(--lf-tile-style: state) {
        /* The content box: about 145px tall, with the padding. */
        @container lf-tile (max-height: 118px) {
          .eyebrow {
            display: none;
          }

          .icon {
            width: 36px;
            height: 36px;
            border-radius: 12px;
            --mdc-icon-size: 22px;
          }

          .tile .icon.cutout {
            width: 48px;
            height: 48px;
          }

          .label {
            margin-top: 6px;
          }

          .name {
            -webkit-line-clamp: 1;
          }

          .big {
            font-size: 22px;
          }
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .icon.spin > * {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-tile', LuxFrameTile);
