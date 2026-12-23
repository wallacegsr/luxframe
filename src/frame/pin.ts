import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { addGuard, type Guard } from '../guard';
import type { LuxFrameConfig } from '../types';

/** A PIN's length. */
export const PIN_MIN = 4;
export const PIN_MAX = 8;
/** Its devices go on working this long after one was last used, so a light can be dimmed without asking at each drag. */
export const OPEN_MS = 60_000;
/** Wrong ones in a row before it makes you wait, and for how long: twice as long each time after. */
export const TRIES = 5;
const WAIT_MS = 30_000;
const LONGEST_WAIT_MS = 300_000;

/** The PIN a config sets, as digits; YAML reads one without quotes as a number. */
export function pinOf(config: LuxFrameConfig | undefined): string | undefined {
  const { pin } = config ?? {};
  return pin === undefined || pin === null || pin === '' ? undefined : String(pin);
}

export const isPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin);

// Kept for the page rather than the frame: Home Assistant builds a new frame
// each time the dashboard is opened, which mustn't be a way to start afresh.
let wrong = 0;
let wait: Span | undefined;

/** A stretch of time from when it was made. */
interface Span {
  from: number;
  ms: number;
}

const span = (ms: number): Span => ({ from: Date.now(), ms });

/** What's left of it. None if the clock has been set back since, as a tablet's is once it's online again. */
function left(time: Span | undefined): number {
  const gone = time ? Date.now() - time.from : -1;
  return time && gone >= 0 ? Math.max(0, time.ms - gone) : 0;
}

/** What's waiting for the PIN: a device, or editing when there's none. */
export interface Asking {
  entity?: string;
  answer: Promise<boolean>;
  settle(given: boolean): void;
}

/**
 * The frame's PIN: asked for before editing, and before using the devices it
 * names. It keeps children and guests from what isn't theirs to change, and
 * no more than that: whoever can read the dashboard's YAML can read the PIN,
 * and Home Assistant itself never asks for it.
 */
export class PinLock implements ReactiveController, Guard {
  private _pin?: string;
  private _entities: string[] = [];
  private _asking?: Asking;
  private _open?: Span;
  private _remove?: () => void;

  constructor(private readonly _host: ReactiveControllerHost) {
    _host.addController(this);
  }

  hostConnected(): void {
    this._remove = addGuard(this);
  }

  hostDisconnected(): void {
    this._remove?.();
    this.shutNow();
  }

  configure(config: LuxFrameConfig | undefined): void {
    this._pin = pinOf(config);
    this._entities = this._pin ? (config?.pin_entities ?? []) : [];
  }

  get entities(): readonly string[] {
    return this._entities;
  }

  get shut(): boolean {
    return left(this._open) === 0;
  }

  used(): void {
    this._open = span(OPEN_MS);
  }

  /** What the keypad is up for. */
  get asking(): Asking | undefined {
    return this._asking;
  }

  /** How many digits it has. */
  get length(): number {
    return this._pin?.length ?? 0;
  }

  /** How long until it can be tried again, in ms. */
  get wait(): number {
    return left(wait);
  }

  /** Puts the keypad up for a device, or for editing; true once the PIN is given. */
  ask(entity?: string): Promise<boolean> {
    if (!this._pin) return Promise.resolve(true);
    // Two things done by one tap share its answer. Editing is never let in by a device's.
    if (this._asking) return entity && this._asking.entity ? this._asking.answer : Promise.resolve(false);
    let settle!: (given: boolean) => void;
    const answer = new Promise<boolean>((done) => (settle = done));
    this._asking = { entity, answer, settle };
    this._host.requestUpdate();
    return answer;
  }

  /** Tries a PIN; the right one takes the keypad away. */
  check(code: string): boolean {
    if (this.wait) return false;
    if (code !== this._pin) {
      if (++wrong >= TRIES) wait = span(Math.min(LONGEST_WAIT_MS, WAIT_MS * 2 ** (wrong - TRIES)));
      return false;
    }
    wrong = 0;
    wait = undefined;
    if (this._asking?.entity) this.used();
    this._settle(true);
    return true;
  }

  cancel(): void {
    this._settle(false);
  }

  /** Nobody's here any more: the keypad goes, and the next use asks again. */
  shutNow(): void {
    this._open = undefined;
    this.cancel();
  }

  private _settle(given: boolean): void {
    const asking = this._asking;
    if (!asking) return;
    this._asking = undefined;
    asking.settle(given);
    this._host.requestUpdate();
  }
}
