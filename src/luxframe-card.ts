import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { activeAlerts, isMoment, type ActiveAlert } from './alerts';
import { useCardTheme } from './card-theme';
import { badgeItems } from './badges';
import { define } from './define';
import { hasPopover, type Anchor } from './detail/popover';
import { starterPages } from './editor/layout';
import { clearLocal, describe, loadLocal, save, stableJson } from './editor/store';
import { openMoreInfo, resolve, type DetailView } from './entity';
import { Calls, type Call } from './frame/calls';
import './frame/camera-popup';
import { checkConfig, withoutEmptyTiles } from './frame/check';
import { FrameEditor, type EditorHost } from './frame/editor';
import { PageFeed } from './frame/feed';
import './frame/keypad';
import { LayerGuard } from './frame/layers';
import { editingLocked } from './frame/lock';
import { appearance, cardTheme, cornerStyle, frameScale, pageStyle } from './frame/look';
import { PinLock } from './frame/pin';
import { QuickPull } from './frame/pull';
import { frameStyles } from './frame/styles';
import { Hold } from './gesture';
import { permit } from './guard';
import { speakFor, speaking, t, tn } from './i18n';
import { icon } from './icons';
import { holdScreen, kiosk, onKiosk, wakeScreen, type KioskTheme } from './kiosk';
import { artworkUrl, pickPlayer } from './media';
import { findPage, hasPageBar, pageBarText, pageIcon, pageName } from './nav';
import type { ItemDetail } from './pages/editable';
import { restVideo } from './live-video';
import { SwipeTimer, detectFlat } from './perf';
import { pickBackground, pictureUrl, preloadBackgrounds, wallpaper } from './picture';
import './quick/assist';
import './quick/panel';
import { readBrightness, veilOpacity, writeBrightness } from './screen';
import { deviceScreen } from './screens';
import './santa/scene';
import { controls, cssUrl, paper, tokens } from './theme';
import type { GotoTarget } from './tiles/goto';
import { averageColor, backgroundUrl } from './tint';
import type { HomeAssistant, LuxFrameConfig, PageConfig, XBloomPageConfig } from './types';
import { newerInstalled } from './update';
import { zoomOf } from './zoom';

/** What's asked before an action goes ahead, and who's waiting to know. */
interface Question {
  text: string;
  answer(yes: boolean): void;
}

/**
 * What a press on a page shouldn't start editing from: things with a hold or
 * drag of their own. A button only has a tap, so holding one starts editing
 * and the tap is dropped.
 */
const HOLDS_OWN = 'luxframe-tile, input, select, textarea, [role="slider"]';
const DEFAULT_HOME_AFTER = 120;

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

const TOAST_MS = 4500;
/** How often to check where the card starts on the screen, while Home Assistant's updates come in. */
const MEASURE_MS = 1000;
/** Pages with a picture of their own, or the dark, all over them. */
const PICTURED = new Set<PageConfig['type']>(['photos', 'night', 'santa']);

/**
 * The frame: a full-height, horizontally swipeable row of pages with dots.
 * Swiping is native CSS scroll-snap, so it feels like the platform on touch
 * and also works with a trackpad, mouse wheel, the dots or arrow keys.
 *
 * Holding a grid page starts editing: the pages show a draft until Done
 * saves it (to the dashboard, or to this tablet) or Cancel drops it.
 */
export class LuxFrameCard extends LitElement implements EditorHost {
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
    _local: { state: true },
    _toast: { state: true },
    _update: { state: true },
    _quick: { state: true },
    _pull: { state: true },
    _assist: { state: true },
    _question: { state: true },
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
  /** What the detail sheet shows: an entity's controls, or a widget's fuller view. */
  declare _detail?: { entityId?: string; view?: DetailView };
  /** A light's, shade's or switch's everyday controls, beside the tile they were opened from. */
  declare _popover?: { entityId: string; anchor: Anchor };
  /** Rearranging on the tablet: pages show the editor's draft until Done or Cancel. */
  declare _editing: boolean;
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
  /** Something to say yes or no to before a tile's action goes ahead. */
  declare _question?: Question;
  /** Screen brightness 10–100. */
  declare _brightness: number;
  /** This device can't blur, or blurs too slowly: `style: auto` goes flat. */
  declare _slow: boolean;
  /** Alerts tapped away; each comes back the next time it's raised. */
  declare _dismissed: Set<string>;

