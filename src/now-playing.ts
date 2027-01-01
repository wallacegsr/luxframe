import { LitElement, css, html, nothing } from 'lit';
import { act } from './act';
import { define } from './define';
import { openDetail, resolve } from './entity';
import { t } from './i18n';
import { icon, type IconName } from './icons';
import './cassette';
import { deckStyles, deckStatus } from './cassette';
import { MEDIA, formatTime, mediaPosition, pickPlayer, supports } from './media';
import { DotCard, dotStyles } from './nothing/card';
import { pictogram } from './nothing/dots';
import { cells } from './nothing/gauges';
import type { DotGlyph } from './nothing/glyphs';
import { OnScreen } from './on-screen';
import { Pending, near } from './pending';
import { Story, storyStyles, wallOf, work } from './story/card';
import { recordPlayer } from './story/objects';
import { controls, cssUrl } from './theme';
import type { HomeAssistant, MediaStyle, TileSize } from './types';

/**
 * What a speaker is playing: artwork, title, artist, previous / play-pause /
 * next and volume, with buttons the speaker can't use dimmed. Follows
 * `entity`, or whichever speaker is playing (Music Assistant's first). A tap
 * on the artwork or title opens the speaker's details.
 *
 * `size` trims it for small tiles: `s` keeps the artwork and play/pause, `w`
 * drops the volume. `look: cassette` shows it as a tape, with the time
 * and speaker on a readout under it.
 */
/** The frame's picture for when there's no artwork, if it has one (`media_image`). */
const FALLBACK = 'var(--lf-media-image, none)';

export class LuxFrameNowPlaying extends LitElement {
  static properties = {
    hass: { attribute: false },
    entity: {},
    size: { reflect: true },
    look: { reflect: true },
    drawn: { type: Boolean, reflect: true },
    image: { attribute: false },
  };

  declare hass?: HomeAssistant;
  declare entity?: string;
  declare size: TileSize;
  declare look?: MediaStyle;
  /** A tile of its own, which Storybook draws a record player for, and Nothing lays out. */
  declare drawn: boolean;
  /** The tile's own picture for when there's no artwork. */
  declare image?: string;

  private _volume = new Pending<number>(this);
  private _story = new Story(this);
  private _dots = new DotCard(this);
  private _timer?: number;
  private _screen = new OnScreen(this, (shown) => shown && this._tickTape());

  constructor() {
    super();
    this.size = 'm';
    this.drawn = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // The tape's clock and reels move on by themselves while it plays, and so does how far along it is in dots.
    this._timer = window.setInterval(() => this._tickTape(), 1000);
  }

