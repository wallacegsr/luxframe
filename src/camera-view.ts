import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { live } from 'lit/directives/live.js';
import { cameraStill } from './data';
import { define } from './define';
import { t } from './i18n';
import { cardHelpers } from './tiles/card';
import type { HassEntity, HomeAssistant } from './types';

const STILL_MS = 2000;
/** An empty picture. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
/** A camera that Home Assistant can stream as video: CameraEntityFeature.STREAM. */
const STREAM = 2;
/** Home Assistant's own player: WebRTC or HLS, whichever the camera has. */
const PLAYER = 'ha-camera-stream';
/** How long its code has to arrive. */
const PLAYER_MS = 10_000;
/** How long a page's camera has to show something. Home Assistant takes a while to start a stream nobody was watching. */
const START_MS = 30_000;

let player: Promise<boolean> | undefined;

/**
 * Whether Home Assistant's player is there to use. A dashboard gets its code
 * only with one of the cards that show a camera, so this asks for such a card
 * and never puts it on the page.
 */
function loadPlayer(camera: string): Promise<boolean> {
  return (player ??= askForPlayer(camera).then((there) => {
    // The next camera asks again.
    if (!there) player = undefined;
    return there;
  }));
}

async function askForPlayer(camera: string): Promise<boolean> {
  try {
    const helpers = await cardHelpers();
    if (!helpers) return false;
    helpers.createCardElement({ type: 'picture-entity', entity: camera });
  } catch {
    return false;
  }
  return Promise.race([
    customElements.whenDefined(PLAYER).then(() => true),
    new Promise<boolean>((done) => window.setTimeout(() => done(false), PLAYER_MS)),
  ]);
}

/** Where the picture comes from. */
type Way = 'loading' | 'player' | 'stream';

/**
 * A camera's picture, live: Home Assistant's own player for a camera it can
 * stream, else its motion JPEG stream, else a still every two seconds.
 *
 * `quiet` is for a camera on a page, over a still of its own: it fills its
 * place, shows nothing until there's a picture to show, and gives up on what
 * won't start. It fires `playing`, true with the first picture and false if
 * it's lost again, and `failed` when there's nothing left to try.
 */
export class LuxFrameCameraView extends LitElement {
  static properties = {
    hass: { attribute: false },
    stateObj: { attribute: false },
    controls: { type: Boolean },
    quiet: { type: Boolean, reflect: true },
    _tick: { state: true },
    _failed: { state: true },
    _player: { state: true },
    _playing: { state: true },
    _ratio: { state: true },
  };

  declare hass?: HomeAssistant;
  declare stateObj?: HassEntity;
  /** The player's own buttons: sound, full screen. */
  declare controls: boolean;
  declare quiet: boolean;
  declare _tick: number;
  /** What wouldn't load; the next best shows instead. */
  declare _failed: Way[];
  /** Whether Home Assistant's player is there, once that's known. */
  declare _player?: boolean;
  /** Quiet: there's a picture. */
  declare _playing: boolean;
  /** Quiet: the shape to fill, which the player has to be told. */
  declare _ratio?: number;

