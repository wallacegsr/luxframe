import { Hold } from '../gesture';

/** What takes a finger's up-and-down movement for itself, whatever its touch-action says. */
const DRAGS_OWN = 'input, select, textarea, [role="slider"], luxframe-slider';

/** A pull this far opens the quick panel. */
const PULL_OPEN = 40;
/** A move this far down starts the pull. */
const PULL_START = 6;
/** A flick down this fast (px per ms) opens the panel however short it was. */
const PULL_FLICK = 0.35;
/** Fully out of sight, until the panel's height is known. */
const HIDDEN = 2000;

/** What a pull needs of the frame. */
export interface PullFrame {
  /** Whether the panel can be pulled from here now. */
  canPull(from: 'edge' | 'page'): boolean;
  /** The row of pages, which a swipe across scrolls. */
  track(): HTMLElement | null;
  panelHeight(): number;
  /** Shows the panel with `offset` pixels of it still above the top. */
  show(offset: number): void;
  hide(): void;
  /** The top edge was held. */
  ask(): void;
  /** A pull down a page ended: the release isn't also a tap on what it started on. */
  pulledPage(): void;
}

interface Pull {
  from: 'edge' | 'page';
  x: number;
  y: number;
  id: number;
  pulling: boolean;
  height: number;
  dy: number;
  /** The last move, to tell a flick from a slow drag. */
  at: number;
  speed: number;
  /** Where the pages were, to tell a page swipe from a pull. */
  left: number;
  /** What could scroll under the finger; a page pull stops once one does. */
  scrollers: Element[];
  /** Keeps a mouse pull's events coming once the panel is under the pointer. */
  capture?: () => void;
}

/**
 * What a finger moving up and down there would scroll, or undefined when
 * something there takes the movement for itself or has already scrolled.
 */
function scrollersOn(path: Element[]): Element[] | undefined {
  const scrollers: Element[] = [];
  for (const el of path) {
    if (el.matches(DRAGS_OWN)) return undefined;
    const style = getComputedStyle(el);
    const action = style.touchAction;
    if (action === 'none' || (action !== 'auto' && !/pan-y|pan-up|pan-down|manipulation/.test(action))) return undefined;
    if (/auto|scroll/.test(style.overflowY)) {
      if (el.scrollTop > 0) return undefined;
      scrollers.push(el);
    }
  }
  return scrollers;
}

/**
 * Pulling the quick panel down: from the strip along the top edge, which also
 * opens it with a tap and Assist with a hold, or from anywhere on a page
 * that's scrolled to its top. A swipe across still turns the page, and a
 * swipe on something with a drag of its own (a light's brightness, a slider)
 * still belongs to it. Touch comes as touch events, which keep arriving while
 * the browser considers scrolling; the mouse as pointer events.
 */
export class QuickPull {
  private _pull?: Pull;
  private _hold = new Hold(() => {
    if (!this._pull || this._pull.pulling) return;
    this._pull = undefined;
    this._frame.ask();
  });

  constructor(private readonly _frame: PullFrame) {}

  // ---- The top edge ----------------------------------------------------------

  edgeDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Pointer already gone.
    }
    if (this._arm('edge', e.clientX, e.clientY, e.pointerId, e.timeStamp, [])) this._hold.down(e);
  };

  edgeMove = (e: PointerEvent): void => {
    if (this._pull?.from === 'edge') this._move(e.clientX, e.clientY, e.pointerId, e.timeStamp);
  };

  edgeUp = (e: PointerEvent): void => {
    if (this._pull?.from === 'edge') this._end(e.pointerId, e.timeStamp);
  };

  // ---- Down a page -----------------------------------------------------------

  /** A mouse press on a page; `path` is what's under it, up to the track. */
  pageDown(e: PointerEvent, path: Element[]): void {
    if (!this._arm('page', e.clientX, e.clientY, e.pointerId, e.timeStamp, path)) return;
    const track = e.currentTarget as HTMLElement;
    this._pull!.capture = () => {
      try {
        track.setPointerCapture(e.pointerId);
      } catch {
        // Pointer already gone.
      }
    };
  }

  pageMove(e: PointerEvent): void {
    if (this._pull?.from === 'page') this._move(e.clientX, e.clientY, e.pointerId, e.timeStamp);
  }

  pageUp(e: PointerEvent): void {
    if (this._pull?.from === 'page') this._end(e.pointerId, e.timeStamp);
  }

  pageTouch(e: TouchEvent, path: () => Element[]): void {
    if (e.type === 'touchstart') {
      if (e.touches.length !== 1) {
        if (this._pull?.from === 'page') this._pull = undefined;
        return;
      }
      const t = e.touches[0];
      this._arm('page', t.clientX, t.clientY, t.identifier, e.timeStamp, path());
      return;
    }
    const pull = this._pull;
    if (pull?.from !== 'page') return;
    const touch = [...e.changedTouches].find((t) => t.identifier === pull.id);
    if (!touch) return;
    if (e.type === 'touchmove') this._move(touch.clientX, touch.clientY, touch.identifier, e.timeStamp);
    else this._end(touch.identifier, e.timeStamp);
  }

  // ---- The pull itself -------------------------------------------------------

  private _arm(from: Pull['from'], x: number, y: number, id: number, at: number, path: Element[]): boolean {
    if (this._pull?.pulling || !this._frame.canPull(from)) return false;
    const scrollers = scrollersOn(path);
    if (!scrollers) return false;
    const left = this._frame.track()?.scrollLeft ?? 0;
    this._pull = { from, x, y, id, pulling: false, height: 0, dy: 0, at, speed: 0, left, scrollers };
    return true;
  }

  private _move(x: number, y: number, id: number, at: number): void {
    const pull = this._pull;
    if (!pull || id !== pull.id) return;
    const dy = Math.max(0, y - pull.y);
    const elapsed = at - pull.at;
    if (elapsed > 0) pull.speed = (dy - pull.dy) / elapsed;
    pull.at = at;
    pull.dy = dy;
    if (!pull.pulling) {
      // Across, or something there scrolled: that's not a pull.
      if (
        pull.from === 'page' &&
        (Math.abs(x - pull.x) > dy ||
          Math.abs((this._frame.track()?.scrollLeft ?? 0) - pull.left) > 1 ||
          pull.scrollers.some((el) => el.scrollTop > 0))
      ) {
        this._pull = undefined;
        return;
      }
      if (dy < PULL_START) return;
      this._hold.cancel();
      pull.pulling = true;
      pull.capture?.();
      this._frame.show(HIDDEN);
      return;
    }
    pull.height ||= this._frame.panelHeight();
    this._frame.show(Math.max(0, pull.height - pull.dy));
  }

  private _end(id: number, at: number): void {
    const pull = this._pull;
    if (!pull || id !== pull.id) return;
    this._hold.cancel();
    this._pull = undefined;
    if (pull.pulling && pull.from === 'page') this._frame.pulledPage();
    if (!pull.pulling) {
      // A tap on the edge opens it too.
      if (pull.from === 'edge') this._frame.show(0);
    } else if (pull.dy >= PULL_OPEN || (pull.speed >= PULL_FLICK && at - pull.at < 100)) {
      this._frame.show(0);
    } else {
      this._frame.hide();
    }
  }
}
