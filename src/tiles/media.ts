import { css, html, nothing } from 'lit';
import '../camera-view';
import { CardThemeWatch } from '../card-theme';
import { cameraStill } from '../data';
import { define } from '../define';
import { openDetail, resolve } from '../entity';
import { t } from '../i18n';
import { VideoTurn } from '../live-video';
import { DotCard, dotStyles } from '../nothing/card';
import '../now-playing';
import '../slideshow';
import { OnScreen } from '../on-screen';
import { pictureUrl } from '../picture';
import { Story, storyStyles, wallOf } from '../story/card';
import { paletteStyle } from '../story/palette';
import { cssUrl, glass, tileBase } from '../theme';
import type { CameraTileConfig, HassEntity, NowPlayingTileConfig, PhotoTileConfig } from '../types';
import { SizedTile } from './sized';
import { shownName } from './title';

const CAMERA_REFRESH_MS = 10_000;

/** A speaker's now playing, on glass; `image` for when there's no artwork. */
export class LuxFrameNowPlayingTile extends SizedTile {
  declare config?: NowPlayingTileConfig;

  private _theme = new CardThemeWatch(this);

  protected render() {
    // Its own picture for no artwork, over the frame's.
    const own = pictureUrl(this.hass, this.config?.image, this);
    if (this._theme.drawn) {
      return html`<luxframe-now-playing drawn class="whole" .hass=${this.hass} .entity=${this.config?.entity} .size=${this.size} .image=${own}>
      </luxframe-now-playing>`;
    }
    return html`<div class="tile glass" style=${own ? `--lf-media-image: ${cssUrl(own)}` : ''}>
      <luxframe-now-playing .hass=${this.hass} .entity=${this.config?.entity} .size=${this.size}>
      </luxframe-now-playing>
    </div>`;
  }

  static styles = [
    tileBase,
    glass,
    css`
      .tile {
        display: flex;
        flex-direction: column;
      }

      luxframe-now-playing {
        flex: 1;
        padding: 16px;
      }

      :host luxframe-now-playing.whole {
        display: block;
        height: 100%;
        padding: 0;
      }

      :host([size='s']) luxframe-now-playing {
        padding: 0;
        border-radius: inherit;
      }
    `,
  ];
}

/**
 * A camera's still, refreshed every ten seconds while on screen, with its
 * name. With `live` it plays there and then, when it's its turn, with a dot by
 * the name for as long as it does. A tap opens it large and live, with what
 * its device senses.
 */
export class LuxFrameCameraTile extends SizedTile {
  static properties = { ...SizedTile.properties, _tick: { state: true }, _playing: { state: true } };

  declare config?: CameraTileConfig;
  declare _tick: number;
  /** Its video has a picture to show, in place of the still. */
  declare _playing: boolean;

  private _timer?: number;
  /** Back on screen, a still from before it left is out of date. */
  private _screen = new OnScreen(this, (shown) => {
    if (shown) this._refresh(CAMERA_REFRESH_MS);
    if (this.config?.live) this.requestUpdate();
  });
  private _turn = new VideoTurn(this);
  private _story = new Story(this);
  private _dots = new DotCard(this);
  /** It's to play live here, and Home Assistant could show it. */
  private _live = false;

  constructor() {
    super();
    this._tick = Date.now();
    this._playing = false;
  }

  private get _camera(): HassEntity | undefined {
    const id = this.config?.entity;
    return id ? this.hass?.states[id] : undefined;
  }

