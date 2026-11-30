import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import '../confirm-button';
import { define } from '../define';
import { domainOf, isActive, isGuardedCover, kindColor, levelOf, resolve, setLevel, stateLabel } from '../entity';
import { stateIcon } from '../icon';
import { icon } from '../icons';
import { Pending, near } from '../pending';
import '../slider';
import { controls } from '../theme';
import type { HassEntity, HomeAssistant } from '../types';

const TOGGLES = new Set(['switch', 'input_boolean', 'automation']);
const MARGIN = 12;
const GAP = 10;
const CLOSE_MS = 140;
/** cover.supported_features: open, close, set position, stop. */
const COVER_OPEN = 1;
const COVER_CLOSE = 2;
const COVER_STOP = 8;

/** A tile's box, in the frame's own pixels. */
export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Whether an entity's everyday controls fit in a popover by its tile. Lights,
 * fans, shades, locks and switches do; the rest (media, climate, cameras, a
 * garage door that asks first) open the full detail view.
 */
export function hasPopover(stateObj: HassEntity | undefined): boolean {
  if (!stateObj || stateObj.state === 'unavailable') return false;
  const domain = domainOf(stateObj.entity_id);
  if (domain === 'cover') return !isGuardedCover(stateObj);
  return domain === 'light' || domain === 'fan' || domain === 'lock' || TOGGLES.has(domain);
}

/**
 * A light's, fan's, shade's, lock's or switch's everyday controls in a small
 * card beside its tile, over the page dimmed behind it: a dimmer, speed or
 * position, on and off, and a light group's own lights. More controls opens
 * the full detail view. A tap outside, or Escape, closes it.
 *
 * Fires `close`, and `more` with the entity id.
 */
export class LuxFramePopover extends LitElement {
  static properties = {
    hass: { attribute: false },
    entityId: { attribute: false },
    anchor: { attribute: false },
    _closing: { state: true },
  };

  declare hass?: HomeAssistant;
  declare entityId?: string;
  /** The tile it opened from, which it sits beside. */
  declare anchor?: Anchor;
  declare _closing: boolean;

  private _level = new Pending<number>(this);
  private _returnFocus?: Element | null;

  constructor() {
    super();
    this._closing = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._returnFocus = document.activeElement;
    this.addEventListener('keydown', this._onKey);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener('keydown', this._onKey);
    (this._returnFocus as HTMLElement | null)?.focus?.();
  }

  /**
   * Below the tile when there's room, else above it, else wherever it fits;
   * centered on it, kept inside the frame. Set on the element directly, as it
   * depends on the card's own height after drawing.
   */
  protected updated(changed: PropertyValues): void {
    // Its entity is gone from Home Assistant: nothing left to show.
    if (!this.hass?.states[this.entityId ?? '']) return this.close();
    if (!changed.has('anchor') && !changed.has('hass')) return;
    const card = this.renderRoot.querySelector('.card') as HTMLElement | null;
    const a = this.anchor;
    if (!card || !a) return;
    const width = this.clientWidth;
    const height = this.clientHeight;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const below = a.y + a.height + GAP;
    const above = a.y - GAP - h;
    let top: number;
    if (below + h <= height - MARGIN) top = below;
    else if (above >= MARGIN) top = above;
    else top = Math.max(MARGIN, Math.min(height - h - MARGIN, a.y + a.height / 2 - h / 2));
    const left = Math.max(MARGIN, Math.min(width - w - MARGIN, a.x + a.width / 2 - w / 2));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    // Grows out of the tile.
    card.style.transformOrigin = `${Math.round(a.x + a.width / 2 - left)}px ${top < a.y ? '100%' : '0'}`;
    if (!card.classList.contains('placed')) {
      card.classList.add('placed');
      // Only once it's shown can it take focus, for Escape and the keyboard.
      card.focus({ preventScroll: true });
    }
  }

  close(): void {
    if (this._closing) return;
    this._closing = true;
    window.setTimeout(() => this.dispatchEvent(new CustomEvent('close')), CLOSE_MS);
  }

