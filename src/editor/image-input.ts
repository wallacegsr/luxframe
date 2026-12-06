import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { DEFAULT_PHOTOS } from '../data';
import { define } from '../define';
import { icon } from '../icons';
import { pictureUrl } from '../picture';
import type { HomeAssistant } from '../types';
import { editorStyles } from './sheet';
import { canUpload, takesUploads, uploadPicture, UPLOADS } from './upload';

// A picture's address, typed (/local/… for Home Assistant's www folder, or a
// web address), chosen from Home Assistant's media or uploaded into it, with
// a preview that says when it doesn't load.

interface MediaItem {
  title: string;
  media_content_id: string;
  media_class?: string;
  media_content_type?: string;
  can_expand?: boolean;
  children?: MediaItem[];
}

/** How many pictures a folder lists; more are left out. */
const SHOWN = 60;

/** A picture's address, rather than CSS. */
const isAddress = (value: string) => /^(\/|\.{1,2}\/|https?:|media-source:)\S*$/.test(value.trim()) && !/[()]/.test(value);

const isPicture = (item: MediaItem) => item.media_class === 'image' || !!item.media_content_type?.startsWith('image/');

/** A picture for a tile. Fires `image-change` with its address, or '' for none. */
export class LuxFrameImageInput extends LitElement {
  static properties = {
    hass: { attribute: false },
    value: {},
    label: {},
    placeholder: {},
    css: { type: Boolean },
    _typed: { state: true },
    _browsing: { state: true },
    _folders: { state: true },
    _items: { state: true },
    _broken: { state: true },
    _uploading: { state: true },
    _failed: { state: true },
    _uploaded: { state: true },
  };

  declare hass?: HomeAssistant;
  declare value: string | undefined;
  declare label: string;
  declare placeholder: string;
  /** Takes any CSS background too, such as a gradient, shown as a swatch. */
  declare css: boolean;
  /** What's in the field while it's being typed in. */
  declare private _typed: string | undefined;
  declare private _browsing: boolean;
  /** The media folders opened, the one shown last. */
  declare private _folders: MediaItem[];
  /** What's in the folder shown, or `error`; undefined while it loads. */
  declare private _items: MediaItem[] | 'error' | undefined;
  /** The address whose preview didn't load. */
  declare private _broken: string | undefined;
  declare private _uploading: boolean;
  /** Why the last upload didn't work. */
  declare private _failed: string | undefined;
  /** The picture uploaded last, and where it went. */
  declare private _uploaded: { id: string; where: string } | undefined;

