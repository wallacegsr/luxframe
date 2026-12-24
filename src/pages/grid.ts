import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { type BadgeItem } from '../badges';
import { tileShows } from '../conditions';
import { define } from '../define';
import { normalizeTile, tileLabel } from '../editor/layout';
import { Hold, strayed } from '../gesture';
import { t } from '../i18n';
import { pageStyles } from '../theme';
import { renderTile } from '../tiles/render';
import {
  deviceScreen,
  gridColumns,
  gridRows,
  orderOnPhone,
  phoneQuery,
  placeTiles,
  withPhone,
  type Placed,
  type Screen,
} from '../screens';
import { MAX_ROWS, shapeOf, sizeFor, spanOf } from '../sizes';
import type { GridPageConfig, GridTileConfig, HomeAssistant, TileSize } from '../types';
import { zoomOf } from '../zoom';

interface Drag {
  pointerId: number;
  index: number;
  x: number;
  y: number;
  /** Where in the cell it was picked up. */
  grabX: number;
  grabY: number;
  active: boolean;
  /** The tiles as this screen lays them out, rearranged as the drag goes. */
  tiles: GridTileConfig[];
  /** Where each of them was when the drag began. */
  keys: number[];
}

interface Resize {
  pointerId: number;
  index: number;
  x: number;
  y: number;
  /** The frame's size, which the pointer's distance is divided by. */
  zoom: number;
  /** The cell's size in pixels when picked up. */
  width: number;
  height: number;
  /** One column or row plus the gap after it. */
  colPitch: number;
  rowPitch: number;
  gap: [number, number];
  columns: number;
  from: [number, number];
  w: number;
  h: number;
}

/**
 * A fixed grid of mixed-size tiles, `rows` × `columns` to a screen. Every row
 * is the same height, so a page of tiles fills the tablet edge to edge; tiles
 * beyond the last row scroll.
 *
 * Holding a tile, the title or the space around them for a second fires
 * `luxframe-edit-start`, unless the tile has a `hold_action` of its own.
 * While `editing`, tiles wiggle and stop working: drag one to move it, drag
 * its corner handle to resize it a whole column or row at a time, tap it to
 * edit it (`luxframe-tile-edit`), or tap − to remove it. Changes go out as
 * `luxframe-tiles-change` with the new list; the frame owns the config.
 *
 * On a phone, or with `screen` set to `phone`, it lays the tiles out as a
 * phone does: each tile's `phone` size and order, and the page's
 * `phone_columns` and `phone_rows` while it's upright. Editing then moves,
 * resizes and hides tiles on the phone alone.
 */
