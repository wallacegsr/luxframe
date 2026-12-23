/** The part of the frame an event happened in: the pages, a popover, a detail view, a sheet. */
function layerOf(e: Event, frame: Element | null): EventTarget | undefined {
  const path = e.composedPath();
  const at = frame ? path.indexOf(frame) : -1;
  return at > 0 ? path[at - 1] : undefined;
}

/**
 * Keeps a tap to the layer it began on. A tile opens its popover or details
 * as the finger lifts, and the browser then sends the tap's click to whatever
 * is under the finger by now: the backdrop, which closed the popover again,
 * or a button in what just opened.
 */
export class LayerGuard {
  private _pressed?: EventTarget;

  constructor(
    host: HTMLElement,
    private readonly _frame: () => Element | null,
  ) {
    host.addEventListener('pointerdown', (e) => (this._pressed = layerOf(e, this._frame())), true);
    host.addEventListener('click', (e) => this._click(e), true);
  }

  private _click(e: MouseEvent): void {
    // A click with no press behind it came from the keyboard.
    if (!this._pressed || e.detail === 0) return;
    const layer = layerOf(e, this._frame());
    if (!layer || layer === this._pressed) return;
    e.preventDefault();
    e.stopPropagation();
  }
}
