import { LitElement, css, html, nothing } from 'lit';
import { alertOf, alertWhen } from '../alerts';
import { hasTitleBar } from '../badges';
import { NAMES, known, labeled, lower, msg, t, tn } from '../i18n';
import { shortTime } from '../time';
import { dockKind, dockLabel, dockOf, normalizeDock } from '../quick/dock';
import { MAX_PINNED } from '../quick/panel';
import { define } from '../define';
import { zoomOf } from '../zoom';
import { findArea } from '../data';
import { resolve } from '../entity';
import { setAsks, setPin } from '../frame/draft';
import { UNLOCK } from '../frame/lock';
import { appearance, cardTheme } from '../frame/look';
import { pinOf } from '../frame/pin';
import { icon, type IconName } from '../icons';
import { hasPageBar, isHeaded, pageBarText, pageHeading, pageTitle } from '../nav';
import type {
  BackgroundRule,
  BadgeLook,
  CardTheme,
  GridPageConfig,
  HomeAssistant,
  QuickDockItem,
  LuxFrameConfig,
  MachineColor,
  NightPageConfig,
  PageConfig,
  QuickPanelConfig,
  RoomPageConfig,
  RoomPictures,
  WeatherPageConfig,
  XBloomPageConfig,
} from '../types';
import { PAGE_KINDS, TITLE_DEFAULTS, kindLabel, pageLabel, suggestPages } from './layout';
import { LIVE_NOTE, entityRow, rowStyles, selectRow, switchRow } from './rows';
import { santaRows } from './santa-rows';
import { editorStyles } from './sheet';
import './icon-input';
import './image-input';
import './picture-rules';
import './photo-settings';
import type { PhotoSettings } from './photo-settings';

/** The themes, by names that are the same in every language. */
const THEMES: Array<{ value: CardTheme; label: string }> = [
  { value: 'luxframe', label: 'LuxFrame' },
  { value: 'storybook', label: 'Storybook' },
  { value: 'nothing', label: 'Nothing' },
  { value: 'ha', label: 'Home Assistant' },
];

/** The colors an xBloom Studio comes in, for Storybook's drawing of it. */
const MACHINES: Array<{ value: MachineColor; label: string }> = [
  { value: 'white', label: msg('White') },
  { value: 'black', label: msg('Black') },
  { value: 'sage', label: msg('Sage') },
  { value: 'sage-gold', label: msg('Sage and gold') },
  { value: 'twilight', label: msg('White and black') },
  { value: 'blue', label: msg('Blue') },
];

const APPEARANCES: Array<{ value: ReturnType<typeof appearance>; label: string }> = [
  { value: 'auto', label: msg('Auto') },
  { value: 'light', label: msg('Light|theme') },
  { value: 'dark', label: msg('Dark') },
];

const NAVIGATION: Array<{ value: NonNullable<LuxFrameConfig['navigation']>; label: string }> = [
  { value: 'dots', label: msg('Dots') },
  { value: 'bar', label: msg('A bar of every page') },
  { value: 'icons', label: msg('A bar of icons alone') },
  { value: 'none', label: msg('None') },
];

const TILE_STYLES: Array<{ value: NonNullable<LuxFrameConfig['tile_style']>; label: string }> = [
  { value: 'center', label: msg('Centered') },
  { value: 'corner', label: msg('Icon in the corner') },
  { value: 'state', label: msg('Large state') },
];

const MEDIA_STYLES: Array<{ value: NonNullable<LuxFrameConfig['media_style']>; label: string }> = [
  { value: 'standard', label: msg('Artwork') },
  { value: 'cassette', label: msg('Cassette') },
];

/** Corner radii in px; unset follows the theme. */
const CORNERS: Array<{ value: number | undefined; label: string }> = [
  { value: undefined, label: msg('From theme') },
  { value: 0, label: msg('Square') },
  { value: 10, label: msg('Slight') },
  { value: 22, label: msg('Rounded') },
  { value: 32, label: msg('Round') },
];

/** Seconds without a touch before going back to the start page; 0 stays put. */
const HOME_AFTER = [0, 30, 60, 120, 300, 600, 1800];
const DEFAULT_HOME_AFTER = 120;

/** Accent colors to choose from; unset is the theme's own. */
const ACCENTS: Array<{ value: string; label: string }> = [
  { value: '#ff9f0a', label: msg('Orange') },
  { value: '#ffd60a', label: msg('Yellow') },
  { value: '#30d158', label: msg('Green') },
  { value: '#64d2ff', label: msg('Teal') },
  { value: '#0a84ff', label: msg('Blue') },
  { value: '#bf5af2', label: msg('Purple') },
  { value: '#ff375f', label: msg('Pink') },
];

/** The sheet's sections, one showing at a time. */
export type CustomizeSection = 'page' | 'pages' | 'quick' | 'look' | 'alerts' | 'locks' | 'tablet';

const SECTIONS: Array<{ id: CustomizeSection; label: string; icon: IconName }> = [
  { id: 'page', label: msg('This page'), icon: 'grid' },
  { id: 'pages', label: msg('Pages'), icon: 'list' },
  { id: 'quick', label: msg('Quick panel'), icon: 'dock' },
  { id: 'look', label: msg('Look'), icon: 'sliders' },
  { id: 'alerts', label: msg('Alerts'), icon: 'shield-alert' },
  { id: 'locks', label: msg('Locks'), icon: 'lock' },
  { id: 'tablet', label: msg('This tablet'), icon: 'refresh' },
];

/**
 * The part of each section last looked at (the quick panel's Pinned, say),
 * kept while the sheet gives way to another and comes back.
 */
const remembered: Partial<Record<CustomizeSection, string>> = {};

/** A row being dragged to a new place in its list. */
interface Drag {
  list: 'pages' | 'dock';
  from: number;
  to: number;
  count: number;
  /** How far the pointer has moved, and one row's height, in px. */
  dy: number;
  height: number;
  startY: number;
  /** The frame's size, which the pointer's distance is divided by. */
  zoom: number;
}

const grip = html`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none"
  stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 8h14M5 12h14M5 16h14" /></svg>`;

/**
 * The frame's settings while editing: the current grid page's columns and
 * rows; the pages, with their names, which show and in what order; suggested
 * pages from Home Assistant's areas; and the look (theme, wallpaper, tint).
 * Fires `change` with the whole new config, `show-page` with a page just
 * added, and `reset` to drop this tablet's own layout.
 */
/** What a dock item opens, as its list row says. */
const DOCK_KINDS: Record<string, string> = {
  media: msg('What’s playing'),
  entity: msg('Controls'),
  card: msg('Home Assistant card'),
  tile: msg('LuxFrame tile'),
};

