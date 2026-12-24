import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import '../camera-view';
import { define } from '../define';
import { t } from '../i18n';
import { icon } from '../icons';
import { controls } from '../theme';
import type { HomeAssistant } from '../types';
import type { Call } from './calls';

/** A tap this soon after it opened was meant for what it covered. */
const SETTLE_MS = 500;

/**
 * Who's at the door: a camera's live picture over whatever page is up, with
 * the alert that raised it. It goes away by itself; a tap on the picture
 * opens the camera's own view, which stays. ✕, a tap outside or Escape closes
 * it. It never takes the focus, so what's being typed isn't interrupted.
 *
 * Fires `close`, and `open` for the camera's own view.
 */
export class LuxFrameCameraPopup extends LitElement {
  static properties = {
    hass: { attribute: false },
    call: { attribute: false },
  };

  declare hass?: HomeAssistant;
  declare call?: Call;

  private _opened = 0;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('keydown', this._onKey, true);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey, true);
  }

  protected willUpdate(changed: PropertyValues): void {
    const before = changed.get('call') as Call | undefined;
    if (changed.has('call') && before?.key !== this.call?.key) this._opened = performance.now();
  }

  private _onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    this._fire('close');
  };

  private _fire(name: 'close' | 'open'): void {
    this.dispatchEvent(new CustomEvent(name));
  }

  /** A tap on the picture or beside it, once there's been time to see it. */
  private _tap(name: 'close' | 'open'): void {
    if (performance.now() - this._opened >= SETTLE_MS) this._fire(name);
  }

  protected render() {
    const { call } = this;
    const camera = call?.camera ? this.hass?.states[call.camera] : undefined;
    if (!call || !camera) return nothing;
    return html`
      <div class="scrim" @click=${() => this._tap('close')}></div>
      <section class="card" role="dialog" aria-label=${call.text}>
        <header>
          <span class="mark" aria-hidden="true">${icon('camera', 24)}</span>
          <h2 role="alert">${call.text}</h2>
          <button class="round small close" aria-label=${t('Close')} @click=${() => this._fire('close')}>✕</button>
        </header>
        <button class="picture" aria-label=${t('Open the camera')} @click=${() => this._tap('open')}>
          <luxframe-camera-view .hass=${this.hass} .stateObj=${camera}></luxframe-camera-view>
        </button>
        ${call.until === Infinity ? nothing : html`<p class="muted">${t('Tap the picture to keep watching')}</p>`}
      </section>
    `;
  }

  static styles = [
    controls,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 25;
        container-type: size;
        display: grid;
        place-items: center;
        color: var(--lf-text);
        font-family: var(--lf-font);
      }

      .scrim {
        position: absolute;
        inset: 0;
        background: rgb(0 0 0 / 45%);
        -webkit-backdrop-filter: var(--lf-blur);
        backdrop-filter: var(--lf-blur);
        animation: fade var(--lf-fast) ease-out;
      }

      .card {
        position: relative;
        box-sizing: border-box;
        /* As wide as fits with all of a 16:9 picture on screen. */
        width: min(960px, calc(100% - 32px), calc((100cqh - 190px) * 16 / 9));
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 16px;
        border-radius: calc(var(--lf-radius) + 6px);
        background: var(--lf-sheet, var(--lf-surface));
        -webkit-backdrop-filter: var(--lf-blur-strong);
        backdrop-filter: var(--lf-blur-strong);
        box-shadow: 0 18px 50px rgb(0 0 0 / 40%);
        animation: rise var(--lf-move) var(--lf-ease);
      }

      header {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .mark {
        flex: none;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        color: #fff;
        background: var(--lf-accent);
      }

      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        font-size: 22px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      .picture {
        display: block;
        width: 100%;
        padding: 0;
        border-radius: var(--lf-radius);
        background: none;
      }

      luxframe-camera-view {
        aspect-ratio: 16 / 9;
        background: #000;
        /* The button under it takes the taps, whatever the player does with them. */
        pointer-events: none;
      }

      p {
        margin: 0;
        font-size: 15px;
        text-align: center;
      }

      @keyframes fade {
        from {
          opacity: 0;
        }
      }

      @keyframes rise {
        from {
          opacity: 0;
          transform: translateY(16px) scale(0.97);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .scrim,
        .card {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-camera-popup', LuxFrameCameraPopup);