  private _timer?: number;
  /** Quiet: what's being waited for, and until when. */
  private _awaited?: Way;
  private _startTimer?: number;
  private _shape = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width && height) this._ratio = width / height;
  });

  constructor() {
    super();
    this.controls = false;
    this.quiet = false;
    this._tick = Date.now();
    this._failed = [];
    this._player = customElements.get(PLAYER) ? true : undefined;
    this._playing = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.requestUpdate();
    if (this.quiet) this._shape.observe(this);
    this._timer = window.setInterval(() => {
      if (!document.hidden && !this.quiet) this._tick = Date.now();
    }, STILL_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._shape.disconnect();
    window.clearInterval(this._timer);
    window.clearTimeout(this._startTimer);
    this._awaited = undefined;
    this._playing = false;
    // The browser goes on fetching a stream that's off the page, and allows only
    // a few at once. Drawn again, it starts over.
    this.renderRoot?.querySelector<HTMLImageElement>('img.stream')?.setAttribute('src', BLANK);
  }

  /** Drawn while it's off the page, it would start the stream it just stopped. */
  protected shouldUpdate(): boolean {
    return this.isConnected;
  }

  /** The best way left to show the camera; none leaves stills. */
  private get _way(): Way | undefined {
    const s = this.stateObj;
    if (!s || s.state === 'unavailable') return undefined;
    if ((s.attributes.supported_features ?? 0) & STREAM && this._player !== false && !this._failed.includes('player')) {
      return this._player ? 'player' : 'loading';
    }
    return s.attributes.access_token && !this._failed.includes('stream') ? 'stream' : undefined;
  }

  protected willUpdate(changed: PropertyValues): void {
    // Another camera's stream may load where the last one's wouldn't.
    const before = changed.get('stateObj') as HassEntity | undefined;
    if (before && before.entity_id !== this.stateObj?.entity_id) {
      this._failed = [];
      this._awaited = undefined;
      this._setPlaying(false);
    }
    if (this._way === 'loading') void loadPlayer(this.stateObj!.entity_id).then((there) => (this._player = there));
  }

  protected updated(): void {
    if (!this.quiet) return;
    const way = this._way;
    if (!way) {
      if (this.stateObj) this.dispatchEvent(new CustomEvent('failed'));
      return;
    }
    if (way === this._awaited) return;
    this._awaited = way;
    window.clearTimeout(this._startTimer);
    // Loading the player has a limit of its own.
    if (way !== 'loading') this._startTimer = window.setTimeout(() => this._fail(way), START_MS);
  }

  private _fail(way: Way): void {
    if (this._failed.includes(way)) return;
    this._failed = [...this._failed, way];
    this._setPlaying(false);
  }

  private _setPlaying(on: boolean): void {
    if (!this.quiet || on === this._playing) return;
    this._playing = on;
    this.dispatchEvent(new CustomEvent<boolean>('playing', { detail: on }));
  }

  private _started = (): void => {
    // Off the page, what loads is the empty picture.
    if (!this.isConnected) return;
    window.clearTimeout(this._startTimer);
    this._setPlaying(true);
  };

  /** Newer versions of the player say when they've given up. */
  private _onStatus = (e: Event): void => {
    if (this.quiet && (e as CustomEvent<{ disconnected?: string }>).detail?.disconnected === 'stream_failed') this._fail('player');
  };

  protected render() {
    const s = this.stateObj;
    if (!s) return nothing;
    const way = this._way;
    if (way === 'player') {
      return html`<ha-camera-stream class=${this._playing ? 'on' : ''} .hass=${this.hass} .stateObj=${s}
        .fitMode=${this.quiet ? 'cover' : undefined} .aspectRatio=${this.quiet ? this._ratio : undefined}
        ?controls=${this.controls} ?allow-exoplayer=${!this.quiet} muted
        @load=${this._started} @camera-stream-status-changed=${this._onStatus}></ha-camera-stream>`;
    }
    if (way === 'stream') {
      const url = `/api/camera_proxy_stream/${s.entity_id}?token=${s.attributes.access_token}`;
      return html`<img class="stream ${this._playing ? 'on' : ''}" src=${live(url)} alt=""
        @load=${this._started} @error=${() => this._fail('stream')} />`;
    }
    if (this.quiet) return nothing;
    if (s.state === 'unavailable') return html`<div class="message">${t('Camera unavailable')}</div>`;
    const still = cameraStill(s, this._tick);
    return still ? html`<img src=${still} alt="" />` : html`<div class="message">${t('No picture')}</div>`;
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

    :host([quiet]) {
      border-radius: 0;
      background: none;
      /* What it's on takes the taps, whatever the player does with them. */
      pointer-events: none;
      /* The player holds its video to the height of a dialog, unless told. */
      --video-max-height: none;
    }

    /* See-through rather than hidden: some browsers won't start a video that's hidden. */
    :host([quiet]) :is(img, ha-camera-stream) {
      object-fit: cover;
      opacity: 0;
    }

    :host([quiet]) .on {
      opacity: 1;
    }

    .message {
      font-size: 17px;
      color: var(--lf-muted);
    }
  `;
}

define('luxframe-camera-view', LuxFrameCameraView);
