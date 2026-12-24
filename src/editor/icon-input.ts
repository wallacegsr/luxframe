import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { define } from '../define';
import { t } from '../i18n';
import { iconFile, isIconFile } from '../icon';
import type { HomeAssistant } from '../types';
import { editorStyles } from './sheet';
import { canUpload, ICON_SIDE, uploadPicture, UPLOADS } from './upload';

// A field for an icon's name that lists the icons matching what's typed:
// "mdi:cof" shows mdi:coffee, mdi:coffee-maker and the rest. The names come
// from Home Assistant itself, so every icon it can draw is there, with any
// custom icon sets installed. An icon file of your own (/local/icons/cozy.svg)
// goes in as it is, shown at the field's start, or is uploaded from the
// device into Home Assistant's media, in media/luxframe/icons.

interface IconEntry {
  name: string;
  keywords?: string[];
}

interface CustomIconSet {
  getIconList?: () => Promise<IconEntry[]>;
}

declare global {
  interface Window {
    customIcons?: Record<string, CustomIconSet>;
  }
}

/** Home Assistant's list of Material Design icons, served with its frontend. */
const MDI_LIST = '/static/mdi/iconList.json';
/** How many matches show at once; more letters narrow them down. */
const SHOWN = 40;

let loading: Promise<IconEntry[]> | undefined;

/** Every icon Home Assistant knows, fetched once, the first time a field asks. */
function iconList(): Promise<IconEntry[]> {
  loading ??= Promise.all([mdiIcons(), customIcons()]).then(([mdi, custom]) => {
    const all = [...mdi, ...custom];
    // Nothing came, so ask again next time rather than keep nothing.
    if (!all.length) loading = undefined;
    return all;
  });
  return loading;
}

async function mdiIcons(): Promise<IconEntry[]> {
  try {
    const response = await fetch(MDI_LIST);
    if (!response.ok) return [];
    const icons = (await response.json()) as IconEntry[];
    return icons.map(({ name, keywords }) => ({ name: `mdi:${name}`, keywords }));
  } catch {
    return [];
  }
}

/** Icon sets added to Home Assistant, such as hass-hue-icons, that list their icons. */
async function customIcons(): Promise<IconEntry[]> {
  const sets = Object.entries(window.customIcons ?? {});
  const lists = await Promise.all(
    sets.map(async ([prefix, set]) => {
      try {
        const icons = (await set.getIconList?.()) ?? [];
        return icons.map(({ name, keywords }) => ({ name: `${prefix}:${name}`, keywords }));
      } catch {
        return [];
      }
    }),
  );
  return lists.flat();
}

/**
 * The icons matching `query`, best first: those whose name starts with it,
 * then those whose name holds it, then those it describes, as "cup" does
 * mdi:coffee.
 */
/**
 * Whether Home Assistant has an icon by this name. Only names from a set
 * that lists its icons can be checked; any other is taken on trust.
 */
export function isKnownIcon(icons: IconEntry[], name: string): boolean {
  const full = name.startsWith('hass:') ? `mdi:${name.slice(5)}` : name;
  const prefix = full.slice(0, full.indexOf(':') + 1);
  if (!prefix) return false;
  let listed = false;
  for (const icon of icons) {
    if (icon.name === full) return true;
    listed ||= icon.name.startsWith(prefix);
  }
  return !listed;
}

export function matchIcons(icons: IconEntry[], query: string, limit = SHOWN): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, '-');
  if (!q) return [];
  // "cup" and "mdi:cup" both look among the keywords.
  const word = q.slice(q.indexOf(':') + 1).replace(/-/g, ' ');
  const tiers: string[][] = [[], [], []];
  for (const { name, keywords } of icons) {
    const bare = name.slice(name.indexOf(':') + 1);
    if (name.startsWith(q) || bare.startsWith(q)) tiers[0].push(name);
    else if (name.includes(q)) tiers[1].push(name);
    else if (word && tiers[2].length < limit && keywords?.some((k) => k.toLowerCase().includes(word))) tiers[2].push(name);
    if (tiers[0].length >= limit) break;
  }
  return tiers.flat().slice(0, limit);
}

/** An icon's name or file, typed or chosen from those matching. Fires `icon-change` with it, or '' for none. */
export class LuxFrameIconInput extends LitElement {
  static properties = {
    hass: { attribute: false },
    value: {},
    placeholder: {},
    label: {},
    _typed: { state: true },
    _icons: { state: true },
    _uploading: { state: true },
    _failed: { state: true },
  };

  /** For an icon file in Home Assistant's media, to show it. */
  declare hass?: HomeAssistant;
  declare value: string | undefined;
  declare placeholder: string;
  declare label: string;
  /** What's in the field while it's being typed in; undefined when it shows the value. */
  declare private _typed: string | undefined;
  declare private _icons: IconEntry[] | undefined;
  declare private _uploading: boolean;
  /** Why the last upload didn't work. */
  declare private _failed: string | undefined;

  constructor() {
    super();
    this.placeholder = '';
    this.label = t('Icon');
    this._uploading = false;
  }

  private _chooseFile(): void {
    this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click();
  }

