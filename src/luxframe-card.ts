import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { activeAlerts, alertOf } from './alerts';
import { badgeItems, compactBadge, normalizeBadge } from './badges';
import { COUNTS, isCountKind } from './counts';
import { define } from './define';
import { hasPopover, type Anchor } from './detail/popover';
import './editor/badge-editor';
import './editor/dock-editor';
import './editor/customize';
import type { CustomizeSection } from './editor/customize';
import { icon } from './icons';
import './editor/picker';
import './editor/sheet';
import './editor/tile-editor';
import { normalizeTile, starterPages, tileLabel } from './editor/layout';
import { clearLocal, describe, loadLocal, save, stableJson } from './editor/store';
import { openMoreInfo, resolve, type DetailView } from './entity';
import { kiosk, onKiosk, type KioskTheme } from './kiosk';
import { hasPageBar, pageBarText, pageIcon, pageName } from './nav';
import './quick/assist';
import { compactDock, dockOf, normalizeDock, toDockItem } from './quick/dock';
import './quick/panel';
import { readBrightness, veilOpacity, writeBrightness } from './screen';
import { detectFlat } from './perf';
import type { GotoTarget } from './tiles/goto';
import { deviceScreen, gridColumns, orderOnPhone, placeTiles, withPhone, type Screen } from './screens';
import { pickBackground, pictureUrl, preloadBackgrounds, wallpaper } from './picture';
import { artworkUrl, pickPlayer } from './media';
import { controls, cssUrl, tokens } from './theme';
import { zoomOf } from './zoom';
import { newerInstalled } from './update';
import { averageColor, backgroundUrl } from './tint';
import type { ItemDetail, ItemList } from './pages/editable';
import { homeScenes } from './pages/home';
import type {
  Badge,
  BadgeConfig,
  BadgeLook,
  CountKind,
  EntityRef,
  GridPageConfig,
  GridTileConfig,
  HomeAssistant,
  LuxFrameConfig,
  PageConfig,
  QuickDockConfig,
  QuickDockItem,
  XBloomPageConfig,
} from './types';

const PAGE_HOLD_MS = 1000;
const PAGE_HOLD_TOLERANCE = 10;
/**
 * What a press on a page shouldn't start editing from: things with a hold or
 * drag of their own. A button only has a tap, so holding one starts editing
 * and the tap is dropped.
 */
const HOLDS_OWN = 'luxframe-tile, input, select, textarea, [role="slider"]';
/** What takes a finger's up-and-down movement for itself, whatever its touch-action says. */
const DRAGS_OWN = 'input, select, textarea, [role="slider"], luxframe-slider';

const DEFAULT_HOME_AFTER = 120;

/** The radius tokens for a chosen corner radius; the small ones never get rounder than it. */
function cornerStyle(px: number): string {
  return [
    `--lf-radius: ${px}px`,
    `--lf-radius-s: var(--luxframe-radius-s, min(12px, ${px}px))`,
    `--lf-radius-icon: var(--luxframe-radius-icon, min(16px, ${px}px))`,
  ].join('; ');
}

/**
 * The page on screen when an edit was saved. A save to the dashboard makes
 * Home Assistant build the card afresh, and the new card would open on the
 * start page; it opens here instead, if it comes soon enough.
 */
let resumeAt: { page: number; until: number } | undefined;
const RESUME_MS = 20_000;

/**
 * How long the frame holds its page after editing starts or ends, or after
 * Home Assistant moves the card. A dashboard laying itself out again can
 * reset the pages' scroll, which would otherwise read as a swipe to page one.
 */
const HOLD_PAGE_MS = 1000;

/** When to look for a newer LuxFrame installed: soon after loading, then twice an hour. */
const UPDATE_FIRST_CHECK_MS = 15_000;
const UPDATE_CHECK_MS = 30 * 60_000;

/**
 * Badge placement, as custom properties the badges read through the pages'
 * shadow roots. Centered is centered on the page, over the title bar; on an
 * upright tablet the badges have a line of their own and center on it.
 */
const BADGE_ALIGN: Record<string, string> = {
  left: '--lf-badges-margin: 0; --lf-badges-justify: flex-start',
  center:
    '--lf-badges-margin: 0; --lf-badges-justify: safe center; --lf-badges-upright: safe center; ' +
    '--lf-badges-position: absolute; --lf-badges-translate: -50% -50%',
  right: '',
};

/** Badges with no cell behind them: an icon and text on the page. */
const BADGE_PLAIN =
  '--lf-badge-bg: transparent; --lf-badge-press: transparent; --lf-badge-on-bg: transparent; ' +
  '--lf-badge-done-bg: transparent; --lf-badge-done-color: #30d158; --lf-badge-pad: 0 6px; ' +
  '--lf-badge-pad-bare: 0 6px; --lf-badge-pad-text: 0 6px; --lf-badge-on-color: var(--lf-accent)';

/** A page's badge placement and look: its own, or the frame's. */
function badgeLook(page: PageConfig, config: LuxFrameConfig): string {
  const own = page as BadgeLook;
  const align = own.badge_align ?? config.badge_align ?? 'right';
  const style = own.badge_style ?? config.badge_style ?? 'pill';
  return [BADGE_ALIGN[align] ?? '', style === 'plain' ? BADGE_PLAIN : ''].filter(Boolean).join('; ');
}
/** A page's badge look and, with a wallpaper of its own, that behind it, moving with it. */
function pageStyle(page: PageConfig, config: LuxFrameConfig, wall: string | undefined): string {
  return [badgeLook(page, config), wall ? `background: ${wall}` : ''].filter(Boolean).join('; ');
}

/** The frame's size, kept to what still fits a screen. */
function frameScale(scale: unknown): number {
  const n = Number(scale);
  return Number.isFinite(n) && n > 0 ? Math.min(1.5, Math.max(0.7, n)) : 1;
}

const PAGE_TYPES = ['home', 'clock', 'room', 'scenes', 'grid', 'weather', 'calendar', 'cameras', 'photos', 'night', 'xbloom'];
const TOAST_MS = 4500;
/** A pull from the top edge this far opens the quick panel. */
const PULL_OPEN = 40;
/** A move this far down from the top edge starts the pull. */
const PULL_START = 6;
/** A flick down this fast (px per ms) opens the panel however short it was. */
const PULL_FLICK = 0.35;
const EDGE_HOLD_MS = 1000;

/** An editor sheet open over the frame; `page` indexes `config.pages`. */
type Sheet =
  | { kind: 'tile'; page: number; index: number }
  | { kind: 'add'; page: number }
  | { kind: 'replace'; page: number; index: number }
  | { kind: 'customize'; section?: CustomizeSection }
  | { kind: 'pin' }
  | { kind: 'alert-add' }
  | { kind: 'dock-add' }
  | { kind: 'dock'; index: number }
  | { kind: 'badge-add'; page: number }
  | { kind: 'item'; page: number; list: ItemList; index: number }
  | { kind: 'item-add'; page: number; list: ItemList }
  | { kind: 'item-replace'; page: number; list: ItemList; index: number }
  | { kind: 'badge'; page: number; scope: 'page' | 'frame'; index: number };

/**
 * The frame: a full-height, horizontally swipeable row of pages with dots.
 * Swiping is native CSS scroll-snap, so it feels like the platform on touch
 * and also works with a trackpad, mouse wheel, the dots or arrow keys.
 *
 * Holding a grid page starts editing: the pages show a draft until Done
 * saves it (to the dashboard, or to this tablet) or Cancel drops it.
 */
