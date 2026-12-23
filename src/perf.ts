import { VERSION } from './version';

// Whether this device should get the flat style when `style: auto`.
//
// Blur is the expensive part of the glass. A browser that can't do
// backdrop-filter goes flat at once. Otherwise LuxFrame times a couple of
// seconds of animation frames once the page has settled, and page swipes from
// then on, when there's the most glass to redraw; under 30 frames a second, it
// goes flat. The answer is kept per tablet so the look doesn't change from one
// load to the next, and worked out afresh for each new version, which may be
// quicker or slower.

const KEY = 'luxframe:flat';
const SETTLE_MS = 2500;
const FRAMES = 60;
const SLOW_FRAME_MS = 34;
/** A swipe shorter than this many frames says too little. */
const SWIPE_FRAMES = 8;
/** One slow swipe can be a tablet busy with something else; this many running can't. */
const SLOW_SWIPES = 3;

const canBlur = (): boolean =>
  CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');

/** What's kept: "1@0.28.0", flat as of that version. */
function remembered(): boolean | undefined {
  try {
    const [flat, version] = (localStorage.getItem(KEY) ?? '').split('@');
    return version === VERSION ? flat === '1' : undefined;
  } catch {
    return undefined;
  }
}

function remember(flat: boolean): void {
  try {
    localStorage.setItem(KEY, `${flat ? 1 : 0}@${VERSION}`);
  } catch {
    // Blocked storage: measure again next time.
  }
}

/** Whether frames drawn at these times came too slowly, by the middle one. */
export function tooSlow(times: number[]): boolean {
  const gaps = times
    .slice(1)
    .map((t, i) => t - times[i])
    .sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)] > SLOW_FRAME_MS;
}

/** Calls `apply` with the answer: at once when known, else after measuring. */
export function detectFlat(apply: (flat: boolean) => void): void {
  if (!canBlur()) return apply(true);
  const known = remembered();
  if (known !== undefined) return apply(known);
  apply(false);

  window.setTimeout(() => {
    // A hidden tab doesn't draw frames; try again on the next load.
    if (document.hidden) return;
    const times: number[] = [];
    const frame = (t: number) => {
      times.push(t);
      if (times.length < FRAMES) {
        requestAnimationFrame(frame);
        return;
      }
      const flat = tooSlow(times);
      remember(flat);
      if (flat) apply(true);
    };
    requestAnimationFrame(frame);
  }, SETTLE_MS);
}

/** Times the frames of page swipes, and says so once several running were slow. */
export class SwipeTimer {
  private _times?: number[];
  private _slow = 0;

  constructor(private readonly _tooSlow: () => void) {}

  /** The pages are moving. */
  start(): void {
    if (this._times) return;
    const times: number[] = [];
    this._times = times;
    const frame = (t: number) => {
      if (this._times !== times) return;
      times.push(t);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /** They've come to rest. */
  stop(): void {
    const times = this._times;
    this._times = undefined;
    if (!times || times.length < SWIPE_FRAMES || document.hidden) return;
    this._slow = tooSlow(times) ? this._slow + 1 : 0;
    if (this._slow < SLOW_SWIPES) return;
    this._slow = 0;
    remember(true);
    this._tooSlow();
  }
}