  private _editor = new FrameEditor(this);
  private _feed = new PageFeed(this);
  /** Alerts going off: cameras to show, and presses to tell about. */
  private _calls = new Calls(this, (call) => {
    if (!call.camera || this._editing) return;
    if (call.wake) wakeScreen();
    // It's being watched already.
    if (this._detail?.entityId === call.camera) this._calls.dismiss(call.key);
  });
  /** Asked for before editing, and before using the devices it's for. */
  private _pin = new PinLock(this);
  /** A camera is up, so the kiosk's screensaver is being held off. */
  private _holding = false;
  private _pulls = new QuickPull({
    canPull: (from) =>
      !!this._quickConfig &&
      !this._editing &&
      (from === 'edge' || !(this._quick || this._detail || this._popover || this._assist)),
    track: () => this._track,
    panelHeight: () => this._panelHeight,
    show: (offset) => {
      this._pull = offset;
      this._quick = true;
    },
    hide: () => {
      this._quick = false;
      this._pull = 0;
    },
    ask: () => this._assistEnabled && this._openAssist(),
    pulledPage: () => (this._swallowClick = true),
  });
  protected readonly _layers = new LayerGuard(this, () => this.renderRoot?.querySelector('.frame') ?? null);
  /** Times page swipes, to go flat on a tablet whose glass can't keep up with them. */
  private _swipes = new SwipeTimer(() => (this._slow = true));
  /** The config as the dashboard has it; edits are saved against this. */
  private _base?: LuxFrameConfig;
  private _toastTimer?: number;
  private _idleTimer?: number;
  private _scrollFrame?: number;
  /** The pages in view while they slide: the first and last of them. */
  private _sliding?: [number, number];
  private _measureTimer?: number;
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
    checkConfig(config);
    this._base = config;
    const local = loadLocal(config);
    this._local = !!local;
    const first = !this._config;
    this._config = withoutEmptyTiles(local ?? config);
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
    this.addEventListener('hass-more-info', this._onMoreInfo);
    this.addEventListener('luxframe-goto', this._onGoto);
    this.addEventListener('luxframe-confirm', this._onConfirm);
    this.addEventListener('luxframe-toast', this._onToast);
    this.addEventListener('luxframe-assist', this._onAssist);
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
    this.removeEventListener('hass-more-info', this._onMoreInfo);
    this.removeEventListener('luxframe-goto', this._onGoto);
    this.removeEventListener('luxframe-confirm', this._onConfirm);
    this.removeEventListener('luxframe-toast', this._onToast);
    this.removeEventListener('luxframe-assist', this._onAssist);
    this._answer(false);
    this.removeEventListener('luxframe-badge-edit', this._onBadgeEdit);
    this.removeEventListener('luxframe-badge-add', this._onBadgeAdd);
    window.removeEventListener('resize', this._onWindowResize);
    window.clearTimeout(this._toastTimer);
    this._unsubs.forEach((off) => off());
    this._unsubs = [];
    this._resize?.disconnect();
    window.clearTimeout(this._idleTimer);
    window.clearTimeout(this._updateTimer);
    window.clearTimeout(this._measureTimer);
    this._measureTimer = undefined;
    this._pageHold.cancel();
    this._swipes.stop();
    this._holdScreen(false);
    restVideo(this, false);
  }

  protected firstUpdated(): void {
    this._measureTop();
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

  /**
   * The header can come or go (Kiosk Satellite's kiosk mode) without the card
   * changing size, so where it starts is checked as Home Assistant updates;
   * now and then, since asking right after a redraw makes the browser lay the
   * whole page out on the spot.
   */
  private _measureSoon(): void {
    this._measureTimer ??= window.setTimeout(() => {
      this._measureTimer = undefined;
      this._measureTop();
    }, MEASURE_MS);
  }

  protected willUpdate(changed: PropertyValues): void {
    speakFor(this, this.hass, this._shown?.language);
    if (changed.has('_config')) this._pin.configure(this._config);
    if (changed.has('hass') || changed.has('_config')) this._calls.watch(this.hass, this._config?.alerts);
  }

  /** The camera to show now: the newest called for. */
  private get _camera(): Call | undefined {
    if (this._editing) return undefined;
    return this._calls.up.find(({ camera }) => camera && this.hass?.states[camera]);
  }

  private _holdScreen(on: boolean): void {
    if (on === this._holding) return;
    this._holding = on;
    holdScreen(on);
  }

  protected updated(changed: PropertyValues): void {
    // One that waits to be closed wakes the tablet, but mustn't keep it up all night.
    const camera = this._camera;
    this._holdScreen(!!camera?.wake && camera.until !== Infinity);
    // The pages' cameras stop for one opened over them, and while tiles are moved.
    restVideo(this, this._editing || !!this._detail || !!camera);
    if (changed.has('hass') || changed.has('_hideHeader')) this._measureSoon();
    // What screen readers say it in, and where long words break.
    if (this.lang !== speaking()) this.lang = speaking();
    this.toggleAttribute('dark', this._isDark);
    this.toggleAttribute('ha-theme', cardTheme(this._shown) === 'ha');
    this.toggleAttribute('nothing-theme', cardTheme(this._shown) === 'nothing');
    useCardTheme(cardTheme(this._shown));
    if (hasPageBar(this._shown)) this.setAttribute('page-bar', this._shown!.navigation!);
    else this.removeAttribute('page-bar');
    this.toggleAttribute('no-nav', this._shown?.navigation === 'none');
    const style = this._shown?.style ?? 'auto';
    this.toggleAttribute('flat', style === 'flat' || (style === 'auto' && this._slow));
    if (this._shown !== this._applied) {
      this._applied = this._shown;
      this.goTo(Math.min(this._index, this._pages.length - 1), false);
      this._applyTint();
    } else if (this._wallpaper !== this._tinted || this._artwork !== this._tintedArt) {
      // Another page's wallpaper, one from Home Assistant's media now it has
      // an address, or another song's artwork.
      this._applyTint();
    }
    if (changed.has('_index')) this._showStop();
  }

  /** The config last drawn, to tell when it changes. */
  private _applied?: LuxFrameConfig;

  /** The wallpaper behind the page showing: its own, else the frame's, each as the house has it now. */
  private get _wallpaper(): string | undefined {
    const page = this._pages[this._index];
    const config = this._shown;
    return (
      wallpaper(this.hass, page && pickBackground(this.hass, page.background, page.backgrounds), this) ??
      wallpaper(this.hass, config && pickBackground(this.hass, config.background, config.backgrounds), this)
    );
  }

  /**
   * Whether a page with no wallpaper is white, and what's on it dark: Nothing's
   * in its light look, unless the Home Assistant theme has a background for it.
   */
  private get _white(): boolean {
    if (cardTheme(this._shown) !== 'nothing' || this._isDark) return false;
    return !getComputedStyle(this).getPropertyValue('--luxframe-backdrop').trim();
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
    return (this._editing && this._editor.draft) || this._config;
  }

  /** Pages in the frame, with their index in `config.pages`. Hidden ones are left out. */
  private get _visible(): Array<{ page: PageConfig; i: number }> {
    const all = (this._shown?.pages ?? []).map((page, i) => ({ page, i }));
    const visible = all.filter(({ page }) => !page.hidden);
    return visible.length ? visible : all;
  }

  get showing(): { page: PageConfig; i: number } | undefined {
    return this._visible[this._index];
  }

  /** Whether any of page `n` of the visible ones can be seen. */
  private _inView(n: number): boolean {
    return n === this._index || (!!this._sliding && n >= this._sliding[0] && n <= this._sliding[1]);
  }

  private get _pages(): PageConfig[] {
    return this._visible.map(({ page }) => page);
  }

  private get _isDark(): boolean {
    const mode = appearance(this._shown);
    if (mode !== 'auto') return mode === 'dark';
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
    this._answer(false);
    this._pin.shutNow();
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

  /** A tile asking for a page: the first visible one of that type or title, or the one its action names. */
  private _onGoto = (e: Event): void => {
    if (this._editing) return;
    const { type, title, page: named } = (e as CustomEvent<GotoTarget>).detail;
    const index =
      named !== undefined
        ? findPage(this._visible, named)
        : this._visible.findIndex(
            ({ page }) =>
              (!type || page.type === type) &&
              (!title || ('title' in page && page.title?.toLowerCase() === title.toLowerCase())),
          );
    if (index < 0) return;
    e.preventDefault();
    this._quick = false;
    this.goTo(index);
  };

  /** A tile's action asks before it goes ahead. */
  private _onConfirm = (e: Event): void => {
    e.preventDefault(); // claimed: it waits for the answer
    e.stopPropagation();
    const { detail } = e as CustomEvent<Question>;
    if (this._editing) return detail.answer(false);
    this._answer(false);
    this._question = detail;
  };

  private _answer(yes: boolean): void {
    const question = this._question;
    this._question = undefined;
    question?.answer(yes);
  }

  private _onToast = (e: Event): void => this._showToast((e as CustomEvent<string>).detail);

  private _onAssist = (): void => {
    if (this._assistEnabled) this._openAssist();
    else this._showToast(t('Asking Home Assistant is turned off on this dashboard'));
  };

  private _onMore(e: CustomEvent<{ entityId: string }>): void {
    this._detail = undefined;
    this._popover = undefined;
    openMoreInfo(this, e.detail.entityId);
  }

  /** Home Assistant's own dialog works a device too, so it waits for the PIN as well. */
  private _onMoreInfo = (e: Event): void => {
    const { detail } = e as CustomEvent<{ entityId?: string | null }>;
    const asked = this.hass && detail?.entityId ? permit(this.hass, '', { entity_id: detail.entityId }) : undefined;
    if (!asked) return;
    e.stopImmediatePropagation();
    void asked.then((given) => {
      if (given) this.dispatchEvent(new CustomEvent('hass-more-info', { detail, bubbles: true, composed: true }));
    });
  };

  private _onKey = (e: KeyboardEvent): void => {
    if (this._pin.asking || this._question) return;
    if (this._detail || this._popover || this._editor.sheet || this._quick || this._assist || this._camera) return;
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

  private _pageTouch = {
    passive: true,
    handleEvent: (e: TouchEvent): void => this._pulls.pageTouch(e, () => this._pathTo(e)),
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

  private _pageHold = new Hold(() => {
    this._swallowClick = true;
    this._startEditing();
  });
  /** The release after a hold that started editing isn't also a tap. */
  private _swallowClick = false;

  private _pageDown = (e: PointerEvent): void => {
    this._swallowClick = false;
    if (this._editing || e.button !== 0 || !this._config) return;
    // Touch pulls come as touch events; see _pageTouch.
    if (e.pointerType !== 'touch') this._pulls.pageDown(e, this._pathTo(e));
    const own = e
      .composedPath()
      .some((el) => el instanceof Element && (el.localName === 'luxframe-grid' || el.matches(HOLDS_OWN)));
    if (!own) this._pageHold.down(e);
  };

  private _pageMove = (e: PointerEvent): void => {
    this._pageHold.move(e);
    if (e.pointerType !== 'touch') this._pulls.pageMove(e);
  };

  private _pageUp = (e: PointerEvent): void => {
    this._pageHold.cancel();
    if (e.pointerType !== 'touch') this._pulls.pageUp(e);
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

  private _onBadgeEdit = (e: Event): void => {
    const { scope, index } = (e as CustomEvent<{ scope: 'page' | 'frame'; index: number }>).detail;
    this._editor.editBadge(scope, index);
  };

  private _onBadgeAdd = (): void => this._editor.pickBadge();

  // ---- Editing on the tablet ------------------------------------------------

  private _startEditing = (): void => {
    if (this._editing || !this._config) return;
    if (editingLocked(this._config)) {
      this._showToast(t('Editing is locked on this dashboard'));
      return;
    }
    if (!this._pin.length) this._edit();
    else void this._pin.ask().then((given) => given && this._edit());
  };

  private _edit(): void {
    if (this._editing || !this._config) return;
    this._detail = undefined;
    this._popover = undefined;
    this._answer(false);
    this._holdPage();
    this._editor.draft = structuredClone(this._config);
    this._editor.screen = deviceScreen();
    this._editing = true;
    this._editor.ready();
    this._resetIdle();
  }

  cancelEditing(): void {
    this._holdPage();
    this._editor.sheet = undefined;
    this._editing = false;
    this._editor.draft = undefined;
    this._resetIdle();
  }

  async finishEditing(): Promise<void> {
    const { draft } = this._editor;
    if (!draft || !this._base || this._editor.saving) return;
    this._editor.sheet = undefined;
    if (stableJson(draft) === stableJson(this._config)) return this.cancelEditing();

    this._editor.saving = true;
    resumeAt = { page: this._visible[this._index]?.i ?? 0, until: Date.now() + RESUME_MS };
    const result = await save(this.hass, this._base, draft);
    this._editor.saving = false;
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
    this.cancelEditing();
    this._showToast(describe(result));
  }

  /** Turns to a page, by its place in the config, once it's drawn. */
  async showPage(index: number): Promise<void> {
    await this.updateComplete;
    const at = this._visible.findIndex(({ i }) => i === index);
    if (at >= 0) this.goTo(at);
  }

  get local(): boolean {
    return this._local;
  }

  useDashboardLayout(): void {
    if (!this._base) return;
    clearLocal(this._base);
    this._local = false;
    this._config = withoutEmptyTiles(this._base);
    this._editor.draft = structuredClone(this._config);
    this._showToast(t('This tablet now uses the dashboard’s layout'));
  }

  // ---- A newer LuxFrame installed --------------------------------------------

  private async _checkUpdate(): Promise<void> {
    const version = await newerInstalled(this.hass);
    if (version === undefined || version === this._updateDismissed) return;
    this._update = version;
  }

  private _renderUpdate() {
    if (this._update === undefined || this._editing) return nothing;
    const what = this._update ? t('LuxFrame {update} is installed.', { update: this._update }) : t('A newer LuxFrame is installed.');
    return html`<div class="toast update" role="status">
      <span>${what}</span>
      <button class="update-btn primary" @click=${() => location.reload()}>${t('Reload')}</button>
      <button class="update-btn" aria-label=${t('Not now')} @click=${() => {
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

  /**
   * Notes which pages are in view at a scroll position, in pages: two of them
   * part of the way through a swipe. Each is brought up to date as it comes in.
   */
  private _slide(position: number): void {
    const first = Math.floor(position + 0.005);
    const last = Math.ceil(position - 0.005);
    const moving = first !== last;
    if (moving && !this._slow && (this._shown?.style ?? 'auto') === 'auto') this._swipes.start();
    else if (!moving) this._swipes.stop();
    if (moving === !!this._sliding && first === this._sliding?.[0]) return;
    this._sliding = moving ? [first, last] : undefined;
    this.requestUpdate();
  }

  private _onScroll(): void {
    if (this._scrollFrame) return;
    this._scrollFrame = requestAnimationFrame(() => {
      this._scrollFrame = undefined;
      const track = this._track;
      if (!track.clientWidth) return;
      const position = track.scrollLeft / track.clientWidth;
      this._slide(position);
      if (this._keepHeld()) return;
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
    this._slide(this._index);
    if (this._keepHeld()) return;
    const track = this._track;
    if (track.clientWidth) this._index = Math.round(track.scrollLeft / track.clientWidth);
  }

  /** Page `n` of the visible ones, with the `hass` it's due; nothing until it's first drawn. */
  private _renderPage(page: PageConfig, i: number, n: number) {
    // The xBloom page logs each brew as it's reported, looked at or not.
    const away = this._inView(n) || page.type === 'xbloom' ? 0 : Math.abs(n - this._index);
    const due = this._feed.give(i, this.hass, away);
    if (!due) return nothing;
    const { hass } = due;
    const editing = this._editing;
    const badges = badgeItems(page, this._shown!);
    switch (page.type) {
      case 'home':
        return html`<luxframe-home-page .hass=${hass} .config=${page} .badges=${badges}
          ?editing=${editing}></luxframe-home-page>`;
      case 'clock':
        return html`<luxframe-clock .hass=${hass} .config=${page}></luxframe-clock>`;
      case 'room':
        return html`<luxframe-room .hass=${hass} .config=${page} .badges=${badges}
          ?editing=${editing}></luxframe-room>`;
      case 'scenes':
        return html`<luxframe-scenes .hass=${hass} .config=${page} .badges=${badges}
          ?editing=${editing}></luxframe-scenes>`;
      case 'weather':
        return html`<luxframe-weather-page .hass=${hass} .config=${page}></luxframe-weather-page>`;
      case 'calendar':
        return html`<luxframe-calendar-page .hass=${hass} .config=${page} .badges=${badges}
          ?editing=${editing}></luxframe-calendar-page>`;
      case 'cameras':
        return html`<luxframe-cameras-page .hass=${hass} .config=${page} .badges=${badges}
          ?editing=${editing}></luxframe-cameras-page>`;
      case 'photos':
        return html`<luxframe-photos-page .hass=${hass} .config=${page}></luxframe-photos-page>`;
      case 'night':
        return html`<luxframe-night-page .hass=${hass} .config=${page}></luxframe-night-page>`;
      case 'xbloom':
        return html`<luxframe-xbloom-page .hass=${hass} .config=${page} ?editing=${editing}
          @luxframe-xbloom-change=${(e: CustomEvent<Partial<XBloomPageConfig>>) => this._editor.patchPage(i, e.detail)}
        ></luxframe-xbloom-page>`;
      case 'santa':
        return html`<luxframe-santa page .hass=${hass} .config=${page}></luxframe-santa>`;
      case 'grid':
        return html`<luxframe-grid
          .hass=${hass}
          .config=${page}
          .badges=${badges}
          ?editing=${editing}
          .screen=${editing ? this._editor.screen : undefined}
          @luxframe-tiles-change=${(e: CustomEvent) => this._editor.setTiles(i, e.detail.tiles)}
          @luxframe-tile-edit=${(e: CustomEvent) =>
            (this._editor.sheet = { kind: 'tile', page: i, index: e.detail.index })}
          @luxframe-add-tile=${() => (this._editor.sheet = { kind: 'add', page: i })}
        ></luxframe-grid>`;
    }
  }

  /** What the banner tells about: alerts that are on, and presses with no camera to show. */
  private _banners(config: LuxFrameConfig, showing: Call | undefined): ActiveAlert[] {
    const presses = this._calls.up.filter(({ entity, camera }) => isMoment(entity) && !(camera && this.hass?.states[camera]));
    return [...presses, ...activeAlerts(this.hass, config.alerts)].filter(
      ({ key, entity }) => !this._dismissed.has(key) && entity !== showing?.entity,
    );
  }

  /** An alert's camera, where Home Assistant still has it, else what the alert is about. */
  private _openAlert({ entity, camera }: ActiveAlert): void {
    this._detail = { entityId: camera && this.hass?.states[camera] ? camera : entity };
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
    this._feed.begin();
    const scale = frameScale(config.scale);
    const camera = this._camera;
    const alerts = this._editing ? [] : this._banners(config, camera);
    const wallOf = ({ background, backgrounds }: Pick<PageConfig, 'background' | 'backgrounds'>) =>
      wallpaper(this.hass, pickBackground(this.hass, background, backgrounds), this);
    const backdrop = wallOf(config);
    // Every wallpaper that may come, loaded ahead.
    preloadBackgrounds(this.hass, config.backgrounds, this);
    for (const { page } of visible) preloadBackgrounds(this.hass, page.backgrounds, this);
    // What's playing with no artwork shows this, everywhere a player is drawn.
    const mediaImage = pictureUrl(this.hass, config.media_image, this);
    const white = !backdrop && this._white;
    // The glass over a page is blurred again for each frame of anything that moves under it.
    const covered = !!this._detail || !!this._editor.sheet;
    const isPaper = (page?: PageConfig) => white && !(page && (PICTURED.has(page.type) || wallOf(page)));
    const style = [
      // Zoomed, the frame is laid out smaller or larger and then fills the same space.
      scale === 1 ? `height: ${height}` : `zoom: ${scale}; height: calc((${height}) / ${scale})`,
      config.accent ? `--lf-accent: ${config.accent}` : '',
      backdrop ? `--lf-backdrop: ${backdrop}` : '',
      mediaImage ? `--lf-media-image: ${cssUrl(mediaImage)}` : '',
      config.tile_style && config.tile_style !== 'center' ? `--lf-tile-style: ${config.tile_style}` : '',
      config.corner_radius !== undefined ? cornerStyle(config.corner_radius) : '',
      config.live_dimming === false ? '--lf-live-dimming: off' : '',
    ]
      .filter(Boolean)
      .join('; ');

    return html`
      <div class=${isPaper(visible[this._index]?.page) ? 'frame paper' : 'frame'} style=${style} tabindex="0">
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
          @contextmenu=${(e: Event) => this._pageHold.waiting && e.preventDefault()}
        >
          ${visible.map(
            ({ page, i }, n) => html`
              <section
                class=${isPaper(page) ? 'page paper' : 'page'}
                aria-label=${t('Page {n} of {count}', { n: n + 1, count: visible.length })}
                style=${pageStyle(page, config, wallOf(page), !covered && this._inView(n))}
                @luxframe-item-edit=${(e: CustomEvent<ItemDetail>) => this._editor.onItem(i, e)}
                @luxframe-item-add=${(e: CustomEvent<ItemDetail>) => this._editor.onItem(i, e)}
                @luxframe-item-remove=${(e: CustomEvent<ItemDetail>) => this._editor.onItem(i, e)}
              >
                ${keyed(speaking(), this._renderPage(page, i, n))}
              </section>
            `,
          )}
        </div>
        ${visible.length > 1 && hasPageBar(config)
          ? html`<nav class=${config.navigation === 'icons' ? 'page-bar icons' : 'page-bar'} aria-label=${t('Pages')}>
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
          : visible.length > 1 && config.navigation !== 'none'
          ? html`
              <nav class="dots">
                ${visible.map(
                  (_, n) => html`
                    <button
                      class=${n === this._index ? 'dot on' : 'dot'}
                      aria-label=${t('Go to page {n}', { n: n + 1 })}
                      aria-current=${n === this._index ? 'page' : 'false'}
                      @click=${() => this.goTo(n)}
                    ></button>
                  `,
                )}
              </nav>
            `
          : nothing}
        ${keyed(speaking(), this._renderOver(config, alerts, camera))}
        <div class="veil" style="opacity: ${veilOpacity(this._brightness)}"></div>
      </div>
    `;
  }

  /** Everything over the pages: details, the quick panel, alerts, the editor, questions. */
  private _renderOver(config: LuxFrameConfig, alerts: ActiveAlert[], camera: Call | undefined) {
    return html`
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
            aria-label=${t('Quick controls. Pull down, or hold to ask Home Assistant.')}
            @pointerdown=${this._pulls.edgeDown}
            @pointermove=${this._pulls.edgeMove}
            @pointerup=${this._pulls.edgeUp}
            @pointercancel=${this._pulls.edgeUp}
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
        ? html`<luxframe-sheet heading=${t('Ask Home Assistant')} wide @close=${() => (this._assist = false)}>
            <luxframe-assist
              .hass=${this.hass}
              .agentId=${typeof this._shown?.assist === 'object' ? this._shown.assist.agent_id : undefined}
            ></luxframe-assist>
          </luxframe-sheet>`
        : nothing}
      ${alerts.length
        ? html`<div class="alert" role="alert">
            <button class="alert-open" @click=${() => this._openAlert(alerts[0])}>
              ${icon('shield-alert', 22)}
              <span class="alert-text">${alerts[0].text}</span>
              ${alerts.length > 1 ? html`<span class="alert-more">+${tn('{n} more', '{n} more', alerts.length - 1)}</span>` : nothing}
            </button>
            <button class="alert-close" aria-label=${t('Dismiss')}
              @click=${() => {
                this._dismissed = new Set([...this._dismissed, ...alerts.map((a) => a.key)]);
                for (const { key } of alerts) this._calls.dismiss(key);
              }}>✕</button>
          </div>`
        : nothing}
      ${camera
        ? html`<luxframe-camera-popup
            .hass=${this.hass}
            .call=${camera}
            @close=${() => this._calls.dismiss(camera.key)}
            @open=${() => {
              this._calls.dismiss(camera.key);
              this._popover = undefined;
              this._quick = false;
              this._assist = false;
              this._detail = { entityId: camera.camera };
            }}
          ></luxframe-camera-popup>`
        : nothing}
      ${this._editing ? this._editor.renderBar() : nothing} ${this._editor.renderSheet()}
      ${this._question
        ? html`<luxframe-sheet heading=${t('Are you sure?')} @close=${() => this._answer(false)}>
            <p class="question">${this._question.text}</p>
            <div class="answers">
              <button class="pill glass" @click=${() => this._answer(false)}>${t('Cancel')}</button>
              <button class="pill on" @click=${() => this._answer(true)}>${t('Yes')}</button>
            </div>
          </luxframe-sheet>`
        : nothing}
      ${this._pin.asking
        ? html`<luxframe-keypad
            .lock=${this._pin}
            note=${this._pin.asking.entity ? t('For {name}', { name: resolve(this.hass, this._pin.asking.entity).name }) : t('To edit this dashboard')}
            @close=${() => this._pin.cancel()}
          ></luxframe-keypad>`
        : nothing}
      ${this._toast ? html`<div class="toast" role="status">${this._toast}</div>` : this._renderUpdate()}
    `;
  }

  static styles = [tokens, controls, frameStyles, paper];
}

define('luxframe-card', LuxFrameCard);