export class LuxFrameCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true },
    _index: { state: true },
    _kioskDark: { state: true },
    _hideHeader: { state: true },
    _top: { state: true },
    _detail: { state: true },
    _popover: { state: true },
    _editing: { state: true },
    _editScreen: { state: true },
    _draft: { state: true },
    _sheet: { state: true },
    _saving: { state: true },
    _local: { state: true },
    _toast: { state: true },
    _update: { state: true },
    _quick: { state: true },
    _pull: { state: true },
    _assist: { state: true },
    _brightness: { state: true },
    _slow: { state: true },
    _dismissed: { state: true },
  };

  declare hass?: HomeAssistant;
  declare _config?: LuxFrameConfig;
  declare _index: number;
  declare _kioskDark?: boolean;
  declare _hideHeader: boolean;
  /**
   * How far down the screen the card starts: Home Assistant's header, and
   * anything else above it. Unknown until it's drawn, or when the card is
   * further down a dashboard than half the screen.
   */
  declare _top?: number;
  /** The entity whose detail view is open over the pages. */
  /** What the detail sheet shows: an entity's controls, or a widget's fuller view. */
  declare _detail?: { entityId?: string; view?: DetailView };
  /** A light's, shade's or switch's everyday controls, beside the tile they were opened from. */
  declare _popover?: { entityId: string; anchor: Anchor };
  /** Rearranging on the tablet: pages show `_draft` until Done or Cancel. */
  declare _editing: boolean;
  /** Whose layout grid pages show while editing: this screen's, or the other kind's. */
  declare _editScreen?: Screen;
  declare _draft?: LuxFrameConfig;
  declare _sheet?: Sheet;
  declare _saving: boolean;
  /** Showing this tablet's own saved layout instead of the dashboard's. */
  declare _local: boolean;
  declare _toast?: string;
  /** A newer LuxFrame is installed: its version, or '' when unknown. */
  declare _update?: string;
  /** The update notice was put away; it comes back for a later version. */
  private _updateDismissed?: string;
  private _updateTimer?: number;
  /** The quick panel is out; `_pull` is how much of it is still above the top while pulled. */
  declare _quick: boolean;
  declare _pull: number;
  declare _assist: boolean;
  /** Screen brightness 10–100. */
  declare _brightness: number;
  /** This device can't blur, or blurs too slowly: `style: auto` goes flat. */
  declare _slow: boolean;
  /** Alerts tapped away; each comes back the next time it's raised. */
  declare _dismissed: Set<string>;

  /** A pull on the quick panel: from the strip along the top edge, or down a page that's at its top. */
  private _edge?: {
    from: 'edge' | 'page';
    x: number;
    y: number;
    id: number;
    /** The edge's hold for Assist. */
    timer?: number;
    pulling: boolean;
    height: number;
    dy: number;
    /** The last move, to tell a flick from a slow drag. */
    at: number;
    speed: number;
    /** Where the pages were, to tell a page swipe from a pull. */
    left: number;
    /** What the pull started on; a page pull stops once something there scrolls. */
    path: Element[];
    /** Keeps a mouse pull's events coming once the panel is under the pointer. */
    capture?: () => void;
  };
  /** The config as the dashboard has it; edits are saved against this. */
  private _base?: LuxFrameConfig;
  private _toastTimer?: number;
  private _idleTimer?: number;
  private _scrollFrame?: number;
  /** A page held in place for a moment; see HOLD_PAGE_MS. */
  private _held?: { index: number; until: number };
  private _target?: number;
  private _resize?: ResizeObserver;
  private _unsubs: Array<() => void> = [];
  private _media = window.matchMedia('(prefers-color-scheme: dark)');

  constructor() {
    super();
    this._index = 0;
    this._hideHeader = false;
    this._editing = false;
    this._saving = false;
    this._local = false;
    this._quick = false;
    this._pull = 0;
    this._assist = false;
    this._brightness = 100;
    this._slow = false;
    this._dismissed = new Set();
  }

  /** A new LuxFrame starts with pages made from this home's areas, ready to rearrange. */
  static getStubConfig(hass?: HomeAssistant): LuxFrameConfig {
    return {
      type: 'custom:luxframe-card',
      pages: starterPages(hass),
    };
  }

  setConfig(config: LuxFrameConfig): void {
    if (!config || !Array.isArray(config.pages) || config.pages.length === 0) {
      throw new Error('LuxFrame needs at least one entry under `pages`.');
    }
    config.pages.forEach((page, i) => {
      if (!page || !PAGE_TYPES.includes(page.type)) {
        throw new Error(`Page ${i + 1} has an unknown type "${page?.type}".`);
      }
    });
    if (config.theme && !['auto', 'light', 'dark', 'ha'].includes(config.theme)) {
      throw new Error(`Unknown theme "${config.theme}". Use auto, light, dark or ha.`);
    }
    if (config.style && !['auto', 'glass', 'flat'].includes(config.style)) {
      throw new Error(`Unknown style "${config.style}". Use auto, glass or flat.`);
    }
    if (config.tile_style && !['center', 'corner', 'state'].includes(config.tile_style)) {
      throw new Error(`Unknown tile_style "${config.tile_style}". Use center, corner or state.`);
    }
    if (config.media_style && !['standard', 'cassette'].includes(config.media_style)) {
      throw new Error(`Unknown media_style "${config.media_style}". Use standard or cassette.`);
    }
    if (config.corner_radius !== undefined && !(typeof config.corner_radius === 'number' && config.corner_radius >= 0)) {
      throw new Error('corner_radius is a number of pixels, 0 or more.');
    }
    if (config.home_after !== undefined && !(typeof config.home_after === 'number' && config.home_after >= 0)) {
      throw new Error('home_after is a number of seconds, or 0 to stay on the page.');
    }
    this._base = config;
    const local = loadLocal(config);
    this._local = !!local;
    const first = !this._config;
    this._config = local ?? config;
    // Open on the home page; a later config keeps the page on screen.
    if (first) {
      const resume = resumeAt && resumeAt.until > Date.now() ? resumeAt.page : undefined;
      resumeAt = undefined;
      const at = resume === undefined ? -1 : this._visible.findIndex(({ i }) => i === resume);
      this._index = at >= 0 ? at : this._homeIndex;
    }
  }

  getCardSize(): number {
    return 12;
  }

  getGridOptions() {
    return { columns: 'full', rows: 'auto' };
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) {
      // Moved by Home Assistant: the browser put the pages back at the first
      // one, and the size watcher went with the old place.
      this._holdPage();
      void this.updateComplete.then(() => {
        if (!this.isConnected) return;
        this._resize?.observe(this._track);
        this.goTo(this._held?.index ?? this._index, false);
      });
    }
    this._media.addEventListener('change', this._requestThemeUpdate);
    this.addEventListener('pointerdown', this._resetIdle);
    this.addEventListener('keydown', this._onKey);
    this.addEventListener('luxframe-open-detail', this._onOpenDetail);
    this.addEventListener('luxframe-edit-start', this._startEditing);
    this.addEventListener('luxframe-goto', this._onGoto);
    this.addEventListener('luxframe-badge-edit', this._onBadgeEdit);
    this.addEventListener('luxframe-badge-add', this._onBadgeAdd);
    window.addEventListener('resize', this._onWindowResize);
    detectFlat((slow) => (this._slow = slow));
    // A while after the tablet loads, then now and then; HACS updates come rarely.
    this._updateTimer = window.setTimeout(function tick(this: LuxFrameCard) {
      void this._checkUpdate();
      this._updateTimer = window.setTimeout(tick.bind(this), UPDATE_CHECK_MS);
    }.bind(this), UPDATE_FIRST_CHECK_MS);
    if (kiosk) this._connectKiosk();
    readBrightness().then((level) => (this._brightness = level));
    this._resetIdle();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._media.removeEventListener('change', this._requestThemeUpdate);
    this.removeEventListener('pointerdown', this._resetIdle);
    this.removeEventListener('keydown', this._onKey);
    this.removeEventListener('luxframe-open-detail', this._onOpenDetail);
    this.removeEventListener('luxframe-edit-start', this._startEditing);
    this.removeEventListener('luxframe-goto', this._onGoto);
    this.removeEventListener('luxframe-badge-edit', this._onBadgeEdit);
    this.removeEventListener('luxframe-badge-add', this._onBadgeAdd);
    window.removeEventListener('resize', this._onWindowResize);
    window.clearTimeout(this._toastTimer);
    this._unsubs.forEach((off) => off());
    this._unsubs = [];
    this._resize?.disconnect();
    window.clearTimeout(this._idleTimer);
    window.clearTimeout(this._updateTimer);
  }

  protected firstUpdated(): void {
    // Keep the current page in place when the tablet rotates.
    this._resize = new ResizeObserver(() => {
      this._measureTop();
      this.goTo(this._index, false);
    });
    this._resize.observe(this._track);
  }

  private _onWindowResize = () => this._measureTop();

  /**
   * Where the card starts on the screen, so the frame ends at the bottom of
   * it. Home Assistant's `--header-height` doesn't always reach the card, and
   * leaves out anything else above it, which put the last row and the page
   * dots below the screen on a phone that shows the header.
   */
  private _measureTop(): void {
    const top = Math.round(this.getBoundingClientRect().top + window.scrollY);
    const known = top >= 0 && top < window.innerHeight / 2 ? top : undefined;
    if (known !== this._top) this._top = known;
  }

  protected updated(changed: PropertyValues): void {
    // The header can come or go (Kiosk Satellite's kiosk mode) without the
    // card changing size, so check where it starts as Home Assistant updates.
    this._measureTop();
    this.toggleAttribute('dark', this._isDark);
    this.toggleAttribute('ha-theme', this._shown?.theme === 'ha');
    if (hasPageBar(this._shown)) this.setAttribute('page-bar', this._shown!.navigation!);
    else this.removeAttribute('page-bar');
    const style = this._shown?.style ?? 'auto';
    this.toggleAttribute('flat', style === 'flat' || (style === 'auto' && this._slow));
    if (changed.has('_config') || changed.has('_draft')) {
      this.goTo(Math.min(this._index, this._pages.length - 1), false);
      this._applyTint();
    } else if (this._wallpaper !== this._tinted || this._artwork !== this._tintedArt) {
      // Another page's wallpaper, one from Home Assistant's media now it has
      // an address, or another song's artwork.
      this._applyTint();
    }
    if (changed.has('_index')) this._showStop();
  }

  /** The wallpaper behind the page showing: its own, else the frame's, each as the house has it now. */
  private get _wallpaper(): string | undefined {
    const page = this._pages[this._index];
    const config = this._shown;
    return (
      wallpaper(this.hass, page && pickBackground(this.hass, page.background, page.backgrounds), this) ??
      wallpaper(this.hass, config && pickBackground(this.hass, config.background, config.backgrounds), this)
    );
  }

  /** With `tint: artwork`, the artwork of what's playing, while something plays. */
  private get _artwork(): string | undefined {
    const config = this._shown;
    if (config?.tint !== 'artwork') return undefined;
    const panel = config.quick_panel;
    const player = pickPlayer(this.hass, panel && typeof panel === 'object' ? panel.media_player : undefined);
    return player?.state === 'playing' ? artworkUrl(player) : undefined;
  }

  /** The wallpaper, and artwork, the glass was last tinted for. */
  private _tinted?: string;
  private _tintedArt?: string;
  /** Counts tintings, so an older one finishing late doesn't win. */
  private _tintRun = 0;

  /** Scrolls the page bar, when it has more pages than fit, to the one showing. */
  private _showStop(): void {
    const bar = this.renderRoot.querySelector<HTMLElement>('.page-bar');
    const stop = bar?.querySelector<HTMLElement>('.stop.on');
    if (!bar || !stop || bar.scrollWidth <= bar.clientWidth) return;
    const left = stop.offsetLeft - (bar.clientWidth - stop.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }

  /**
   * Tints the glass with the color of the wallpaper behind the page showing,
   * or with `tint: artwork`, of what's playing's artwork while something
   * plays; unless `tint` sets a color. The last color stays until the next is
   * known, so the glass doesn't flash its default between songs.
   */
  private _applyTint(): void {
    const tint = this._shown?.tint;
    const fixed = tint && tint !== 'artwork' ? tint : undefined;
    const background = this._wallpaper;
    const art = this._artwork;
    this._tinted = background;
    this._tintedArt = art;
    if (fixed) this.style.setProperty('--lf-tint-config', fixed);
    else this.style.removeProperty('--lf-tint-config');

    const run = ++this._tintRun;
    const sources = fixed ? [] : [art, backgroundUrl(background)].filter((u): u is string => !!u);
    void (async () => {
      for (const url of sources) {
        const color = await averageColor(url);
        if (run !== this._tintRun) return;
        if (color) {
          this.style.setProperty('--lf-tint-auto', color);
          return;
        }
      }
      if (run === this._tintRun) this.style.removeProperty('--lf-tint-auto');
    })();
  }

  /** Scrolls to page `index`; out-of-range values clamp. */
  goTo(index: number, smooth = true): void {
    const track = this._track;
    if (!track) return;
    const target = Math.max(0, Math.min(index, this._pages.length - 1));
    // A page asked for on purpose is the one to hold.
    if (this._held) this._held.index = target;
    this._target = smooth ? target : undefined;
    track.scrollTo({ left: target * track.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
    this._index = target;
  }

  private get _track(): HTMLElement {
    return this.renderRoot.querySelector('.track') as HTMLElement;
  }

  /** The config on screen: the draft while editing. */
  private get _shown(): LuxFrameConfig | undefined {
    return (this._editing && this._draft) || this._config;
  }

  /** Pages in the frame, with their index in `config.pages`. Hidden ones are left out. */
  private get _visible(): Array<{ page: PageConfig; i: number }> {
    const all = (this._shown?.pages ?? []).map((page, i) => ({ page, i }));
    const visible = all.filter(({ page }) => !page.hidden);
    return visible.length ? visible : all;
  }

  private get _pages(): PageConfig[] {
    return this._visible.map(({ page }) => page);
  }

  private get _isDark(): boolean {
    const mode = this._shown?.theme ?? 'auto';
    if (mode === 'light' || mode === 'dark') return mode === 'dark';
    if (this._kioskDark !== undefined) return this._kioskDark;
    if (this.hass?.themes?.darkMode !== undefined) return this.hass.themes.darkMode;
    return this._media.matches;
  }

  private _requestThemeUpdate = () => this.requestUpdate();

  private _connectKiosk(): void {
    const applyTheme = (theme: KioskTheme | null) => {
      if (theme) this._kioskDark = theme.homeAssistant.dark;
    };
    kiosk!.getTheme().then(applyTheme);
    kiosk!.getKioskState().then((state) => {
      this._hideHeader = !!state?.haKioskMode?.hideHeader;
    });
    this._unsubs.push(
      onKiosk<KioskTheme>('theme', applyTheme),
      // Coming back from a screensaver or a dark screen should land on page one.
      onKiosk('screenon', () => {
        this._goHome(false);
        void this._checkUpdate();
      }),
      onKiosk('screensaverstop', () => this._goHome(false)),
    );
  }

  /** Where the frame opens and returns to: the page marked `home`, else the first. */
  private get _homeIndex(): number {
    return Math.max(0, this._visible.findIndex(({ page }) => page.home));
  }

  private _goHome(smooth = true): void {
    if (this._editing) return;
    this._detail = undefined;
    this._popover = undefined;
    this._quick = false;
    this._assist = false;
    this.goTo(this._homeIndex, smooth);
  }

  private _resetIdle = (): void => {
    window.clearTimeout(this._idleTimer);
    if (this._editing) return;
    const seconds = this._config?.home_after ?? DEFAULT_HOME_AFTER;
    if (seconds > 0) {
      this._idleTimer = window.setTimeout(() => this._goHome(), seconds * 1000);
    }
  };

  private _onOpenDetail = (e: Event): void => {
    e.preventDefault(); // claimed: the opener won't fall back to HA's dialog
    e.stopPropagation();
    if (this._editing) return;
    const { entityId, view, anchor } = (e as CustomEvent<{ entityId?: string; view?: DetailView; anchor?: Element }>)
      .detail;
    this._popover = undefined;
    const box = anchor && entityId && !this._quick && hasPopover(this.hass?.states[entityId]) ? this._anchorBox(anchor) : undefined;
    if (box) this._popover = { entityId: entityId!, anchor: box };
    else this._detail = { entityId, view };
  };

  /** Where an element sits in the frame, in the frame's own pixels however it's scaled. */
  private _anchorBox(el: Element): Anchor | undefined {
    const frame = this.renderRoot.querySelector('.frame');
    if (!frame) return undefined;
    const f = frame.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const zoom = zoomOf(frame);
    if (!r.width || !r.height) return undefined;
    return { x: (r.left - f.left) / zoom, y: (r.top - f.top) / zoom, width: r.width / zoom, height: r.height / zoom };
  }

  /** A tile asking for a page: the first visible one of that type or title. */
  private _onGoto = (e: Event): void => {
    if (this._editing) return;
    const { type, title } = (e as CustomEvent<GotoTarget>).detail;
    const index = this._visible.findIndex(
      ({ page }) =>
        (!type || page.type === type) &&
        (!title || ('title' in page && page.title?.toLowerCase() === title.toLowerCase())),
    );
    if (index < 0) return;
    e.preventDefault();
    this._quick = false;
    this.goTo(index);
  };

  private _onMore(e: CustomEvent<{ entityId: string }>): void {
    this._detail = undefined;
    this._popover = undefined;
    openMoreInfo(this, e.detail.entityId);
  }

  private _onKey = (e: KeyboardEvent): void => {
    if (this._detail || this._popover || this._sheet || this._quick || this._assist) return;
    if (e.composedPath()[0] instanceof HTMLInputElement) return;
    if (e.key === 'ArrowRight') this.goTo(this._index + 1);
    else if (e.key === 'ArrowLeft') this.goTo(this._index - 1);
    else return;
    e.preventDefault();
    this._resetIdle();
  };

  // ---- Quick panel and Assist ----------------------------------------------

  private get _quickConfig() {
    const config = this._shown?.quick_panel;
    return config === false ? undefined : (config ?? {});
  }

  private get _assistEnabled(): boolean {
    return this._shown?.assist !== false;
  }

  private get _panelHeight(): number {
    const panel = this.renderRoot
      .querySelector('luxframe-quick-panel')
      ?.shadowRoot?.querySelector('.panel') as HTMLElement | null | undefined;
    return panel?.offsetHeight || 360;
  }

  // The strip along the top edge: pull down for the panel, tap for it too,
  // hold for Assist.
  private _edgeDown(e: PointerEvent): void {
    if (e.button !== 0 || this._editing) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Pointer already gone.
    }
    this._pullArm('edge', e.clientX, e.clientY, e.pointerId, e.timeStamp, []);
    if (this._edge) {
      this._edge.timer = window.setTimeout(() => {
        if (!this._edge || this._edge.pulling) return;
        this._edge = undefined;
        if (this._assistEnabled) this._openAssist();
      }, EDGE_HOLD_MS);
    }
  }

  private _edgeMove(e: PointerEvent): void {
    if (this._edge?.from === 'edge') this._pullMove(e.clientX, e.clientY, e.pointerId, e.timeStamp);
  }

  private _edgeUp(e: PointerEvent): void {
    if (this._edge?.from === 'edge') this._pullEnd(e.pointerId, e.timeStamp);
  }

  // ---- Pulling the panel down a page ---------------------------------------
  //
  // A page that's scrolled to its top can be pulled down anywhere for the
  // panel, as its top edge always can. A swipe across still turns the page,
  // and a swipe on something with a drag of its own (a light's brightness, a
  // slider) still belongs to it. Touch comes as touch events, which keep
  // arriving while the browser considers scrolling; the mouse as pointer
  // events.

  /** Whether a finger moving up and down there would scroll or drag something. */
  private _ownsVertical(path: Element[]): boolean {
    return path.some((el) => {
      if (el.matches(DRAGS_OWN)) return true;
      const style = getComputedStyle(el);
      const action = style.touchAction;
      if (action === 'none' || (action !== 'auto' && !/pan-y|pan-up|pan-down|manipulation/.test(action))) return true;
      return /auto|scroll/.test(style.overflowY) && el.scrollTop > 0;
    });
  }

  /** The elements a gesture started on, from the target up to the track. */
  private _pathTo(e: Event): Element[] {
    const path: Element[] = [];
    for (const el of e.composedPath()) {
      if (!(el instanceof Element)) continue;
      if (el.classList.contains('track') && el.getRootNode() === this.renderRoot) break;
      path.push(el);
    }
    return path;
  }

  private _pullArm(from: 'edge' | 'page', x: number, y: number, id: number, at: number, path: Element[]): void {
    if (this._edge?.pulling || !this._quickConfig || this._editing) return;
    if (from === 'page') {
      if (this._quick || this._detail || this._popover || this._sheet || this._assist) return;
      if (this._ownsVertical(path)) return;
    }
    const track = this.renderRoot.querySelector('.track');
    this._edge = { from, x, y, id, pulling: false, height: 0, dy: 0, at, speed: 0, left: track?.scrollLeft ?? 0, path };
  }

  private _pullMove(x: number, y: number, id: number, at: number): void {
    const edge = this._edge;
    if (!edge || id !== edge.id) return;
    const dy = Math.max(0, y - edge.y);
    const elapsed = at - edge.at;
    if (elapsed > 0) edge.speed = (dy - edge.dy) / elapsed;
    edge.at = at;
    edge.dy = dy;
    if (!edge.pulling) {
      if (edge.from === 'page') {
        // Across, or something there scrolled: that's not a pull.
        const track = this.renderRoot.querySelector('.track');
        const dx = Math.abs(x - edge.x);
        if (dx > dy || Math.abs((track?.scrollLeft ?? 0) - edge.left) > 1 || this._ownsVertical(edge.path)) {
          this._edge = undefined;
          return;
        }
      }
      if (edge.dy < PULL_START) return;
      window.clearTimeout(edge.timer);
      edge.pulling = true;
      edge.capture?.();
      this._pull = 2000; // fully hidden until its height is known
      this._quick = true;
      return;
    }
    edge.height ||= this._panelHeight;
    this._pull = Math.max(0, edge.height - edge.dy);
  }

  private _pullEnd(id: number, at: number): void {
    const edge = this._edge;
    if (!edge || id !== edge.id) return;
    window.clearTimeout(edge.timer);
    this._edge = undefined;
    // The release after a pull isn't a tap on what it started on.
    if (edge.pulling && edge.from === 'page') this._swallowClick = true;
    if (!edge.pulling) {
      // A tap on the edge opens it too.
      if (edge.from === 'edge') {
        this._pull = 0;
        this._quick = true;
      }
    } else if (edge.dy >= PULL_OPEN || (edge.speed >= PULL_FLICK && at - edge.at < 100)) {
      this._pull = 0;
    } else {
      this._quick = false;
      this._pull = 0;
    }
  }

  private _pageTouch = {
    passive: true,
    handleEvent: (e: TouchEvent): void => {
      if (e.type === 'touchstart') {
        if (e.touches.length !== 1) {
          if (this._edge?.from === 'page') this._edge = undefined;
          return;
        }
        const t = e.touches[0];
        this._pullArm('page', t.clientX, t.clientY, t.identifier, e.timeStamp, this._pathTo(e));
        return;
      }
      if (this._edge?.from !== 'page') return;
      const touch = [...e.changedTouches].find((t) => t.identifier === this._edge!.id);
      if (!touch) return;
      if (e.type === 'touchmove') this._pullMove(touch.clientX, touch.clientY, touch.identifier, e.timeStamp);
      else this._pullEnd(touch.identifier, e.timeStamp);
    },
  };

  private _openAssist(): void {
    this._quick = false;
    this._assist = true;
  }

  private _setBrightness(level: number): void {
    this._brightness = level;
    writeBrightness(level);
  }

  // ---- Holding a page to start editing ----------------------------------------
  //
  // A grid page starts editing itself when a tile or its background is held.
  // Every other page (clock, weather, calendar…) has nothing of its own to
  // hold, so holding still anywhere on it for a second starts editing too,
  // camera stills and buttons included. A tile or slider keeps its own hold:
  // holding a tile on a room page still opens its details.

  private _pageHold?: { x: number; y: number; timer: number };
  /** The release after a hold that started editing isn't also a tap. */
  private _swallowClick = false;

  private _pageDown = (e: PointerEvent): void => {
    this._pageUp();
    this._swallowClick = false;
    if (this._editing || e.button !== 0 || !this._config) return;
    // Touch pulls come as touch events; see _pageTouch.
    if (e.pointerType !== 'touch') {
      this._pullArm('page', e.clientX, e.clientY, e.pointerId, e.timeStamp, this._pathTo(e));
      const track = e.currentTarget as HTMLElement;
      if (this._edge?.from === 'page') {
        this._edge.capture = () => {
          try {
            track.setPointerCapture(e.pointerId);
          } catch {
            // Pointer already gone.
          }
        };
      }
    }
    const own = e
      .composedPath()
      .some((el) => el instanceof Element && (el.localName === 'luxframe-grid' || el.matches(HOLDS_OWN)));
    if (own) return;
    this._pageHold = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        this._pageHold = undefined;
        this._swallowClick = true;
        this._startEditing();
      }, PAGE_HOLD_MS),
    };
  };

  private _pageMove = (e: PointerEvent): void => {
    const hold = this._pageHold;
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > PAGE_HOLD_TOLERANCE) this._pageUp();
    if (e.pointerType !== 'touch' && this._edge?.from === 'page') {
      this._pullMove(e.clientX, e.clientY, e.pointerId, e.timeStamp);
    }
  };

  private _pageUp = (e?: PointerEvent): void => {
    if (this._pageHold) window.clearTimeout(this._pageHold.timer);
    this._pageHold = undefined;
    if (e && e.pointerType !== 'touch' && this._edge?.from === 'page') this._pullEnd(e.pointerId, e.timeStamp);
  };

  private _pageClick = {
    capture: true,
    handleEvent: (e: Event): void => {
      if (!this._swallowClick) return;
      this._swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  // ---- Editing on the tablet ------------------------------------------------

  private _startEditing = (): void => {
    if (this._editing || !this._config) return;
    this._detail = undefined;
    this._popover = undefined;
    this._holdPage();
    this._draft = structuredClone(this._config);
    this._editScreen = deviceScreen();
    this._editing = true;
    this._resetIdle();
  };

  private _cancelEditing(): void {
    this._holdPage();
    this._sheet = undefined;
    this._editing = false;
    this._draft = undefined;
    this._resetIdle();
  }

  private async _finishEditing(): Promise<void> {
    const draft = this._draft;
    if (!draft || !this._base || this._saving) return;
    this._sheet = undefined;
    if (stableJson(draft) === stableJson(this._config)) return this._cancelEditing();

    this._saving = true;
    resumeAt = { page: this._visible[this._index]?.i ?? 0, until: Date.now() + RESUME_MS };
    const result = await save(this.hass, this._base, draft);
    this._saving = false;
    if (result.where === 'nowhere') {
      // Nothing kept it: stay in editing, so the change isn't lost.
      this._showToast(describe(result));
      return;
    }
    // Home Assistant builds LuxFrame afresh from the saved config, but it
    // may not (an older Home Assistant, or its editor open): what was just
    // saved is the dashboard's now, as the server stores it.
    if (result.where === 'dashboard') this._base = JSON.parse(JSON.stringify(draft));
    this._config = draft;
    this._local = result.where === 'tablet';
    this._cancelEditing();
    this._showToast(describe(result));
  }

  /** Turns to a page, by its place in the config, once it's drawn. */
  private async _showPage(index: number): Promise<void> {
    await this.updateComplete;
    const at = this._visible.findIndex(({ i }) => i === index);
    if (at >= 0) this.goTo(at);
  }

  private _useDashboardLayout(): void {
    if (!this._base) return;
    clearLocal(this._base);
    this._local = false;
    this._config = this._base;
    this._draft = structuredClone(this._base);
    this._showToast("This tablet now uses the dashboard's layout");
  }

  // ---- A newer LuxFrame installed --------------------------------------------

  private async _checkUpdate(): Promise<void> {
    const version = await newerInstalled(this.hass);
    if (version === undefined || version === this._updateDismissed) return;
    this._update = version;
  }

  private _renderUpdate() {
    if (this._update === undefined || this._editing) return nothing;
    const what = this._update ? `LuxFrame ${this._update} is installed.` : 'A newer LuxFrame is installed.';
    return html`<div class="toast update" role="status">
      <span>${what}</span>
      <button class="update-btn primary" @click=${() => location.reload()}>Reload</button>
      <button class="update-btn" aria-label="Not now" @click=${() => {
        this._updateDismissed = this._update;
        this._update = undefined;
      }}>✕</button>
    </div>`;
  }

  private _showToast(message: string): void {
    window.clearTimeout(this._toastTimer);
    this._toast = message;
    this._toastTimer = window.setTimeout(() => (this._toast = undefined), TOAST_MS);
  }

  private _gridAt(page: number): GridPageConfig | undefined {
    const config = this._draft?.pages[page];
    return config?.type === 'grid' ? config : undefined;
  }

  /** Changes some of a page's settings in the draft, as a page with a layout of its own asks. */
  private _patchPage(page: number, patch: Record<string, unknown>): void {
    const config = this._draft?.pages[page];
    if (!config || !this._draft) return;
    const pages = [...this._draft.pages];
    pages[page] = { ...config, ...patch } as PageConfig;
    this._draft = { ...this._draft, pages };
  }

  /** A room page's tiles, or the scenes on the scenes or home page, as the draft has them. */
  private _itemsOf(page: number, list: ItemList): EntityRef[] {
    const config = this._draft?.pages[page];
    if (config?.type === 'home') return list === 'scenes' ? homeScenes(this.hass, config) : [];
    if (config?.type === 'room') return list === 'entities' ? (config.entities ?? []) : [];
    if (config?.type === 'scenes') return list === 'scenes' ? (config.scenes ?? []) : [];
    return [];
  }

  private _setItems(page: number, list: ItemList, items: EntityRef[]): void {
    this._patchPage(page, { [list]: items });
  }

  /** What a page that lists its tiles sends while editing: a tap, a −, a +. */
  private _onItem(page: number, e: CustomEvent<ItemDetail>): void {
    if (!this._editing) return;
    e.stopPropagation();
    const { list, index } = e.detail;
    if (e.type === 'luxframe-item-edit') this._sheet = { kind: 'item', page, list, index };
    else if (e.type === 'luxframe-item-add') this._sheet = { kind: 'item-add', page, list };
    else if (e.type === 'luxframe-item-remove') this._setItems(page, list, this._itemsOf(page, list).filter((_, i) => i !== index));
  }

  private _itemSheetEvent(sheet: { page: number; list: ItemList; index: number }, e: CustomEvent): void {
    const items = [...this._itemsOf(sheet.page, sheet.list)];
    switch (e.type) {
      case 'change': {
        // A tile's own settings, without a grid's: its size and place on a phone.
        const tile = e.detail.tile as GridTileConfig | string;
        if (typeof tile === 'string') items[sheet.index] = tile;
        else {
          const { type: _type, size: _size, phone: _phone, ...ref } = tile as GridTileConfig & { size?: unknown; phone?: unknown };
          items[sheet.index] = ref as EntityRef;
        }
        break;
      }
      case 'move': {
        const to = sheet.index + (e.detail as number);
        if (to < 0 || to >= items.length) return;
        [items[sheet.index], items[to]] = [items[to], items[sheet.index]];
        this._sheet = { kind: 'item', page: sheet.page, list: sheet.list, index: to };
        break;
      }
      case 'remove':
        items.splice(sheet.index, 1);
        this._sheet = undefined;
        break;
      case 'replace':
        this._sheet = { kind: 'item-replace', page: sheet.page, list: sheet.list, index: sheet.index };
        return;
    }
    this._setItems(sheet.page, sheet.list, items);
  }

  private _setTiles(page: number, tiles: Array<GridTileConfig | string>): void {
    const grid = this._gridAt(page);
    if (!grid || !this._draft) return;
    const pages = [...this._draft.pages];
    pages[page] = { ...grid, tiles };
    this._draft = { ...this._draft, pages };
  }

  // ---- Badges -----------------------------------------------------------------

  /** A page's own badges, or with `frame` the ones on every page. */
  private _badgesOf(page: number, scope: 'page' | 'frame'): Badge[] {
    if (scope === 'frame') return this._draft?.badges ?? [];
    const config = this._draft?.pages[page];
    return (config && 'badges' in config && config.badges) || [];
  }

  private _setBadges(page: number, scope: 'page' | 'frame', badges: Badge[]): void {
    const draft = this._draft;
    if (!draft) return;
    const list = badges.length ? badges : undefined;
    if (scope === 'frame') {
      const { badges: _, ...rest } = draft;
      this._draft = list ? { ...rest, badges: list } : rest;
      return;
    }
    const pages = [...draft.pages];
    const { badges: __, ...rest } = pages[page] as PageConfig & { badges?: Badge[] };
    pages[page] = (list ? { ...rest, badges: list } : rest) as PageConfig;
    this._draft = { ...draft, pages };
  }

  private _badgeSheetEvent(sheet: Extract<Sheet, { kind: 'badge' }>, e: CustomEvent): void {
    const { page, scope, index } = sheet;
    const badges = [...this._badgesOf(page, scope)];
    switch (e.type) {
      case 'change':
        badges[index] = compactBadge(e.detail as BadgeConfig);
        break;
      case 'move': {
        const to = index + (e.detail as number);
        const [badge] = badges.splice(index, 1);
        badges.splice(to, 0, badge);
        this._sheet = { ...sheet, index: to };
        break;
      }
      case 'remove':
        badges.splice(index, 1);
        this._sheet = undefined;
        break;
      case 'scope': {
        // Moves to the end of the other list.
        const other: 'page' | 'frame' = scope === 'page' ? 'frame' : 'page';
        const [badge] = badges.splice(index, 1);
        const moved = [...this._badgesOf(page, other), badge];
        this._setBadges(page, scope, badges);
        this._setBadges(page, other, moved);
        this._sheet = { ...sheet, scope: other, index: moved.length - 1 };
        return;
      }
    }
    this._setBadges(page, scope, badges);
  }

  private _onBadgeEdit = (e: Event): void => {
    const { scope, index } = (e as CustomEvent<{ scope: 'page' | 'frame'; index: number }>).detail;
    const page = this._visible[this._index]?.i;
    if (!this._editing || page === undefined) return;
    this._sheet = { kind: 'badge', page, scope, index };
  };

  private _onBadgeAdd = (): void => {
    const page = this._visible[this._index]?.i;
    if (!this._editing || page === undefined) return;
    this._sheet = { kind: 'badge-add', page };
  };

  /** Whether tiles are being arranged for the phone, while editing. */
  private _editingPhone(): boolean {
    return this._editing && this._editScreen === 'phone';
  }

  private _tileSheetEvent(page: number, index: number, e: CustomEvent): void {
    let tiles = [...(this._gridAt(page)?.tiles ?? [])];
    switch (e.type) {
      case 'change':
        tiles[index] = e.detail.tile;
        break;
      case 'hide':
        tiles[index] = withPhone(tiles[index], { hidden: !normalizeTile(tiles[index]).phone?.hidden || undefined });
        break;
      case 'move': {
        if (this._editingPhone()) {
          // In the phone's order; the tile stays where it is in `tiles`.
          const order = placeTiles(tiles, 'phone').map((p) => p.from);
          const at = order.indexOf(index);
          order.splice(at, 1);
          order.splice(at + (e.detail as number), 0, index);
          tiles = orderOnPhone(tiles, order);
          break;
        }
        const to = index + (e.detail as number);
        const [tile] = tiles.splice(index, 1);
        tiles.splice(to, 0, tile);
        this._sheet = { kind: 'tile', page, index: to };
        break;
      }
      case 'remove':
        tiles.splice(index, 1);
        this._sheet = undefined;
        break;
      case 'replace':
        this._sheet = { kind: 'replace', page, index };
        return;
    }
    this._setTiles(page, tiles);
  }

  /** The dock being edited: as written, or media alone. */
  private _dockOf(): QuickDockItem[] {
    return dockOf(this._draft?.quick_panel || undefined);
  }

  private _setDock(dock: QuickDockItem[]): void {
    if (!this._draft) return;
    this._draft = { ...this._draft, quick_panel: { ...(this._draft.quick_panel || {}), dock } };
  }

  private _dockSheetEvent(index: number, e: CustomEvent): void {
    const dock = [...this._dockOf()];
    if (e.type === 'change') {
      dock[index] = compactDock(e.detail as QuickDockConfig);
      this._setDock(dock);
    } else if (e.type === 'move') {
      const to = index + (e.detail as number);
      if (to < 0 || to >= dock.length) return;
      [dock[index], dock[to]] = [dock[to], dock[index]];
      this._setDock(dock);
      this._sheet = { kind: 'dock', index: to };
    } else if (e.type === 'remove') {
      this._setDock(dock.filter((_, i) => i !== index));
      this._sheet = { kind: 'customize' };
    }
  }

  /** Adds a badge to a page and goes straight on to its settings: a tap, a name, every page. */
  private _addBadge(page: number, badge: Badge): void {
    const badges = [...this._badgesOf(page, 'page'), badge];
    this._setBadges(page, 'page', badges);
    this._sheet = { kind: 'badge', page, scope: 'page', index: badges.length - 1 };
  }

  private _picked(tile: GridTileConfig | string, edit = false): void {
    const sheet = this._sheet;
    if (sheet?.kind === 'item-add' || sheet?.kind === 'item-replace') {
      const entity = typeof tile === 'string' ? tile : 'entity' in tile ? tile.entity : undefined;
      if (!entity) return;
      const items = [...this._itemsOf(sheet.page, sheet.list)];
      if (sheet.kind === 'item-add') {
        items.push(entity);
        this._sheet = undefined;
      } else {
        items[sheet.index] = entity;
        this._sheet = { kind: 'item', page: sheet.page, list: sheet.list, index: sheet.index };
      }
      this._setItems(sheet.page, sheet.list, items);
      return;
    }
    if (sheet?.kind === 'dock-add' && this._draft) {
      const item = toDockItem(tile);
      if (!item) return;
      const dock = [...this._dockOf(), item];
      this._setDock(dock);
      this._sheet = { kind: 'dock', index: dock.length - 1 };
      return;
    }
    if (sheet?.kind === 'pin' && this._draft) {
      const entity = typeof tile === 'string' ? tile : 'entity' in tile ? tile.entity : undefined;
      const quick = this._draft.quick_panel || {};
      if (entity && !quick.pinned?.includes(entity)) {
        this._draft = { ...this._draft, quick_panel: { ...quick, pinned: [...(quick.pinned ?? []), entity] } };
      }
      this._sheet = { kind: 'customize', section: 'quick' };
      return;
    }
    if (sheet?.kind === 'alert-add' && this._draft) {
      const entity = typeof tile === 'string' ? tile : 'entity' in tile ? tile.entity : undefined;
      const alerts = this._draft.alerts ?? [];
      if (entity && !alerts.some((a) => alertOf(a).entity === entity)) {
        this._draft = { ...this._draft, alerts: [...alerts, entity] };
      }
      this._sheet = { kind: 'customize', section: 'alerts' };
      return;
    }
    if (sheet?.kind === 'badge-add') {
      const entity = typeof tile === 'string' ? tile : 'entity' in tile ? tile.entity : undefined;
      if (entity) this._addBadge(sheet.page, entity);
      return;
    }
    if (!sheet || (sheet.kind !== 'add' && sheet.kind !== 'replace')) return;
    const tiles = [...(this._gridAt(sheet.page)?.tiles ?? [])];
    if (sheet.kind === 'add') {
      tiles.push(tile);
      // A new card wants setting up, and an empty one its YAML pasted: straight to that.
      this._sheet =
        edit || (typeof tile !== 'string' && tile.type === 'card' && !tile.card?.type)
          ? { kind: 'tile', page: sheet.page, index: tiles.length - 1 }
          : undefined;
    } else {
      // A new choice keeps the tile's size and its place on a phone.
      const { size, phone } = normalizeTile(tiles[sheet.index]);
      tiles[sheet.index] =
        size || phone ? { ...normalizeTile(tile), ...(size && { size }), ...(phone && { phone }) } : tile;
      this._sheet = { kind: 'tile', page: sheet.page, index: sheet.index };
    }
    this._setTiles(sheet.page, tiles);
  }

  private _renderEditBar() {
    const current = this._visible[this._index];
    const onGrid = current?.page.type === 'grid';
    // A page that lists its tiles adds to that list.
    const listed: ItemList | undefined =
      current?.page.type === 'room' ? 'entities' : current?.page.type === 'scenes' ? 'scenes' : undefined;
    return html`
      <div class="editbar" role="toolbar" aria-label="Editing">
        <div class="group">
          ${onGrid
            ? html`<button class="chip glass bar-btn" @click=${() => (this._sheet = { kind: 'add', page: current.i })}>
                + Add tile
              </button>`
            : listed
              ? html`<button class="chip glass bar-btn" @click=${() => (this._sheet = { kind: 'item-add', page: current.i, list: listed })}>
                  ${listed === 'scenes' ? '+ Add scene' : '+ Add tile'}
                </button>`
              : nothing}
          ${onGrid
            ? html`<div class="screens glass" role="group" aria-label="Layout to edit">
                ${(['tablet', 'phone'] as const).map(
                  (screen) => html`<button class="screen ${this._editScreen === screen ? 'on' : ''}"
                    aria-pressed=${this._editScreen === screen ? 'true' : 'false'}
                    @click=${() => (this._editScreen = screen)}>${screen === 'tablet' ? 'Tablet' : 'Phone'}</button>`,
                )}
              </div>`
            : nothing}
          <button class="chip glass bar-btn" @click=${() => (this._sheet = { kind: 'customize' })}>Customize</button>
        </div>
        <div class="group">
          <button class="chip glass bar-btn" ?disabled=${this._saving} @click=${this._cancelEditing}>Cancel</button>
          <button class="chip on bar-btn" ?disabled=${this._saving} @click=${this._finishEditing}>
            ${this._saving ? 'Saving…' : 'Done'}
          </button>
        </div>
      </div>
    `;
  }

  private _renderSheet() {
    const sheet = this._sheet;
    const draft = this._draft;
    if (!sheet || !draft) return nothing;
    const close = () => (this._sheet = undefined);

    if (sheet.kind === 'customize') {
      return html`<luxframe-sheet heading="Customize" wide @close=${close}>
        <luxframe-customize
          .hass=${this.hass}
          .config=${draft}
          .page=${this._visible[this._index]?.i ?? 0}
          .section=${sheet.section}
          ?local=${this._local}
          @section=${(e: CustomEvent<{ section: CustomizeSection }>) =>
            (this._sheet = { kind: 'customize', section: e.detail.section })}
          @alert-add=${() => (this._sheet = { kind: 'alert-add' })}
          @change=${(e: CustomEvent) => (this._draft = e.detail.config)}
          @show-page=${(e: CustomEvent<{ page: number }>) => this._showPage(e.detail.page)}
          @reset=${this._useDashboardLayout}
          @pin=${() => (this._sheet = { kind: 'pin' })}
          @dock-add=${() => (this._sheet = { kind: 'dock-add' })}
          @dock-edit=${(e: CustomEvent<{ index: number }>) => (this._sheet = { kind: 'dock', index: e.detail.index })}
        ></luxframe-customize>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'dock-add') {
      return html`<luxframe-sheet heading="Add to the quick panel" back
        @close=${() => (this._sheet = { kind: 'customize', section: 'quick' })}>
        <luxframe-picker .hass=${this.hass} @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}>
        </luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'dock') {
      const dock = this._dockOf();
      const raw = dock[sheet.index];
      if (raw === undefined) return nothing;
      const on = (e: CustomEvent) => this._dockSheetEvent(sheet.index, e);
      return html`<luxframe-sheet heading="Quick panel" back
        @close=${() => (this._sheet = { kind: 'customize', section: 'quick' })}>
        <luxframe-dock-editor
          .hass=${this.hass}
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
      return html`<luxframe-sheet heading="Pin to the quick panel" back
        @close=${() => (this._sheet = { kind: 'customize', section: 'quick' })}>
        <luxframe-picker .hass=${this.hass} entities-only
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'alert-add') {
      return html`<luxframe-sheet heading="Alert me about" back
        @close=${() => (this._sheet = { kind: 'customize', section: 'alerts' })}>
        <luxframe-picker .hass=${this.hass} entities-only
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'badge-add') {
      return html`<luxframe-sheet heading="Add a badge" @close=${close}>
        <luxframe-count-picker @pick=${(e: CustomEvent<CountKind>) => this._addBadge(sheet.page, { count: e.detail })}>
        </luxframe-count-picker>
        <luxframe-picker .hass=${this.hass} entities-only
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'badge') {
      const badges = this._badgesOf(sheet.page, sheet.scope);
      const raw = badges[sheet.index];
      if (raw === undefined) return nothing;
      const badge = normalizeBadge(raw);
      const on = (e: CustomEvent) => this._badgeSheetEvent(sheet, e);
      const heading = isCountKind(badge.count)
        ? `Count: ${COUNTS[badge.count].title.toLowerCase()}`
        : (badge.name ?? (badge.entity ? resolve(this.hass, badge.entity).name : (badge.action ?? 'Badge')));
      return html`<luxframe-sheet heading=${heading} @close=${close}>
        <luxframe-badge-editor
          .hass=${this.hass}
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
      const back = adding ? close : () => (this._sheet = { ...sheet, kind: 'item' });
      return html`<luxframe-sheet
        heading=${adding ? (scenes ? 'Add a scene' : 'Add a tile') : 'Show on this tile'}
        ?back=${!adding}
        @close=${back}
      >
        <luxframe-picker
          .hass=${this.hass}
          entities-only
          .domains=${scenes ? ['scene', 'script'] : undefined}
          @pick=${(e: CustomEvent) => this._picked(e.detail.tile)}
        ></luxframe-picker>
      </luxframe-sheet>`;
    }
    if (sheet.kind === 'item') {
      const items = this._itemsOf(sheet.page, sheet.list);
      const ref = items[sheet.index];
      if (ref === undefined) return nothing;
      const on = (e: CustomEvent) => this._itemSheetEvent(sheet, e);
      return html`<luxframe-sheet heading=${resolve(this.hass, ref).name} @close=${close}>
        <luxframe-tile-editor
          listed
          .hass=${this.hass}
          .tile=${ref as GridTileConfig | string}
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
      const back = sheet.kind === 'add' ? close : () => (this._sheet = { ...sheet, kind: 'tile' });
      return html`<luxframe-sheet heading=${sheet.kind === 'add' ? 'Add a tile' : 'Show on this tile'}
        ?back=${sheet.kind === 'replace'} @close=${back}>
        <luxframe-picker .hass=${this.hass} @pick=${(e: CustomEvent) => this._picked(e.detail.tile, e.detail.edit)}>
        </luxframe-picker>
      </luxframe-sheet>`;
    }
    const tiles = this._gridAt(sheet.page)?.tiles ?? [];
    const tile = tiles[sheet.index];
    if (tile === undefined) return nothing;
    const on = (e: CustomEvent) => this._tileSheetEvent(sheet.page, sheet.index, e);
    const phone = this._editingPhone();
    // Its place among the tiles as the screen being edited orders them.
    const at = phone ? placeTiles(tiles, 'phone').findIndex((p) => p.from === sheet.index) : sheet.index;
    return html`<luxframe-sheet heading=${tileLabel(this.hass, tile)} @close=${close}>
      <luxframe-tile-editor
        .hass=${this.hass}
        .tile=${tile}
        ?phone=${phone}
        ?first=${at === 0}
        ?last=${at === tiles.length - 1}
        .columns=${gridColumns(this._gridAt(sheet.page), this._editScreen)}
        @change=${on}
        @move=${on}
        @hide=${on}
        @remove=${on}
        @replace=${on}
      ></luxframe-tile-editor>
    </luxframe-sheet>`;
  }

  // ---- Paging -------------------------------------------------------------

  /** Holds the page on screen for a moment, through scrolling the frame didn't ask for. */
  private _holdPage(): void {
    this._held = { index: this._held?.index ?? this._index, until: performance.now() + HOLD_PAGE_MS };
  }

  /** While a page is held, puts it back if something scrolled away from it. */
  private _keepHeld(): boolean {
    const held = this._held;
    if (!held || performance.now() > held.until) {
      this._held = undefined;
      return false;
    }
    const track = this._track;
    if (track.clientWidth && Math.abs(track.scrollLeft / track.clientWidth - held.index) > 0.01) {
      this.goTo(held.index, false);
    }
    return true;
  }

  private _onScroll(): void {
    if (this._scrollFrame) return;
    this._scrollFrame = requestAnimationFrame(() => {
      this._scrollFrame = undefined;
      const track = this._track;
      if (!track.clientWidth || this._keepHeld()) return;
      const position = track.scrollLeft / track.clientWidth;
      // While goTo() animates, the target is already the index; following the
      // in-between positions would make repeated arrow presses fall short.
      if (this._target !== undefined) {
        if (Math.abs(position - this._target) < 0.01) this._target = undefined;
        return;
      }
      this._index = Math.round(position);
    });
  }

  private _onScrollEnd(): void {
    this._target = undefined;
    if (this._keepHeld()) return;
    const track = this._track;
    if (track.clientWidth) this._index = Math.round(track.scrollLeft / track.clientWidth);
  }

  private _renderPage(page: PageConfig, i: number) {
    const badges = badgeItems(page, this._shown!);
    switch (page.type) {
      case 'home':
        return html`<luxframe-home-page .hass=${this.hass} .config=${page} .badges=${badges}
          ?editing=${this._editing}></luxframe-home-page>`;
      case 'clock':
        return html`<luxframe-clock .hass=${this.hass} .config=${page}></luxframe-clock>`;
      case 'room':
        return html`<luxframe-room .hass=${this.hass} .config=${page} .badges=${badges}
          ?editing=${this._editing}></luxframe-room>`;
      case 'scenes':
        return html`<luxframe-scenes .hass=${this.hass} .config=${page} .badges=${badges}
          ?editing=${this._editing}></luxframe-scenes>`;
      case 'weather':
        return html`<luxframe-weather-page .hass=${this.hass} .config=${page}></luxframe-weather-page>`;
      case 'calendar':
        return html`<luxframe-calendar-page .hass=${this.hass} .config=${page} .badges=${badges}
          ?editing=${this._editing}></luxframe-calendar-page>`;
      case 'cameras':
        return html`<luxframe-cameras-page .hass=${this.hass} .config=${page} .badges=${badges}
          ?editing=${this._editing}></luxframe-cameras-page>`;
      case 'photos':
        return html`<luxframe-photos-page .hass=${this.hass} .config=${page}></luxframe-photos-page>`;
      case 'night':
        return html`<luxframe-night-page .hass=${this.hass} .config=${page}></luxframe-night-page>`;
      case 'xbloom':
        return html`<luxframe-xbloom-page .hass=${this.hass} .config=${page} ?editing=${this._editing}
          @luxframe-xbloom-change=${(e: CustomEvent<Partial<XBloomPageConfig>>) => this._patchPage(i, e.detail)}
        ></luxframe-xbloom-page>`;
      case 'grid':
        return html`<luxframe-grid
          .hass=${this.hass}
          .config=${page}
          .badges=${badges}
          ?editing=${this._editing}
          .screen=${this._editing ? this._editScreen : undefined}
          @luxframe-tiles-change=${(e: CustomEvent) => this._setTiles(i, e.detail.tiles)}
          @luxframe-tile-edit=${(e: CustomEvent) =>
            (this._sheet = { kind: 'tile', page: i, index: e.detail.index })}
          @luxframe-add-tile=${() => (this._sheet = { kind: 'add', page: i })}
        ></luxframe-grid>`;
    }
  }

  protected render() {
    const config = this._shown;
    if (!config) return nothing;
    const height =
      config.height ??
      (this._top !== undefined
        ? `calc(100dvh - ${this._top}px)`
        : this._hideHeader
          ? '100dvh'
          : 'calc(100dvh - var(--header-height, 0px))');
    const visible = this._visible;
    const scale = frameScale(config.scale);
    const alerts = this._editing ? [] : activeAlerts(this.hass, config.alerts).filter((a) => !this._dismissed.has(a.key));
    const backdrop = wallpaper(this.hass, pickBackground(this.hass, config.background, config.backgrounds), this);
    // Every wallpaper that may come, loaded ahead.
    preloadBackgrounds(this.hass, config.backgrounds, this);
    for (const { page } of visible) preloadBackgrounds(this.hass, page.backgrounds, this);
    // What's playing with no artwork shows this, everywhere a player is drawn.
    const mediaImage = pictureUrl(this.hass, config.media_image, this);
    const style = [
      // Zoomed, the frame is laid out smaller or larger and then fills the same space.
      scale === 1 ? `height: ${height}` : `zoom: ${scale}; height: calc((${height}) / ${scale})`,
      config.accent ? `--lf-accent: ${config.accent}` : '',
      backdrop ? `--lf-backdrop: ${backdrop}` : '',
      mediaImage ? `--lf-media-image: ${cssUrl(mediaImage)}` : '',
      config.tile_style && config.tile_style !== 'center' ? `--lf-tile-style: ${config.tile_style}` : '',
      config.corner_radius !== undefined ? cornerStyle(config.corner_radius) : '',
    ]
      .filter(Boolean)
      .join('; ');

    return html`
      <div class="frame" style=${style} tabindex="0">
        <div
          class="track"
          @scroll=${this._onScroll}
          @scrollend=${this._onScrollEnd}
          @pointerdown=${this._pageDown}
          @pointermove=${this._pageMove}
          @pointerup=${this._pageUp}
          @pointercancel=${this._pageUp}
          @touchstart=${this._pageTouch}
          @touchmove=${this._pageTouch}
          @touchend=${this._pageTouch}
          @touchcancel=${this._pageTouch}
          @click=${this._pageClick}
          @contextmenu=${(e: Event) => this._pageHold && e.preventDefault()}
        >
          ${visible.map(
            ({ page, i }, n) => html`
              <section
                class="page"
                aria-label="Page ${n + 1} of ${visible.length}"
                style=${pageStyle(page, config, wallpaper(this.hass, pickBackground(this.hass, page.background, page.backgrounds), this))}
                @luxframe-item-edit=${(e: CustomEvent<ItemDetail>) => this._onItem(i, e)}
                @luxframe-item-add=${(e: CustomEvent<ItemDetail>) => this._onItem(i, e)}
                @luxframe-item-remove=${(e: CustomEvent<ItemDetail>) => this._onItem(i, e)}
              >
                ${this._renderPage(page, i)}
              </section>
            `,
          )}
        </div>
        ${visible.length > 1 && hasPageBar(config)
          ? html`<nav class=${config.navigation === 'icons' ? 'page-bar icons' : 'page-bar'} aria-label="Pages">
              ${visible.map(({ page }, n) => {
                if (page.in_bar === false) return nothing;
                const name = pageName(page);
                const text = pageBarText(page);
                return html`<button
                  class=${n === this._index ? 'stop on' : 'stop'}
                  aria-label=${name}
                  title=${name}
                  aria-current=${n === this._index ? 'page' : 'false'}
                  @click=${() => this.goTo(n)}
                >
                  ${pageIcon(page, this.hass)}${text ? html`<span class="stop-name">${text}</span>` : nothing}
                </button>`;
              })}
            </nav>`
          : visible.length > 1
          ? html`
              <nav class="dots">
                ${visible.map(
                  (_, n) => html`
                    <button
                      class=${n === this._index ? 'dot on' : 'dot'}
                      aria-label="Go to page ${n + 1}"
                      aria-current=${n === this._index ? 'page' : 'false'}
                      @click=${() => this.goTo(n)}
                    ></button>
                  `,
                )}
              </nav>
            `
          : nothing}
        ${this._detail
          ? html`<luxframe-detail
              .hass=${this.hass}
              .mediaStyle=${config.media_style}
              .entityId=${this._detail.entityId}
              .view=${this._detail.view}
              @close=${() => (this._detail = undefined)}
              @more=${this._onMore}
            ></luxframe-detail>`
          : nothing}
        ${this._popover
          ? html`<luxframe-popover
              .hass=${this.hass}
              .entityId=${this._popover.entityId}
              .anchor=${this._popover.anchor}
              @close=${() => (this._popover = undefined)}
              @more=${(e: CustomEvent<{ entityId: string }>) => {
                this._popover = undefined;
                this._detail = { entityId: e.detail.entityId };
              }}
            ></luxframe-popover>`
          : nothing}
        ${this._quickConfig && !this._editing
          ? html`<div
              class="edge"
              role="button"
              tabindex="0"
              aria-label="Quick controls. Pull down, or hold to ask Home Assistant."
              @pointerdown=${this._edgeDown}
              @pointermove=${this._edgeMove}
              @pointerup=${this._edgeUp}
              @pointercancel=${this._edgeUp}
              @keydown=${(e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  this._quick = true;
                }
              }}
            ><span class="handle"></span></div>`
          : nothing}
        ${this._quick && this._quickConfig
          ? html`<luxframe-quick-panel
              .hass=${this.hass}
              .mediaStyle=${config.media_style}
              .config=${this._quickConfig}
              .brightness=${this._brightness}
              .offset=${this._pull}
              ?assist=${this._assistEnabled}
              @close=${() => (this._quick = false)}
              @brightness=${(e: CustomEvent<number>) => this._setBrightness(e.detail)}
              @ask=${this._openAssist}
            ></luxframe-quick-panel>`
          : nothing}
        ${this._assist
          ? html`<luxframe-sheet heading="Ask Home Assistant" wide @close=${() => (this._assist = false)}>
              <luxframe-assist
                .hass=${this.hass}
                .agentId=${typeof this._shown?.assist === 'object' ? this._shown.assist.agent_id : undefined}
              ></luxframe-assist>
            </luxframe-sheet>`
          : nothing}
        ${alerts.length
          ? html`<div class="alert" role="alert">
              <button class="alert-open" @click=${() => (this._detail = { entityId: alerts[0].entity })}>
                ${icon('shield-alert', 22)}
                <span class="alert-text">${alerts[0].text}</span>
                ${alerts.length > 1 ? html`<span class="alert-more">+${alerts.length - 1} more</span>` : nothing}
              </button>
              <button class="alert-close" aria-label="Dismiss"
                @click=${() => (this._dismissed = new Set([...this._dismissed, ...alerts.map((a) => a.key)]))}>✕</button>
            </div>`
          : nothing}
        ${this._editing ? this._renderEditBar() : nothing} ${this._renderSheet()}
        ${this._toast ? html`<div class="toast" role="status">${this._toast}</div>` : this._renderUpdate()}
        <div class="veil" style="opacity: ${veilOpacity(this._brightness)}"></div>
      </div>
    `;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        display: block;
      }

      .frame {
        position: relative;
        overflow: hidden;
        /* A pull down a page that's at its top is LuxFrame's, not the browser's refresh. */
        overscroll-behavior: contain;
        background: var(--lf-backdrop);
        color: var(--lf-text);
        font-family: var(--lf-font);
        outline: none;
        -webkit-tap-highlight-color: transparent;
        user-select: none;
      }

      .track {
        display: flex;
        height: 100%;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
      }

      .track::-webkit-scrollbar {
        display: none;
      }

      .page {
        flex: 0 0 100%;
        /* A page is one screen wide, whatever's in it: a long row of badges
           on a phone scrolls in its row rather than widening the page. */
        min-width: 0;
        height: 100%;
        scroll-snap-align: start;
        scroll-snap-stop: always;
      }

      .dots {
        position: absolute;
        left: 50%;
        bottom: 14px;
        transform: translateX(-50%);
        display: flex;
        gap: 0;
        padding: 0 6px;
        border-radius: 999px;
        /* The tiles' own glass, so it follows the theme as they do. */
        background: var(--lf-surface);
        -webkit-backdrop-filter: var(--lf-blur);
        backdrop-filter: var(--lf-blur);
        box-shadow: var(--lf-shadow);
      }

      /* The page bar: each page's icon and name, in place of the dots. */
      :host([page-bar]) {
        --lf-nav-room: 96px;
      }

      .page-bar {
        position: absolute;
        left: 50%;
        bottom: 12px;
        transform: translateX(-50%);
        z-index: 2;
        display: flex;
        gap: 2px;
        max-width: calc(100% - 24px);
        padding: 6px;
        box-sizing: border-box;
        border-radius: 24px;
        overflow-x: auto;
        scrollbar-width: none;
        /* The tiles' own glass, so it follows the theme as they do. */
        background: var(--lf-surface);
        -webkit-backdrop-filter: var(--lf-blur);
        backdrop-filter: var(--lf-blur);
        box-shadow: var(--lf-shadow);
      }

      .page-bar::-webkit-scrollbar {
        display: none;
      }

      .stop {
        flex: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        min-width: 68px;
        height: 60px;
        padding: 0 10px;
        border: 0;
        border-radius: 18px;
        background: none;
        color: var(--lf-muted);
        font: 500 12px var(--lf-font);
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        --mdc-icon-size: 24px;
        transition:
          background var(--lf-move),
          color var(--lf-move),
          transform var(--lf-fast);
      }

      .stop svg {
        width: 24px;
        height: 24px;
      }

      .stop:active {
        transform: scale(0.94);
      }

      .stop.on {
        background: color-mix(in srgb, var(--lf-text) 12%, transparent);
        color: var(--lf-text);
      }

      .stop-name {
        max-width: 88px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      /* With navigation: icons, the bar is icons alone everywhere. */
      :host([page-bar='icons']) {
        --lf-nav-room: 80px;
      }

      .icons .stop {
        min-width: 56px;
        height: 52px;
      }

      .icons .stop-name {
        display: none;
      }

      /* On a phone the page bar is icons alone, so more pages fit. */
      @media (max-width: 599px), (max-height: 599px) {
        :host([page-bar]) {
          --lf-nav-room: 72px;
        }

        .page-bar .stop {
          min-width: 48px;
          height: 46px;
          padding: 0 8px;
        }

        .stop-name {
          display: none;
        }
      }

      .dot {
        width: 22px;
        height: 24px;
        padding: 0;
        border: 0;
        background: none;
        cursor: pointer;
        display: grid;
        place-items: center;
      }

      .dot::after {
        content: '';
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--lf-faint);
        transition:
          background var(--lf-move),
          transform var(--lf-move);
      }

      .dot.on::after {
        background: var(--lf-text);
        transform: scale(1.15);
      }

      .edge {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        z-index: 4;
        /* The band above the page titles, which nothing else uses. */
        height: max(36px, var(--lf-pad));
        display: flex;
        justify-content: center;
        touch-action: none;
        outline: none;
        cursor: grab;
      }

      .handle {
        width: 44px;
        height: 5px;
        margin-top: 8px;
        border-radius: 3px;
        background: var(--lf-faint);
        opacity: 0.7;
      }

      .edge:focus-visible .handle {
        outline: 3px solid var(--lf-accent);
        outline-offset: 3px;
      }

      .veil {
        position: absolute;
        inset: 0;
        z-index: 50;
        background: #000;
        pointer-events: none;
        transition: opacity var(--lf-fast);
      }

      .editbar {
        position: absolute;
        top: max(16px, calc(var(--lf-pad) / 2));
        left: var(--lf-pad);
        right: var(--lf-pad);
        z-index: 5;
        display: flex;
        justify-content: space-between;
        gap: 12px;
        pointer-events: none;
      }

      .group {
        display: flex;
        gap: 10px;
        pointer-events: auto;
      }

      /* Which screen's layout is being edited: two halves of one pill. */
      .screens {
        display: flex;
        padding: 4px;
        border-radius: 999px;
      }

      .screen {
        min-height: 40px;
        padding: 0 18px;
        border: 0;
        border-radius: 999px;
        font: inherit;
        font-weight: 600;
        color: var(--lf-text);
        background: none;
        cursor: pointer;
      }

      .screen.on {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      /* Chips on glass, over the page. */
      .bar-btn {
        min-height: 48px;
        padding: 0 22px;
        font-weight: 600;
        white-space: nowrap;
      }

      .screen {
        white-space: nowrap;
      }

      /* On a phone the buttons wrap onto a second row rather than off the screen. */
      @media (max-width: 599px) {
        .editbar,
        .group {
          flex-wrap: wrap;
          gap: 8px;
        }

        .group:last-child {
          margin-left: auto;
        }

        .bar-btn {
          min-height: 44px;
          padding: 0 16px;
        }

        .screen {
          padding: 0 12px;
        }
      }

      /* Something needs attention: over every page, until it clears or is dismissed. */
      .alert {
        position: absolute;
        top: max(14px, calc(var(--lf-pad) / 3));
        left: 50%;
        z-index: 6;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        max-width: min(640px, calc(100% - 32px));
        border-radius: 999px;
        color: #fff;
        background: var(--lf-danger);
        box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
        animation: alert var(--lf-move) var(--lf-ease);
      }

      .alert-open {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 48px;
        padding: 0 6px 0 18px;
        border-radius: 999px 0 0 999px;
        font-size: 17px;
        font-weight: 600;
        background: none;
      }

      .alert-text {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .alert-more {
        flex: none;
        font-weight: 500;
        opacity: 0.85;
      }

      .alert-close {
        flex: none;
        width: 48px;
        height: 48px;
        padding: 0;
        border-radius: 50%;
        font-size: 17px;
        background: none;
      }

      @keyframes alert {
        from {
          opacity: 0;
          transform: translate(-50%, -12px);
        }
      }

      .toast {
        position: absolute;
        left: 50%;
        bottom: 52px;
        z-index: 30;
        transform: translateX(-50%);
        max-width: min(560px, calc(100% - 32px));
        padding: 12px 22px;
        border-radius: 999px;
        font-size: 17px;
        text-align: center;
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
        box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
        animation: toast var(--lf-move) var(--lf-ease);
      }

      .update {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 8px 8px 22px;
        white-space: nowrap;
      }

      .update-btn {
        min-width: 44px;
        height: 44px;
        padding: 0 14px;
        border-radius: 999px;
        font-weight: 600;
        background: color-mix(in srgb, currentColor 14%, transparent);
      }

      .update-btn.primary {
        color: #fff;
        background: var(--lf-accent);
      }

      @keyframes toast {
        from {
          opacity: 0;
          transform: translate(-50%, 12px);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .track {
          scroll-behavior: auto;
        }

        .toast,
        .alert {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-card', LuxFrameCard);
