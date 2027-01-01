import { html, nothing, type ReactiveControllerHost } from 'lit';
import { alertOf } from '../alerts';
import { normalizeBadge } from '../badges';
import { COUNTS, isCountKind } from '../counts';
import '../editor/alert-editor';
import '../editor/badge-editor';
import '../editor/customize';
import type { CustomizeSection } from '../editor/customize';
import '../editor/dock-editor';
import { tileLabel } from '../editor/layout';
import { readyPicker } from '../editor/picker';
import '../editor/sheet';
import '../editor/tile-editor';
import { resolve } from '../entity';
import { WORKED } from '../guard';
import { lower, t } from '../i18n';
import type { ItemDetail, ItemList } from '../pages/editable';
import { dockOf, normalizeDock, toDockItem } from '../quick/dock';
import { gridColumns, placeTiles, type Screen } from '../screens';
import type { Badge, CountKind, EntityRef, GridTileConfig, HomeAssistant, LuxFrameConfig, PageConfig } from '../types';
import {
  badgesOf,
  editAlerts,
  editBadges,
  editDock,
  editItems,
  editTiles,
  gridAt,
  itemsOf,
  patchPage,
  replaceTile,
  rescopeBadge,
  setAlerts,
  setAsks,
  setBadges,
  setPin,
  setQuick,
  without,
  type Tile,
} from './draft';
import './keypad';
import { whenIdle } from './feed';
import { pinOf } from './pin';

/** An editor sheet open over the frame; `page` indexes `config.pages`. */
type Sheet =
  | { kind: 'tile'; page: number; index: number }
  | { kind: 'add'; page: number }
  | { kind: 'replace'; page: number; index: number }
  /** `choosing` a PIN puts the keypad over it. */
  | { kind: 'customize'; section?: CustomizeSection; choosing?: boolean }
  | { kind: 'pin' }
  | { kind: 'alert-add' }
  | { kind: 'asks-add' }
  | { kind: 'alert'; index: number }
  | { kind: 'dock-add' }
  | { kind: 'dock'; index: number }
  | { kind: 'badge-add'; page: number }
  | { kind: 'item'; page: number; list: ItemList; index: number }
  | { kind: 'item-add'; page: number; list: ItemList }
  | { kind: 'item-replace'; page: number; list: ItemList; index: number }
  | { kind: 'badge'; page: number; scope: 'page' | 'frame'; index: number };

/** What editing needs of the frame. */
export interface EditorHost extends ReactiveControllerHost {
  readonly hass?: HomeAssistant;
  /** The page on screen, and its place in the config. */
  readonly showing: { page: PageConfig; i: number } | undefined;
  /** This tablet shows a layout of its own instead of the dashboard's. */
  readonly local: boolean;
  /** Turns to a page, by its place in the config, once it's drawn. */
  showPage(index: number): void;
  useDashboardLayout(): void;
  cancelEditing(): void;
  finishEditing(): void;
}

/** The entity a picked tile shows, if it shows one. */
const entityOf = (tile: Tile): string | undefined =>
  typeof tile === 'string' ? tile : 'entity' in tile ? tile.entity : undefined;

/**
 * Rearranging the frame on the tablet: the config being changed, the sheet
 * open over it, and what each sheet's editor does to it. The frame shows
 * `draft` until Done saves it or Cancel drops it.
 */
export class FrameEditor {
  private _draft?: LuxFrameConfig;
  private _sheet?: Sheet;
  private _screen?: Screen;
  private _saving = false;

  constructor(private readonly _host: EditorHost) {}

  get draft(): LuxFrameConfig | undefined {
    return this._draft;
  }

  set draft(draft: LuxFrameConfig | undefined) {
    this._draft = draft;
    this._host.requestUpdate();
  }

  get sheet(): Sheet | undefined {
    return this._sheet;
  }

