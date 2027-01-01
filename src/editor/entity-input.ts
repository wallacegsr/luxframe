import { LitElement, css, html, nothing } from 'lit';
import { define } from '../define';
import { areaName, resolve } from '../entity';
import { inOrder } from '../house';
import { t } from '../i18n';
import { stateIcon } from '../icon';
import type { HomeAssistant } from '../types';
import { editorStyles } from './sheet';

// A field for choosing one of Home Assistant's entities by typing part of its
// name, its room or its id: "cozy" finds Cozy mode, "living lamp" the living
// room's lamp. It shows the one chosen by name, with its icon.

/** How many matches show at once; more letters narrow them down. */
const SHOWN = 30;

/** Entities matching every word of `query`, those whose name starts with it first. */
export function matchEntities(hass: HomeAssistant | undefined, query: string, limit = SHOWN): string[] {
  const q = query.trim().toLowerCase();
  if (!q || !hass) return [];
  const words = q.split(/\s+/);
  const first: Array<[string, string]> = [];
  const rest: Array<[string, string]> = [];
  for (const id of Object.keys(hass.states)) {
    const name = resolve(hass, id).name;
    const lower = name.toLowerCase();
    const all = `${lower} ${id} ${areaName(hass, id)?.toLowerCase() ?? ''}`;
    if (!words.every((w) => all.includes(w))) continue;
    (lower.startsWith(q) || id.slice(id.indexOf('.') + 1).startsWith(q) ? first : rest).push([id, name]);
  }
  const byName = (a: [string, string], b: [string, string]) => inOrder(a[1], b[1]);
  return [...first.sort(byName), ...rest.sort(byName)].slice(0, limit).map(([id]) => id);
}

/** An entity, found by name. Fires `entity-change` with its id. */
export class LuxFrameEntityInput extends LitElement {
  static properties = {
    hass: { attribute: false },
    value: {},
    label: {},
    placeholder: {},
    _typed: { state: true },
  };

  declare hass?: HomeAssistant;
  declare value: string | undefined;
  declare label: string;
  declare placeholder: string;
  /** What's in the field while it's being typed in; undefined when it shows the one chosen. */
  declare private _typed: string | undefined;

  constructor() {
    super();
    this.label = t('Device');
    this.placeholder = t('Search by name or room');
  }

  private _commit(id: string): void {
    this._typed = undefined;
    if (id !== this.value) this.dispatchEvent(new CustomEvent('entity-change', { detail: id }));
  }

  private _key(e: KeyboardEvent): void {
    const field = e.target as HTMLInputElement;
    if (e.key === 'Enter' && this._typed !== undefined) {
      const first = matchEntities(this.hass, this._typed, 1)[0];
      if (first) this._commit(first);
      field.blur();
    } else if (e.key === 'Escape' && this._typed !== undefined) {
      e.stopPropagation();
      this._typed = undefined;
    }
  }

  /** Leaving the field keeps an entity id typed out in full, else the one chosen before. */
  private _blur(): void {
    const typed = this._typed?.trim();
    if (typed && this.hass?.states[typed]) this._commit(typed);
    else this._typed = undefined;
  }

  protected render() {
    const chosen = this.value ? this.hass?.states[this.value] : undefined;
    const text = this._typed ?? (this.value ? resolve(this.hass, this.value).name : '');
    const found = this._typed !== undefined ? matchEntities(this.hass, this._typed) : [];
    return html`
      <div class="field">
        ${chosen && this._typed === undefined ? html`<span class="now">${stateIcon(this.hass, chosen)}</span>` : nothing}
        <input
          type="text"
          aria-label=${this.label}
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          placeholder=${this.placeholder}
          .value=${text}
          @focus=${(e: Event) => (e.target as HTMLInputElement).select()}
          @input=${(e: Event) => (this._typed = (e.target as HTMLInputElement).value)}
          @keydown=${this._key}
          @blur=${this._blur}
        />
      </div>
      ${found.length
        ? html`<ul class="found" role="listbox" aria-label=${t('Matching devices')}>
            ${found.map((id) => {
              const stateObj = this.hass?.states[id];
              return html`<li role="option" aria-selected=${id === this.value}>
                <button
                  @pointerdown=${(e: Event) => e.preventDefault()}
                  @mousedown=${(e: Event) => e.preventDefault()}
                  @click=${() => this._commit(id)}
                >
                  <span class="icon">${stateObj ? stateIcon(this.hass, stateObj) : nothing}</span>
                  <span class="text">
                    <span class="name">${resolve(this.hass, id).name}</span>
                    <span class="sub">${areaName(this.hass, id) ?? id}</span>
                  </span>
                </button>
              </li>`;
            })}
          </ul>`
        : nothing}
      ${this._typed?.trim() && !found.length ? html`<p class="note">${t('Nothing matches.')}</p>` : nothing}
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

      .now {
        position: absolute;
        display: grid;
        left: 12px;
        top: 50%;
        transform: translateY(-50%);
        --mdc-icon-size: 22px;
        --state-icon-color: currentColor;
        color: var(--lf-muted);
        pointer-events: none;
      }

      .now + input {
        padding-left: 44px;
      }

      .found {
        display: flex;
        flex-direction: column;
        gap: 2px;
        max-height: 260px;
        overflow-y: auto;
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        overscroll-behavior: contain;
      }

      .found button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 48px;
        padding: 4px 10px;
        border: 0;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
        color: var(--lf-text);
        font: inherit;
        text-align: left;
        cursor: pointer;
        --mdc-icon-size: 22px;
        --state-icon-color: currentColor;
      }

      .found button:active {
        background: color-mix(in srgb, var(--lf-text) 14%, transparent);
      }

      .icon {
        flex: none;
        display: grid;
        place-items: center;
        width: 28px;
        color: var(--lf-muted);
      }

      .text {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .name,
      .sub {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .name {
        font-size: 15px;
      }

      .sub {
        font-size: 13px;
        color: var(--lf-muted);
      }

      .note {
        margin: 8px 0 0;
        font-size: 14px;
        color: var(--lf-muted);
      }
    `,
  ];
}

define('luxframe-entity-input', LuxFrameEntityInput);
