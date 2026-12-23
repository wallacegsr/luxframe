import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { alertOf, alertStates, alertText, happened, isMoment } from '../alerts';
import type { AlertConfig, HassEntity, HomeAssistant } from '../types';

/** How long a call stays up unless its alert says. */
export const CALL_SECONDS = 30;
/** Something that happened longer ago than this is old news: the tablet was asleep, or offline. */
const FRESH_MS = 30_000;

/** An alert going off, shown for a while: a camera over the pages, or a banner for a press. */
export interface Call {
  /** The alert, whichever time it went off. */
  id: string;
  /** This time. */
  key: string;
  entity: string;
  camera?: string;
  text: string;
  /** Turns the tablet's screen on. */
  wake: boolean;
  /** When it goes away by itself (ms); Infinity when it waits to be closed. */
  until: number;
}

const DEAF = new Set(['unavailable', 'unknown']);
const idOf = (alert: AlertConfig): string => `${alert.entity}|${alert.camera ?? ''}`;

/** What's going on now by Home Assistant's own clock, which the tablet's may be minutes off. */
function serverNow(hass: HomeAssistant): number {
  let newest = 0;
  for (const s of Object.values(hass.states)) {
    const at = Date.parse(s.last_updated ?? s.last_changed ?? '');
    if (at > newest) newest = at;
  }
  return newest;
}

/**
 * Notices alerts going off, as against being on: the moment a doorbell is
 * pressed or a person is seen. What was already so when the tablet loaded, or
 * is only being heard again after Home Assistant or the network was away,
 * isn't news.
 */
export class Calls implements ReactiveController {
  /** Each alert's state when last heard. */
  private _heard = new Map<string, HassEntity>();
  private _up: Call[] = [];
  private _timer?: number;
  private _count = 0;

  constructor(
    private readonly _host: ReactiveControllerHost,
    /** Told as each one comes up. */
    private readonly _raised?: (call: Call) => void,
  ) {
    _host.addController(this);
  }

  hostConnected(): void {
    this._schedule();
  }

  hostDisconnected(): void {
    window.clearTimeout(this._timer);
  }

  /** Those showing, the newest first. */
  get up(): readonly Call[] {
    const now = Date.now();
    return this._up.filter((call) => call.until > now);
  }

  dismiss(key: string): void {
    this._up = this._up.filter((call) => call.key !== key);
    this._host.requestUpdate();
  }

  /** Looks for news; call with each `hass`. */
  watch(hass: HomeAssistant | undefined, raw: Array<string | AlertConfig> | undefined): void {
    if (!hass) return;
    const alerts = (raw ?? []).map(alertOf).filter((alert) => alert.camera || isMoment(alert.entity));
    if (this._up.length) {
      const ids = new Set(alerts.map(idOf));
      this._up = this._up.filter((call) => ids.has(call.id));
    }
    for (const alert of alerts) {
      const id = idOf(alert);
      const s = hass.states[alert.entity];
      const before = this._heard.get(id);
      if (!s || s === before) continue;
      const deaf = DEAF.has(s.state) && !alertStates(alert).includes(s.state);
      // Nothing heard: what comes next is compared with what was last known.
      // A doorbell nobody has pressed yet is `unknown`, though, and that's known.
      if (deaf && !(isMoment(alert.entity) && s.state === 'unknown')) continue;
      this._heard.set(id, s);
      if (this._isNews(hass, alert, s, before)) this._raise(hass, alert, s);
    }
  }

  private _isNews(hass: HomeAssistant, alert: AlertConfig, s: HassEntity, before: HassEntity | undefined): boolean {
    const moment = isMoment(alert.entity);
    if (moment ? !happened(alert, s) : !alertStates(alert).includes(s.state)) return false;
    if (before && (moment ? before.state === s.state : alertStates(alert).includes(before.state))) return false;
    const at = Date.parse((moment ? s.state : s.last_changed) ?? '');
    // Just loaded: news only if it's fresh by the tablet's clock as well.
    if (!before && !(Math.abs(Date.now() - at) < FRESH_MS)) return false;
    return !(serverNow(hass) - at > FRESH_MS);
  }

  private _raise(hass: HomeAssistant, alert: AlertConfig, s: HassEntity): void {
    const id = idOf(alert);
    const seconds = typeof alert.seconds === 'number' && alert.seconds >= 0 ? alert.seconds : CALL_SECONDS;
    const call: Call = {
      id,
      key: `${id}#${++this._count}`,
      entity: alert.entity,
      camera: alert.camera,
      text: alertText(hass, alert, s),
      wake: alert.wake !== false,
      until: seconds === 0 ? Infinity : Date.now() + seconds * 1000,
    };
    this._up = [call, ...this._up.filter((other) => other.id !== id)];
    this._schedule();
    this._raised?.(call);
  }

  /** Redraws the frame when the next one is due to go. */
  private _schedule(): void {
    window.clearTimeout(this._timer);
    const now = Date.now();
    this._up = this._up.filter((call) => call.until > now);
    const next = Math.min(...this._up.map((call) => call.until));
    if (!Number.isFinite(next)) return;
    this._timer = window.setTimeout(() => {
      this._schedule();
      this._host.requestUpdate();
    }, next - now + 20);
  }
}