  /** Asks for a new still if someone could see it, and the last is at least `age` old. */
  private _refresh(age = 0): void {
    if (!document.hidden && !this._playing && this._screen.shown && Date.now() - this._tick >= age) this._tick = Date.now();
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._timer = window.setInterval(() => this._refresh(), CAMERA_REFRESH_MS);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this._timer);
  }

  protected willUpdate(): void {
    const state = this._camera?.state;
    // Home Assistant gone, its streams are too; starting over picks them up again.
    this._live = !!this.config?.live && !!state && !['unavailable', 'off'].includes(state) && this.hass?.connected !== false;
    this._turn.want(this._live && this._screen.shown);
    if (this._playing && !(this._live && this._turn.mine)) {
      this._playing = false;
      // The last still is from before it played.
      this._tick = Date.now();
    }
  }

  protected render() {
    const s = this._camera;
    if (!s && this._dots.on) return this._dots.message(t('No camera'));
    if (!s) return this._story.on ? this._story.message(t('No camera')) : html`<div class="tile glass message muted">${t('No camera')}</div>`;
    const { name } = resolve(this.hass, s.entity_id);
    const still = s.state === 'unavailable' ? undefined : cameraStill(s, this._tick);
    const title = shownName(this.config, name);
    const playing = this._playing;
    // On its own, where there's no name to go before.
    const light = playing ? html`<span class="dot ${title ? '' : 'alone'}"></span>` : nothing;
    const label = playing ? t('{name} camera, live', { name }) : t('{name} camera', { name });
    const view = html`
      ${playing
        ? nothing
        : still
          ? html`<img src=${still} alt="" />`
          : html`<div class="message muted">${t('Camera unavailable')}</div>`}
      ${this._live && this._turn.mine
        ? html`<luxframe-camera-view quiet .hass=${this.hass} .stateObj=${s}
            @playing=${(e: CustomEvent<boolean>) => (this._playing = e.detail)}
            @failed=${() => this._turn.failed()}></luxframe-camera-view>`
        : nothing}`;
    // In Storybook, a framed picture with its name on a plate.
    if (this._story.on) {
      return html`<div class="story hung" style=${paletteStyle(wallOf(this.hass, s.entity_id) ?? 'plain')} role="button" tabindex="0" aria-label=${label}
        @click=${() => openDetail(this, s.entity_id)}>
        <div class="view">${view}</div>
        ${title || playing ? html`<div class="plate">${light}${title}</div>` : nothing}
      </div>`;
    }
    // In Nothing, a rounded one, with its name in dots and a red light while it's live.
    if (this._dots.on) {
      return this._dots.tile(
        html`<div class="view">${view}</div>${title || playing
          ? html`<div class="nt-plate">${playing ? this._dots.lamp(true) : nothing}${this._dots.name(title, this._dots.size.w - (playing ? 92 : 62), 1, 0.9).words}</div>`
          : nothing}`,
        label,
        () => openDetail(this, s.entity_id),
        'framed',
      );
    }
    return html`
      <div class="tile glass ${playing ? 'playing' : ''}" role="button" tabindex="0" aria-label=${label}
        @click=${() => openDetail(this, s.entity_id)}>
        ${view}
        ${title || playing ? html`<div class="name">${light}${title}</div>` : nothing}
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    dotStyles,
    css`
      .tile {
        cursor: pointer;
        outline: none;
      }

      .tile:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      luxframe-camera-view {
        position: absolute;
        inset: 0;
      }

      /* The picture covers the glass, which would be blurred again with every frame. */
      .playing {
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }

      .message {
        display: grid;
        place-items: center;
        height: 100%;
        padding: 12px;
        text-align: center;
      }

      .name {
        position: absolute;
        left: 12px;
        bottom: 10px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 15px;
        font-weight: 600;
        color: #fff;
        background: rgb(0 0 0 / 45%);
      }

      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-right: 7px;
        border-radius: 50%;
        vertical-align: 1px;
        background: #ff453a;
      }

      .dot.alone {
        margin-right: 0;
      }
    `,
  ];
}

/** Photos from a media folder, crossfading. */
export class LuxFramePhotoTile extends SizedTile {
  declare config?: PhotoTileConfig;

  private _story = new Story(this);
  private _dots = new DotCard(this);

  protected render() {
    const story = this._story.on;
    const dots = this._dots.on;
    const photos = html`<luxframe-slideshow class=${story || dots ? 'view' : 'tile'} .hass=${this.hass} .folder=${this.config?.folder}
      .album=${this.config?.album} .interval=${this.config?.interval ?? 30}></luxframe-slideshow>`;
    if (dots) return this._dots.tile(photos, t('Photos'), undefined, 'framed still');
    return story ? html`<div class="story hung" style=${paletteStyle('plain')}>${photos}</div>` : photos;
  }

  static styles = [tileBase, storyStyles, dotStyles];
}

define('luxframe-now-playing-tile', LuxFrameNowPlayingTile);
define('luxframe-camera-tile', LuxFrameCameraTile);
define('luxframe-photo-tile', LuxFramePhotoTile);
