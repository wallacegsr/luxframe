import { rich, t } from '../i18n';
import { parseYaml, toYaml, yamlError } from './yaml';
import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { define } from '../define';
import { resolve } from '../entity';
import { compactDock, dockKind, dockLabel, normalizeDock } from '../quick/dock';
import type { HomeAssistant, QuickDockConfig } from '../types';
import './card-visual';
import { tileLabel } from './layout';
import { editorStyles } from './sheet';
import { canUpload } from './upload';
import './icon-input';

/**
 * One dock item's settings: its name and icon, whether it opens first, a
 * card's own editor and background, its YAML for the rest (visibility, the
 * tile it opens), its place, and removing it. Fires `change` with the new
 * item, `move` (-1 or 1) and `remove`.
 */
export class LuxFrameDockEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    item: { attribute: false },
    first: { type: Boolean },
    last: { type: Boolean },
    _yaml: { state: true },
    _error: { state: true },
    _mode: { state: true },
    _cardYaml: { state: true },
    _cardError: { state: true },
    _noVisual: { state: true },
  };

  declare hass?: HomeAssistant;
  declare item?: QuickDockConfig;
  declare first: boolean;
  declare last: boolean;
  /** The item's YAML while it's being edited, before Apply. */
  declare _yaml?: string;
  declare _error?: string;
  /** A card's visual editor, or its YAML. */
  declare _mode: 'visual' | 'yaml';
  /** The card's YAML while it's being edited, before Apply. */
  declare _cardYaml?: string;
  declare _cardError?: string;
  /** Why the card has no visual editor, once its editor says so. */
  declare _noVisual?: string;

  /** The card type `_noVisual` and `_mode` are about. */
  private _cardType?: string;

  constructor() {
    super();
    this.first = false;
    this.last = false;
    this._mode = 'visual';
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('item')) {
      this._yaml = undefined;
      this._error = undefined;
      this._cardYaml = undefined;
      this._cardError = undefined;
      const type = typeof this.item?.card?.type === 'string' ? this.item.card.type : undefined;
      if (type !== this._cardType) {
        // A new card: its own editor, if it has one; a blank one is pasted.
        this._cardType = type;
        this._noVisual = undefined;
        this._mode = type ? 'visual' : 'yaml';
      }
    }
  }

  private _fire(name: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }

  /** Changes some settings; undefined or empty removes one. */
  private _set(changes: Partial<QuickDockConfig>): void {
    const next: Record<string, unknown> = { ...this.item!, ...changes };
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '') delete next[key];
    }
    this._fire('change', next);
  }

  private _applyYaml(): void {
    if (this._yaml === undefined) return;
    let parsed: unknown;
    try {
      parsed = parseYaml(this._yaml);
    } catch (e) {
      this._error = yamlError(e);
      return;
    }
    const item = typeof parsed === 'string' ? normalizeDock(parsed) : parsed;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      this._error = t('It needs something to open: “type: media”, an “entity”, a “card” or a “tile”');
      return;
    }
    const { type, visibility } = item as { type?: unknown; visibility?: unknown };
    // A card's own YAML pasted here would otherwise open its entity's controls.
    if (type !== undefined && type !== 'media') {
      this._error = t('That looks like a card on its own: put it under “card:”');
      return;
    }
    if (!dockKind(item as QuickDockConfig)) {
      this._error = t('It needs something to open: “type: media”, an “entity”, a “card” or a “tile”');
      return;
    }
    if (visibility !== undefined && !Array.isArray(visibility)) {
      this._error = t('visibility is a list of conditions, each starting with “- condition:”');
      return;
    }
    this._fire('change', item);
  }

  private _applyCard(): void {
    if (this._cardYaml === undefined) return;
    let card: unknown;
    try {
      card = parseYaml(this._cardYaml);
    } catch (e) {
      this._cardError = yamlError(e);
      return;
    }
    if (!card || typeof card !== 'object' || Array.isArray(card) || typeof (card as { type?: unknown }).type !== 'string') {
      this._cardError = t('A card needs a type, such as “type: thermostat”');
      return;
    }
    this._set({ card: card as Record<string, unknown> });
  }

  /** What it opens, in words. */
  private _opens(item: QuickDockConfig): string {
    switch (dockKind(item)) {
      case 'media':
        return t('What’s playing, with its controls.');
      case 'entity':
        return t('{name}’s controls, as its details show them.', { name: resolve(this.hass, item.entity!).name });
      case 'card':
        return t('A Home Assistant card.');
      case 'tile':
        return t('A LuxFrame tile: {name}.', { name: tileLabel(this.hass, item.tile!) });
      default:
        return '';
    }
  }

  private _renderCard(item: QuickDockConfig, card: Record<string, unknown>) {
    const typed = typeof card.type === 'string' && !!card.type;
    const visual = this._mode === 'visual' && !this._noVisual && typed;
    const glassy = item.glass !== false;
    return html`
      <h3>${t('Card')}</h3>
      <div class="row" role="group" aria-label=${t('Edit the card')}>
        <button class="chip ${visual ? 'on' : ''}" aria-pressed=${visual} ?disabled=${!!this._noVisual || !typed}
          @click=${() => (this._mode = 'visual')}>${t('Visual editor')}</button>
        <button class="chip ${visual ? '' : 'on'}" aria-pressed=${!visual}
          @click=${() => (this._mode = 'yaml')}>YAML</button>
      </div>
      ${visual
        ? html`<luxframe-card-visual
            .hass=${this.hass}
            .card=${card}
            @change=${(e: CustomEvent<{ card: Record<string, unknown> }>) => this._set({ card: e.detail.card })}
            @unavailable=${(e: CustomEvent<{ message: string }>) => (this._noVisual = e.detail.message)}
          ></luxframe-card-visual>`
        : html`<textarea
              aria-label=${t('Card YAML')}
              spellcheck="false"
              autocapitalize="off"
              placeholder=${'type: thermostat\nentity: climate.living_room'}
              .value=${this._cardYaml ?? (typed ? toYaml(card) : '')}
              @input=${(e: Event) => {
                this._cardYaml = (e.target as HTMLTextAreaElement).value;
                this._cardError = undefined;
              }}
            ></textarea>
            <p class="hint muted">
              ${t('Paste a card from Home Assistant: open the card’s editor there and choose Show code editor.')}
            </p>
            ${this._cardError ? html`<p class="error" role="alert">${this._cardError}</p>` : nothing}
            <div class="row">
              <button class="chip on" ?disabled=${this._cardYaml === undefined} @click=${this._applyCard}>${t('Apply')}</button>
            </div>`}
      ${this._noVisual ? html`<p class="hint muted">${this._noVisual}</p>` : nothing}

      <h3>${t('Background')}</h3>
      <div class="row" role="group" aria-label=${t('Background')}>
        <button class="chip ${glassy ? 'on' : ''}" aria-pressed=${glassy}
          @click=${() => this._set({ glass: undefined })}>${t('Glass')}</button>
        <button class="chip ${glassy ? '' : 'on'}" aria-pressed=${!glassy}
          @click=${() => this._set({ glass: false })}>${t('The card’s own')}</button>
      </div>
    `;
  }

  protected render() {
    const item = this.item;
    if (!item) return nothing;
    const kind = dockKind(item);
    const fallback = dockLabel(this.hass, { ...item, name: undefined });

    return html`
      <h3>${t('Name')}</h3>
      <input
        type="text"
        aria-label=${t('Name')}
        placeholder=${fallback}
        .value=${item.name ?? ''}
        @change=${(e: Event) => this._set({ name: (e.target as HTMLInputElement).value.trim() })}
      />
      <p class="hint muted">${this._opens(item)}</p>

      <h3>${t('Icon')}</h3>
      <luxframe-icon-input
        .hass=${this.hass}
        placeholder="mdi:coffee"
        .value=${item.icon}
        @icon-change=${(e: CustomEvent<string>) => this._set({ icon: e.detail })}
      ></luxframe-icon-input>
      <p class="hint muted">
        ${t('Type part of a name, such as coffee, to find one, or an icon file’s address, such as /local/icons/coffee.svg.')}
        ${canUpload(this.hass) ? t('The button at the field’s end uploads one of your own.') : nothing}
        ${kind === 'media' ? t('Left empty, it shows a speaker, or the artwork playing.') : t('Left empty, it shows its own.')}
      </p>

      <h3>${t('When the panel comes down')}</h3>
      <div class="row" role="group" aria-label=${t('When the panel comes down')}>
        <button class="chip ${item.open ? '' : 'on'}" aria-pressed=${!item.open}
          @click=${() => this._set({ open: undefined })}>${t('In its turn')}</button>
        <button class="chip ${item.open ? 'on' : ''}" aria-pressed=${!!item.open}
          @click=${() => this._set({ open: true })}>${t('Open this first')}</button>
      </div>
      <p class="hint muted">
        ${!item.visibility?.length
          ? t('The first item opens unless another is set to open first.')
          : item.open
            ? t('It shows only while its visibility conditions are met, and opens first only then.')
            : t('It shows only while its visibility conditions are met.')}
      </p>

      ${kind === 'card' ? this._renderCard(item, item.card!) : nothing}

      <h3>YAML</h3>
      <textarea
        aria-label=${t('Dock item YAML')}
        spellcheck="false"
        autocapitalize="off"
        .value=${this._yaml ?? toYaml(normalizeDock(compactDock(item)))}
        @input=${(e: Event) => {
          this._yaml = (e.target as HTMLTextAreaElement).value;
          this._error = undefined;
        }}
      ></textarea>
      <p class="hint muted">
        ${kind === 'card' ? t('The whole item, its card included.') : nothing}
        ${rich('Add `visibility` to show it only sometimes, as on a dashboard card.')}
        ${kind === 'tile' ? rich('Change the `tile`, or set its `height` in pixels.') : nothing}
      </p>
      ${this._error ? html`<p class="error" role="alert">${this._error}</p>` : nothing}
      <div class="row">
        <button class="chip on" ?disabled=${this._yaml === undefined} @click=${this._applyYaml}>${t('Apply')}</button>
      </div>

      <h3>${t('Position')}</h3>
      <div class="row">
        <button class="chip" ?disabled=${this.first} @click=${() => this._fire('move', -1)}>${t('Move earlier')}</button>
        <button class="chip" ?disabled=${this.last} @click=${() => this._fire('move', 1)}>${t('Move later')}</button>
      </div>

      <div class="row end">
        <button class="chip danger" @click=${() => this._fire('remove')}>${t('Remove from the dock')}</button>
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

      .end {
        margin-top: 24px;
      }

      textarea {
        box-sizing: border-box;
        width: 100%;
        min-height: 160px;
        padding: 12px 14px;
        border: 0;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
        color: inherit;
        font: 14px/1.5 ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
        resize: vertical;
        tab-size: 2;
      }

      textarea::placeholder {
        color: var(--lf-faint);
      }

      .row + textarea {
        margin-top: 12px;
      }

      code {
        font: 13px ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
      }

      .error {
        margin: 8px 0 0;
        color: var(--lf-danger);
        font-size: 15px;
      }
    `,
  ];
}

define('luxframe-dock-editor', LuxFrameDockEditor);