export class LuxFrameCustomize extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    page: { type: Number },
    local: { type: Boolean },
    section: {},
    _drag: { state: true },
    _menu: { state: true },
    _settling: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: LuxFrameConfig;
  /** The page being looked at, as an index into `config.pages`. */
  declare page: number;
  /** True when this tablet is showing its own saved layout. */
  declare local: boolean;
  /** The section showing; left unset, this page's settings if it has any, else the pages. */
  declare section?: CustomizeSection;
  declare _drag?: Drag;
  /** The page whose "more" row is open, as an index into `config.pages`. */
  declare _menu?: number;
  /** Just after a drop, while the rows take their new places without animating. */
  declare _settling: boolean;

  /** A page just added whose name field wants the focus once it's drawn. */
  private _focusTitle?: number;

  constructor() {
    super();
    this.page = 0;
    this.local = false;
    this._settling = false;
  }

  protected updated(): void {
    if (this._focusTitle === undefined) return;
    const input = this.renderRoot.querySelector<HTMLInputElement>(`input.title[data-page="${this._focusTitle}"]`);
    if (!input) return;
    this._focusTitle = undefined;
    input.focus();
    input.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  private _change(config: LuxFrameConfig): void {
    this.dispatchEvent(new CustomEvent('change', { detail: { config } }));
  }

  private _set(changes: Partial<LuxFrameConfig>): void {
    const next: Record<string, unknown> = { ...this.config!, ...changes };
    for (const [key, value] of Object.entries(changes)) if (value === undefined || value === '') delete next[key];
    this._change(next as unknown as LuxFrameConfig);
  }

  /** Chooses a theme. Light or dark is kept for it, and for coming back from Home Assistant's. */
  private _setTheme(theme: CardTheme): void {
    const { theme: light } = this.config!;
    this._set({ card_theme: theme === 'luxframe' ? undefined : theme, theme: light === 'ha' || light === 'auto' ? undefined : light });
  }

  private _setPages(pages: PageConfig[]): void {
    this._set({ pages });
  }

  /** Makes a page the one the frame opens on; the first page needs no mark. */
  private _setHome(index: number): void {
    const pages = this.config!.pages.map((page, i) => {
      const { home: _, ...rest } = page;
      return i === index && index !== this.config!.pages.findIndex((p) => !p.hidden) ? { ...rest, home: true } : rest;
    }) as PageConfig[];
    this._setPages(pages);
  }

  /**
   * Changes a page. Something set to nothing, empty or off is dropped from
   * its YAML; `exact` keeps empty and off, for the settings where they mean
   * something (a page with its title hidden, or an xBloom page with no glow).
   */
  private _setPage(
    index: number,
    changes: Partial<GridPageConfig> &
      PhotoSettings &
      RoomPictures & {
        hidden?: boolean;
        home?: boolean;
        icon?: string;
        show_title?: boolean;
        bar_name?: string;
        in_bar?: boolean;
        banner?: boolean;
        background?: string;
        backgrounds?: BackgroundRule[];
        live?: boolean;
      },
    exact = false,
  ): void {
    const pages = [...this.config!.pages];
    const next: Record<string, unknown> = { ...pages[index], ...changes };
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || (!exact && (value === '' || value === false))) delete next[key];
    }
    pages[index] = next as unknown as PageConfig;
    this._setPages(pages);
  }

  private _movePage(index: number, by: number): void {
    const pages = [...this.config!.pages];
    const to = index + by;
    if (to < 0 || to >= pages.length) return;
    const [page] = pages.splice(index, 1);
    pages.splice(to, 0, page);
    this._menu = undefined;
    this._setPages(pages);
  }

  private _grab(e: PointerEvent, list: Drag['list'], index: number, count: number): void {
    const handle = e.currentTarget as HTMLElement;
    const row = handle.closest('li');
    if (!row || count < 2) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    this._menu = undefined;
    // Rows are 2px apart.
    const zoom = zoomOf(row);
    this._drag = { list, from: index, to: index, count, dy: 0, zoom, height: row.getBoundingClientRect().height / zoom + 2, startY: e.clientY };
  }

  private _dragMove(e: PointerEvent): void {
    const d = this._drag;
    if (!d) return;
    const dy = (e.clientY - d.startY) / d.zoom;
    const to = Math.min(d.count - 1, Math.max(0, d.from + Math.round(dy / d.height)));
    this._drag = { ...d, dy, to };
  }

  private _drop(): void {
    const d = this._drag;
    if (!d) return;
    this._drag = undefined;
    if (d.to === d.from) return;
    // The rows land where they are, rather than sliding there from where the drag left them.
    this._settling = true;
    requestAnimationFrame(() => requestAnimationFrame(() => (this._settling = false)));
    if (d.list === 'pages') this._movePage(d.from, d.to - d.from);
    else this._moveDock(d.from, d.to - d.from);
  }

  /** The handle a row is dragged by; the arrow keys move it too. */
  private _grip(list: Drag['list'], index: number, count: number, label: string) {
    const move = (by: number) => (list === 'pages' ? this._movePage(index, by) : this._moveDock(index, by));
    return html`<button
      class="grip"
      aria-label=${t('Move {label}. Drag, or use the up and down arrow keys.', { label })}
      ?disabled=${count < 2}
      @pointerdown=${(e: PointerEvent) => this._grab(e, list, index, count)}
      @pointermove=${this._dragMove}
      @pointerup=${this._drop}
      @pointercancel=${() => (this._drag = undefined)}
      @keydown=${(e: KeyboardEvent) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        move(e.key === 'ArrowUp' ? -1 : 1);
      }}
    >${grip}</button>`;
  }

  /** Where a row sits while one of its list is dragged: under the finger, or out of its way. */
  private _dragStyle(list: Drag['list'], index: number): string {
    const d = this._drag;
    if (!d || d.list !== list) return '';
    if (index === d.from) return `transform: translateY(${d.dy}px); z-index: 2; transition: none`;
    if (d.from < d.to && index > d.from && index <= d.to) return `transform: translateY(${-d.height}px)`;
    if (d.from > d.to && index < d.from && index >= d.to) return `transform: translateY(${d.height}px)`;
    return '';
  }

  /**
   * Adds a page and shows it behind the sheet. A blank page of tiles has
   * nothing to tell it apart yet, so its name field is ready to type in.
   */
  private _addPage(page: PageConfig): void {
    const index = this.config!.pages.length;
    this._setPages([...this.config!.pages, structuredClone(page)]);
    if (page.type === 'grid') this._focusTitle = index;
    this.dispatchEvent(new CustomEvent('show-page', { detail: { page: index } }));
  }

  private _rename(index: number, input: HTMLInputElement): void {
    const page = this.config!.pages[index];
    const title = input.value.trim();
    // A room keeps a name: it has no other heading to fall back on.
    if (!title && page.type === 'room') {
      input.value = page.title;
      return;
    }
    // One added is one to be seen; one that's changed stays hidden if it was.
    const added = !!title && !(page as { title?: string }).title;
    this._setPage(index, added ? { title, show_title: undefined } : { title });
  }

  /** Goes to a section, as a tap on its name does. */
  private _open(section: CustomizeSection): void {
    this._menu = undefined;
    this.section = section;
    this.dispatchEvent(new CustomEvent('section', { detail: { section } }));
  }

  private _removePage(index: number): void {
    const pages = [...this.config!.pages];
    pages.splice(index, 1);
    this._setPages(pages);
  }

  /** A row in a group: a number with − and + beside it. */
  private _stepper(
    label: string,
    value: number,
    min: number,
    max: number,
    set: (v: number) => void,
    format: (v: number) => string = String,
    words: [string, string] = [msg('Fewer {what}'), msg('More {what}')],
  ) {
    return html`
      <div class="line">
        <span class="line-text">${label}</span>
        <div class="stepper" role="group" aria-label=${label}>
          <button aria-label=${t(words[0], { what: lower(label) })} ?disabled=${value <= min} @click=${() => set(value - 1)}>−</button>
          <output>${format(value)}</output>
          <button aria-label=${t(words[1], { what: lower(label) })} ?disabled=${value >= max} @click=${() => set(value + 1)}>+</button>
        </div>
      </div>
    `;
  }

  // Rows in a group, under shorter names: there are many of them here.
  private _switch = switchRow;
  private _select = selectRow;

  private _entityRow(label: string, value: string | undefined, domains: string[], none: string, set: (id?: string) => void) {
    return entityRow(this.hass, label, value, domains, none, set);
  }

  /** The part of a section showing, where it has parts. */
  private _sub<T extends string>(section: CustomizeSection, parts: readonly T[]): T {
    const kept = remembered[section] as T | undefined;
    return kept && parts.includes(kept) ? kept : parts[0];
  }

  /** A section's parts, as a segmented control across its top. */
  private _segments<T extends string>(section: CustomizeSection, parts: ReadonlyArray<{ id: T; label: string }>, shown: T) {
    return html`<div class="seg" role="tablist" aria-label=${t('Part')}>
      ${parts.map(
        (p) => html`<button role="tab" class=${shown === p.id ? 'on' : ''} aria-selected=${shown === p.id}
          @click=${() => {
            remembered[section] = p.id;
            this.requestUpdate();
          }}>${p.label}</button>`,
      )}
    </div>`;
  }

  /**
   * Whether a page shows its title, across its top and in the page bar. A
   * full-screen page has no heading, so its title is only what the bar calls
   * it, and there's nothing to turn off where the bar shows no names.
   */
  private _titleRow(page: PageConfig) {
    const headed = isHeaded(page);
    if (!headed && (this.config!.navigation !== 'bar' || page.in_bar === false)) return nothing;
    const title = pageTitle(page);
    if (headed && !title && !TITLE_DEFAULTS[page.type]) {
      return html`<div class="line">
        <span class="line-text">${t('Title')}<span class="sub">${t('None')}</span></span>
        <button class="chip" @click=${() => {
          this._focusTitle = this.page;
          this._open('pages');
        }}>${t('Add a title')}</button>
      </div>`;
    }
    const shown = (headed ? pageHeading(page) : pageBarText(page)) !== '';
    return this._switch(t('Title'), shown, (on) => this._setPage(this.page, on
      // An empty title was the way to turn it off, and still does.
      ? { show_title: undefined, ...(title ? {} : { title: undefined }) }
      // A name given it in the bar would still show there.
      : { show_title: false, ...(headed ? {} : { bar_name: undefined }) }, true), headed ? undefined : t('In the page bar'));
  }

  /** The xBloom page's layout with xBloom Studio: the grid of its Brew and Manual tabs, and how big it's drawn. */
  private _renderXBloom(page: XBloomPageConfig, title: unknown) {
    const set = (changes: Partial<Omit<XBloomPageConfig, 'type'>>) =>
      this._setPage(this.page, changes as unknown as Partial<GridPageConfig>, true);
    const rows = page.rows ?? 2;
    // In tenths, so the stepper moves 10% at a time.
    const size = Math.round((page.scale ?? 1) * 10);
    const laidOut = page.brew !== undefined || page.manual !== undefined;
    return html`
      <div class="group">
        ${title}
        ${this._switch(t('Glow when ready'), page.glow !== false, (on) => set({ glow: on ? undefined : false }))}
        ${this._entityRow(t('Beans are in'), page.beans_loaded, ['input_boolean', 'switch', 'binary_sensor'],
          t('Not tracked'), (id) => set({ beans_loaded: id }))}
        ${cardTheme(this.config!) === 'storybook'
          ? this._select(t('Machine color'), labeled(MACHINES), MACHINES.find((one) => one.value === page.machine_color)?.value ?? 'white', (v) =>
              set({ machine_color: v === 'white' ? undefined : (v as MachineColor) }))
          : nothing}
      </div>
      <h3>${t('Brew and Manual cards')}</h3>
      <div class="group">
        ${this._stepper(t('Columns'), page.columns ?? 6, 1, 12, (columns) => set({ columns }))}
        ${this._stepper(t('Columns upright'), page.portrait_columns ?? 2, 1, 8, (v) => set({ portrait_columns: v }))}
        ${this._stepper(t('Rows'), rows, 1, 8, (v) => set({ rows: v }))}
        ${this._stepper(t('Rows upright'), page.portrait_rows ?? rows + 2, 1, 10, (v) => set({ portrait_rows: v }))}
        ${this._stepper(t('Size'), size, 5, 20, (v) => set({ scale: v === 10 ? undefined : v / 10 }), (v) => `${v * 10}%`, [
          msg('Smaller {what}'),
          msg('Larger {what}'),
        ])}
        ${laidOut
          ? html`<div class="line">
              <span class="line-text">${t('Cards')}<span class="sub">${t('Moved or resized')}</span></span>
              <button class="chip" @click=${() => set({ brew: undefined, manual: undefined })}>${t('Reset')}</button>
            </div>`
          : nothing}
      </div>
      <p class="muted foot">${t('Hold a card on the Brew or Manual tab to move or resize it.')}</p>
    `;
  }

  /**
   * Where badges sit and whether they have a background. `own` is what's set
   * here, `fallback` what shows when it isn't.
   */
  private _badgeLook(from: BadgeLook, fallback: Required<BadgeLook>, set: (look: BadgeLook) => void) {
    // Only the look: `from` is a whole page or the whole card.
    const own: BadgeLook = { badge_align: from.badge_align, badge_style: from.badge_style };
    const align = own.badge_align ?? fallback.badge_align;
    const style = own.badge_style ?? fallback.badge_style;
    return html`
      ${this._select(
        t('Badges sit'),
        [
          { value: 'left', label: t('Left') },
          { value: 'center', label: t('Center') },
          { value: 'right', label: t('Right') },
        ],
        align,
        (a) => set({ ...own, badge_align: a as BadgeLook['badge_align'] }),
      )}
      ${this._switch(t('Badge background'), style === 'pill', (on) => set({ ...own, badge_style: on ? 'pill' : 'plain' }))}
    `;
  }

  /** The badge look every page has unless it says otherwise. */
  private get _frameLook(): Required<BadgeLook> {
    return { badge_align: this.config!.badge_align ?? 'right', badge_style: this.config!.badge_style ?? 'pill' };
  }

  /** With the page bar, the page's icon in it. */
  private _renderBarIcon() {
    const page = this.config!.pages[this.page];
    if (!page || !hasPageBar(this.config)) return nothing;
    const shown = page.in_bar !== false;
    return html`<h3>${t('In the page bar')}</h3>
      <div class="group">
        ${this._switch(t('Show it in the page bar'), shown, (on) => this._setPage(this.page, { in_bar: on ? undefined : false }, true),
          shown ? undefined : t('Still a swipe away'))}
        ${shown
          ? html`<label class="line tall">
          <span class="line-text">${t('Name')}<span class="sub">${t('Shown only in the bar, so the page can stay untitled')}</span></span>
          <input
            type="text"
            placeholder=${pageBarText({ ...page, bar_name: undefined } as PageConfig) || t('None, the icon alone')}
            .value=${page.bar_name ?? ''}
            @change=${(e: Event) => this._setPage(this.page, { bar_name: (e.target as HTMLInputElement).value.trim() || undefined })}
          />
        </label>
        <div class="line tall">
          <span class="line-text">${t('Icon')}<span class="sub">${t('Type part of a name, such as sofa, or an icon file’s address')}</span></span>
          <luxframe-icon-input
            .hass=${this.hass}
            placeholder=${t('For its kind of page')}
            .value=${page.icon}
            @icon-change=${(e: CustomEvent<string>) => this._setPage(this.page, { icon: e.detail || undefined })}
          ></luxframe-icon-input>
        </div>`
          : nothing}
      </div>`;
  }

  /** A page's own wallpaper, behind it alone and sliding with it. */
  private _renderWallpaper(page: PageConfig) {
    return html`<h3>${t('Wallpaper')}</h3>
      <div class="group">
        <div class="line tall">
          <luxframe-image-input
            .hass=${this.hass}
            css
            .value=${page.background}
            label=${t('Behind this page')}
            placeholder=${t('The same as every page')}
            @image-change=${(e: CustomEvent<string>) => this._setPage(this.page, { background: e.detail || undefined })}
          ></luxframe-image-input>
        </div>
      </div>
      <p class="muted foot">${t('It slides with the page, and the glass takes its color. A picture, or any CSS background.')}</p>
      ${this._renderBackgrounds(page.backgrounds, (backgrounds) => this._setPage(this.page, { backgrounds }))}`;
  }

  /** Wallpapers that follow the house: each shown while its condition is met, the first met winning. */
  private _renderBackgrounds(rules: BackgroundRule[] | undefined, set: (rules: BackgroundRule[] | undefined) => void) {
    return html`<h3>${t('Wallpapers that follow the house')}</h3>
      <luxframe-picture-rules
        .hass=${this.hass}
        key="background"
        css
        .rules=${rules}
        @rules-change=${(e: CustomEvent<BackgroundRule[] | undefined>) => set(e.detail)}
      ></luxframe-picture-rules>
      <p class="muted foot">
        ${t('While one’s condition is met, it shows instead: one for the night, for cozy mode, or for Christmas. The first in the list wins.')}
      </p>`;
  }

  /** A room page's picture across the top: its own, or its area's in Home Assistant. */
  private _renderBanner(page: RoomPageConfig) {
    const named = page.area ?? page.title;
    const theirs = named ? findArea(this.hass, named)?.picture : undefined;
    const shown = page.banner !== false;
    return html`<h3>${t('Picture')}</h3>
      <div class="group">
        ${this._switch(t('A picture across the top'), shown, (on) => this._setPage(this.page, { banner: on ? undefined : false }, true),
          shown ? undefined : t('Just the title'))}
        ${shown
          ? html`<div class="line tall">
                <luxframe-image-input
                  .hass=${this.hass}
                  .value=${page.image}
                  label=${t('Picture')}
                  placeholder=${theirs ? t('The area’s picture in Home Assistant') : t('None')}
                  @image-change=${(e: CustomEvent<string>) => this._setPage(this.page, { image: e.detail || undefined })}
                ></luxframe-image-input>
              </div>
              ${page.image || theirs
                ? html`<div class="line tall">
                    <luxframe-image-input
                      .hass=${this.hass}
                      .value=${page.image_off}
                      label=${t('When its lights are off')}
                      placeholder=${t('The picture, dimmed')}
                      @image-change=${(e: CustomEvent<string>) => this._setPage(this.page, { image_off: e.detail || undefined })}
                    ></luxframe-image-input>
                  </div>`
                : nothing}`
          : nothing}
      </div>
      ${shown
        ? html`<p class="muted foot">
            ${theirs
              ? t('Without one here, the page shows the picture set for its area in Home Assistant’s settings.')
              : t('Or give the area a picture in Home Assistant’s area settings, and its page and tiles show it.')}
            ${t('The title and badges sit over it.')}
          </p>
          <h3>${t('Pictures that follow the house')}</h3>
          <luxframe-picture-rules
            .hass=${this.hass}
            .rules=${page.images}
            @rules-change=${(e: CustomEvent<RoomPageConfig['images']>) => this._setPage(this.page, { images: e.detail })}
          ></luxframe-picture-rules>
          <p class="muted foot">
            ${t('While one’s condition is met, its picture shows instead: one for cozy mode, for the evening, or for Christmas. The first in the list wins.')}
          </p>`
        : nothing}`;
  }

  private _renderThisPage() {
    const page = this.config!.pages[this.page];
    if (!page) return nothing;
    const grid = page.type === 'grid';
    const titled = hasTitleBar(page);
    const title = this._titleRow(page);
    if (page.type === 'xbloom') return this._renderXBloom(page, title);
    if (page.type === 'santa') return santaRows(page, (changes) => this._setPage(this.page, changes as Partial<GridPageConfig>), title);
    if (page.type === 'night' || page.type === 'weather') {
      const key = page.type === 'night' ? 'weather' : 'entity';
      const value = page.type === 'night' ? (page as NightPageConfig).weather : (page as WeatherPageConfig).entity;
      return html`<div class="group">
        ${title}
        ${this._entityRow(t('Weather from'), value, ['weather'], page.type === 'night' ? t('None') : t('The first one found'),
          (id) => this._setPage(this.page, { [key]: id } as Partial<GridPageConfig>))}
      </div>
      ${page.type === 'weather' ? this._renderWallpaper(page) : nothing}`;
    }
    const titleGroup = title === nothing ? nothing : html`<div class="group">${title}</div>`;
    if (page.type === 'photos') {
      return html`${titleGroup}<luxframe-photo-settings
          .hass=${this.hass}
          .value=${page}
          @change=${(e: CustomEvent<PhotoSettings>) => this._setPage(this.page, e.detail)}
        ></luxframe-photo-settings>`;
    }
    if (!grid && !titled) return html`${titleGroup}${this._renderWallpaper(page)}`;
    const rows = grid ? (page.rows ?? 3) : 0;
    const look = page as BadgeLook;
    const ownLook = look.badge_align !== undefined || look.badge_style !== undefined;
    return html`
      ${titleGroup}
      ${grid
        ? html`<h3>${t('Grid|layout')}</h3>
            <div class="group">
              ${this._stepper(t('Columns'), page.columns ?? 4, 1, 8, (columns) => this._setPage(this.page, { columns }))}
              ${this._stepper(t('Rows'), rows, 1, 8, (v) => this._setPage(this.page, { rows: v }))}
              ${this._stepper(t('Rows upright'), page.portrait_rows ?? rows + 2, 1, 10, (v) =>
                this._setPage(this.page, { portrait_rows: v }),
              )}
            </div>`
        : nothing}
      ${page.type === 'cameras'
        ? html`<h3>${t('Cameras')}</h3>
            <div class="group">
              ${this._switch(t('Live video'), !!page.live, (live) => this._setPage(this.page, { live }), t(LIVE_NOTE))}
            </div>`
        : nothing}
      ${titled
        ? html`<h3>${t('Badges')}</h3>
            <div class="group">
              ${this._badgeLook(look, this._frameLook, (l) => this._setPage(this.page, l))}
              ${ownLook
                ? html`<div class="line">
                    <span class="line-text">${t('This page has its own badge look')}</span>
                    <button class="chip"
                      @click=${() => this._setPage(this.page, { badge_align: undefined, badge_style: undefined })}>
                      ${t('Same as every page')}</button>
                  </div>`
                : nothing}
            </div>
            ${ownLook ? nothing : html`<p class="muted foot">${t('The same as every page, until you change it here.')}</p>`}`
        : nothing}
      ${page.type === 'room' ? this._renderBanner(page as RoomPageConfig) : nothing}
      ${this._renderWallpaper(page)}
    `;
  }

  private _renderPages() {
    const pages = this.config!.pages;
    const shown = pages.filter((p) => !p.hidden).length;
    const homeIndex = Math.max(
      pages.findIndex((p) => !p.hidden && p.home),
      pages.findIndex((p) => !p.hidden),
    );
    const suggestions = suggestPages(this.hass, pages);
    const homeAfter = this.config!.home_after ?? DEFAULT_HOME_AFTER;
    const afters = HOME_AFTER.map((s) => ({ value: String(s), label: s ? shortTime(s) : t('Never') }));
    if (!HOME_AFTER.includes(homeAfter)) afters.push({ value: String(homeAfter), label: shortTime(homeAfter) });
    return html`
      <ul class="list group rows ${this._settling ? 'settling' : ''}">
        ${pages.map((page, i) => {
          const home = i === homeIndex;
          const label = pageLabel(page, i);
          const status = [
            page.hidden ? t('Hidden') : i === this.page ? t('Showing now') : '',
            home ? t('Start page') : '',
          ]
            .filter(Boolean)
            .join(' · ');
          const usual = TITLE_DEFAULTS[page.type];
          const fallback = usual && t(usual);
          const open = this._menu === i;
          const lastShown = !page.hidden && shown <= 1;
          return html`<li class="item page ${page.hidden ? 'hidden' : ''} ${this._drag?.list === 'pages' && this._drag.from === i ? 'dragging' : ''}"
            style=${this._dragStyle('pages', i)}>
            ${this._grip('pages', i, pages.length, label)}
            <span class="text">
              ${fallback === undefined
                ? html`<span class="name">${label}</span>
                    <div class="sub">${status}</div>`
                : html`<input
                      type="text"
                      class="title"
                      data-page=${i}
                      aria-label=${t('Name of page {n}, {kind}', { n: i + 1, kind: kindLabel(page) })}
                      placeholder=${fallback || (page.type === 'grid' ? t('Add a title') : kindLabel(page))}
                      .value=${(page as { title?: string }).title ?? ''}
                      @change=${(e: Event) => this._rename(i, e.target as HTMLInputElement)}
                    />
                    <div class="sub">${[kindLabel(page), status].filter(Boolean).join(' · ')}</div>`}
            </span>
            <button class="round small plain more" aria-label=${t('More for {label}', { label })} aria-expanded=${open}
              @click=${() => (this._menu = open ? undefined : i)}>⋯</button>
            ${open
              ? html`<div class="row menu" role="group" aria-label="${label}">
                  <button class="chip" ?disabled=${home || !!page.hidden} @click=${() => this._setHome(i)}>
                    ${home ? t('Start page') : t('Start here')}
                  </button>
                  <button class="chip" ?disabled=${lastShown}
                    @click=${() => this._setPage(i, { hidden: !page.hidden, ...(page.hidden ? {} : { home: undefined }) })}>
                    ${page.hidden ? t('Show') : t('Hide')}
                  </button>
                  <button class="chip danger" ?disabled=${pages.length <= 1 || lastShown}
                    @click=${() => ((this._menu = undefined), this._removePage(i))}>${t('Delete')}</button>
                </div>`
              : nothing}
          </li>`;
        })}
      </ul>
      <h3>${t('Add a page')}</h3>
      <div class="row" role="group" aria-label=${t('Add a page')}>
        ${PAGE_KINDS.filter((k) => k.blank).map(
          (k) => html`<button class="chip" @click=${() => this._addPage(k.blank!)}>
            ${k.type === 'grid' ? t('Blank') : t(k.label)}
          </button>`,
        )}
        ${suggestions.length
          ? html`<button class="chip" @click=${() => this._setPages([...pages, ...suggestions])}>
              ${tn('{n} room from Home Assistant', '{n} rooms from Home Assistant', suggestions.length)}
            </button>`
          : nothing}
      </div>
      <h3>${t('Moving between pages')}</h3>
      <div class="group">
        ${this._select(t('Shown along the bottom'), labeled(NAVIGATION), this.config!.navigation ?? 'dots', (v) =>
          this._set({ navigation: v === 'dots' ? undefined : (v as LuxFrameConfig['navigation']) }),
          this.config!.navigation === 'none' ? t('Pages change with a swipe or the arrow keys') : t('Pages also change with a swipe'))}
      </div>
      <h3>${t('When nobody’s touching it')}</h3>
      <div class="group">
        ${this._select(t('Back to the start page'), afters, String(homeAfter), (v) =>
          this._set({ home_after: Number(v) === DEFAULT_HOME_AFTER ? undefined : Number(v) }), t('After this long without a touch'))}
      </div>
    `;
  }

  private _renderLocks() {
    const pin = pinOf(this.config);
    const ids = this.config!.pin_entities ?? [];
    const locked = this.config!.lock_editing === true;
    const send = (name: string) => () => this.dispatchEvent(new CustomEvent(name));
    return html`
      <h3>${t('PIN')}</h3>
      <div class="group">
        <div class="line wraps">
          <span class="line-text">${pin ? tn('{n} digit', '{n} digits', pin.length) : t('Not set')}
            <span class="sub">${t('For editing, and for what you choose')}</span></span>
          <span class="buttons">
            <button class="chip" @click=${send('pin-choose')}>${pin ? t('Change') : t('Set a PIN')}</button>
            ${pin ? html`<button class="chip" @click=${() => this._change(setPin(this.config!))}>${t('Remove')}</button>` : nothing}
          </span>
        </div>
      </div>
      ${pin
        ? html`<h3>${t('Ask for it before using')}</h3>
            ${ids.length
              ? html`<ul class="list group rows">
                  ${ids.map((id) => {
                    const { name } = resolve(this.hass, id);
                    return html`<li class="item page pin">
                      <span class="text"><span class="name">${name}</span></span>
                      <button class="round small plain" aria-label=${t('Stop asking for {name}', { name })}
                        @click=${() => this._change(setAsks(this.config!, id, false))}>✕</button>
                    </li>`;
                  })}
                </ul>`
              : nothing}
            <div class="row add"><button class="chip" @click=${send('asks-add')}>${t('Add a device')}</button></div>`
        : nothing}
      <p class="muted foot">
        ${t('For children and guests, not burglars: anyone who can open the dashboard’s settings in Home Assistant can read it, so don’t use your alarm’s code.')}
        ${ids.length ? t('Assist and Home Assistant’s own cards don’t ask for it.') : nothing}
      </p>
      <h3>${t('Editing')}</h3>
      <div class="group">
        ${this._switch(t('Lock editing'), locked, (on) =>
          this._set({ lock_editing: on ? true : undefined }), t('Holding a tile no longer starts it, PIN or not'))}
      </div>
      <p class="muted foot">${t('To edit while it’s locked, open the dashboard with {end} at the end of its address.', { end: `?${UNLOCK}` })}</p>
    `;
  }

  private _setQuick(changes: Partial<QuickPanelConfig>): void {
    const next: Record<string, unknown> = { ...(this.config!.quick_panel || undefined), ...changes };
    for (const [key, value] of Object.entries(next)) {
      // An empty dock is kept: it means no dock, where none means media alone.
      if (value === undefined || (Array.isArray(value) && !value.length && key !== 'dock')) delete next[key];
    }
    this._set({ quick_panel: Object.keys(next).length ? (next as QuickPanelConfig) : undefined });
  }

  private _setDock(dock: QuickDockItem[]): void {
    this._setQuick({ dock });
  }

  private _moveDock(index: number, by: number): void {
    const dock = [...dockOf(this.config!.quick_panel || undefined)];
    const to = index + by;
    if (to < 0 || to >= dock.length) return;
    const [item] = dock.splice(index, 1);
    dock.splice(to, 0, item);
    this._setDock(dock);
  }

  private _renderDock() {
    const dock = dockOf(this.config!.quick_panel || undefined);
    const hasMedia = dock.some((raw) => dockKind(normalizeDock(raw)) === 'media');
    return html`
      ${dock.length
        ? html`<ul class="list group rows ${this._settling ? 'settling' : ''}">
            ${dock.map((raw, i) => {
              const item = normalizeDock(raw);
              const label = dockLabel(this.hass, item);
              const sub = [
                t(DOCK_KINDS[dockKind(item) ?? 'card']),
                item.visibility?.length ? t('Sometimes') : '',
                item.open ? t('Opens first') : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return html`<li class="item page ${this._drag?.list === 'dock' && this._drag.from === i ? 'dragging' : ''}"
                style=${this._dragStyle('dock', i)}>
                ${this._grip('dock', i, dock.length, label)}
                <button class="open" aria-label=${t('Edit {label}', { label })}
                  @click=${() => this.dispatchEvent(new CustomEvent('dock-edit', { detail: { index: i } }))}>
                  <span class="text"><span class="name">${label}</span><div class="sub">${sub}</div></span>
                  <span class="chevron" aria-hidden="true">›</span>
                </button>
              </li>`;
            })}
          </ul>`
        : nothing}
      <div class="row add">
        <button class="chip" @click=${() => this.dispatchEvent(new CustomEvent('dock-add'))}>${t('Add a tab')}</button>
        ${hasMedia ? nothing : html`<button class="chip" @click=${() => this._setDock([...dock, 'media'])}>${t('Add media')}</button>`}
      </div>
      <p class="muted foot">${t('Each is a tab on the panel. With only one, it just shows.')}</p>
    `;
  }

  private _renderPinned(pinned: string[]) {
    return html`
      ${pinned.length
        ? html`<ul class="list group rows">
            ${pinned.map(
              (id, i) => html`<li class="item page pin">
                <span class="text"><span class="name">${resolve(this.hass, id).name}</span></span>
                <button class="round small plain" aria-label=${t('Unpin {name}', { name: resolve(this.hass, id).name })}
                  @click=${() => this._setQuick({ pinned: pinned.filter((_, n) => n !== i) })}>✕</button>
              </li>`,
            )}
          </ul>`
        : nothing}
      <div class="row add">
        <button class="chip" ?disabled=${pinned.length >= MAX_PINNED}
          @click=${() => this.dispatchEvent(new CustomEvent('pin'))}>${t('Pin a device')}</button>
      </div>
      <p class="muted foot">${t('Up to {n} tiles beside the tabs. One tap switches them.', { n: MAX_PINNED })}</p>
    `;
  }

  private _renderQuick() {
    const quick = this.config!.quick_panel;
    if (quick === false) return html`<p class="muted">${t('The quick panel is turned off in this dashboard’s YAML.')}</p>`;
    const pinned = quick?.pinned ?? [];
    const brightness = quick?.brightness !== false;
    const part = this._sub('quick', ['tabs', 'pinned', 'options'] as const);
    return html`
      ${this._segments(
        'quick',
        [
          { id: 'tabs', label: t('Tabs') },
          { id: 'pinned', label: t('Pinned') },
          { id: 'options', label: t('Options') },
        ] as const,
        part,
      )}
      ${part === 'tabs'
        ? this._renderDock()
        : part === 'pinned'
          ? this._renderPinned(pinned)
          : html`<div class="group">
              ${this._entityRow(t('Speaker'), quick?.media_player, ['media_player'], t('Whatever’s playing'), (id) =>
                this._setQuick({ media_player: id }))}
              ${this._switch(t('Brightness slider'), brightness, (on) => this._setQuick({ brightness: on ? undefined : false }))}
            </div>`}
    `;
  }

  private _renderLook() {
    const config = this.config!;
    const theme = cardTheme(config);
    // In twentieths, so the stepper moves 5% at a time.
    const size = Math.round((config.scale ?? 1) * 20);
    const customAccent = !!config.accent && !ACCENTS.some((a) => a.value === config.accent);
    const part = this._sub('look', ['theme', 'tiles', 'background'] as const);
    const corners = CORNERS.map((c) => ({ value: c.value === undefined ? '' : String(c.value), label: t(c.label) }));
    if (config.corner_radius !== undefined && !CORNERS.some((c) => c.value === config.corner_radius)) {
      corners.push({ value: String(config.corner_radius), label: `${config.corner_radius}px` });
    }
    const segments = this._segments(
      'look',
      [
        { id: 'theme', label: t('Theme') },
        { id: 'tiles', label: t('Tiles') },
        { id: 'background', label: t('Background') },
      ] as const,
      part,
    );
    if (part === 'theme') {
      return html`${segments}
        <div class="group">
          ${this._select(t('Theme'), THEMES, theme, (v) => this._setTheme(v as CardTheme))}
          ${theme === 'ha'
            ? nothing
            : this._select(t('Appearance'), labeled(APPEARANCES), appearance(config), (v) =>
                this._set({ theme: v === 'auto' ? undefined : (v as LuxFrameConfig['theme']) }))}
          ${this._select(
            t('Language'),
            [{ value: 'auto', label: t('As Home Assistant’s') }, ...Object.entries(NAMES).map(([value, label]) => ({ value, label }))],
            known(config.language) ?? 'auto',
            (v) => this._set({ language: v === 'auto' ? undefined : v }),
          )}
          <div class="line tall" role="group" aria-label=${t('Accent color')}>
            <span class="line-text">${t('Accent')}</span>
            <div class="swatches">
              <button class="chip ${config.accent ? '' : 'on'}" aria-pressed=${!config.accent}
                @click=${() => this._set({ accent: undefined })}>${t('From theme')}</button>
              ${ACCENTS.map(
                (a) => html`<button class="swatch ${config.accent === a.value ? 'on' : ''}" aria-pressed=${config.accent === a.value}
                  aria-label=${t(a.label)} title=${t(a.label)} style="--swatch: ${a.value}"
                  @click=${() => this._set({ accent: a.value })}></button>`,
              )}
              <input
                type="color"
                class=${customAccent ? 'on' : ''}
                aria-label=${t('Another accent color')}
                .value=${/^#[0-9a-f]{6}$/i.test(config.accent ?? '') ? config.accent! : '#ff9f0a'}
                @change=${(e: Event) => this._set({ accent: (e.target as HTMLInputElement).value })}
              />
            </div>
          </div>
          ${this._stepper(t('Size'), size, 14, 30, (v) => this._set({ scale: v === 20 ? undefined : v / 20 }), (v) => `${v * 5}%`, [
            msg('Smaller {what}'),
            msg('Larger {what}'),
          ])}
        </div>`;
    }
    if (part === 'tiles') {
      return html`${segments}
        <div class="group">
          ${theme === 'storybook' || theme === 'nothing'
            ? nothing
            : this._select(t('Layout'), labeled(TILE_STYLES), config.tile_style ?? 'center', (v) =>
                this._set({ tile_style: v === 'center' ? undefined : (v as LuxFrameConfig['tile_style']) }))}
          ${this._select(t('Corners'), corners, config.corner_radius === undefined ? '' : String(config.corner_radius), (v) =>
            this._set({ corner_radius: v === '' ? undefined : Number(v) }))}
          ${this._switch(t('Lights dim as you drag'), config.live_dimming !== false, (on) =>
            this._set({ live_dimming: on ? undefined : false }), t('Off: they change when you let go'))}
          ${this._select(t('What’s playing'), labeled(MEDIA_STYLES), config.media_style ?? 'standard', (v) =>
            this._set({ media_style: v === 'standard' ? undefined : (v as LuxFrameConfig['media_style']) }))}
          <div class="line tall">
            <luxframe-image-input
              .hass=${this.hass}
              .value=${config.media_image}
              label=${t('When there’s no artwork')}
              placeholder=${t('None, a speaker')}
              @image-change=${(e: CustomEvent<string>) => this._set({ media_image: e.detail || undefined })}
            ></luxframe-image-input>
          </div>
        </div>
        <p class="muted foot">${t('The picture shows in the player, its details and the cassette’s label while nothing has artwork, or nothing is playing.')}</p>
        <h3>${t('Badges, every page')}</h3>
        <div class="group">
          ${this._badgeLook(config, { badge_align: 'right', badge_style: 'pill' }, (l) =>
            this._set({
              badge_align: l.badge_align === 'right' ? undefined : l.badge_align,
              badge_style: l.badge_style === 'pill' ? undefined : l.badge_style,
            }),
          )}
        </div>`;
    }
    return html`${segments}
      <div class="group">
        <div class="line tall">
          <luxframe-image-input
            .hass=${this.hass}
            css
            .value=${config.background}
            label=${t('Wallpaper')}
            placeholder=${t('A soft gradient')}
            @image-change=${(e: CustomEvent<string>) => this._set({ background: e.detail || undefined })}
          ></luxframe-image-input>
        </div>
        ${this._select(
          t('Glass tint'),
          [
            { value: 'wallpaper', label: t('From the wallpaper') },
            { value: 'artwork', label: t('From what’s playing') },
            { value: 'color', label: t('A color') },
          ],
          !config.tint ? 'wallpaper' : config.tint === 'artwork' ? 'artwork' : 'color',
          (how) => this._set({ tint: how === 'wallpaper' ? undefined : how === 'artwork' ? 'artwork' : '#a77d58' }),
        )}
        ${config.tint && config.tint !== 'artwork'
          ? html`<label class="line">
              <span class="line-text">${t('Tint color')}</span>
              <input
                type="color"
                aria-label=${t('Tint color')}
                .value=${/^#[0-9a-f]{6}$/i.test(config.tint) ? config.tint : '#a77d58'}
                @change=${(e: Event) => this._set({ tint: (e.target as HTMLInputElement).value })}
              />
            </label>`
          : nothing}
      </div>
      <p class="muted foot">
        ${t('A picture, or any CSS background, behind every page without one of its own.')}
        ${config.tint === 'artwork'
          ? t('While something plays, the glass takes the color of its artwork; otherwise the wallpaper’s.')
          : t('The glass takes its color, unless a color is set here.')}
      </p>
      ${this._renderBackgrounds(config.backgrounds, (backgrounds) => this._set({ backgrounds }))}`;
  }

  private _renderAlerts() {
    const alerts = this.config!.alerts ?? [];
    return html`
      ${alerts.length
        ? html`<ul class="list group rows">
            ${alerts.map((raw, i) => {
              const alert = alertOf(raw);
              const name = resolve(this.hass, alert.entity).name;
              const camera = alert.camera ? t('shows {name}', { name: resolve(this.hass, alert.camera).name }) : '';
              return html`<li class="item page pin">
                <button class="open" aria-label=${t('Edit the alert for {name}', { name })}
                  @click=${() => this.dispatchEvent(new CustomEvent('alert-edit', { detail: { index: i } }))}>
                  <span class="text"><span class="name">${name}</span>
                    <div class="sub">${[alertWhen(this.hass, alert), camera].filter(Boolean).join(' · ')}</div></span>
                  <span class="chevron" aria-hidden="true">›</span>
                </button>
              </li>`;
            })}
          </ul>`
        : nothing}
      <div class="row add">
        <button class="chip" @click=${() => this.dispatchEvent(new CustomEvent('alert-add'))}>${t('Add an alert')}</button>
      </div>
      <p class="muted foot">
        ${t('A banner across the top of every page while one of these needs you: a door left open, a leak, the alarm going off. Give one a camera, and it shows live when a doorbell rings or someone’s seen.')}
      </p>
    `;
  }

  private _renderTablet() {
    return html`<p class="muted">${t('This tablet shows its own saved layout, not the dashboard’s.')}</p>
      <button class="chip" @click=${() => this.dispatchEvent(new CustomEvent('reset'))}>
        ${t('Use the dashboard’s layout')}
      </button>`;
  }

  /** The section showing: the one asked for, else this page's. */
  private get _shownSection(): CustomizeSection {
    const section = this.section ?? 'page';
    return section === 'tablet' && !this.local ? 'page' : section;
  }

  private _renderSection(section: CustomizeSection) {
    switch (section) {
      case 'page':
        return html`${this._renderBarIcon()}${this._renderThisPage()}`;
      case 'pages':
        return this._renderPages();
      case 'quick':
        return this._renderQuick();
      case 'look':
        return this._renderLook();
      case 'alerts':
        return this._renderAlerts();
      case 'locks':
        return this._renderLocks();
      case 'tablet':
        return this._renderTablet();
    }
  }

  /** How a section stands, in a few words under its name. */
  private _status(section: CustomizeSection): string {
    const config = this.config!;
    switch (section) {
      case 'page': {
        const page = config.pages[this.page];
        return page ? pageLabel(page, this.page) : '';
      }
      case 'pages': {
        const hidden = config.pages.filter((p) => p.hidden).length;
        const n = config.pages.length;
        return [tn('{n} page', '{n} pages', n), hidden ? tn('{n} hidden', '{n} hidden', hidden) : ''].filter(Boolean).join(' · ');
      }
      case 'quick': {
        if (config.quick_panel === false) return t('Off');
        const tabs = dockOf(config.quick_panel || undefined).length;
        const pinned = config.quick_panel?.pinned?.length ?? 0;
        return [tn('{n} tab', '{n} tabs', tabs), pinned ? tn('{n} pinned', '{n} pinned', pinned) : ''].filter(Boolean).join(' · ');
      }
      case 'look': {
        const theme = THEMES.find((one) => one.value === cardTheme(config))?.label;
        const light = appearance(config);
        const shade = light === 'auto' ? '' : lower(t(APPEARANCES.find((one) => one.value === light)?.label ?? ''));
        const accent = config.accent ? lower(t(ACCENTS.find((a) => a.value === config.accent)?.label ?? 'Own accent')) : '';
        return [theme, shade, accent].filter(Boolean).join(' · ');
      }
      case 'alerts': {
        const n = config.alerts?.length ?? 0;
        return n ? tn('{n} set', '{n} set', n) : t('None');
      }
      case 'locks': {
        const n = config.pin_entities?.length ?? 0;
        if (pinOf(config)) return [t('PIN set'), n ? tn('{n} device', '{n} devices', n) : ''].filter(Boolean).join(' · ');
        return config.lock_editing ? t('Editing locked') : t('None');
      }
      case 'tablet':
        return t('Its own layout');
    }
  }

  protected render() {
    if (!this.config) return nothing;
    const shown = this._shownSection;
    return html`
      <div class="shell">
        <div class="layout">
          <nav class="rail" role="tablist" aria-label=${t('Customize')}>
            ${SECTIONS.filter((s) => s.id !== 'tablet' || this.local).map(
              (s) => html`<button class="rail-item ${shown === s.id ? 'on' : ''}" role="tab" aria-selected=${shown === s.id}
                @click=${() => this._open(s.id)}>
                <span class="rail-icon">${icon(s.icon, 22)}</span>
                <span class="rail-text"><span class="rail-name">${t(s.label)}</span>
                  <span class="rail-status">${this._status(s.id)}</span></span>
              </button>`,
            )}
          </nav>
          <div class="section" role="tabpanel">${this._renderSection(shown)}</div>
        </div>
      </div>
    `;
  }

  static styles = [
    editorStyles,
    rowStyles,
    css`
      /* Its first heading has little room of its own above it. */
      .group + luxframe-photo-settings {
        display: block;
        margin-top: 14px;
      }

      /* The sections down the side, the one chosen beside them. */
      .shell {
        container-type: inline-size;
      }

      .layout {
        display: grid;
        grid-template-columns: 216px minmax(0, 1fr);
        gap: 22px;
        align-items: start;
        /* Tall enough that the sheet keeps its size from one section to the next. */
        min-height: min(520px, 62vh);
      }

      .rail {
        position: sticky;
        top: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .rail-item {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 56px;
        padding: 6px 12px;
        border-radius: var(--lf-radius-s);
        text-align: left;
        background: none;
        transition:
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .rail-item.on {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      .rail-icon {
        flex: none;
        display: grid;
        place-items: center;
        color: var(--lf-muted);
      }

      .rail-item.on .rail-icon {
        color: inherit;
      }

      .rail-text {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .rail-name {
        font-size: 17px;
        font-weight: 600;
      }

      .rail-status {
        font-size: 13px;
        color: var(--lf-muted);
      }

      .rail-item.on .rail-status {
        color: var(--lf-muted-active);
      }

      .section {
        min-width: 0;
      }

      .section > h3:first-child {
        margin-top: 4px;
      }

      /* A section's parts, as one control: the chosen one is lit. */
      .seg {
        display: inline-flex;
        max-width: 100%;
        margin-bottom: 14px;
        padding: 4px;
        border-radius: 999px;
        background: var(--lf-control-row);
      }

      .seg button {
        min-height: 40px;
        padding: 0 18px;
        border-radius: 999px;
        font-size: 15px;
        font-weight: 600;
        background: none;
        transition:
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .seg button.on {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      .rows > li + li {
        border-top: 1px solid color-mix(in srgb, var(--lf-text) 9%, transparent);
      }

      .swatches {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .swatches .chip {
        margin-right: 0;
      }

      /* Lists of pages, tabs and alerts sit on a card too. */
      .rows {
        gap: 0;
        padding: 0 4px;
      }

      .page {
        flex-wrap: wrap;
        gap: 6px;
        padding-left: 0;
        padding-right: 0;
        border-radius: 0;
        transition: transform var(--lf-move) var(--lf-ease);
      }

      .page.pin {
        padding-left: 12px;
      }

      .settling .page {
        transition: none;
      }

      .page.dragging {
        border-radius: var(--lf-radius-s);
        border-top-color: transparent;
        background: var(--lf-sheet);
        box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
      }

      /* The handle a row is dragged by. */
      .grip {
        flex: none;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 50%;
        background: none;
        color: var(--lf-muted);
        cursor: grab;
        touch-action: none;
      }

      .more {
        font-size: 22px;
      }

      /* What else a page can do, under its row once ⋯ is tapped. */
      .menu {
        width: 100%;
        padding: 4px 0 8px 50px;
        box-sizing: border-box;
      }

      /* A row that opens its own settings. */
      .open {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 44px;
        padding: 0 12px 0 0;
        text-align: left;
        background: none;
      }

      .swatch {
        flex: none;
        width: 36px;
        height: 36px;
        padding: 0;
        border-radius: 50%;
        background: var(--swatch);
        box-shadow: inset 0 0 0 2px rgb(255 255 255 / 25%);
      }

      .swatch.on,
      input[type='color'].on {
        outline: 3px solid var(--lf-text);
        outline-offset: 2px;
      }

      .page.hidden .name,
      .page.hidden input.title {
        opacity: 0.55;
      }

      /* A page's name, edited where it's listed. */
      .page input.title {
        min-height: 40px;
        margin-bottom: 2px;
        padding: 0 10px;
        font-weight: 500;
        background: var(--lf-control-row);
      }

      .add {
        margin-top: 12px;
      }

      input[type='color'] {
        flex: none;
        width: 36px;
        height: 36px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        cursor: pointer;
        overflow: hidden;
        -webkit-appearance: none;
        appearance: none;
      }

      input[type='color']::-webkit-color-swatch-wrapper {
        padding: 0;
      }

      input[type='color']::-webkit-color-swatch {
        border: 0;
        border-radius: 50%;
      }

      p {
        margin: 0 0 10px;
        font-size: 15px;
      }

      /* Last, so they win. A narrow sheet: the sections across the top instead. */
      @container (max-width: 600px) {
        .layout {
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
          min-height: 0;
        }

        .rail {
          position: static;
          flex-direction: row;
          gap: 8px;
          margin: 0 -24px;
          padding: 0 24px 2px;
          overflow-x: auto;
          scrollbar-width: none;
        }

        .rail::-webkit-scrollbar {
          display: none;
        }

        .rail-item {
          flex: none;
          min-height: 44px;
          padding: 0 18px;
          border-radius: 999px;
          background: var(--lf-control);
        }

        .rail-item.on {
          background: var(--lf-surface-active);
        }

        .rail-icon,
        .rail-status {
          display: none;
        }

        .rail-name {
          font-weight: 500;
        }
      }
    `,
  ];
}

define('luxframe-customize', LuxFrameCustomize);
