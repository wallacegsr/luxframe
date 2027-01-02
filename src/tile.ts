import { LitElement, css, html, nothing } from 'lit';
import { pulse, runAction } from './actions';
import { define } from './define';
import {
  asIf,
  domainOf,
  isActive,
  isMomentary,
  kindColor,
  kindLabel,
  levelOf,
  openDetail,
  resolve,
  runScene,
  shortUnit,
  stateLabel,
  tapAction,
  tapActs,
  togglesAtOnce,
  trackedOn,
} from './entity';
import { ACT_MS, Hold, Taps, endPress, strayed } from './gesture';
import { t } from './i18n';
import { stateIcon } from './icon';
import { icon as glyph } from './icons';
import { LevelSetter } from './live';
import { DotCard, dotStyles, type Front } from './nothing/card';
import { bar, slats, steps } from './nothing/gauges';
import { Pending } from './pending';
import { pickPicture, pictureStyles, renderPictures, type Picked } from './picture';
import { isLoading } from './skeleton';
import { EMPTY, Story, storyStyles, wallOf } from './story/card';
import { drawingNamed, inAnother } from './story/drawings';
import { drawn, isReading, modeOf, ownWall, thingFor, thingNow, workIcon } from './story/things';
import { glass, tileBase } from './theme';
import { shownName } from './tiles/title';
import type { EntityRef, HassEntity, HomeAssistant, TileAction, TileSize } from './types';

/** A tap shows as pressed for at least this long, however quick it was. */
const PRESS_MS = 120;

type Region = 'icon' | 'body';

/** What lights a whole card up in Nothing while it's on. The rest are always something: someone's somewhere, a robot's on its dock. */
const LIGHTS_UP = new Set(['light', 'switch', 'fan', 'input_boolean', 'automation', 'lock', 'binary_sensor', 'media_player', 'climate', 'humidifier', 'siren', 'valve', 'water_heater', 'remote', 'script', 'scene']);

/** The fewest and the most steps a fan's bar is in, rather than one that fills. */
const STEPS = [2, 10];