  set sheet(sheet: Sheet | undefined) {
    this._sheet = sheet;
    this._host.requestUpdate();
  }

  /** Whose layout grid pages show while editing: this screen's, or the other kind's. */
  get screen(): Screen | undefined {
    return this._screen;
  }

  set screen(screen: Screen | undefined) {
    this._screen = screen;
    this._host.requestUpdate();
  }

  get saving(): boolean {
    return this._saving;
  }

  set saving(saving: boolean) {
    this._saving = saving;
    this._host.requestUpdate();
  }

  /** Gets what Add tile lists together in a quiet moment, as that's likely to be next. */
  ready(): void {
    whenIdle(() => readyPicker(this._host.hass));
  }

  // ---- What pages send while editing -------------------------------------------

  /** A page with a layout of its own changed some of its settings. */
  patchPage(page: number, patch: Record<string, unknown>): void {
    if (this.draft) this.draft = patchPage(this.draft, page, patch);
  }

  setTiles(page: number, tiles: Tile[]): void {
    if (gridAt(this.draft, page)) this.patchPage(page, { tiles });
  }

  /** What a page that lists its tiles sends: a tap, a −, a +. */
  onItem(page: number, e: CustomEvent<ItemDetail>): void {
    if (!this.draft) return;
    e.stopPropagation();
    const { list, index } = e.detail;
    if (e.type === 'luxframe-item-edit') this.sheet = { kind: 'item', page, list, index };
    else if (e.type === 'luxframe-item-add') this.sheet = { kind: 'item-add', page, list };
    else if (e.type === 'luxframe-item-remove') this.patchPage(page, { [list]: without(this._items(page, list), index) });
  }

  editBadge(scope: 'page' | 'frame', index: number): void {
    const page = this._host.showing?.i;
    if (this.draft && page !== undefined) this.sheet = { kind: 'badge', page, scope, index };
  }

  pickBadge(): void {
    const page = this._host.showing?.i;
    if (this.draft && page !== undefined) this.sheet = { kind: 'badge-add', page };
  }

  // ---- What the sheets' editors send ----------------------------------------------

  private _items(page: number, list: ItemList): EntityRef[] {
    return itemsOf(this._host.hass, this.draft, page, list);
  }

  private _itemEvent(sheet: { page: number; list: ItemList; index: number }, e: CustomEvent): void {
    const { page, list, index } = sheet;
    if (e.type === 'replace') {
      this.sheet = { kind: 'item-replace', page, list, index };
      return;
    }
    const edited = editItems(this._items(page, list), index, e);
    this.patchPage(page, { [list]: edited.list });
    this.sheet = edited.at === undefined ? undefined : { kind: 'item', page, list, index: edited.at };
  }

  private _badgeEvent(sheet: Extract<Sheet, { kind: 'badge' }>, e: CustomEvent): void {
    if (!this.draft) return;
    const { page, scope, index } = sheet;
    if (e.type === 'scope') {
      const moved = rescopeBadge(this.draft, page, scope, index);
      this.draft = moved.config;
      this.sheet = { ...sheet, scope: moved.scope, index: moved.at };
      return;
    }
    const edited = editBadges(badgesOf(this.draft, page, scope), index, e);
    this.draft = setBadges(this.draft, page, scope, edited.list);
    this.sheet = edited.at === undefined ? undefined : { ...sheet, index: edited.at };
  }

  private _tileEvent(sheet: { page: number; index: number }, e: CustomEvent): void {
    const { page, index } = sheet;
    if (e.type === 'replace') {
      this.sheet = { kind: 'replace', page, index };
      return;
    }
    const edited = editTiles(gridAt(this.draft, page)?.tiles ?? [], index, e, this.screen === 'phone');
    this.setTiles(page, edited.list);
    this.sheet = edited.at === undefined ? undefined : { kind: 'tile', page, index: edited.at };
  }

