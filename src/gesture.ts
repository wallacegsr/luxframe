// Presses, in one place: tiles, badges, pages and the top edge all wait for a
// hold the same way.

/** Holding this long starts editing, or opens what's held. */
export const HOLD_MS = 1000;
/** A tile with something of its own to do when it's held does it after this long, as Home Assistant's cards do. */
export const ACT_MS = 500;
/** How long after a tap a second one still makes it a double tap. */
export const DOUBLE_MS = 250;
/** A press that moves further than this is a swipe or a drag, not a tap or a hold. */
export const MOVE_TOLERANCE = 10;

/** What a finger rests on or drags for itself, so holding it isn't holding the tile it's on. */
export const HELD = 'input, select, textarea, [role="slider"]';

/** Whether a move from `from` has gone too far to still be a tap or a hold. */
export const strayed = (from: { x: number; y: number }, e: { clientX: number; clientY: number }): boolean =>
  Math.hypot(e.clientX - from.x, e.clientY - from.y) > MOVE_TOLERANCE;

/** The holds being waited for: a tile's, and the page's under it. */
const waiting = new Set<Hold>();

const dropClick = (e: MouseEvent): void => {
  keepClicks();
  // One with no press behind it came from the keyboard.
  if (e.detail === 0) return;
  e.preventDefault();
  e.stopImmediatePropagation();
};

const keepClicks = (): void => {
  window.removeEventListener('click', dropClick, true);
  window.removeEventListener('pointerdown', keepClicks, true);
};

/**
 * A tile's own hold has acted, which is all that comes of the press: nothing
 * else waiting on it does anything, and the finger lifting is no tap, on that
 * tile or on whatever has slid under the finger since.
 */
export function endPress(): void {
  for (const hold of waiting) hold.cancel();
  window.addEventListener('click', dropClick, true);
  // Lifted with no click made of it, the next press is one like any other.
  window.addEventListener('pointerdown', keepClicks, true);
}

/**
 * Waits for one finger to hold still. Moving away, lifting it, or a second
 * finger ends the wait, so two fingers resting on the glass are never a hold.
 */
export class Hold {
  private _at?: { x: number; y: number; id: number };
  private _timer?: number;

  constructor(
    private readonly _held: () => void,
    private readonly _ms = HOLD_MS,
  ) {}

  /** A finger is down and may still turn into a hold. */
  get waiting(): boolean {
    return this._timer !== undefined;
  }

  /** Starts waiting. False when it's a second finger, which ends the wait instead. */
  down(e: PointerEvent, ms = this._ms): boolean {
    const second = this._at !== undefined && this._at.id !== e.pointerId;
    this.cancel();
    if (second) return false;
    this._at = { x: e.clientX, y: e.clientY, id: e.pointerId };
    this._timer = window.setTimeout(() => {
      this.cancel();
      this._held();
    }, ms);
    waiting.add(this);
    return true;
  }

  /** Ends the wait once the finger moves away. */
  move(e: PointerEvent): void {
    if (this._at && this._at.id === e.pointerId && strayed(this._at, e)) this.cancel();
  }

  /** The finger is up, or gone, or something else took the press. */
  cancel(): void {
    window.clearTimeout(this._timer);
    this._timer = undefined;
    this._at = undefined;
    waiting.delete(this);
  }
}

/** How far a mouse goes before it's dragging, rather than clicking what's under it. */
const DRAG_PX = 4;

/**
 * Scrolls a row sideways as a mouse drags it. A finger or a trackpad does that
 * by itself; with only a mouse there'd be no getting to the end of it. What's
 * in the row can still be clicked: only once it's dragged is the click lost.
 */
export function dragAlong(e: PointerEvent): void {
  const row = e.currentTarget as HTMLElement;
  if (e.pointerType !== 'mouse' || e.button !== 0 || row.scrollWidth <= row.clientWidth) return;
  const from = row.scrollLeft + e.clientX;
  let dragging = false;
  const move = (to: PointerEvent) => {
    // Let go of somewhere else, before it was this row's to hear about.
    if (!dragging && !to.buttons) return end();
    if (!dragging && Math.abs(to.clientX - e.clientX) < DRAG_PX) return;
    if (!dragging) row.setPointerCapture(e.pointerId);
    dragging = true;
    row.scrollLeft = from - to.clientX;
  };
  const end = () => {
    row.removeEventListener('pointermove', move);
    row.removeEventListener('pointerup', end);
    row.removeEventListener('pointercancel', end);
  };
  row.addEventListener('pointermove', move);
  row.addEventListener('pointerup', end);
  row.addEventListener('pointercancel', end);
}

/** Tells two quick taps from one, which has to wait a moment to be sure there isn't a second. */
export class Taps {
  private _timer?: number;
  private _once?: () => void;

  /** One tap, or the second of two. With nothing for two to do, there's no waiting. */
  tap(once: () => void, twice?: () => void): void {
    const second = this._once !== undefined;
    this.cancel();
    if (!twice) return once();
    if (second) return twice();
    this._once = once;
    this._wait();
  }

  /** A finger is down again: it's given as long to lift as it had to come back. */
  press(): void {
    if (this._once) this._wait();
  }

  cancel(): void {
    window.clearTimeout(this._timer);
    this._once = undefined;
  }

  private _wait(): void {
    window.clearTimeout(this._timer);
    this._timer = window.setTimeout(() => {
      const once = this._once;
      this._once = undefined;
      once?.();
    }, DOUBLE_MS);
  }
}
