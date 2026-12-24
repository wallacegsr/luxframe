import { noChange } from 'lit';
import { Directive, directive, type ElementPart, type PartInfo, PartType } from 'lit/directive.js';
import { type ActedOn, pulse, runAction } from '../actions';
import { ACT_MS, Hold, Taps, endPress } from '../gesture';
import type { HomeAssistant, TileAction, TileActions } from '../types';

/** What a finger rests on or drags for itself, so holding it isn't holding the tile. */
const HELD = 'input, select, textarea, [role="slider"]';
/** What two quick taps are two taps on. A `data-face` button is the tile's own face, not a control on it. */
const TAPPED = `${HELD}, a, button:not([data-face])`;

/**
 * A tile's own hold and double tap, for the tiles that answer to clicks. It
 * listens ahead of the tile: a click that may be the first of two waits, then
 * goes on as if just made.
 */
class TileGestures {
  private _actions: TileActions = {};
  private _hass?: HomeAssistant;
  private _on: ActedOn = {};
  /** Sending on a click that waited. */
  private _sending = false;
  private _taps = new Taps();
  private _hold = new Hold(() => {
    endPress();
    this._act(this._actions.hold_action);
  });

  constructor(private readonly _el: HTMLElement) {
    const on = <K extends keyof HTMLElementEventMap>(type: K, run: (e: HTMLElementEventMap[K]) => void) =>
      _el.addEventListener(type, run, true);
    on('pointerdown', (e) => this._down(e));
    on('pointermove', (e) => this._hold.move(e));
    on('pointerup', () => this._hold.cancel());
    on('pointercancel', () => this._hold.cancel());
    // Off the tile, not from one part of it to another, which listening ahead would hear too.
    _el.addEventListener('pointerleave', () => this._hold.cancel());
    on('click', (e) => this._click(e));
    // A long press on a picture is the tile's, not the browser's.
    on('contextmenu', (e) => this._actions.hold_action && e.preventDefault());
  }

  set(actions: TileActions, hass: HomeAssistant | undefined, on: ActedOn): void {
    this._actions = actions;
    this._hass = hass;
    this._on = on;
    // Two quick taps are the tile's, not the browser's zoom.
    const touch = actions.double_tap_action ? 'pan-x pan-y' : '';
    if (this._el.style.touchAction !== touch) this._el.style.touchAction = touch;
  }

  private _act(action: TileAction | undefined): void {
    if (!action || !this._el.isConnected) return;
    pulse(this._el);
    void runAction(this._el, this._hass, action, this._on);
  }

  /** Whether an event is on one of the tile's own controls. */
  private _within(e: Event, controls: string): boolean {
    const path = e.composedPath();
    return path.slice(0, path.indexOf(this._el)).some((el) => el instanceof Element && el.matches(controls));
  }

  private _down(e: PointerEvent): void {
    if (e.button !== 0) return;
    this._taps.press();
    if (this._actions.hold_action && !this._within(e, HELD)) this._hold.down(e, ACT_MS);
  }

  private _click(e: MouseEvent): void {
    // With no press behind it, it came from the keyboard, which has no double tap.
    if (this._sending || e.detail === 0) return;
    const twice = this._actions.double_tap_action;
    if (!twice || this._within(e, TAPPED)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const path = e.composedPath();
    const { clientX, clientY, detail } = e;
    this._taps.tap(
      () => {
        // Whatever was tapped, or what it was in if that has been redrawn since.
        const target = path.find((el) => el instanceof Element && el.isConnected);
        if (!target || !this._el.isConnected) return;
        this._sending = true;
        target.dispatchEvent(new MouseEvent('click', { clientX, clientY, detail, bubbles: true, composed: true, cancelable: true }));
        this._sending = false;
      },
      () => this._act(twice),
    );
  }
}

class GesturesDirective extends Directive {
  private _gestures?: TileGestures;

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT) throw new Error('gestures() goes on an element.');
  }

  render(_actions: TileActions | undefined, _hass: HomeAssistant | undefined, _on?: ActedOn): typeof noChange {
    return noChange;
  }

  update(part: ElementPart, [actions, hass, on]: Parameters<this['render']>): typeof noChange {
    const { hold_action, double_tap_action } = actions ?? {};
    // Most tiles have neither, and nothing listens on them.
    if (hold_action || double_tap_action) this._gestures ??= new TileGestures(part.element as HTMLElement);
    this._gestures?.set({ hold_action, double_tap_action }, hass, on ?? {});
    return noChange;
  }
}

/** Gives an element the `hold_action` and `double_tap_action` its config sets, if any. */
export const gestures = directive(GesturesDirective);