  private _onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    this.close();
  };

  private _more(): void {
    this.dispatchEvent(new CustomEvent('more', { detail: { entityId: this.entityId } }));
  }

  private _call(domain: string, service: string, entityId = this.entityId!): void {
    this.hass?.callService(domain, service, { entity_id: entityId });
  }

  private _toggle(s: HassEntity): void {
    this._level.clear();
    this._call('homeassistant', isActive(s) ? 'turn_off' : 'turn_on', s.entity_id);
  }

  private _setLevel(s: HassEntity, value: number): void {
    this._level.release(value);
    if (this.hass) setLevel(this.hass, s, value);
  }

  private _renderLevel(s: HassEntity, label: string) {
    const reported = levelOf(s);
    if (reported === null) return nothing;
    const level = this._level.get(reported, near(1)) ?? reported;
    return html`<div class="level">
      <luxframe-slider
        filled
        .value=${level}
        label=${label}
        .valueText=${`${level}%`}
        style="--slider-fill: color-mix(in srgb, ${kindColor(s.entity_id)} 70%, transparent)"
        @input=${(e: CustomEvent<number>) => this._level.hold(e.detail)}
        @change=${(e: CustomEvent<number>) => this._setLevel(s, e.detail)}
      ></luxframe-slider>
      <span class="percent" aria-hidden="true">${level}%</span>
    </div>`;
  }

  private _renderSwitch(s: HassEntity, label: string) {
    const on = isActive(s);
    return html`<button class="switch" role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label}
      @click=${() => this._toggle(s)}></button>`;
  }

  /** A light group's own lights, each turned on and off by itself. */
  private _renderMembers(s: HassEntity) {
    const ids = s.attributes.entity_id;
    if (!Array.isArray(ids) || ids.length < 2) return nothing;
    const members = ids.map((id: string) => this.hass?.states[id]).filter((m): m is HassEntity => !!m);
    if (!members.length) return nothing;
    return html`<ul class="members" aria-label="Lights in ${resolve(this.hass, s.entity_id).name}">
      ${members.map((m) => {
        const { name } = resolve(this.hass, m.entity_id);
        return html`<li class=${isActive(m) ? 'active' : ''} style="--tile-color: ${kindColor(m.entity_id)}">
          <span class="member-icon">${stateIcon(this.hass, m, undefined, name)}</span>
          <span class="member-name">${name}</span>
          <span class="member-state muted">${stateLabel(this.hass, m)}</span>
          ${this._renderSwitch(m, `${name}`)}
        </li>`;
      })}
    </ul>`;
  }

  private _renderBody(s: HassEntity, name: string) {
    switch (domainOf(s.entity_id)) {
      case 'light':
        return html`${this._renderLevel(s, 'Brightness')}${this._renderMembers(s)}`;
      case 'fan':
        return this._renderLevel(s, 'Speed');
      case 'cover': {
        const features = Number(s.attributes.supported_features) || 0;
        return html`${this._renderLevel(s, 'Position')}
          <div class="buttons">
            ${features & COVER_OPEN
              ? html`<button class="chip" ?disabled=${s.state === 'open' || s.state === 'opening'}
                  @click=${() => this._call('cover', 'open_cover')}>Open</button>`
              : nothing}
            ${features & COVER_STOP
              ? html`<button class="chip" @click=${() => this._call('cover', 'stop_cover')}>Stop</button>`
              : nothing}
            ${features & COVER_CLOSE
              ? html`<button class="chip" ?disabled=${s.state === 'closed' || s.state === 'closing'}
                  @click=${() => this._call('cover', 'close_cover')}>Close</button>`
              : nothing}
          </div>`;
      }
      case 'lock':
        return html`<div class="buttons">
          ${s.state === 'locked'
            ? html`<luxframe-confirm-button label="Unlock" confirm-label="Tap again to unlock"
                @confirm=${() => this._call('lock', 'unlock')}></luxframe-confirm-button>`
            : html`<button class="pill on" ?disabled=${s.state === 'locking' || s.state === 'unlocking'}
                @click=${() => this._call('lock', 'lock')}>Lock ${name}</button>`}
        </div>`;
      default:
        return nothing;
    }
  }

  protected render() {
    const { name, area, stateObj: s } = resolve(this.hass, this.entityId ?? '');
    if (!s) return html`<div class="scrim closing"></div>`;
    const domain = domainOf(s.entity_id);
    const active = isActive(s);
    const level = this._level.get(levelOf(s) ?? undefined, near(1));
    const status = level !== undefined ? (level > 0 ? `${level}%` : 'Off') : stateLabel(this.hass, s);
    // A lock's button is its on and off; everything else has a switch in the header.
    const switchable = domain !== 'lock' && domain !== 'cover';

    return html`
      <div class="scrim ${this._closing ? 'closing' : ''}" @click=${this.close}></div>
      <div
        class="card ${this._closing ? 'closing' : ''}"
        role="dialog"
        aria-label=${name}
        tabindex="-1"
        style="--tile-color: ${kindColor(s.entity_id)}"
      >
        <div class="head">
          <span class="chip-icon ${active ? 'active' : ''}">${stateIcon(this.hass, s, undefined, name)}</span>
          <div class="words">
            <div class="name">${name}</div>
            <div class="state muted" aria-live="polite">${area ? `${area} · ${status}` : status}</div>
          </div>
          ${switchable ? this._renderSwitch(s, `${name}, ${active ? 'on' : 'off'}`) : nothing}
        </div>
        ${this._renderBody(s, name)}
        <button class="more" @click=${this._more}>
          ${icon('sliders', 18)} More controls
        </button>
      </div>
    `;
  }

  static styles = [
    controls,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 10;
        color: var(--lf-text);
        font-family: var(--lf-font);
      }

      .scrim {
        position: absolute;
        inset: 0;
        background: color-mix(in srgb, var(--lf-tint, #000) 20%, rgb(0 0 0 / 28%));
        -webkit-backdrop-filter: var(--lf-blur);
        backdrop-filter: var(--lf-blur);
        animation: fade var(--lf-fast) ease-out;
      }

      .card {
        position: absolute;
        top: 0;
        left: 0;
        box-sizing: border-box;
        width: min(340px, calc(100% - 24px));
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 16px;
        border-radius: var(--lf-radius);
        background: var(--lf-sheet, var(--lf-surface));
        -webkit-backdrop-filter: var(--lf-blur-strong);
        backdrop-filter: var(--lf-blur-strong);
        box-shadow: 0 18px 50px rgb(0 0 0 / 35%);
        outline: none;
        /* Hidden until it's been placed beside its tile. */
        visibility: hidden;
      }

      .card.placed {
        visibility: visible;
        animation: grow var(--lf-move) var(--lf-ease);
      }

      .scrim.closing,
      .card.closing {
        opacity: 0;
        transition: opacity 140ms ease-in;
      }

      .head {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .chip-icon {
        flex: none;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 14px;
        background: var(--lf-control);
        --mdc-icon-size: 26px;
        --state-icon-color: currentColor;
      }

      .chip-icon.active {
        color: var(--tile-color);
        background: color-mix(in srgb, var(--tile-color) 22%, transparent);
      }

      .words {
        flex: 1;
        min-width: 0;
      }

      .name {
        font-size: 18px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .state {
        font-size: 15px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .level {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .level luxframe-slider {
        flex: 1;
      }

      .percent {
        flex: none;
        min-width: 3.2em;
        text-align: right;
        font-size: 17px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }

      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .buttons .chip {
        flex: 1;
      }

      .buttons .pill,
      .buttons luxframe-confirm-button {
        flex: 1;
        min-width: 0;
      }

      .members {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .members li {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 48px;
      }

      .member-icon {
        flex: none;
        display: grid;
        place-items: center;
        width: 32px;
        --mdc-icon-size: 22px;
        --state-icon-color: currentColor;
      }

      .members li.active .member-icon {
        color: var(--tile-color);
      }

      .member-name {
        flex: 1;
        min-width: 0;
        font-size: 16px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .member-state {
        flex: none;
        font-size: 14px;
        font-variant-numeric: tabular-nums;
      }

      .more {
        align-self: flex-start;
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        margin: -6px 0 -8px -4px;
        padding: 0 4px;
        font-size: 15px;
        font-weight: 600;
        color: var(--lf-muted);
        background: none;
      }

      .glyph {
        font-size: 20px;
        font-weight: 600;
      }

      @keyframes fade {
        from {
          opacity: 0;
        }
      }

      @keyframes grow {
        from {
          opacity: 0;
          transform: scale(0.94);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .card.placed,
        .scrim {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-popover', LuxFramePopover);