  constructor() {
    super();
    this.label = 'Picture';
    this.placeholder = '';
    this._browsing = false;
    this._folders = [];
    this.css = false;
    this._uploading = false;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('value')) this._broken = undefined;
  }

  private _commit(text: string): void {
    this._typed = undefined;
    const next = text.trim();
    if (next !== (this.value ?? '')) {
      this.dispatchEvent(new CustomEvent('image-change', { detail: next, bubbles: true, composed: true }));
    }
  }

  private _chooseFile(): void {
    this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click();
  }

  /** Uploads the file chosen into the media folder open, or media/luxframe, and takes it. */
  private async _upload(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.hass) return;
    const here = this._browsing ? this._folders[this._folders.length - 1] : undefined;
    const into = here && takesUploads(here.media_content_id) ? here : undefined;
    this._uploading = true;
    this._failed = undefined;
    try {
      const id = await uploadPicture(this.hass, file, into?.media_content_id ?? UPLOADS);
      this._uploaded = { id, where: into ? into.title : 'the luxframe folder' };
      this._commit(id);
      if (into) this._open(into, true);
    } catch (err) {
      this._failed = err instanceof Error ? err.message : String(err);
    } finally {
      this._uploading = false;
    }
  }

  private _browse(): void {
    this._browsing = !this._browsing;
    if (this._browsing && !this._folders.length) this._open({ title: 'Media', media_content_id: DEFAULT_PHOTOS, can_expand: true });
  }

  private async _open(folder: MediaItem, back = false): Promise<void> {
    this._folders = back ? this._folders.slice(0, this._folders.indexOf(folder) + 1) : [...this._folders, folder];
    this._items = undefined;
    try {
      if (!this.hass?.callWS) throw new Error('No connection');
      const found = await this.hass.callWS<MediaItem>({
        type: 'media_source/browse_media',
        media_content_id: folder.media_content_id,
      });
      if (this._folders[this._folders.length - 1] !== folder) return;
      const children = found.children ?? [];
      this._items = [...children.filter((c) => c.can_expand), ...children.filter((c) => !c.can_expand && isPicture(c)).slice(0, SHOWN)];
    } catch {
      if (this._folders[this._folders.length - 1] === folder) this._items = 'error';
    }
  }

  private _renderBrowser() {
    const folders = this._folders;
    const here = folders[folders.length - 1];
    const items = this._items;
    return html`<div class="browser">
      <div class="where">
        ${folders.length > 1
          ? html`<button class="chip up" aria-label="Back to ${folders[folders.length - 2].title}"
              @click=${() => this._open(folders[folders.length - 2], true)}>${icon('back', 18)}</button>`
          : nothing}
        <span class="here">${here?.title ?? 'Media'}</span>
      </div>
      ${items === undefined
        ? html`<p class="note">Loading…</p>`
        : items === 'error'
          ? html`<p class="note warn">Home Assistant's media couldn't be opened.</p>`
          : !items.length
            ? html`<p class="note">No pictures or folders here.</p>`
            : html`<ul class="found">
                ${items.map((item) =>
                  item.can_expand
                    ? html`<li><button class="folder" @click=${() => this._open(item)}>
                        ${icon('folder', 28)}<span>${item.title}</span>
                      </button></li>`
                    : html`<li><button
                        class="pick ${item.media_content_id === this.value ? 'on' : ''}"
                        aria-pressed=${item.media_content_id === this.value}
                        @click=${() => this._commit(item.media_content_id)}
                      >
                        <span class="thumb">${this._thumb(item.media_content_id)}</span><span>${item.title}</span>
                      </button></li>`,
                )}
              </ul>`}
    </div>`;
  }

  private _thumb(ref: string) {
    const url = pictureUrl(this.hass, ref, this);
    return url ? html`<img src=${url} alt="" loading="lazy" decoding="async" />` : nothing;
  }

  protected render() {
    const text = this._typed ?? this.value ?? '';
    // CSS rather than a picture's address: shown as it is, not loaded.
    const swatch = this.css && !!this.value && !isAddress(this.value) ? this.value : undefined;
    const url = this._typed === undefined && !swatch ? pictureUrl(this.hass, this.value, this) : undefined;
    const broken = !!url && this._broken === url;
    return html`
      <span class="caption">${this.label}</span>
      <div class="field">
        <span class="preview ${this.value ? '' : 'empty'}" aria-hidden="true" style=${swatch ? `background: ${swatch}` : ''}>
          ${swatch
            ? nothing
            : url && !broken
            ? html`<img
                src=${url}
                alt=""
                @error=${() => (this._broken = url)}
                @load=${() => this._broken === url && (this._broken = undefined)}
              />`
            : icon('photo', 22)}
        </span>
        <input
          type="text"
          aria-label=${this.label}
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          placeholder=${this.placeholder}
          .value=${text}
          @input=${(e: Event) => (this._typed = (e.target as HTMLInputElement).value)}
          @change=${(e: Event) => this._commit((e.target as HTMLInputElement).value)}
          @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </div>
      ${broken
        ? html`<p class="note warn" role="status">
            This picture didn't load. A file in Home Assistant's www folder is at /local/ and its name, such as
            /local/rooms/kitchen.jpg.
          </p>`
        : nothing}
      <div class="row actions">
        <button class="chip" aria-expanded=${this._browsing} @click=${this._browse}>
          ${this._browsing ? 'Close media' : 'Choose from media…'}
        </button>
        ${canUpload(this.hass)
          ? html`<button class="chip" ?disabled=${this._uploading} @click=${this._chooseFile}>
                ${this._uploading ? 'Uploading…' : 'Upload…'}
              </button>
              <input type="file" accept="image/*" hidden @change=${this._upload} />`
          : nothing}
        ${this.value ? html`<button class="chip" @click=${() => this._commit('')}>Remove</button>` : nothing}
      </div>
      ${this._failed ? html`<p class="note warn" role="status">${this._failed}</p>` : nothing}
      ${this._uploaded && this._uploaded.id === this.value && !this._failed
        ? html`<p class="note" role="status">Uploaded to ${this._uploaded.where} in Home Assistant’s media.</p>`
        : nothing}
      ${this._browsing ? this._renderBrowser() : nothing}
    `;
  }

  static styles = [
    editorStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .caption {
        font-size: 15px;
        color: var(--lf-muted);
      }

      .field {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .preview {
        flex: none;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        overflow: hidden;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
        color: var(--lf-faint);
      }

      .preview img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .note {
        margin: 0;
        font-size: 14px;
        color: var(--lf-muted);
      }

      .note.warn {
        color: var(--lf-danger);
      }

      .browser {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control-row);
      }

      .where {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
      }

      .up {
        display: grid;
        place-items: center;
        width: 40px;
        min-height: 40px;
        padding: 0;
      }

      .here {
        font-weight: 600;
      }

      .found {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
        gap: 8px;
        max-height: 320px;
        margin: 0;
        padding: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        list-style: none;
      }

      .found button {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        width: 100%;
        padding: 8px;
        border: 0;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
        color: var(--lf-text);
        font: inherit;
        font-size: 13px;
        cursor: pointer;
      }

      .found button.on {
        box-shadow: inset 0 0 0 2px var(--lf-accent);
      }

      .found button > span:last-child {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .folder {
        justify-content: center;
        min-height: 110px;
        color: var(--lf-muted);
      }

      .thumb {
        width: 100%;
        aspect-ratio: 4 / 3;
        overflow: hidden;
        border-radius: 8px;
        background: var(--lf-control-row);
      }

      .thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    `,
  ];
}

define('luxframe-image-input', LuxFrameImageInput);