  private _tickTape(): void {
    if (!this._screen.shown || !(this._cassette || (this.drawn && this._dots.on && this.size !== 's'))) return;
    if (pickPlayer(this.hass, this.entity)?.state === 'playing') this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this._timer);
  }

  /** Shown as a tape: only where there's room for one. */
  private get _cassette(): boolean {
    return this.look === 'cassette' && (this.size === 'm' || this.size === 'l');
  }

  /** The frame's picture for when there's no artwork, as an address. */
  private get _fallback(): string | undefined {
    return /^url\(["']?(.+?)["']?\)$/.exec(getComputedStyle(this).getPropertyValue('--lf-media-image').trim())?.[1];
  }

  private _call(entityId: string, service: string, data: Record<string, unknown> = {}): Promise<boolean> {
    return act(this.hass, 'media_player', service, { entity_id: entityId, ...data });
  }

  private _openKey(e: KeyboardEvent, entityId: string): void {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    openDetail(this, entityId);
  }

  protected render() {
    const player = pickPlayer(this.hass, this.entity);
    const story = this.drawn && this._story.on;
    const dots = this.drawn && this._dots.on;
    if (!player && dots) return this._dots.message(t('No speakers'));
    if (!player) return story ? this._story.message(t('No speakers')) : html`<div class="empty muted">${t('No speakers')}</div>`;

    const a = player.attributes;
    const playing = player.state === 'playing';
    const active = playing || player.state === 'paused';
    const title = active ? (a.media_title ?? t('Playing')) : t('Nothing playing');
    const artist = active ? [a.media_artist, a.media_album_name].filter(Boolean).join(' · ') : '';
    // The full name: "Speaker" alone says nothing once the room is dropped.
    const name = a.friendly_name ?? resolve(this.hass, player.entity_id).name;
    const reported = typeof a.volume_level === 'number' ? Math.round(a.volume_level * 100) : undefined;
    const volume = this._volume.get(reported, near(1)) ?? reported ?? 0;
    const canPlayPause = playing ? supports(player, MEDIA.PAUSE) : supports(player, MEDIA.PLAY);
    const off = player.state === 'unavailable' || player.state === 'off';
    const art = a.entity_picture && active ? a.entity_picture : undefined;
    const id = player.entity_id;

    const playPause = html`<button class="round big" aria-label=${playing ? t('Pause') : t('Play')}
      ?disabled=${off || !canPlayPause}
      @click=${(e: Event) => {
        e.stopPropagation();
        this._call(id, 'media_play_pause');
      }}>
      ${icon(playing ? 'pause' : 'play', 30)}
    </button>`;

    const volumeSlider = html`<luxframe-slider
      filled
      label=${t('Volume')}
      .value=${volume}
      .valueText=${`${volume}%`}
      ?disabled=${off || !supports(player, MEDIA.VOLUME_SET)}
      @click=${(e: Event) => e.stopPropagation()}
      @input=${(e: CustomEvent<number>) => this._volume.hold(e.detail)}
      @change=${(e: CustomEvent<number>) => {
        this._volume.release(e.detail, this._call(id, 'volume_set', { volume_level: e.detail / 100 }));
      }}
    ></luxframe-slider>`;

    if (story) {
      const small = this.size === 's';
      const press = (glyph: IconName, label: string, service: string, usable: boolean, on?: boolean) =>
        work(icon(glyph, 26), label, () => this._call(id, service), { on, disabled: off || !usable });
      const toggle = press(playing ? 'pause' : 'play', playing ? t('Pause') : t('Play'), 'media_play_pause', canPlayPause, playing);
      return this._story.tile(
        {
          wall: wallOf(this.hass, id) ?? 'living',
          ...recordPlayer(playing, art ?? this.image ?? this._fallback),
          name: title,
          note: small ? undefined : artist,
          state: small ? (active && a.media_artist) || name : name,
          works: small
            ? toggle
            : html`${press('previous', t('Previous'), 'media_previous_track', active && supports(player, MEDIA.PREVIOUS))}${toggle}${press('next', t('Next'), 'media_next_track', active && supports(player, MEDIA.NEXT))}`,
          under: this.size === 'm' || this.size === 'l' ? html`${icon('speaker', 22)}${volumeSlider}` : undefined,
          lit: playing,
        },
        `${name}: ${title}`,
        () => openDetail(this, id),
      );
    }

    if (dots) {
      const { w, h, dense, low, wide, roomy, badge, small, pad } = this._dots.size;
      const shown = art ?? this.image ?? this._fallback;
      const picture = (size: number) => html`<span class="nt-art" style="width: ${size}px; height: ${size}px; border-radius: ${Math.round(Math.min(20, size * 0.24))}px; ${shown
        ? `background-image: ${cssUrl(shown)}`
        : ''}">${shown ? nothing : pictogram('note', size * 0.36, dense)}</span>`;
      const press = (glyph: DotGlyph, label: string, service: string, usable: boolean, cls = '', size?: number) =>
        this._dots.key(glyph, label, () => this._call(id, service), { cls, size, disabled: off || !usable });
      const toggle = (size?: number) => press(playing ? 'pause' : 'play', playing ? t('Pause') : t('Play'), 'media_play_pause', canPlayPause, active ? 'on' : '', size);
      const open = () => openDetail(this, id);
      const label = `${name}: ${title}`;
      if (this.size === 's' || low) {
        const key = Math.max(44, badge);
        return this._dots.tile(
          this._dots.front({
            badge: picture(low ? badge : Math.max(key, Math.min(h * 0.34, w * 0.34))),
            corner: toggle(key),
            topHigh: Math.max(key, Math.min(h * 0.34, w * 0.34)),
            name: title,
            state: (active && a.media_artist) || name,
          }),
          label,
          open,
          'deep',
        );
      }
      const duration = typeof a.media_duration === 'number' && a.media_duration > 0 ? a.media_duration : undefined;
      const position = active ? mediaPosition(player) : undefined;
      const along = duration && position !== undefined ? cells(position / duration, 30, 'along') : nothing;
      // As wide as there is for the three of them beside the artwork.
      const beside = w > h * 1.15;
      const share = roomy && w < 400 ? 0.4 : 0.5;
      const keys = Math.min(this._dots.size.key, roomy ? (beside ? ((w - pad * 2) * (1 - share) - pad - 16) / 3 : 52) : Infinity);
      const words = this._dots.name(title, w - pad * 2, 2).high + 7 + small * 2.7;
      return this._dots.tile(
        this._dots.dialed(
          picture,
          {
            name: title,
            state: artist || name,
            place: artist ? name : undefined,
            split: true,
            works: html`${press('previous', t('Previous'), 'media_previous_track', active && supports(player, MEDIA.PREVIOUS), '', keys)}${toggle(keys)}${press(
              'next',
              t('Next'),
              'media_next_track',
              active && supports(player, MEDIA.NEXT),
              '',
              keys,
            )}${wide && !roomy ? html`<div class="nt-along">${along}</div>` : nothing}`,
            under: roomy ? html`${along}<div class="nt-volume">${pictogram('volume', 21, dense)}${volumeSlider}</div>` : undefined,
          },
          { share, under: words + 10 + keys + 18 + 44 + (along === nothing ? 0 : 24) },
        ),
        label,
        open,
        'deep',
      );
    }

    // Swipes pass through what opens the details, so the quick panel can still be swiped away there.
    if (this.size === 's') {
      return html`
        <div
          class="small"
          role="button"
          tabindex="0"
          aria-label="${name}: ${title}"
          data-swipe
          style=${`background-image: ${art ? cssUrl(art) : FALLBACK}`}
          @click=${() => openDetail(this, id)}
          @keydown=${(e: KeyboardEvent) => this._openKey(e, id)}
        >
          <div class="shade"></div>
          <div class="title one">${title}</div>
          ${playPause}
        </div>
      `;
    }

    const transport = html`<div class="transport" role="group" aria-label=${t('Playback')}>
      <button class="round" aria-label=${t('Previous')} ?disabled=${!active || !supports(player, MEDIA.PREVIOUS)}
        @click=${() => this._call(id, 'media_previous_track')}>${icon('previous')}</button>
      ${playPause}
      <button class="round" aria-label=${t('Next')} ?disabled=${!active || !supports(player, MEDIA.NEXT)}
        @click=${() => this._call(id, 'media_next_track')}>${icon('next')}</button>
    </div>`;
    const volumeRow =
      this.size === 'w'
        ? nothing
        : html`<div class="volume">
            ${icon('speaker', 22)}
            ${volumeSlider}
          </div>`;

    if (this._cassette) {
      const duration = typeof a.media_duration === 'number' && a.media_duration > 0 ? a.media_duration : undefined;
      const position = active ? mediaPosition(player) : undefined;
      return html`
        <button class="tape" data-swipe data-face aria-label="${name}: ${title}" @click=${() => openDetail(this, id)}>
          <luxframe-cassette
            .art=${art}
            .song=${title}
            .artist=${artist}
            ?playing=${playing}
            .progress=${duration && position !== undefined ? position / duration : undefined}
          ></luxframe-cassette>
        </button>
        <div class="readout">
          <div class="cell">
            <span class="tag ${playing ? 'lit' : ''}">${deckStatus(player.state)}</span>
            <span class="clock">${position !== undefined ? formatTime(position) : '-:--'}${duration
              ? html`<small>${formatTime(duration)}</small>`
              : nothing}</span>
          </div>
          <div class="cell end">
            <span class="tag">${t('Speaker')}</span>
            <span class="value">${name}</span>
          </div>
        </div>
        ${transport} ${volumeRow}
      `;
    }

    return html`
      <button class="now" data-swipe data-face @click=${() => openDetail(this, id)}>
        <div class="art" style=${art ? `background-image: ${cssUrl(art)}` : ''}>
          ${art ? nothing : html`${icon('speaker', 30)}<span class="fallback"></span>`}
        </div>
        <div class="info">
          <div class="title">${title}</div>
          ${artist ? html`<div class="muted line">${artist}</div>` : nothing}
          <div class="muted line small-text">${name}</div>
        </div>
      </button>
      ${transport}
      ${volumeRow}
    `;
  }

  static styles = [
    controls,
    deckStyles,
    storyStyles,
    dotStyles,
    css`
    .nt-art {
      flex: none;
      display: grid;
      place-items: center;
      box-sizing: border-box;
      color: var(--dim);
      background: var(--plate) center / cover no-repeat;
    }

    .nt .cells.along {
      height: 6px;
    }

    .nt-along {
      flex: 1;
      min-width: 0;
      padding-left: 10px;
    }

    .nt-rest .nt-works:has(.nt-along) {
      align-self: stretch;
    }

    .nt-volume {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--dim);
    }

    .nt-main > .nt-words .nt-says {
      font-size: max(14px, var(--small));
    }

    :host {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 16px;
      min-width: 0;
      color: var(--lf-text);
      font-family: var(--lf-font);
    }

    :host([size='w']:not([drawn])) {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }

    /* The tape opens the speaker's details, like the artwork does. */
    .tape {
      display: block;
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
      padding: 0;
      border-radius: 18px;
      background: none;
      transition: transform var(--lf-fast);
    }

    .tape:active {
      transform: scale(0.98);
    }

    /*
     * In the quick panel (a size container), the tape leaves room for the
     * rest, so the panel fits on the screen without scrolling: on its side,
     * the dock, readout, buttons and volume beside it; upright, the
     * brightness, pinned tiles and Ask under it too. A tape is 63% as tall
     * as it's wide; 92% is the panel's tallest.
     */
    @container (orientation: landscape) {
      .tape {
        max-width: clamp(180px, (92cqh - 430px) * 100 / 63, 560px);
      }
    }

    @container (orientation: portrait) {
      .tape {
        max-width: clamp(180px, (92cqh - 720px) * 100 / 63, 560px);
      }
    }

    .empty {
      display: grid;
      place-items: center;
      min-height: 100px;
      font-size: 18px;
    }

    .muted {
      color: var(--lf-muted);
    }

    .now {
      display: flex;
      align-items: center;
      gap: 16px;
      min-width: 0;
      margin: 0;
      padding: 0;
      border-radius: var(--lf-radius-icon);
      text-align: left;
      background: none;
    }

    :host([size='w']) .now {
      flex: 1 1 auto;
    }

    .now:active .art,
    .small:active {
      transform: scale(0.96);
    }

    .art {
      transition: transform var(--lf-fast);
    }

    .art {
      position: relative;
      flex: none;
      display: grid;
      place-items: center;
      width: 88px;
      height: 88px;
      overflow: hidden;
      border-radius: var(--lf-radius-icon);
      background: var(--lf-control) center / cover no-repeat;
      color: var(--lf-muted);
    }

    /* With no artwork, the frame's picture for that over the icon, if it has one. */
    .fallback {
      position: absolute;
      inset: 0;
      background: var(--lf-media-image, none) center / cover no-repeat;
    }

    :host([size='w']) .art {
      width: 64px;
      height: 64px;
    }

    .info {
      min-width: 0;
    }

    .title {
      font-size: 20px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .line {
      font-size: 17px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .small-text {
      font-size: 15px;
    }

    .transport {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 22px;
    }

    :host([size='w']) .transport {
      gap: 10px;
    }

    .round.big {
      color: var(--lf-text-active);
      background: var(--lf-surface-active);
    }

    .volume {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--lf-muted);
    }

    .volume luxframe-slider {
      flex: 1;
      --slider-fill: var(--lf-surface-active);
    }

    /* A small tile: the artwork fills it, play/pause in the corner. */
    .small {
      position: relative;
      cursor: pointer;
      transition: transform var(--lf-fast);
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      align-items: flex-start;
      gap: 8px;
      padding: 12px;
      border-radius: inherit;
      background: center / cover no-repeat;
    }

    .shade {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: linear-gradient(transparent 35%, rgb(0 0 0 / 55%));
    }

    .small > :not(.shade) {
      position: relative;
    }

    .small:focus-visible {
      outline: 3px solid var(--lf-accent);
      outline-offset: -3px;
    }

    .small .round.big {
      width: 48px;
      height: 48px;
    }

    .one {
      max-width: 100%;
      font-size: 15px;
    }
  `,
  ];
}

define('luxframe-now-playing', LuxFrameNowPlaying);
