import type { ReactiveControllerHost } from 'lit';
import { decimal, msg, t } from './i18n';
import type { IconName } from './icons';
import { Pending } from './pending';
import type { HassEntity, HomeAssistant } from './types';

// ▼/▲ taps are gathered and sent once they stop, so going from 68 to 72 is
// one call to Home Assistant rather than four.
const SEND_AFTER_MS = 700;

const HVAC_LABELS: Record<string, string> = {
  off: msg('Off'),
  heat: msg('Heat'),
  cool: msg('Cool'),
  heat_cool: msg('Heat/Cool'),
  auto: msg('Auto'),
  dry: msg('Dry'),
  fan_only: msg('Fan|mode'),
};

const ACTION_LABELS: Record<string, string> = {
  heating: msg('Heating'),
  cooling: msg('Cooling'),
  drying: msg('Drying'),
  fan: msg('Fan running'),
  idle: msg('Idle'),
  off: msg('Off'),
  preheating: msg('Preheating'),
  defrosting: msg('Defrosting'),
};

/** A mode, such as `heat`, in words. */
export const hvacLabel = (mode: string): string => (HVAC_LABELS[mode] ? t(HVAC_LABELS[mode]) : mode);

/** What a thermostat is doing, such as `heating`, in words. */
export const actionLabel = (action: string): string => (ACTION_LABELS[action] ? t(ACTION_LABELS[action]) : action);

/** The icon for each mode, drawn by LuxFrame (see icons.ts). */
export const HVAC_ICONS: Record<string, IconName> = {
  off: 'power',
  heat: 'flame',
  cool: 'snow',
  heat_cool: 'range',
  auto: 'auto',
  dry: 'drop',
  fan_only: 'fan',
};

const MODE_COLORS: Record<string, string> = {
  heat: '#ff9f0a',
  cool: '#64d2ff',
  heat_cool: '#bf5af2',
  auto: '#30d158',
  dry: '#ffd60a',
  fan_only: '#5ac8fa',
};

/**
 * The color a thermostat shows: what it's doing when it says (heating is
 * orange even in auto), else its mode. Undefined when it's off.
 */
export function climateColor(stateObj: HassEntity): string | undefined {
  const action = stateObj.attributes.hvac_action;
  if (action === 'heating' || action === 'preheating') return MODE_COLORS.heat;
  if (action === 'cooling') return MODE_COLORS.cool;
  return MODE_COLORS[stateObj.state];
}

/** A fan mode or preset, as Home Assistant words it, or else "away_indefinitely" → "Away indefinitely". */
export function modeLabel(mode: string, hass?: HomeAssistant, stateObj?: HassEntity, attribute = ''): string {
  const own = stateObj && hass?.formatEntityAttributeValue?.(stateObj, attribute, mode);
  if (own && own !== mode) return own;
  const words = mode.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function formatTemp(value: number): string {
  return decimal(value);
}

/** One ▼/▲ press from `base`: the entity's step, kept inside its min and max. */
export function stepTarget(
  hass: HomeAssistant | undefined,
  stateObj: HassEntity,
  base: number,
  direction: 1 | -1,
): number {
  const a = stateObj.attributes;
  const unit = hass?.config?.unit_system?.temperature ?? '';
  const step: number = a.target_temp_step ?? (unit.includes('F') ? 1 : 0.5);
  let next = Math.round((base + direction * step) / step) * step;
  if (typeof a.min_temp === 'number') next = Math.max(a.min_temp, next);
  if (typeof a.max_temp === 'number') next = Math.min(a.max_temp, next);
  return Math.round(next * 10) / 10;
}

/** One target temperature driven by ▼/▲, shown at once and sent when the taps stop. */
export class TempSetter {
  private _pending: Pending<number>;
  private _timer?: number;

  constructor(
    host: ReactiveControllerHost,
    private readonly _send: (value: number) => Promise<boolean>,
  ) {
    this._pending = new Pending(host);
  }

  /** What to show: the value being chosen, else what Home Assistant reports. */
  value(reported: number | undefined): number | undefined {
    return this._pending.get(reported) ?? reported;
  }

  step(
    hass: HomeAssistant | undefined,
    stateObj: HassEntity,
    reported: number | undefined,
    direction: 1 | -1,
  ): void {
    const base = this.value(reported);
    if (typeof base !== 'number') return;
    const next = stepTarget(hass, stateObj, base, direction);
    this._pending.hold(next);
    window.clearTimeout(this._timer);
    this._timer = window.setTimeout(() => {
      this._pending.release(next, this._send(next));
    }, SEND_AFTER_MS);
  }
}
