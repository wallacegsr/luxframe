import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { kiosk, onKiosk } from './kiosk';

// Which of the pages' cameras play live. Video is the most a wall tablet is
// asked to do, and Home Assistant and the camera work for as long as it plays,
// so a camera plays only while it can be seen, and only a few do at once.

/**
 * As many as a tablet plays smoothly. A browser also opens only six
 * connections to a Home Assistant without HTTP/2, and a motion JPEG stream
 * keeps one, which leaves two for everything else.
 */
export const MAX_PLAYING = 4;
/**
 * Everything has kept still this long before any start: pages swiped past
 * don't play, and nothing starts in the middle of a slide.
 */
export const SETTLE_MS = 600;
/** Off screen this long before it stops, so a swipe there and back doesn't start it over. */
export const LINGER_MS = 3000;
/** One that wouldn't play is tried again after this. */
export const RETRY_MS = 5 * 60_000;

/** Why none may play just now: nobody can see the page, or something's over it. */
const rests = new Set<unknown>();
/** The cameras that play, or would. */
const line = new Set<VideoTurn>();
let settling: number | undefined;

/** Hands out the turns that are free, from the top left of the screen on. One that's playing keeps its own. */
function deal(): void {
  if (rests.size) return;
  const waiting = [...line].filter((turn) => !turn.mine);
  const free = MAX_PLAYING - (line.size - waiting.length);
  // Where they are matters only when there's a choice to make.
  if (waiting.length > free) {
    const at = new Map(waiting.map((turn) => [turn, turn.place]));
    waiting.sort((a, b) => at.get(a)!.top - at.get(b)!.top || at.get(a)!.left - at.get(b)!.left);
  }
  waiting.slice(0, Math.max(0, free)).forEach((turn) => turn.give(true));
}

function settle(): void {
  window.clearTimeout(settling);
  settling = window.setTimeout(deal, SETTLE_MS);
}

/** Stops every camera at once while `why` holds. They start again shortly after nothing does. */
export function restVideo(why: unknown, on: boolean): void {
  if (on === rests.has(why)) return;
  if (on) {
    rests.add(why);
    line.forEach((turn) => turn.give(false));
  } else {
    rests.delete(why);
    settle();
  }
}

/** A camera's turn to play. Its element says when it wants one, and redraws when it's given or taken back. */
export class VideoTurn implements ReactiveController {
  /** It may play now. */
  mine = false;
  private _wanted = false;
  private _connected = false;
  private _timer?: number;

  constructor(private readonly _host: ReactiveControllerHost & Element) {
    _host.addController(this);
  }

  get place(): DOMRect {
    return this._host.getBoundingClientRect();
  }

  hostConnected(): void {
    this._connected = true;
    // Moved on the page, it lost its turn; drawn again, it asks for another.
    this._host.requestUpdate();
  }

  hostDisconnected(): void {
    this._connected = false;
    this._wanted = false;
    this._leave();
  }

  want(wish: boolean): void {
    // One taken off the page still redraws, and mustn't take a place in line.
    const on = wish && this._connected;
    if (on === this._wanted) return;
    this._wanted = on;
    window.clearTimeout(this._timer);
    if (on) this._join();
    else if (this.mine) this._timer = window.setTimeout(() => this._leave(), LINGER_MS);
    else this._leave();
  }

  /** It wouldn't play: another may have the turn, and this one asks again later. */
  failed(): void {
    this._leave();
    if (this._wanted) this._timer = window.setTimeout(() => this._join(), RETRY_MS);
  }

  /** For the line to call. */
  give(on: boolean): void {
    if (on === this.mine) return;
    this.mine = on;
    this._host.requestUpdate();
  }

  private _join(): void {
    line.add(this);
    if (!this.mine) settle();
  }

  private _leave(): void {
    window.clearTimeout(this._timer);
    // One that was only waiting leaves nothing for the others.
    const freed = this.mine;
    line.delete(this);
    this.give(false);
    if (freed) settle();
  }
}

// Nobody can see the page: it's in the background, or the kiosk has turned
// the screen off or put its screensaver over it.
const onHidden = () => restVideo('hidden', document.hidden);
document.addEventListener('visibilitychange', onHidden);
onHidden();
if (kiosk) {
  onKiosk('screenoff', () => restVideo('screen', true));
  onKiosk('screenon', () => restVideo('screen', false));
  onKiosk('screensaverstart', () => restVideo('screensaver', true));
  onKiosk('screensaverstop', () => restVideo('screensaver', false));
  void kiosk.getKioskState().then((state) => {
    restVideo('screen', state?.screenOn === false);
    restVideo('screensaver', !!state?.screensaver?.active);
  });
}
