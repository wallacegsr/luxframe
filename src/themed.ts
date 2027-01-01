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

/** The size a card has to lay itself out in: in pixels of its own, `zoom` times as large as the page's. */
export interface Room {
  w: number;
  h: number;
  /** The screen's own pixels to each. */
  dense: number;
  zoom: number;
}

/** Smaller than this, nothing could be read or tapped; larger, and it's only larger. */
const SMALLEST = 0.5;
const LARGEST = 1.3;

/**
 * Room for what needs at least so much of it, `scale` times its size: where a
 * card is smaller than that, everything on it is, rather than left out. With
 * a good deal of room to spare, as on a large screen, it's all somewhat larger.
 */
export function roomFor(box: ThemedCard['box'], scale: number, least: (w: number, h: number) => [width: number, height: number]): Room {
  const [w, h, dense = 1] = box ?? [384, 312, 1];
  const [wide, high] = least(w, h);
  const fits = Math.min(w / wide, h / high);
  const grown = Math.min(LARGEST, Math.max(1, Math.floor((fits / 1.2) * 20) / 20));
  const zoom = Math.round(Math.max(SMALLEST, Math.min(scale * grown, fits)) * 1000) / 1000;
  return { w: w / zoom, h: h / zoom, dense: dense * zoom, zoom };
}

/** Type as large as each of these can be across this many pixels, and no larger than `most`. */
export const typeFor = (words: string[], room: number, most: number): number =>
  Math.round(Math.min(most, Math.max(12, room / (Math.max(1, ...words.map((word) => word.length)) * 0.57))) * 2) / 2;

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
