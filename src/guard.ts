import type { HomeAssistant } from './types';

// What a frame asks its PIN for, kept apart from the frame so that everything
// that acts on Home Assistant goes past it, wherever on the screen it is.

/** A frame's PIN, as whatever acts on a device sees it. */
export interface Guard {
  /** The devices it's for. */
  readonly entities: Iterable<string>;
  /** Whether using them asks for the PIN now, rather than having just been given it. */
  readonly shut: boolean;
  /** Asks for it; true once it's been given. */
  ask(entity: string): Promise<boolean>;
  /** One of its devices is being used while it's open. */
  used(): void;
}

const guards = new Set<Guard>();

/** Puts a frame's PIN in the way of what's done from here on; returns how to take it away. */
export function addGuard(guard: Guard): () => void {
  guards.add(guard);
  return () => void guards.delete(guard);
}

/** What someone can work, rather than only look at: all that asking for a PIN makes sense for. */
export const WORKED = [
  'alarm_control_panel', 'automation', 'button', 'camera', 'climate', 'cover', 'fan', 'humidifier', 'input_boolean',
  'input_button', 'input_datetime', 'input_number', 'input_select', 'input_text', 'lawn_mower', 'light', 'lock',
  'media_player', 'number', 'remote', 'scene', 'script', 'select', 'siren', 'switch', 'text', 'timer', 'todo',
  'update', 'vacuum', 'valve', 'water_heater',
];

const domain = (id: string): string => id.split('.', 1)[0];

/**
 * Everything an action names, whichever field it's in: "light.a, light.b" is
 * two, and the states a scene is to put things in have theirs as keys.
 */
function named(data: unknown, names = new Set<string>()): Set<string> {
  if (typeof data === 'string') data.split(',').forEach((name) => names.add(name.trim()));
  else if (Array.isArray(data)) data.forEach((one) => named(one, names));
  else if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      if (key.includes('.')) names.add(key);
      named(value, names);
    }
  }
  return names;
}

/** Whether an action reaches a device: by its name, as one of `all`, or through its device, area, floor or labels. */
function reaches(hass: HomeAssistant, service: string, names: Set<string>, id: string): boolean {
  if (names.has(id)) return true;
  if (service !== domain(id) && service !== 'homeassistant') return false;
  if (names.has('all')) return true;
  const entry = hass.entities?.[id];
  const device = hass.devices?.[entry?.device_id ?? ''];
  const area = hass.areas?.[entry?.area_id ?? device?.area_id ?? ''];
  return [
    entry?.device_id, entry?.area_id ?? device?.area_id, area?.floor_id,
    ...(entry?.labels ?? []), ...(device?.labels ?? []), ...(area?.labels ?? []),
  ].some((place) => !!place && names.has(place));
}

/**
 * Whether an action may go ahead: undefined when there's nothing to ask, else
 * the answer once the PIN has been given or turned down.
 */
export function permit(
  hass: HomeAssistant,
  service: string,
  data: Record<string, unknown> | undefined,
): Promise<boolean> | undefined {
  if (!guards.size) return undefined;
  const names = named(data);
  for (const guard of guards) {
    for (const id of guard.entities) {
      if (!reaches(hass, service, names, id)) continue;
      if (guard.shut) return guard.ask(id);
      guard.used();
    }
  }
  return undefined;
}

/** Whether using a device now asks for the PIN first, so nothing is shown done before it is. */
export function isShut(id: string): boolean {
  for (const guard of guards) {
    if (!guard.shut) continue;
    for (const entity of guard.entities) if (entity === id) return true;
  }
  return false;
}
