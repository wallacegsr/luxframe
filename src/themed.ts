import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { CardThemeWatch } from './card-theme';
import type { CardTheme } from './types';
import { zoomOf } from './zoom';

/** Where tiles keep LuxFrame's glass, whatever the theme. */
const POPUPS = new Set(['luxframe-detail', 'luxframe-popover', 'luxframe-quick-panel']);

function inPopup(host: Element): boolean {
  for (let at: Node | null = host; at; at = at.parentNode ?? (at as ShadowRoot).host ?? null) {
    if (POPUPS.has((at as Element).localName)) return true;
  }
  return false;
}

/** A tile that a theme draws in a way of its own, and how large it is, which that goes by. */
export class ThemedCard implements ReactiveController {
  /** How large the card is, in pixels, and how many of the screen's own there are to each, once that's known. */
  box?: [width: number, height: number, dense: number];

  private _watch: CardThemeWatch;
  private _sizer?: ResizeObserver;
  private _popup = false;

  constructor(
    protected readonly _host: ReactiveControllerHost & HTMLElement,
    private readonly _theme: CardTheme,
    /** Measured in every theme, not just this one. */
    private readonly _always = false,
  ) {
    this._watch = new CardThemeWatch(_host);
    _host.addController(this);
  }

  /** Whether to draw the tile this way. */
  get on(): boolean {
    return this._watch.theme === this._theme && !this._popup;
  }

  hostConnected(): void {
    this._popup = inPopup(this._host);
  }

  hostUpdate(): void {
    if (this._sizer || !(this.on || this._always) || !this._host.isConnected || typeof ResizeObserver === 'undefined') return;
    this._sizer = new ResizeObserver(([entry]) => this._measure(entry));
    try {
      // To the screen's own pixels, for edges as sharp as it can draw them.
      this._sizer.observe(this._host, { box: 'device-pixel-content-box' });
    } catch {
      this._sizer.observe(this._host);
    }
  }

  hostDisconnected(): void {
    this._sizer?.disconnect();
    this._sizer = undefined;
  }

  private _measure(entry: ResizeObserverEntry): void {
    const dense = window.devicePixelRatio * zoomOf(this._host) || 1;
    const { width, height } = entry.contentRect;
    const exact = entry.devicePixelContentBoxSize?.[0];
    // What the browser says it covers, unless it can't, or counts something else; then to the nearest.
    const whole = (size: number, pixels = 0) => (Math.abs(pixels - size * dense) < 1 ? pixels : Math.round(size * dense)) / dense;
    const box: [number, number, number] = [whole(width, exact?.inlineSize), whole(height, exact?.blockSize), dense];
    if (!box[0] || !box[1] || box.every((n, i) => n === this.box?.[i])) return;
    this.box = box;
    this._host.requestUpdate();
  }
}