export class LuxFrameGrid extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    editing: { type: Boolean, reflect: true },
    badges: { attribute: false },
    renderer: { attribute: false },
    labeler: { attribute: false },
    bare: { type: Boolean, reflect: true },
    addable: { type: Boolean },
    screen: { attribute: false },
    _drag: { state: true },
    _resize: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: GridPageConfig;
  declare editing: boolean;
  /** The title bar's badges, worked out by the frame. */
  declare badges?: BadgeItem[];
  /** Draws a tile instead of LuxFrame's own tiles, for a page with tiles of its own (the xBloom page). */
  declare renderer?: (tile: GridTileConfig, shape: TileSize, span: [number, number]) => unknown;
  /** Names a tile for the edit controls, with `renderer`. */
  declare labeler?: (tile: GridTileConfig) => string;
  /** Just the tiles: no title bar, and no page padding of its own. */
  declare bare: boolean;
  /** Whether editing shows the add button. Default true. */
  declare addable: boolean;
  /** Lays the tiles out for this screen rather than the one it's on, to edit a phone's layout from a tablet. */
  declare screen?: Screen;
  declare _drag?: Drag;
  declare _resize?: Resize;

  private _portrait = window.matchMedia('(orientation: portrait)');
  private _onRotate = () => this.requestUpdate();
  private _hold = new Hold(() => this._startEditing());
  /** The last layout worked out, kept while the tiles and screen stay the same. */
  private _layout?: { tiles: GridPageConfig['tiles']; phone: boolean; placed: Placed[] };
  /** The columns, rows and tiles' spans last drawn, and last checked for scrolling. */
  private _rows = '';
  private _checked = '';
  /** The cell moved to follow a finger. */
  private _lifted?: HTMLElement;
  /** Watches the cells' size, to scroll them when their rows run past it. */
  private _sizer = new ResizeObserver(() => this._checkScroll());

  constructor() {
    super();
    this.editing = false;
    this.bare = false;
    this.addable = true;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._portrait.addEventListener('change', this._onRotate);
    phoneQuery.addEventListener('change', this._onRotate);
    // A tile's own long press belongs to editing here, not to its details.
    this.addEventListener('luxframe-hold', this._claimHold);
    // The whole page, not the tiles alone: they may all have a hold of their own.
    this.addEventListener('pointerdown', this._holdDown);
    this.addEventListener('pointermove', this._holdMove);
    this.addEventListener('pointerup', this._cancelHold);
    this.addEventListener('pointercancel', this._cancelHold);
    // A card opened something itself.
    this.addEventListener('hass-more-info', this._cancelHold);
    this.addEventListener('hass-action', this._cancelHold);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._portrait.removeEventListener('change', this._onRotate);
    phoneQuery.removeEventListener('change', this._onRotate);
    this.removeEventListener('luxframe-hold', this._claimHold);
    this.removeEventListener('pointerdown', this._holdDown);
    this.removeEventListener('pointermove', this._holdMove);
    this.removeEventListener('pointerup', this._cancelHold);
    this.removeEventListener('pointercancel', this._cancelHold);
    this.removeEventListener('hass-more-info', this._cancelHold);
    this.removeEventListener('hass-action', this._cancelHold);
    this._cancelHold();
    this._sizer.disconnect();
  }

  protected firstUpdated(): void {
    const grid = this.renderRoot.querySelector('.cells');
    if (grid) this._sizer.observe(grid);
  }

  /**
   * Rows that run past the bottom (more of them than fit, or rows held at
   * their smallest on a short screen) scroll within the cells, which end
   * above the page dots, so the last row can be scrolled clear of them.
   */
  private _checkScroll(): void {
    const grid = this.renderRoot.querySelector('.cells');
    if (grid) this.toggleAttribute('scrolls', grid.scrollHeight > grid.clientHeight + 1);
  }

  private _claimHold = (e: Event): void => {
    e.preventDefault();
    this._startEditing();
  };

  private _startEditing(): void {
    this._cancelHold();
    if (this.editing) return;
    this._emit('luxframe-edit-start', {});
  }

  private _emit(name: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  // ---- Holding to start editing -------------------------------------------

  private _holdDown = (e: PointerEvent): void => {
    if (!this.editing && e.button === 0) this._hold.down(e);
  };

  private _holdMove = (e: PointerEvent): void => this._hold.move(e);

  private _cancelHold = (): void => this._hold.cancel();

  // ---- Moving tiles while editing -----------------------------------------

  private _dragDown(index: number, e: PointerEvent): void {
    if (e.button !== 0 || this._drag) return;
    const cell = (e.currentTarget as HTMLElement).closest('.cell') as HTMLElement;
    const rect = cell.getBoundingClientRect();
    const tiles = this._placed().map((p) => p.tile);
    this._drag = {
      pointerId: e.pointerId,
      index,
      x: e.clientX,
      y: e.clientY,
      grabX: e.clientX - rect.left,
      grabY: e.clientY - rect.top,
      active: false,
      tiles,
      keys: tiles.map((_, i) => i),
    };
  }

  private _dragMove(e: PointerEvent): void {
    const drag = this._drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      if (!strayed(drag, e)) return;
      drag.active = true;
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone; the drag ends on its own.
      }
    }
    drag.x = e.clientX;
    drag.y = e.clientY;

    // Whatever cell is under the finger, the dragged tile takes its place.
    const root = this.renderRoot as ShadowRoot;
    const target = root
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => el instanceof HTMLElement && el.matches('.cell[data-index]:not(.dragging)')) as
      | HTMLElement
      | undefined;
    const to = target ? Number(target.dataset.index) : drag.index;
    if (to !== drag.index && Number.isFinite(to)) {
      const [tile] = drag.tiles.splice(drag.index, 1);
      const [key] = drag.keys.splice(drag.index, 1);
      drag.tiles.splice(to, 0, tile);
      drag.keys.splice(to, 0, key);
      drag.index = to;
    }
    this.requestUpdate();
  }

  private _dragUp(e: PointerEvent): void {
    const drag = this._drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    this._drag = undefined;
    if (drag.active) {
      if (drag.keys.some((key, i) => key !== i)) this._reorder(drag.keys);
    } else {
      this._editTile(drag.index);
    }
  }

  private _dragCancel(): void {
    this._drag = undefined;
  }

  // ---- Resizing tiles while editing ---------------------------------------

  private _resizeDown(index: number, e: PointerEvent): void {
    e.stopPropagation();
    if (e.button !== 0 || this._drag || this._resize || !this.config) return;
    const grid = this.renderRoot.querySelector('.cells') as HTMLElement | null;
    const cell = (e.currentTarget as HTMLElement).closest('.cell') as HTMLElement | null;
    if (!grid || !cell) return;
    const columns = this._columns();
    const [w, h] = spanOf(this._placed()[index].tile, columns);
    const style = getComputedStyle(grid);
    const gapX = parseFloat(style.columnGap) || 0;
    const gapY = parseFloat(style.rowGap) || 0;
    // The cell as it's laid out, whatever size the frame is drawn at.
    const zoom = zoomOf(cell);
    const rect = { width: cell.getBoundingClientRect().width / zoom, height: cell.getBoundingClientRect().height / zoom };
    this._resize = {
      pointerId: e.pointerId,
      index,
      x: e.clientX,
      y: e.clientY,
      zoom,
      width: rect.width,
      height: rect.height,
      colPitch: (rect.width - (w - 1) * gapX) / w + gapX,
      rowPitch: (rect.height - (h - 1) * gapY) / h + gapY,
      gap: [gapX, gapY],
      columns,
      from: [w, h],
      w,
      h,
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // The pointer is already gone; the resize ends on its own.
    }
  }

  private _resizeMove(e: PointerEvent): void {
    const r = this._resize;
    if (!r || e.pointerId !== r.pointerId) return;
    // n cells and the n − 1 gaps between them are n pitches less one gap.
    const fit = (size: number, gap: number, pitch: number, max: number) =>
      Math.min(max, Math.max(1, Math.round((size + gap) / pitch)));
    const w = fit(r.width + (e.clientX - r.x) / r.zoom, r.gap[0], r.colPitch, r.columns);
    const h = fit(r.height + (e.clientY - r.y) / r.zoom, r.gap[1], r.rowPitch, MAX_ROWS);
    if (w !== r.w || h !== r.h) this._resize = { ...r, w, h };
  }

  private _resizeUp(e: PointerEvent): void {
    const r = this._resize;
    if (!r || e.pointerId !== r.pointerId) return;
    this._resize = undefined;
    if (!this.config || (r.w === r.from[0] && r.h === r.from[1])) return;
    const { from } = this._placed()[r.index];
    const tiles = [...this.config.tiles];
    const size = sizeFor(r.w, r.h);
    if (this._onPhone()) {
      // Back to how the tablet's size draws here: the phone needs no size of its own.
      const [w, h] = spanOf(normalizeTile(tiles[from]), r.columns);
      tiles[from] = withPhone(tiles[from], { size: w === r.w && h === r.h ? undefined : size });
    } else {
      tiles[from] = { ...normalizeTile(tiles[from]), size };
    }
    this._emit('luxframe-tiles-change', { tiles });
  }

  private _resizeCancel(): void {
    this._resize = undefined;
  }

  /** Takes a tile off the page; on a phone, off the phone alone, or back onto it. */
  private _remove(index: number, e: Event): void {
    e.stopPropagation();
    const { from, hidden } = this._placed()[index];
    const tiles = [...(this.config?.tiles ?? [])];
    if (this._onPhone()) tiles[from] = withPhone(tiles[from], { hidden: !hidden || undefined });
    else tiles.splice(from, 1);
    this._emit('luxframe-tiles-change', { tiles });
  }

  /** Puts the tiles in a new order: `keys` lists where each was, in their new places. */
  private _reorder(keys: number[]): void {
    const tiles = this.config?.tiles ?? [];
    const placed = this._placed();
    const order = keys.map((key) => placed[key].from);
    this._emit('luxframe-tiles-change', {
      tiles: this._onPhone() ? orderOnPhone(tiles, order) : order.map((from) => tiles[from]),
    });
  }

  private _editTile(index: number): void {
    const placed = this._placed()[index];
    if (placed) this._emit('luxframe-tile-edit', { index: placed.from });
  }

  private _key(index: number, e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this._editTile(index);
  }

  protected willUpdate(): void {
    this.toggleAttribute('preview', this.screen === 'phone' && !phoneQuery.matches);
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has('editing') && !this.editing) {
      this._drag = undefined;
      this._resize = undefined;
    }
    // Asked only when the rows have changed: asking makes the browser lay out
    // the page on the spot. The box changing size is the size watcher's to see.
    if (this._rows !== this._checked) {
      this._checked = this._rows;
      this._checkScroll();
    }
    this._followDrag();
  }

  /** Keeps the lifted tile under the finger, wherever its slot now is. */
  private _followDrag(): void {
    const drag = this._drag?.active ? this._drag : undefined;
    if (!drag && !this._lifted) return;
    const grid = this.renderRoot.querySelector('.cells') as HTMLElement | null;
    if (!grid) return;
    const cell = drag ? grid.querySelector<HTMLElement>('.cell.dragging') : null;
    if (this._lifted && this._lifted !== cell) this._lifted.style.removeProperty('transform');
    this._lifted = cell ?? undefined;
    if (!drag || !cell) return;
    const box = grid.getBoundingClientRect();
    const zoom = zoomOf(grid);
    const x = (drag.x - drag.grabX - box.left) / zoom - cell.offsetLeft;
    const y = (drag.y - drag.grabY - box.top) / zoom + grid.scrollTop - cell.offsetTop;
    cell.style.transform = `translate(${x}px, ${y}px) scale(1.04)`;
  }

  // ---- Rendering -----------------------------------------------------------

  private _renderTile(tile: GridTileConfig, size: TileSize, span: [number, number]) {
    return this.renderer ? this.renderer(tile, size, span) : renderTile(this.hass, tile, size);
  }

  private _onPhone(): boolean {
    return (this.screen ?? deviceScreen()) === 'phone';
  }

  /**
   * The page's tiles as this screen lays them out. Kept between renders, so
   * a tile given its phone size keeps the same config object through state
   * changes: a card tile rebuilds its card when that changes.
   */
  private _placed(): Placed[] {
    const tiles = this.config?.tiles ?? [];
    const phone = this._onPhone();
    const kept = this._layout;
    if (kept && kept.tiles === tiles && kept.phone === phone) return kept.placed;
    const placed = placeTiles(tiles, phone ? 'phone' : 'tablet');
    this._layout = { tiles, phone, placed };
    return placed;
  }

  private _columns(): number {
    return gridColumns(this.config, this.screen);
  }

  private _renderEditControls(index: number, label: string, span: [number, number], phone: boolean, off: boolean) {
    const resizing = this._resize?.index === index;
    return html`
      <div
        class="shield"
        role="button"
        tabindex="0"
        aria-label=${t('Edit {label}. Drag to move.', { label })}
        @pointerdown=${(e: PointerEvent) => this._dragDown(index, e)}
        @pointermove=${this._dragMove}
        @pointerup=${this._dragUp}
        @pointercancel=${this._dragCancel}
        @keydown=${(e: KeyboardEvent) => this._key(index, e)}
        @contextmenu=${(e: Event) => e.preventDefault()}
      ></div>
      <button
        class="remove ${off ? 'restore' : ''}"
        aria-label="${off ? t('Show {label} on the phone', { label }) : phone ? t('Hide {label} on the phone', { label }) : t('Remove {label}', { label })}"
        @pointerdown=${(e: Event) => e.stopPropagation()}
        @click=${(e: Event) => this._remove(index, e)}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d=${off ? 'M12 6v12M6 12h12' : 'M6 12h12'} stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        </svg>
      </button>
      <div
        class="resize"
        role="presentation"
        title=${t('Drag to resize')}
        @pointerdown=${(e: PointerEvent) => this._resizeDown(index, e)}
        @pointermove=${this._resizeMove}
        @pointerup=${this._resizeUp}
        @pointercancel=${this._resizeCancel}
        @contextmenu=${(e: Event) => e.preventDefault()}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M9 19h10V9M19 19L9 9" fill="none" stroke="currentColor" stroke-width="2.6"
            stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </div>
      ${resizing ? html`<div class="dims" aria-live="polite">${span[0]} × ${span[1]}</div>` : nothing}
    `;
  }

  protected render() {
    if (!this.config) return nothing;
    const columns = this._columns();
    const rows = gridRows(this.config, this.screen);
    const drag = this._drag;
    const resize = this._resize;
    const placed = this._placed();
    const tiles = drag?.tiles ?? placed.map((p) => p.tile);
    const keys = drag?.keys ?? tiles.map((_, i) => i);
    const phone = this._onPhone();
    // A tile whose visibility conditions aren't met, or that's left off a
    // phone, is left out, and the rest close up, as on a dashboard. While
    // editing it stays, faded.
    const items = tiles
      .map((tile, index) => {
        // A drag's tiles outlive a config that changes under it.
        const off = placed[keys[index]]?.hidden ?? false;
        return { tile, index, key: keys[index], off, shows: !off && tileShows(tile, this.hass) };
      })
      .filter((item) => item.shows || this.editing);
    this._rows = `${columns}×${rows} ${this.editing} ${items.map(({ tile }) => spanOf(tile, columns).join('×')).join(' ')}`;

    return html`
      ${!this.bare && (this.config.title || this.badges?.length || this.editing)
        ? html`<div class="head">
            ${this.config.title ? html`<h1>${this.config.title}</h1>` : nothing}
            <luxframe-badges .hass=${this.hass} .items=${this.badges ?? []} ?editing=${this.editing}></luxframe-badges>
          </div>`
        : nothing}
      <div
        class="cells"
        style="--columns: ${columns}; --rows: ${rows}"
      >
        ${repeat(
          items,
          (item) => item.key,
          ({ tile, index, shows, off }) => {
            const resizing = resize?.index === index;
            const span: [number, number] = resizing ? [resize.w, resize.h] : spanOf(tile, columns);
            const shape = resizing ? shapeOf({ ...tile, size: sizeFor(...span) }, ...span) : shapeOf(tile, ...span);
            const lifted = drag?.active && drag.index === index;
            return html`
              <div
                class="cell ${lifted ? 'dragging' : ''} ${resizing ? 'resizing' : ''} ${shows ? '' : 'unmet'}"
                data-index=${index}
                style="grid-column: span ${span[0]}; grid-row: span ${span[1]}; --i: ${index}"
              >
                ${this._renderTile(tile, shape, span)}
                ${this.editing
                  ? this._renderEditControls(index, this.labeler?.(tile) ?? tileLabel(this.hass, tile), span, phone, off)
                  : nothing}
              </div>
            `;
          },
        )}
        ${this.editing && this.addable
          ? html`<button class="cell add" aria-label=${t('Add a tile')}
              @click=${() => this._emit('luxframe-add-tile', {})}>
              <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
              </svg>
            </button>`
          : nothing}
      </div>
    `;
  }

  static styles = [
    pageStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        /* Keep the last row clear of the page dots or page bar. */
        padding-bottom: max(var(--lf-pad), var(--lf-nav-room, 48px));
      }

      .head {
        margin-bottom: 20px;
      }

      /* Inside a page of its own: room around the cells for the edit handles. */
      :host([bare]),
      :host([bare][editing]) {
        padding: 10px 10px max(var(--lf-pad), var(--lf-nav-room, 48px));
        margin: -10px -10px 0;
      }

      .cells {
        position: relative;
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
        /* Rows share the screen, but never get shorter than a tile can be read
           at: a short screen (a phone on its side) scrolls instead. */
        grid-auto-rows: max(120px, calc((100% - (var(--rows) - 1) * var(--lf-gap)) / var(--rows)));
        grid-auto-flow: row dense;
        gap: var(--lf-gap);
      }

      /* Scrolling, the cells keep room around them for glows and the edit
         handles, which their edges would otherwise cut off. */
      :host([scrolls]) .cells {
        overflow-y: auto;
        overscroll-behavior-y: contain;
        scrollbar-width: none;
        padding: 10px;
        margin: -10px;
      }

      /* Hidden by its visibility conditions right now; shown while editing. */
      .cell.unmet > :first-child {
        opacity: 0.4;
        filter: saturate(0.4);
      }

      .cell {
        position: relative;
        min-width: 0;
        min-height: 0;
      }

      .cell > :first-child {
        height: 100%;
      }

      :host([editing]) .cell[data-index] {
        animation: wiggle 260ms ease-in-out infinite alternate;
        animation-delay: calc(var(--i) * -97ms);
      }

      .cell.dragging {
        z-index: 2;
        animation: none !important;
        filter: drop-shadow(0 18px 30px rgb(0 0 0 / 30%));
      }

      .cell.resizing {
        z-index: 2;
        animation: none !important;
        outline: 2px dashed var(--lf-text);
        outline-offset: 3px;
        border-radius: var(--lf-radius);
      }

      .shield {
        position: absolute;
        inset: 0;
        z-index: 1;
        border-radius: var(--lf-radius);
        cursor: grab;
        touch-action: none;
        outline: none;
      }

      .shield:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      .dragging .shield {
        cursor: grabbing;
      }

      .remove {
        position: absolute;
        top: -8px;
        left: -8px;
        z-index: 1;
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
        box-shadow: 0 2px 6px rgb(0 0 0 / 25%);
        cursor: pointer;
      }

      /* Left off the phone: + puts it back. */
      .remove.restore {
        color: #fff;
        background: var(--lf-accent);
      }

      /* A phone's layout, edited from a tablet: drawn about a phone's width. */
      :host([preview]) .cells {
        width: min(100%, 430px);
        margin-inline: auto;
      }

      .dragging .remove,
      .dragging .resize {
        display: none;
      }

      /* Bottom-right, where a corner is dragged out in most apps. */
      .resize {
        position: absolute;
        right: -8px;
        bottom: -8px;
        z-index: 1;
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
        box-shadow: 0 2px 6px rgb(0 0 0 / 25%);
        cursor: nwse-resize;
        touch-action: none;
      }

      /* A bigger target for a finger than the badge shows. */
      .resize::before {
        content: '';
        position: absolute;
        inset: -10px;
      }

      .dims {
        position: absolute;
        top: 50%;
        left: 50%;
        z-index: 1;
        transform: translate(-50%, -50%);
        padding: 8px 16px;
        border-radius: 999px;
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
        font: 600 20px/1 var(--lf-font);
        font-variant-numeric: tabular-nums;
        pointer-events: none;
      }

      .add {
        display: grid;
        place-items: center;
        min-height: 0;
        border: 2px dashed var(--lf-faint);
        border-radius: var(--lf-radius);
        color: var(--lf-text);
        background: transparent;
        font: inherit;
        cursor: pointer;
      }

      .add:focus-visible,
      .remove:focus-visible {
        outline: 3px solid var(--lf-accent);
        outline-offset: 2px;
      }

      @keyframes wiggle {
        from {
          transform: rotate(-0.7deg);
        }
        to {
          transform: rotate(0.7deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        :host([editing]) .cell[data-index] {
          animation: none;
          outline: 2px dashed var(--lf-faint);
          outline-offset: 3px;
          border-radius: var(--lf-radius);
        }
      }
    `,
  ];
}

define('luxframe-grid', LuxFrameGrid);
