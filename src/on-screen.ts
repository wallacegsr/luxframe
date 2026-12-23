import type { ReactiveController, ReactiveControllerHost } from 'lit';

/** How much of it has to show. A page beside the one showing touches the edge without any of it showing. */
const SOME = 0.01;

/**
 * Whether an element can be seen: its page is showing, or sliding in, and it
 * isn't scrolled away. For work that's only worth doing while someone could
 * be looking: fetching a camera's still, turning a tape, changing photos.
 * Until the browser says otherwise, it can be.
 */
export class OnScreen implements ReactiveController {
  shown = true;
  private _watch?: IntersectionObserver;

  constructor(
    private readonly _host: ReactiveControllerHost & Element,
    /** Told each time it comes on screen or leaves it. */
    private readonly _changed?: (shown: boolean) => void,
  ) {
    _host.addController(this);
  }

  hostConnected(): void {
    if (typeof IntersectionObserver === 'undefined') return;
    this._watch = new IntersectionObserver(
      (entries) => {
        const shown = entries[entries.length - 1].intersectionRatio >= SOME;
        if (shown === this.shown) return;
        this.shown = shown;
        this._changed?.(shown);
      },
      { threshold: [0, SOME] },
    );
    this._watch.observe(this._host);
  }

  hostDisconnected(): void {
    this._watch?.disconnect();
    this._watch = undefined;
    this.shown = true;
  }
}
