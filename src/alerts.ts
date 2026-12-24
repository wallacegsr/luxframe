import { domainOf, resolve, stateLabel } from './entity';
import { either, lower, t } from './i18n';
import type { AlertConfig, HassEntity, HomeAssistant } from './types';

/** An alert as written: a bare entity id, or one with its own states or message. */
export function alertOf(raw: string | AlertConfig): AlertConfig {
  return typeof raw === 'string' ? { entity: raw } : raw;
}

/** An alert as short as it can be written: a bare id when that's all it says. */
export function compactAlert(alert: AlertConfig): string | AlertConfig {
  const next = Object.fromEntries(Object.entries(alert).filter(([, v]) => v !== undefined)) as unknown as AlertConfig;
  return Object.keys(next).length === 1 ? next.entity : next;
}

/** Things that happen rather than last: their state is the time they last did. */
const MOMENTS = new Set(['event', 'button', 'input_button']);

export const isMoment = (entity: string): boolean => MOMENTS.has(domainOf(entity));

/** Whether a moment is one its alert is for: any press, or an event of the types it names. */
export function happened(alert: AlertConfig, s: HassEntity): boolean {
  if (Number.isNaN(Date.parse(s.state))) return false;
  return alert.state === undefined || alertStates(alert).includes(String(s.attributes.event_type));
}

/** The states that raise an alert when it doesn't name its own. */
function defaultStates(entity: string): string[] {
  switch (domainOf(entity)) {
    case 'alarm_control_panel':
      return ['triggered'];
    case 'lock':
      return ['unlocked', 'jammed'];
    case 'cover':
    case 'valve':
      return ['open'];
    default:
      return ['on'];
  }
}

export function alertStates(alert: AlertConfig): string[] {
  if (Array.isArray(alert.state)) return alert.state.map(String);
  return alert.state !== undefined ? [String(alert.state)] : defaultStates(alert.entity);
}

/** A state as Home Assistant words it for this entity: "on" is "Open" for a door. */
function wording(hass: HomeAssistant | undefined, s: HassEntity | undefined, state: string): string {
  const format = hass?.formatEntityState as ((s: HassEntity, state?: string) => string) | undefined;
  if (s && format) {
    try {
      return format(s, state);
    } catch {
      // Falls through to the plain state.
    }
  }
  return (state.charAt(0).toUpperCase() + state.slice(1)).replace(/_/g, ' ');
}

/** "While open", "While unlocked or jammed": when an alert shows, for its row in Customize. */
export function alertWhen(hass: HomeAssistant | undefined, alert: AlertConfig): string {
  const s = hass?.states[alert.entity];
  if (!s) return t('Not found in Home Assistant');
  if (isMoment(alert.entity)) {
    if (domainOf(alert.entity) !== 'event') return t('Each time it’s pressed');
    return alert.state === undefined ? t('Each time it happens') : t('Each time: {events}', { events: either(alertStates(alert)) });
  }
  return t('While {states}', { states: either(alertStates(alert).map((state) => lower(wording(hass, s, state)))) });
}

/** What an alert says: its message, else what it's about and how that stands. */
export function alertText(hass: HomeAssistant, alert: AlertConfig, s: HassEntity): string {
  if (alert.message) return alert.message;
  const { name } = resolve(hass, alert.entity);
  return isMoment(alert.entity) ? name : `${name} · ${stateLabel(hass, s)}`;
}

export interface ActiveAlert {
  entity: string;
  /** What a tap opens in place of the entity: its camera. */
  camera?: string;
  /** Changes when the alert clears and comes back, so a dismissed one shows again. */
  key: string;
  text: string;
}

/** The alerts that are up right now, in the order they're listed. */
export function activeAlerts(
  hass: HomeAssistant | undefined,
  alerts: Array<string | AlertConfig> | undefined,
): ActiveAlert[] {
  if (!hass || !alerts?.length) return [];
  const active: ActiveAlert[] = [];
  for (const raw of alerts) {
    const alert = alertOf(raw);
    const s = hass.states[alert.entity];
    if (!s || !alertStates(alert).includes(s.state)) continue;
    active.push({
      entity: alert.entity,
      camera: alert.camera,
      key: `${alert.entity}@${s.last_changed}`,
      text: alertText(hass, alert, s),
    });
  }
  return active;
}