  private _dockEvent(index: number, e: CustomEvent): void {
    if (!this.draft) return;
    const edited = editDock(dockOf(this.draft.quick_panel || undefined), index, e);
    this.draft = setQuick(this.draft, { dock: edited.list });
    this.sheet = edited.at === undefined ? { kind: 'customize' } : { kind: 'dock', index: edited.at };
  }

  private _alertEvent(index: number, e: CustomEvent): void {
    if (!this.draft) return;
    const edited = editAlerts(this.draft.alerts ?? [], index, e);
    this.draft = setAlerts(this.draft, edited.list);
    this.sheet = edited.at === undefined ? { kind: 'customize', section: 'alerts' } : { kind: 'alert', index: edited.at };
  }

  /** Adds a badge to a page and goes straight on to its settings: a tap, a name, every page. */
  private _addBadge(page: number, badge: Badge): void {
    if (!this.draft) return;
    const badges = [...badgesOf(this.draft, page, 'page'), badge];
    this.draft = setBadges(this.draft, page, 'page', badges);
    this.sheet = { kind: 'badge', page, scope: 'page', index: badges.length - 1 };
  }

  /** The picker chose something, for whichever sheet it was in. */
  private _picked(tile: Tile, edit = false): void {
    const { sheet, draft } = this;
    if (!sheet || !draft) return;
    const entity = entityOf(tile);
    switch (sheet.kind) {
      case 'item-add':
        if (!entity) return;
        this.patchPage(sheet.page, { [sheet.list]: [...this._items(sheet.page, sheet.list), entity] });
        this.sheet = undefined;
        return;
      case 'item-replace': {
        if (!entity) return;
        const items = [...this._items(sheet.page, sheet.list)];
        items[sheet.index] = entity;
        this.patchPage(sheet.page, { [sheet.list]: items });
        this.sheet = { ...sheet, kind: 'item' };
        return;
      }
      case 'dock-add': {
        const item = toDockItem(tile);
        if (!item) return;
        const dock = [...dockOf(draft.quick_panel || undefined), item];
        this.draft = setQuick(draft, { dock });
        this.sheet = { kind: 'dock', index: dock.length - 1 };
        return;
      }
      case 'pin': {
        const pinned = (draft.quick_panel || undefined)?.pinned ?? [];
        if (entity && !pinned.includes(entity)) this.draft = setQuick(draft, { pinned: [...pinned, entity] });
        this.sheet = { kind: 'customize', section: 'quick' };
        return;
      }
      case 'alert-add': {
        if (!entity) return;
        const alerts = draft.alerts ?? [];
        // One it has already goes on to its settings, as a new one does.
        const at = alerts.findIndex((a) => alertOf(a).entity === entity);
        if (at < 0) this.draft = setAlerts(draft, [...alerts, entity]);
        this.sheet = { kind: 'alert', index: at < 0 ? alerts.length : at };
        return;
      }
      case 'asks-add':
        if (entity) this.draft = setAsks(draft, entity, true);
        this.sheet = { kind: 'customize', section: 'locks' };
        return;
      case 'badge-add':
        if (entity) this._addBadge(sheet.page, entity);
        return;
      case 'add': {
        const tiles = [...(gridAt(draft, sheet.page)?.tiles ?? []), tile];
        this.setTiles(sheet.page, tiles);
        // A new card wants setting up, and an empty one its YAML pasted: straight to that.
        const unset = typeof tile !== 'string' && tile.type === 'card' && !tile.card?.type;
        this.sheet = edit || unset ? { kind: 'tile', page: sheet.page, index: tiles.length - 1 } : undefined;
        return;
      }
      case 'replace':
        this.setTiles(sheet.page, replaceTile(gridAt(draft, sheet.page)?.tiles ?? [], sheet.index, tile));
        this.sheet = { kind: 'tile', page: sheet.page, index: sheet.index };
    }
  }

