import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { HomeAssistant } from '../types';

/** How often pages nobody is looking at catch up with Home Assistant. */
const CATCH_UP_MS = 30_000;

/** Runs something once the tablet has a moment to spare; returns how to call it off. */
export function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(() => run(), { timeout: 1000 });
    return () => cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 60);
  return () => window.clearTimeout(id);
}

/**
 * Hands Home Assistant's updates to the pages. It sends one for every change
 * of any state, several a second in a busy house, and a page handed the same
 * `hass` as before has nothing to redraw. So a page on screen gets each one,
 * and the rest keep the one they had: they catch up one at a time in quiet
 * moments, twice a minute, and at once when they start to slide in.
 *
 * The same goes for drawing them to begin with. The page showing is drawn
 * first, then the others, nearest first, as the tablet has time.
 */
export class PageFeed implements ReactiveController {
  /** What each page was last given, by its place in the config. */
  private _given = new Map<number, HomeAssistant | undefined>();
  /** Pages off screen in the last draw, and how far away each one is. */
  private _away = new Map<number, number>();
  /** Off-screen pages due to catch up. */
  private _behind = new Set<number>();
  /** The page whose turn it is in the next draw. */
  private _turn?: number;
  private _cancelIdle?: () => void;
  private _timer?: number;

  constructor(private readonly _host: ReactiveControllerHost) {
    _host.addController(this);
  }

  hostConnected(): void {
    this._timer = window.setInterval(() => {
      if (document.hidden) return;
      this._behind = new Set(this._away.keys());
      this._next();
    }, CATCH_UP_MS);
    this._next();
  }

  hostDisconnected(): void {
    window.clearInterval(this._timer);
    this._cancelIdle?.();
    this._cancelIdle = undefined;
  }

  hostUpdated(): void {
    this._turn = undefined;
    this._next();
  }

  /** Call before giving a draw's pages theirs. */
  begin(): void {
    this._away.clear();
  }

  /**
   * The `hass` to give page `i`, `away` pages from the one showing (0 while
   * any of it shows). Undefined when it isn't time to draw it at all yet.
   */
  give(i: number, hass: HomeAssistant | undefined, away: number): { hass: HomeAssistant | undefined } | undefined {
    if (away > 0) this._away.set(i, away);
    if (away === 0 || this._turn === i) {
      this._given.set(i, hass);
      this._behind.delete(i);
    }
    return this._given.has(i) ? { hass: this._given.get(i) } : undefined;
  }

  /** The nearest page still to be drawn, else the nearest that's behind. */
  private _pick(): number | undefined {
    const near = [...this._away].sort((a, b) => a[1] - b[1]).map(([i]) => i);
    return near.find((i) => !this._given.has(i)) ?? near.find((i) => this._behind.has(i));
  }

  private _next(): void {
    if (this._cancelIdle || this._pick() === undefined) return;
    this._cancelIdle = whenIdle(() => {
      this._cancelIdle = undefined;
      this._turn = this._pick();
      if (this._turn !== undefined) this._host.requestUpdate();
    });
  }
}
