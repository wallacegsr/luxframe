import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { DEFAULT_PHOTOS, IMMICH_ROOT, immichAlbums, type PhotoAlbum } from '../data';
import { define } from '../define';
import { t } from '../i18n';
import { shortTime } from '../time';
import type { HomeAssistant, PhotoSource } from '../types';
import { editorStyles } from './sheet';

/** Seconds to choose from. */
const INTERVALS = [10, 30, 60, 300, 900, 3600];
const DEFAULT_INTERVAL = 30;
const MEDIA = 'media-source://media_source/';

/** What a photo tile or the photos page shows, and for how long each. */
export type PhotoSettings = PhotoSource & { interval?: number };

/**
 * Where photos come from (a media folder, or an Immich album through Home
 * Assistant's Immich integration) and how long each one shows. Fires
 * `change` with the fields that changed; undefined ones go back to the default.
 */
export class LuxFramePhotoSettings extends LitElement {
  static properties = {
    hass: { attribute: false },
    value: { attribute: false },
    _albums: { state: true },
  };

  declare hass?: HomeAssistant;
  declare value?: PhotoSettings;
  /** Immich's albums; undefined while they're being read. */
  declare _albums?: PhotoAlbum[];

  private _looking = false;

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('hass') && this.hass && !this._looking) {
      this._looking = true;
      void immichAlbums(this.hass).then((found) => (this._albums = found));
    }
  }

  private _set(changes: PhotoSettings): void {
    this.dispatchEvent(new CustomEvent('change', { detail: changes }));
  }

  /** The album shown now, by its folder or by the name written in YAML. */
  private _albumOn(a: PhotoAlbum): boolean {
    const { folder, album } = this.value ?? {};
    if (album) return a.title.toLowerCase() === album.trim().toLowerCase() || a.id === album || a.id.endsWith(`|${album}`);
    return folder === a.id;
  }

  protected render() {
    const value = this.value ?? {};
    const albums = this._albums ?? [];
    const fromAlbum = !!value.album || !!value.folder?.startsWith(IMMICH_ROOT);
    const known = albums.some((a) => this._albumOn(a));
    const interval = value.interval ?? DEFAULT_INTERVAL;
    const folder = (value.folder ?? DEFAULT_PHOTOS).replace(MEDIA, '');

    return html`
      <h3>${t('Photos from')}</h3>
      <div class="row" role="group" aria-label=${t('Photos from')}>
        <button class="chip ${fromAlbum ? '' : 'on'}" aria-pressed=${!fromAlbum}
          @click=${() => this._set({ folder: undefined, album: undefined })}>${t('Media folder')}</button>
        ${albums.map(
          (a) => html`<button class="chip ${this._albumOn(a) ? 'on' : ''}" aria-pressed=${this._albumOn(a)}
            @click=${() => this._set({ folder: a.id, album: undefined })}>${a.title}</button>`,
        )}
        ${fromAlbum && !known && this._albums
          ? html`<button class="chip on" aria-pressed="true">${value.album ?? t('Immich album')}</button>`
          : nothing}
      </div>
      ${!this._albums
        ? html`<p class="muted hint">${t('Looking for Immich albums…')}</p>`
        : albums.length
          ? nothing
          : html`<p class="muted hint">
              ${t('To show an Immich album, add Home Assistant’s Immich integration with your server’s address and an API key. Its albums then appear here.')}
            </p>`}
      ${fromAlbum
        ? nothing
        : html`<label class="field">
            ${t('Folder under My media')}
            <input type="text" placeholder="local" .value=${folder}
              @change=${(e: Event) => {
                const typed = (e.target as HTMLInputElement).value.trim().replace(/^\/+|\/+$/g, '');
                const id = !typed || typed === 'local' ? undefined : typed.startsWith('media-source://') ? typed : MEDIA + typed;
                this._set({ folder: id, album: undefined });
              }} />
          </label>`}
      <h3>${t('Each photo for')}</h3>
      <div class="row" role="group" aria-label=${t('Each photo for')}>
        ${INTERVALS.map(
          (s) => html`<button class="chip ${interval === s ? 'on' : ''}" aria-pressed=${interval === s}
            @click=${() => this._set({ interval: s === DEFAULT_INTERVAL ? undefined : s })}>${shortTime(s)}</button>`,
        )}
        ${INTERVALS.includes(interval)
          ? nothing
          : html`<button class="chip on" aria-pressed="true">${shortTime(interval)}</button>`}
      </div>
    `;
  }

  static styles = [
    editorStyles,
    css`
      .hint {
        margin: 8px 0 0;
        font-size: 15px;
      }

      .field {
        margin-top: 14px;
      }
    `,
  ];
}

define('luxframe-photo-settings', LuxFramePhotoSettings);