  /** Whether what a tile shows asks for the PIN; undefined with no PIN to ask for. */
  private _asks(tile: Tile | EntityRef): boolean | undefined {
    if (!pinOf(this.draft)) return undefined;
    const entity = entityOf(tile as Tile);
    return !!entity && !!this.draft?.pin_entities?.includes(entity);
  }

  private _onAsks = (e: CustomEvent<{ entity: string; on: boolean }>): void => {
    if (this.draft) this.draft = setAsks(this.draft, e.detail.entity, e.detail.on);
  };

  // ---- Rendering --------------------------------------------------------------------

  /** Across the top while editing: what can be added here, Customize, and Cancel or Done. */
  renderBar() {
    const current = this._host.showing;
    const onGrid = current?.page.type === 'grid';
    // A page that lists its tiles adds to that list.
    const listed: ItemList | undefined =
      current?.page.type === 'room' ? 'entities' : current?.page.type === 'scenes' ? 'scenes' : undefined;
    return html`
      <div class="editbar" role="toolbar" aria-label=${t('Editing')}>
        <div class="group">
          ${onGrid
            ? html`<button class="chip glass bar-btn" @click=${() => (this.sheet = { kind: 'add', page: current!.i })}>
                + ${t('Add tile')}
              </button>`
            : listed
              ? html`<button class="chip glass bar-btn" @click=${() => (this.sheet = { kind: 'item-add', page: current!.i, list: listed })}>
                  + ${listed === 'scenes' ? t('Add scene') : t('Add tile')}
                </button>`
              : nothing}
          ${onGrid
            ? html`<div class="screens glass" role="group" aria-label=${t('Layout to edit')}>
                ${(['tablet', 'phone'] as const).map(
                  (screen) => html`<button class="screen ${this.screen === screen ? 'on' : ''}"
                    aria-pressed=${this.screen === screen ? 'true' : 'false'}
                    @click=${() => (this.screen = screen)}>${screen === 'tablet' ? t('Tablet') : t('Phone')}</button>`,
                )}
              </div>`
            : nothing}
          <button class="chip glass bar-btn" @click=${() => (this.sheet = { kind: 'customize' })}>${t('Customize')}</button>
        </div>
        <div class="group">
          <button class="chip glass bar-btn" ?disabled=${this.saving} @click=${() => this._host.cancelEditing()}>${t('Cancel')}</button>
          <button class="chip on bar-btn" ?disabled=${this.saving} @click=${() => this._host.finishEditing()}>
            ${this.saving ? t('Saving…') : t('Done')}
          </button>
        </div>
      </div>
    `;
  }