/**
 * One entity as a glass tile: icon centered over the name and its area.
 *   - tap the icon: toggle it (scenes and scripts run from anywhere on the tile)
 *   - tap anywhere else: open its detail view
 *   - drag up or down on a light, shade or fan: set its level; a light dims as it goes
 *   - hold: fires `luxframe-hold`; a grid page starts editing, otherwise details
 *   - its own `hold_action` and `double_tap_action` come before those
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
    _pressed: { state: true },
  };

  declare hass?: HomeAssistant;
  declare entity?: EntityRef;
  declare size: TileSize;
  /** `area` (grid pages) or `state` (room pages, where the area is the page). */
  declare subtitle: 'area' | 'state';
  /** A light switch: a tap anywhere toggles it, rather than opening details. */
  declare toggles: boolean;
  declare _flash: boolean;
  /** A finger is on it, and may still be tapping or holding. */
  declare _pressed: boolean;

  /** One finger's press. A second finger ends it: two aren't a tap, a hold or a drag. */
  private _press?: {
    id: number;
    at: number;
    x: number;
    y: number;
    region: Region;
    startLevel: number | null;
    level: number;
    height: number;
    dragging: boolean;
  };
  private _hold = new Hold(() => {
    this._press = undefined;
    this._pressed = false;
    const own = this._own?.hold_action;
    if (own) {
      endPress();
      return this._act(own);
    }
    // A grid page claims the hold to start editing; elsewhere it opens details.
    const hold = new CustomEvent('luxframe-hold', { bubbles: true, composed: true, cancelable: true });
    if (this.dispatchEvent(hold)) this._detail();
  });
  private _taps = new Taps();
  private _story = new Story(this);
  private _dots = new DotCard(this);
  /** The level being dragged to, then held until the device reports it. */
  private _level = new LevelSetter(this, () => this.hass);
  /** On or off as just tapped, until the device says so. */
  private _on = new Pending<boolean>(this);

  constructor() {
    super();
    this.size = 's';
    this.subtitle = 'area';
    this.toggles = false;
    this._flash = false;
    this._pressed = false;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._cancel();
    this._taps.cancel();
  }

  private get _stateObj(): HassEntity | undefined {
    return this.entity ? resolve(this.hass, this.entity).stateObj : undefined;
  }

  private _down(e: PointerEvent): void {
    if (e.button !== 0 || this._press?.dragging) return;
    if (!this._hold.down(e, this._own?.hold_action ? ACT_MS : undefined)) return this._cancel();
    this._taps.press();
    const icon = this.renderRoot.querySelector('.icon, .work, button.nt-badge');
    const tile = e.currentTarget as HTMLElement;
    this._pressed = true;
    this._press = {
      id: e.pointerId,
      at: e.timeStamp,
      x: e.clientX,
      y: e.clientY,
      region: icon && e.composedPath().includes(icon) ? 'icon' : 'body',
      startLevel: levelOf(this._stateObj),
      level: 0,
      height: tile.getBoundingClientRect().height,
      dragging: false,
    };
  }

  private _move(e: PointerEvent): void {
    const press = this._press;
    if (!press || press.id !== e.pointerId) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    const stateObj = this._stateObj;

    if (!press.dragging) {
      if (!strayed(press, e)) return;
      if (press.startLevel === null || !stateObj || Math.abs(dy) < Math.abs(dx)) return this._cancel();
      this._hold.cancel();
      this._pressed = false;
      press.dragging = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    // A full-height drag sweeps the whole range.
    const level = press.startLevel! - (dy / press.height) * 100;
    press.level = Math.round(Math.max(0, Math.min(100, level)));
    if (stateObj) this._level.drag(stateObj, press.level);
  }

  private _up(e: PointerEvent): void {
    const press = this._press;
    if (!press || press.id !== e.pointerId) return;
    this._hold.cancel();
    this._press = undefined;

    if (press.dragging) {
      const stateObj = this._stateObj;
      if (stateObj) this._level.drop(stateObj, press.level);
      else this._level.clear();
      return;
    }
    // A quick tap still shows it was felt.
    window.setTimeout(() => (this._pressed = !!this._press), Math.max(0, PRESS_MS - (e.timeStamp - press.at)));
    const twice = this._own?.double_tap_action;
    this._taps.tap(() => this._tap(press.region), twice && (() => this._act(twice)));
  }

  /** Does what the tile's own hold or double tap says. */
  private _act(action: TileAction): void {
    pulse(this);
    void runAction(this, this.hass, action, { entity: this._own?.entity, toggle: () => this._switch() });
  }

  /** The press came to nothing: the finger moved off to swipe, or another joined it. */
  private _cancel(): void {
    const press = this._press;
    this._hold.cancel();
    this._press = undefined;
    this._pressed = false;
    if (press?.dragging) this._level.cancel(this._stateObj, press.startLevel ?? 0);
  }

  private _gone(e: PointerEvent): void {
    if (this._press?.id === e.pointerId) this._cancel();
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
    if (region === 'body' && !isMomentary(this._stateObj) && !this.toggles) this._detail();
    else this._switch();
  }

  /** Turns it on or off, or runs it; one that does neither opens its controls. */
  private _switch(): void {
    const { hass } = this;
    const stateObj = this._stateObj;
    const tracking = this._tracking(stateObj);
    if (hass && stateObj && tracking) {
      runScene(hass, stateObj.entity_id, tracking);
    } else {
      // Off again when it's tapped twice before the device has answered.
      const on = !isActive(this._shown(stateObj));
      const sent = hass && tapAction(hass, stateObj);
      if (!sent) return this._detail();
      this._level.clear();
      // What can be shown at once is; anything else flashes, to say it's been asked for.
      if (togglesAtOnce(stateObj)) return this._on.release(on, sent);
    }
    this._level.clear();
    this._flash = true;
    window.setTimeout(() => (this._flash = false), 350);
  }

  /** Its state as it was just tapped on or off, else as it's reported. */
  private _shown(stateObj: HassEntity | undefined): HassEntity | undefined {
    const on = stateObj && togglesAtOnce(stateObj) ? this._on.get(isActive(stateObj)) : undefined;
    return stateObj && on !== undefined ? asIf(stateObj, on) : stateObj;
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

  /** In Nothing: a badge, its name in dots, and a bar or slats for what can be set; red for on. */
  private _renderDots(stateObj: HassEntity | undefined, look: { name: string; face: unknown; words: string; status: string; level: number | null; active: boolean; spin: string; picked: Picked; does: string }) {
    const { name, face, words, status, level, active, spin, picked, does } = look;
    const { low, wide, roomy, w, h, pad } = this._dots.size;
    const domain = stateObj ? domainOf(stateObj.entity_id) : '';
    const a = stateObj?.attributes ?? {};
    const acts = tapActs(stateObj);
    const cutout = this._own?.image_fit === 'contain';
    const pictured = !!picked.all.length;
    const reading = !!stateObj && isReading(stateObj);
    const lit = active && LIGHTS_UP.has(domain);

    let side: unknown;
    if (pictured) side = cutout && !low ? html`<div class="nt-cutout">${renderPictures(this.hass, this, picked, 'contain')}</div>` : undefined;
    else if (domain === 'cover') side = slats(level ?? (active ? 100 : 0), a.device_class === 'curtain');
    else if (level !== null) {
      const count = domain === 'fan' && a.percentage_step ? Math.round(100 / a.percentage_step) : 0;
      side = count >= STEPS[0] && count <= STEPS[1] ? steps(active ? level : 0, count, active) : bar(active ? level : 0, active);
    }

    // A unit in capitals says something else, so it's left to plain type.
    const unit = reading ? shortUnit(a.unit_of_measurement) : '';
    const apart = unit && unit !== '°' && unit !== '%' && status.endsWith(unit);
    // A scene only says that it's one.
    const large = reading || (!low && (wide || roomy) && !!stateObj && (active || !isMomentary(stateObj)));
    const view: Front = {
      badge: acts
        ? html`<button class="nt-badge ${active ? 'on' : ''} ${spin ? 'spin' : ''}" style=${spin} aria-label=${does} aria-pressed=${isMomentary(stateObj) && !active ? nothing : active}
            @keydown=${(e: KeyboardEvent) => this._key('icon', e)}>${face}</button>`
        : html`<span class="nt-badge ${lit ? 'on' : ''}">${face}</span>`,
      corner: acts && !side ? this._dots.lamp(active) : undefined,
      name,
      big: large ? (apart ? status.slice(0, -unit.length).trim() : status) : undefined,
      unit: apart ? unit : undefined,
      state: large ? words : status,
      place: large || words === status ? undefined : words,
      side,
      sideWide: pictured ? Math.round(Math.min(w * 0.44, h - pad * 2)) : undefined,
      pictures: pictured && !cutout ? renderPictures(this.hass, this, picked, 'cover') : undefined,
    };
    return {
      cls: `nt ${pictured && !cutout ? 'pictured' : lit && !side ? 'red' : ''}`,
      style: this._dots.style,
      body: this._dots.front(view),
    };
  }

  protected render() {
    if (!this.entity) return nothing;
    // Before Home Assistant's states arrive, its shape rather than "Not found".
    if (isLoading(this.hass)) return html`<luxframe-skeleton></luxframe-skeleton>`;
    const { name, icon, area, stateObj: reported } = resolve(this.hass, this.entity);
    const stateObj = this._shown(reported);
    const shownLevel = this._level.get(levelOf(reported));
    const level = shownLevel ?? levelOf(stateObj);
    // A scene that stays on is on while what tracks it is.
    const tracked = trackedOn(this.hass, this._tracking(stateObj));
    const active = shownLevel !== undefined ? shownLevel > 0 : (tracked ?? isActive(stateObj));
    const momentary = isMomentary(stateObj);
    const dragging = this._level.holding;
    const status = tracked === undefined ? stateLabel(this.hass, stateObj) : tracked ? t('On') : t('Off');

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
    const title = shownName(own, name);
    // Its own icon, or its own for off while it's off.
    const iconTemplate = stateIcon(this.hass, stateObj, !active && own?.icon_off ? own.icon_off : icon, name, this);
    // Pictures of its own: a photo behind the words, or a cut-out in place of the icon.
    const picked = pickPicture(own, stateObj?.state, active, this.hass);
    const fit = own?.image_fit === 'contain' ? 'contain' : 'cover';
    const photo = !!picked.all.length && fit === 'cover';
    const cutout = !!picked.all.length && fit === 'contain';
    const does = momentary ? t('Run {name}', { name }) : t('Toggle {name}', { name });

    let drawnAs: { cls: string; style: string; body: unknown } | undefined;
    if (this._story.on) {
      const room = wallOf(this.hass, stateObj?.entity_id);
      const likely = thingFor(stateObj, name, room);
      const kind = drawingNamed(own?.drawing)?.kind ?? likely;
      const wall = (this.subtitle === 'area' && room) || ownWall(stateObj?.entity_id, kind);
      const now = thingNow(stateObj, active, active || dragging ? level : null);
      const reading = !!stateObj && isReading(stateObj);
      const words = this.subtitle === 'state' ? '' : (area ?? '');
      drawnAs = this._story.card({
        wall,
        mode: stateObj && modeOf(stateObj),
        ...(cutout ? { scene: () => EMPTY, tall: 100, now, key: ['cutout'], page: renderPictures(this.hass, this, picked, 'contain') } : drawn(kind, kind === likely ? now : inAnother(now))),
        name: title,
        big: reading ? big : '',
        state: reading ? '' : big,
        place: words === big ? '' : words,
        pictures: photo ? renderPictures(this.hass, this, picked, 'cover') : undefined,
        lit: active,
        works: tapActs(stateObj)
          ? html`<button class="work" aria-label=${does} aria-pressed=${momentary && tracked === undefined ? nothing : active}
              @keydown=${(e: KeyboardEvent) => this._key('icon', e)}>
              ${own?.icon || (own?.icon_off && !active) ? iconTemplate : glyph(workIcon(stateObj!))}
            </button>`
          : undefined,
      });
    } else if (this._dots.on) {
      const words = this.subtitle === 'state' ? '' : (area ?? '');
      drawnAs = this._renderDots(stateObj, { name: title, face: iconTemplate, words, status: big, level, active, spin, picked, does });
    }
    if (drawnAs) {
      return html`
        <div
          class="${drawnAs.cls} ${this._pressed || this._flash ? 'pressed' : ''} ${dragging ? 'dragging' : ''} ${stateObj ? '' : 'missing'}"
          style="${drawnAs.style}; touch-action: ${levelOf(stateObj) === null ? 'pan-x pan-y' : 'pan-x'}"
          role="group"
          tabindex="0"
          aria-label="${name}, ${status}"
          @pointerdown=${this._down}
          @pointermove=${this._move}
          @pointerup=${this._up}
          @pointercancel=${this._gone}
          @lostpointercapture=${this._up}
          @contextmenu=${(e: Event) => e.preventDefault()}
          @keydown=${(e: KeyboardEvent) => e.target === e.currentTarget && this._key('body', e)}
        >
          ${drawnAs.body}
        </div>
      `;
    }

    return html`
      <div
        class="tile glass ${active ? 'active' : ''} ${this._pressed || this._flash ? 'pressed' : ''} ${photo ? 'pictured' : ''} ${stateObj
          ? ''
          : 'missing'}"
        style="touch-action: ${levelOf(stateObj) === null ? 'pan-x pan-y' : 'pan-x'}; --tile-color: ${kindColor(stateObj?.entity_id)}"
        role="group"
        aria-label="${name}, ${status}"
        @pointerdown=${this._down}
        @pointermove=${this._move}
        @pointerup=${this._up}
        @pointercancel=${this._gone}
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
          aria-label=${does}
          @keydown=${(e: KeyboardEvent) => this._key('icon', e)}
        >
          ${cutout ? renderPictures(this.hass, this, picked, 'contain') : iconTemplate}
        </div>
        <div
          class="label"
          role="button"
          tabindex="0"
          aria-label=${this.toggles ? does : t('{name} details', { name })}
          @keydown=${(e: KeyboardEvent) => this._key('body', e)}
        >
          ${eyebrow ? html`<div class="eyebrow muted">${eyebrow}</div>` : nothing}
          <div class="name">${title}</div>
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
    storyStyles,
    dotStyles,
    css`
      .story {
        min-height: 120px;
        transition: transform var(--lf-fast);
      }

      .nt {
        transition:
          transform var(--lf-fast),
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .story.pressed,
      .nt.pressed {
        transform: scale(0.98);
      }

      .nt-cutout {
        position: relative;
      }

      .nt.missing {
        opacity: 0.5;
      }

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
        -webkit-user-select: none;
        user-select: none;
        transition:
          background var(--lf-move),
          color var(--lf-move),
          transform var(--lf-fast);
      }

      .tile.pressed {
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
        animation-play-state: var(--lf-play, running);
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
      .tile > .glow {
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

        .tile > .glow {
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