  /** Uploads the file chosen into media/luxframe/icons, small, and takes it. */
  private async _upload(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.hass) return;
    this._uploading = true;
    this._failed = undefined;
    try {
      this._commit(await uploadPicture(this.hass, file, `${UPLOADS}/icons`, ICON_SIDE));
    } catch (err) {
      this._failed = err instanceof Error ? err.message : String(err);
    } finally {
      this._uploading = false;
    }
  }

  protected updated(changed: PropertyValues<this>) {
    // Check a name already chosen as soon as the field shows it.
    if (changed.has('value') && this.value) this._load();
  }

  private _load() {
    if (this._icons) return;
    iconList().then((icons) => {
      if (icons.length) this._icons = icons;
    });
  }

  private _input(e: Event) {
    this._typed = (e.target as HTMLInputElement).value;
    this._load();
  }

  private _commit(name: string) {
    this._typed = undefined;
    const next = name.trim();
    if (next !== (this.value ?? '')) {
      this.dispatchEvent(new CustomEvent('icon-change', { detail: next, bubbles: true, composed: true }));
    }
  }

  private _key(e: KeyboardEvent) {
    const field = e.target as HTMLInputElement;
    if (e.key === 'Enter') {
      // A name that's only begun, such as mdi:cof, takes the first match.
      const typed = field.value.trim();
      const first =
        this._icons && typed && !isIconFile(typed) && !isKnownIcon(this._icons, typed) ? matchIcons(this._icons, typed, 1)[0] : undefined;
      this._commit(first ?? typed);
      field.blur();
    } else if (e.key === 'Escape' && this._typed !== undefined) {
      e.stopPropagation();
      this._typed = undefined;
      field.value = this.value ?? '';
    }
  }

  protected render() {
    const text = this._typed ?? this.value ?? '';
    // A file isn't looked up among Home Assistant's icons.
    const typingFile = isIconFile(this._typed);
    const file = isIconFile(this.value);
    const found = this._typed !== undefined && this._icons && !typingFile ? matchIcons(this._icons, this._typed) : [];
    const draws = !!customElements.get('ha-icon');
    const unknown = this._typed === undefined && !!this.value && !file && !!this._icons && !isKnownIcon(this._icons, this.value);
    const none = !!this._typed?.trim() && !typingFile && !!this._icons && !found.length;
    const uploads = canUpload(this.hass);
    return html`
      <div class="field ${uploads ? 'uploads' : ''}">
        ${file
          ? html`<span class="now">${iconFile(this.hass, this.value!, this)}</span>`
          : draws && this.value
            ? html`<ha-icon class="now" .icon=${this.value}></ha-icon>`
            : nothing}
        <input
          type="text"
          aria-label=${this.label}
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          placeholder=${this.placeholder}
          .value=${text}
          @focus=${this._load}
          @input=${this._input}
          @keydown=${this._key}
          @blur=${(e: Event) => this._typed !== undefined && this._commit((e.target as HTMLInputElement).value)}
        />
        ${uploads
          ? html`<button
                class="upload"
                aria-label=${this._uploading ? t('Uploading the icon') : t('Upload an icon')}
                title=${t('Upload an icon')}
                ?disabled=${this._uploading}
                @click=${this._chooseFile}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path
                    d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
              <input type="file" accept="image/svg+xml,image/png,image/webp,image/gif,image/jpeg" hidden @change=${this._upload} />`
          : nothing}
      </div>
      ${this._uploading ? html`<p class="note" role="status">${t('Uploading…')}</p>` : nothing}
      ${this._failed ? html`<p class="note warn" role="status">${this._failed}</p>` : nothing}
      ${found.length
        ? html`<ul class="found" role="listbox" aria-label=${t('Matching icons')}>
            ${found.map(
              (name) => html`<li role="option" aria-selected="false">
                <button
                  @pointerdown=${(e: Event) => e.preventDefault()}
                  @mousedown=${(e: Event) => e.preventDefault()}
                  @click=${() => this._commit(name)}
                >
                  ${draws ? html`<ha-icon .icon=${name}></ha-icon>` : nothing}<span>${name}</span>
                </button>
              </li>`,
            )}
          </ul>`
        : nothing}
      ${unknown ? html`<p class="note warn" role="status">${t('Home Assistant has no icon called {name}.', { name: this.value ?? '' })}</p>` : nothing}
      ${none ? html`<p class="note">${t('No icons match.')}</p>` : nothing}
    `;
  }

  static styles = [
    editorStyles,
    css`
      :host {
        display: block;
      }

      .field {
        position: relative;
      }

      /* The icon chosen, inside the field's start. */
      .now {
        position: absolute;
        display: grid;
        left: 12px;
        top: 50%;
        transform: translateY(-50%);
        --mdc-icon-size: 22px;
        color: var(--lf-muted);
        pointer-events: none;
      }

      .now + input {
        padding-left: 44px;
      }

      .uploads input {
        padding-right: 48px;
      }

      /* Upload, at the field's end. */
      .upload {
        position: absolute;
        right: 5px;
        top: 50%;
        transform: translateY(-50%);
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: var(--lf-muted);
        cursor: pointer;
      }

      .upload:active:not(:disabled) {
        background: color-mix(in srgb, var(--lf-text) 14%, transparent);
      }

      .upload:disabled {
        opacity: 0.4;
      }

      .found {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 4px;
        max-height: 228px;
        overflow-y: auto;
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        overscroll-behavior: contain;
      }

      .found button {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 44px;
        padding: 6px 10px;
        border: 0;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
        color: var(--lf-text);
        font: inherit;
        font-size: 14px;
        text-align: left;
        cursor: pointer;
        --mdc-icon-size: 22px;
      }

      .found button:active {
        background: color-mix(in srgb, var(--lf-text) 14%, transparent);
      }

      .note {
        margin: 8px 0 0;
        font-size: 14px;
        color: var(--lf-muted);
      }

      .note.warn {
        color: var(--lf-danger);
      }

      .found span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ];
}

define('luxframe-icon-input', LuxFrameIconInput);
