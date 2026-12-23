import type { ReactiveControllerHost } from 'lit';
import { domainOf, setLevel } from './entity';
import { isShut } from './guard';
import { Pending, near } from './pending';
import type { HassEntity, HomeAssistant } from './types';

/** Between two levels sent while a finger drags: quick enough to look live, slow enough for Zigbee. */
export const LIVE_GAP_MS = 300;

/**
 * Sends a level while it's still being dragged, one at a time: the next goes
 * out only once Home Assistant has answered the last and a moment has passed,
 * and only the newest is sent.
 */
export class LiveLevel {
  private _next?: number;
  private _last?: { value: number; answer: Promise<boolean> };
  private _busy = false;
  /** Counts drags, so an answer to an old one doesn't send for a new one. */
  private _run = 0;

  constructor(
    private readonly _send: (value: number) => Promise<boolean>,
    private readonly _gap = LIVE_GAP_MS,
  ) {}

  /** Whether anything has gone out in this drag. */
  get sent(): boolean {
    return this._last !== undefined;
  }

  move(value: number): void {
    this._next = value;
    void this._pump();
  }

  /**
   * The finger is up or gone: nothing more goes out. When `value` is what
   * went out last, how that went, so it needn't be sent again.
   */
  end(value?: number): Promise<boolean> | undefined {
    const last = this._last;
    this._run++;
    this._next = undefined;
    this._last = undefined;
    this._busy = false;
    return last && last.value === value ? last.answer : undefined;
  }

  private async _pump(): Promise<void> {
    if (this._busy || this._next === undefined) return;
    const value = this._next;
    this._next = undefined;
    if (value === this._last?.value) return;
    const run = this._run;
    this._busy = true;
    const answer = this._send(value);
    this._last = { value, answer };
    await Promise.all([answer, new Promise((done) => window.setTimeout(done, this._gap))]);
    if (run !== this._run) return;
    this._busy = false;
    void this._pump();
  }
}

/** Whether lights dim as they're dragged where `host` is: the frame's `live_dimming`. */
const dimsLive = (host: Element): boolean =>
  getComputedStyle(host).getPropertyValue('--lf-live-dimming').trim() !== 'off';

/**
 * A level being set by dragging: a light's brightness, a shade's position, a
 * fan's speed. What's chosen shows until the device reports it. A light
 * follows the finger; the rest move once it lets go, since a motor sent
 * somewhere new three times a second only stutters.
 */
export class LevelSetter {
  private readonly _pending: Pending<number>;
  private readonly _live = new LiveLevel((value) => setLevel(this._hass(), this._to!, value));
  private _to?: HassEntity;
  private _follows = false;

  constructor(
    private readonly _host: ReactiveControllerHost & Element,
    private readonly _hass: () => HomeAssistant | undefined,
  ) {
    this._pending = new Pending(_host);
  }

  /** A finger is on it. */
  get holding(): boolean {
    return this._pending.holding;
  }

  /** The level to show instead of `reported`, or undefined to show `reported`. */
  get(reported: number | null | undefined): number | undefined {
    return this._pending.get(reported ?? undefined, near(1));
  }

  drag(stateObj: HassEntity, level: number): void {
    if (!this.holding) {
      this._to = stateObj;
      // One the PIN is for waits too: the keypad mustn't come up under a finger.
      this._follows = domainOf(stateObj.entity_id) === 'light' && !isShut(stateObj.entity_id) && dimsLive(this._host);
    }
    this._pending.hold(level);
    // Off waits for the finger to lift: a light dragged through zero on its way up shouldn't go out.
    if (this._follows) this._live.move(Math.max(1, level));
  }

  /** Let go at `level`. */
  drop(stateObj: HassEntity, level: number): void {
    this._pending.release(level, this._live.end(level) ?? setLevel(this._hass(), stateObj, level));
  }

  /** The drag was taken away: what it had already changed goes back to `level`. */
  cancel(stateObj: HassEntity | undefined, level: number): void {
    const moved = this._live.sent;
    this._live.end();
    if (moved && stateObj) this._pending.release(level, setLevel(this._hass(), stateObj, level));
    else this.clear();
  }

  clear(): void {
    this._live.end();
    this._pending.clear();
    this._host.requestUpdate();
  }
}
