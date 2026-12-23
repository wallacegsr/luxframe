// Presses, in one place: tiles, badges, pages and the top edge all wait for a
// hold the same way.

/** Holding this long starts editing, or opens what's held. */
export const HOLD_MS = 1000;
/** A press that moves further than this is a swipe or a drag, not a tap or a hold. */
export const MOVE_TOLERANCE = 10;

/** Whether a move from `from` has gone too far to still be a tap or a hold. */
export const strayed = (from: { x: number; y: number }, e: { clientX: number; clientY: number }): boolean =>
  Math.hypot(e.clientX - from.x, e.clientY - from.y) > MOVE_TOLERANCE;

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
  down(e: PointerEvent): boolean {
    const second = this._at !== undefined && this._at.id !== e.pointerId;
    this.cancel();
    if (second) return false;
    this._at = { x: e.clientX, y: e.clientY, id: e.pointerId };
    this._timer = window.setTimeout(() => {
      this._timer = undefined;
      this._at = undefined;
      this._held();
    }, this._ms);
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
  }
}
