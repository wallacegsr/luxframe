import type { HassEntity, HassEntityRegistryEntry, HomeAssistant } from './types';

// What's in the house, looked through once for everyone who asks. Home
// Assistant sends new states for every change of any of them, several a second
// in a busy house, and a big one has thousands: with every tile looking for
// its own, a page would spend its time doing little else.

type States = HomeAssistant['states'];
type Registry = NonNullable<HomeAssistant['entities']>;

const kindOf = (id: string): string => id.slice(0, id.indexOf('.'));

/** Each kind's, in the order Home Assistant has them; kept for as long as those states are. */
const sorted = new WeakMap<States, Map<string, HassEntity[]>>();

function byKind(states: States): Map<string, HassEntity[]> {
  const known = sorted.get(states);
  if (known) return known;
  const kinds = new Map<string, HassEntity[]>();
  for (const id of Object.keys(states)) {
    const kind = kindOf(id);
    const list = kinds.get(kind);
    if (list) list.push(states[id]);
    else kinds.set(kind, [states[id]]);
  }
  sorted.set(states, kinds);
  return kinds;
}

const NONE: readonly never[] = [];

/** Every entity of a kind, such as `light`. */
export const allOf = (hass: HomeAssistant | undefined, kind: string): readonly HassEntity[] =>
  (hass?.states && byKind(hass.states).get(kind)) || NONE;

/** How many entities there are. */
export function houseSize(hass: HomeAssistant | undefined): number {
  let n = 0;
  if (hass?.states) for (const list of byKind(hass.states).values()) n += list.length;
  return n;
}

/** One that was there the last time anyone asked. */
let some = '';

/** Whether there's anything in it yet. */
export function isEmpty(states: States | undefined): boolean {
  if (!states) return true;
  // Going through an object's keys lists all of them before the first, so that's for when this one has gone.
  if (some in states) return false;
  for (const id in states) {
    some = id;
    return false;
  }
  return true;
}

interface Places {
  devices: HomeAssistant['devices'];
  inArea: Map<string, HassEntityRegistryEntry[]>;
  onDevice: Map<string, HassEntityRegistryEntry[]>;
}

/** Where everything is; Home Assistant's lists of that change only when someone changes them. */
const placed = new WeakMap<Registry, Places>();

function places(hass: HomeAssistant | undefined): Places | undefined {
  const registry = hass?.entities;
  if (!registry) return undefined;
  const known = placed.get(registry);
  if (known && known.devices === hass.devices) return known;
  const found: Places = { devices: hass.devices, inArea: new Map(), onDevice: new Map() };
  const add = (to: Map<string, HassEntityRegistryEntry[]>, key: string | null | undefined, entry: HassEntityRegistryEntry) => {
    if (!key) return;
    const list = to.get(key);
    if (list) list.push(entry);
    else to.set(key, [entry]);
  };
  for (const entry of Object.values(registry)) {
    add(found.onDevice, entry.device_id, entry);
    add(found.inArea, entry.area_id ?? (entry.device_id ? hass.devices?.[entry.device_id]?.area_id : undefined), entry);
  }
  placed.set(registry, found);
  return found;
}

/** What's in an area, by itself or through its device, hidden or not. */
export const entriesIn = (hass: HomeAssistant | undefined, areaId: string): readonly HassEntityRegistryEntry[] =>
  places(hass)?.inArea.get(areaId) ?? NONE;

/** What's on a device. */
export const entriesOn = (hass: HomeAssistant | undefined, deviceId: string | null | undefined): readonly HassEntityRegistryEntry[] =>
  (deviceId && places(hass)?.onDevice.get(deviceId)) || NONE;

let collator: Intl.Collator | undefined;
/** Names in alphabetical order; far quicker than `localeCompare`, which finds out how each time. */
export const inOrder = (a: string, b: string): number => (collator ??= new Intl.Collator()).compare(a, b);
