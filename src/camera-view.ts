import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { live } from 'lit/directives/live.js';
import { cameraStill } from './data';
import { define } from './define';
import type { HassEntity, HomeAssistant } from './types';

const STILL_MS = 2000;
/** An empty picture. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

/**
 * A camera's picture, live: Home Assistant's own stream where it's loaded,
 * else its motion JPEG stream, else a still every two seconds.
 */
export class LuxFrameCameraView extends LitElement {
  static properties = {
    hass: { attribute: false },
    stateObj: { attribute: false },
    controls: { type: Boolean },
    _tick: { state: true },
    _failed: { state: true },
  };

  declare hass?: HomeAssistant;
  declare stateObj?: HassEntity;
  /** The player's own buttons: sound, full screen. */
  declare controls: boolean;
  declare _tick: number;
  /** The live stream wouldn't load; fall back to stills. */
  declare _failed: boolean;

  private _timer?: number;

  constructor() {
    super();
    this.controls = false;
    this._tick = Date.now();
    this._failed = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.requestUpdate();
    this._timer = window.setInterval(() => {
      if (!document.hidden) this._tick = Date.now();
    }, STILL_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this._timer);
    // The browser goes on fetching a stream that's off the page, and allows only
    // a few at once. Drawn again, it starts over.
    this.renderRoot?.querySelector<HTMLImageElement>('img.stream')?.setAttribute('src', BLANK);
  }

  protected willUpdate(changed: PropertyValues): void {
    // Another camera's stream may load where the last one's wouldn't.
    const before = changed.get('stateObj') as HassEntity | undefined;
    if (before && before.entity_id !== this.stateObj?.entity_id) this._failed = false;
  }

  protected render() {
    const s = this.stateObj;
    if (!s) return nothing;
    if (s.state === 'unavailable') return html`<div class="message">Camera unavailable</div>`;
    if (customElements.get('ha-camera-stream')) {
      return html`<ha-camera-stream .hass=${this.hass} .stateObj=${s} ?controls=${this.controls} muted
        allow-exoplayer></ha-camera-stream>`;
    }
    const token = s.attributes.access_token;
    if (token && !this._failed) {
      return html`<img class="stream" src=${live(`/api/camera_proxy_stream/${s.entity_id}?token=${token}`)} alt=""
        @error=${() => (this._failed = true)} />`;
    }
    const still = cameraStill(s, this._tick);
    return still ? html`<img src=${still} alt="" />` : html`<div class="message">No picture</div>`;
  }

  static styles = css`
    :host {
      display: grid;
      place-items: center;
      min-height: 0;
      overflow: hidden;
      border-radius: var(--lf-radius);
      background: rgb(0 0 0 / 40%);
    }

    img,
    ha-camera-stream {
      display: block;
      width: 100%;
      height: 100%;
      min-height: 0;
      object-fit: contain;
    }

    .message {
      font-size: 17px;
      color: var(--lf-muted);
    }
  `;
}

define('luxframe-camera-view', LuxFrameCameraView);