  /** The sheet that's open, if one is. */
  renderSheet() {
    const sheet = this.sheet;
    const draft = this.draft;
    if (!sheet || !draft) return nothing;
    const close = () => (this.sheet = undefined);

    if (sheet.kind === 'customize') {
      return html`<luxframe-sheet heading=${t('Customize')} wide @close=${close}>
        <luxframe-customize
          .hass=${this._host.hass}
          .config=${draft}
          .page=${this._host.showing?.i ?? 0}
          .section=${sheet.section}
          ?local=${this._host.local}
          @section=${(e: CustomEvent<{ section: CustomizeSection }>) =>
            (this.sheet = { kind: 'customize', section: e.detail.section })}
          @alert-add=${() => (this.sheet = { kind: 'alert-add' })}
          @alert-edit=${(e: CustomEvent<{ index: number }>) => (this.sheet = { kind: 'alert', index: e.detail.index })}
          @change=${(e: CustomEvent) => (this.draft = e.detail.config)}
          @show-page=${(e: CustomEvent<{ page: number }>) => this._host.showPage(e.detail.page)}
          @reset=${() => this._host.useDashboardLayout()}
          @pin=${() => (this.sheet = { kind: 'pin' })}
          @pin-choose=${() => (this.sheet = { kind: 'customize', section: 'locks', choosing: true })}
          @asks-add=${() => (this.sheet = { kind: 'asks-add' })}
          @dock-add=${() => (this.sheet = { kind: 'dock-add' })}
          @dock-edit=${(e: CustomEvent<{ index: number }>) => (this.sheet = { kind: 'dock', index: e.detail.index })}
        ></luxframe-customize>
      </luxframe-sheet>
      ${sheet.choosing
        ? html`<luxframe-keypad choosing
            @close=${() => (this.sheet = { kind: 'customize', section: 'locks' })}
            @chosen=${(e: CustomEvent<string>) => {
              this.draft = setPin(draft, e.detail);
              this.sheet = { kind: 'customize', section: 'locks' };
            }}></luxframe-keypad>`
        : nothing}`;
    }
    if (sheet.kind === 'dock-add') {
      return html`<luxframe-sheet heading=${t('Add to the quick panel')} back
        @close=${() => (this.sheet = { kind: 'customize', section: 'quick' })}>
        <luxframe-picker .hass=${this._host.hass} @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}>
        </luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'dock') {
      const dock = dockOf(draft.quick_panel || undefined);
      const raw = dock[sheet.index];
      if (raw === undefined) return nothing;
      const on = (e: CustomEvent) => this._dockEvent(sheet.index, e);
      return html`<luxframe-sheet heading=${t('Quick panel')} back
        @close=${() => (this.sheet = { kind: 'customize', section: 'quick' })}>
        <luxframe-dock-editor
          .hass=${this._host.hass}
          .item=${normalizeDock(raw)}
          ?first=${sheet.index === 0}
          ?last=${sheet.index === dock.length - 1}
          @change=${on}
          @move=${on}
          @remove=${on}
        ></luxframe-dock-editor>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'pin') {
      return html`<luxframe-sheet heading=${t('Pin to the quick panel')} back
        @close=${() => (this.sheet = { kind: 'customize', section: 'quick' })}>
        <luxframe-picker .hass=${this._host.hass} entities-only
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'asks-add') {
      return html`<luxframe-sheet heading=${t('Ask for the PIN before using')} back
        @close=${() => (this.sheet = { kind: 'customize', section: 'locks' })}>
        <luxframe-picker .hass=${this._host.hass} entities-only .domains=${WORKED}
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'alert-add') {
      return html`<luxframe-sheet heading=${t('Alert me about')} back
        @close=${() => (this.sheet = { kind: 'customize', section: 'alerts' })}>
        <luxframe-picker .hass=${this._host.hass} entities-only
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'alert') {
      const alerts = draft.alerts ?? [];
      const raw = alerts[sheet.index];
      if (raw === undefined) return nothing;
      const alert = alertOf(raw);
      const on = (e: CustomEvent) => this._alertEvent(sheet.index, e);
      return html`<luxframe-sheet heading=${resolve(this._host.hass, alert.entity).name} back
        @close=${() => (this.sheet = { kind: 'customize', section: 'alerts' })}>
        <luxframe-alert-editor
          .hass=${this._host.hass}
          .alert=${alert}
          ?first=${sheet.index === 0}
          ?last=${sheet.index === alerts.length - 1}
          @change=${on}
          @move=${on}
          @remove=${on}
        ></luxframe-alert-editor>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'badge-add') {
      return html`<luxframe-sheet heading=${t('Add a badge')} @close=${close}>
        <luxframe-count-picker @pick=${(e: CustomEvent<CountKind>) => this._addBadge(sheet.page, { count: e.detail })}>
        </luxframe-count-picker>
        <luxframe-picker .hass=${this._host.hass} entities-only
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'badge') {
      const badges = badgesOf(draft, sheet.page, sheet.scope);
      const raw = badges[sheet.index];
      if (raw === undefined) return nothing;
      const badge = normalizeBadge(raw);
      const on = (e: CustomEvent) => this._badgeEvent(sheet, e);
      const heading = isCountKind(badge.count)
        ? t('Count: {what}', { what: lower(t(COUNTS[badge.count].title)) })
        : (badge.name ?? (badge.entity ? resolve(this._host.hass, badge.entity).name : (badge.action ?? t('Badge'))));
      return html`<luxframe-sheet heading=${heading} @close=${close}>
        <luxframe-badge-editor
          .hass=${this._host.hass}
          .badge=${badge}
          scope=${sheet.scope}
          ?first=${sheet.index === 0}
          ?last=${sheet.index === badges.length - 1}
          @change=${on}
          @move=${on}
          @remove=${on}
          @scope=${on}
        ></luxframe-badge-editor>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'item-add' || sheet.kind === 'item-replace') {
      const scenes = sheet.list === 'scenes';
      const adding = sheet.kind === 'item-add';
      const back = adding ? close : () => (this.sheet = { ...sheet, kind: 'item' });
      return html`<luxframe-sheet
        heading=${adding ? (scenes ? t('Add a scene') : t('Add a tile')) : t('Show on this tile')}
        ?back=${!adding}
        @close=${back}
      >
        <luxframe-picker
          .hass=${this._host.hass}
          entities-only
          .domains=${scenes ? ['scene', 'script'] : undefined}
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}
        ></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'item') {
      const items = itemsOf(this._host.hass, draft, sheet.page, sheet.list);
      const ref = items[sheet.index];
      if (ref === undefined) return nothing;
      const on = (e: CustomEvent) => this._itemEvent(sheet, e);
      return html`<luxframe-sheet heading=${resolve(this._host.hass, ref).name} @close=${close}>
        <luxframe-tile-editor
          listed
          .hass=${this._host.hass}
          .pages=${draft.pages}
          ?holdEdits=${draft.pages[sheet.page]?.type === 'home'}
          .tile=${ref as GridTileConfig | string}
          .asks=${this._asks(ref)}
          @asks=${this._onAsks}
          ?first=${sheet.index === 0}
          ?last=${sheet.index === items.length - 1}
          @change=${on}
          @move=${on}
          @remove=${on}
          @replace=${on}
        ></luxframe-tile-editor>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'add' || sheet.kind === 'replace') {
      const back = sheet.kind === 'add' ? close : () => (this.sheet = { ...sheet, kind: 'tile' });
      return html`<luxframe-sheet heading=${sheet.kind === 'add' ? t('Add a tile') : t('Show on this tile')}
        ?back=${sheet.kind === 'replace'} @close=${back}>
        <luxframe-picker .hass=${this._host.hass} @pick=${(e: CustomEvent) => this._picked(e.detail.tile, e.detail.edit)}>
        </luxframe-picker>
      </luxframe-sheet>`;
    }
    const tiles = gridAt(draft, sheet.page)?.tiles ?? [];
    const tile = tiles[sheet.index];
    if (tile === undefined) return nothing;
    const on = (e: CustomEvent) => this._tileEvent(sheet, e);
    const phone = this.screen === 'phone';
    // Its place among the tiles as the screen being edited orders them.
    const at = phone ? placeTiles(tiles, 'phone').findIndex((p) => p.from === sheet.index) : sheet.index;
    return html`<luxframe-sheet heading=${tileLabel(this._host.hass, tile)} @close=${close}>
      <luxframe-tile-editor
        .hass=${this._host.hass}
        .pages=${draft.pages}
        holdEdits
        .tile=${tile}
        .asks=${this._asks(tile)}
        @asks=${this._onAsks}
        ?phone=${phone}
        ?first=${at === 0}
        ?last=${at === tiles.length - 1}
        .columns=${gridColumns(gridAt(draft, sheet.page), this.screen)}
        @change=${on}
        @move=${on}
        @hide=${on}
        @remove=${on}
        @replace=${on}
      ></luxframe-tile-editor>
    </luxframe-sheet>`;
  }
}
