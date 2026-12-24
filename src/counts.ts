import { findArea } from './data';
import { domainOf } from './entity';
import { msg, msgs, tn } from './i18n';
import type { IconName } from './icons';
import type { CountKind, HassEntity, HomeAssistant } from './types';

// A count badge says how many things are in a state worth knowing about,
// "3 lights on", "1 unlocked", and hides when there are none.

interface CountDef {
  /** The number and its words: one, then more than one. */
  words: [string, string];
  /** The title of the list a tap opens. */
  title: string;
  /** Home Assistant's icon, and LuxFrame's own where that isn't there. */
  mdi: string;
  glyph: IconName;
  /** A kind of entity in its colors, for the badge's tint. */
  tint: string;
  matches(stateObj: HassEntity): boolean;
  /** What the list's button does to every one of them. */
  all?: { label: string; one: string; domain: string; service: string };
  /** What it says when there are none. */
  none: string;
}

const OPENINGS = new Set(['door', 'window', 'garage_door', 'opening']);
const OPEN_COVERS = new Set(['door', 'garage', 'gate', 'window']);
const UNLOCKED = new Set(['unlocked', 'unlocking', 'open', 'opening', 'jammed']);

/** A Home Assistant group of lights, counted through its members instead. */
const isGroup = (s: HassEntity) => Array.isArray(s.attributes.entity_id);

export const COUNTS: Record<CountKind, CountDef> = {
  lights: {
    words: msgs('{n} light on', '{n} lights on'),
    title: msg('Lights on'),
    mdi: 'mdi:lightbulb-group',
    glyph: 'bulb',
    tint: 'var(--lf-color-light)',
    matches: (s) => domainOf(s.entity_id) === 'light' && s.state === 'on' && !isGroup(s),
    all: { label: msg('Turn them all off'), one: msg('Turn it off'), domain: 'light', service: 'turn_off' },
    none: msg('No lights are on.'),
  },
  fans: {
    words: msgs('{n} fan on', '{n} fans on'),
    title: msg('Fans on'),
    mdi: 'mdi:fan',
    glyph: 'fan',
    tint: 'var(--lf-color-fan)',
    matches: (s) => domainOf(s.entity_id) === 'fan' && s.state === 'on' && !isGroup(s),
    all: { label: msg('Turn them all off'), one: msg('Turn it off'), domain: 'fan', service: 'turn_off' },
    none: msg('No fans are on.'),
  },
  switches: {
    words: msgs('{n} switch on', '{n} switches on'),
    title: msg('Switches on'),
    mdi: 'mdi:toggle-switch',
    glyph: 'plug',
    tint: 'var(--lf-color-switch)',
    matches: (s) => domainOf(s.entity_id) === 'switch' && s.state === 'on' && !isGroup(s),
    all: { label: msg('Turn them all off'), one: msg('Turn it off'), domain: 'switch', service: 'turn_off' },
    none: msg('No switches are on.'),
  },
  unlocked: {
    words: msgs('{n} unlocked', '{n} unlocked'),
    title: msg('Unlocked'),
    mdi: 'mdi:lock-open-variant',
    glyph: 'shield',
    tint: 'var(--lf-color-lock)',
    matches: (s) => domainOf(s.entity_id) === 'lock' && UNLOCKED.has(s.state),
    all: { label: msg('Lock them all'), one: msg('Lock it'), domain: 'lock', service: 'lock' },
    none: msg('Everything is locked.'),
  },
  open: {
    words: msgs('{n} open', '{n} open'),
    title: msg('Open|state'),
    mdi: 'mdi:door-open',
    glyph: 'room',
    tint: 'var(--lf-color-cover)',
    matches: (s) => {
      const domain = domainOf(s.entity_id);
      const kind = s.attributes.device_class;
      if (domain === 'binary_sensor') return s.state === 'on' && OPENINGS.has(kind);
      return domain === 'cover' && (s.state === 'open' || s.state === 'opening') && OPEN_COVERS.has(kind);
    },
    none: msg('Every door and window is shut.'),
  },
  playing: {
    words: msgs('{n} playing', '{n} playing'),
    title: msg('Playing'),
    mdi: 'mdi:play',
    glyph: 'play',
    tint: 'var(--lf-color-media)',
    matches: (s) => domainOf(s.entity_id) === 'media_player' && s.state === 'playing' && !isGroup(s),
    all: { label: msg('Pause them all'), one: msg('Pause it'), domain: 'media_player', service: 'media_pause' },
    none: msg('Nothing is playing.'),
  },
};

export const COUNT_KINDS = Object.keys(COUNTS) as CountKind[];

export function isCountKind(value: unknown): value is CountKind {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(COUNTS, value);
}

/** What a count badge counts: a kind, in one room or the whole home. */
export interface CountQuery {
  count: CountKind;
  area?: string;
}

/** Counted once per update from Home Assistant, however many badges ask. */
const cache = new WeakMap<object, Map<string, string[]>>();

/**
 * The entities a count badge counts, sorted by name. Hidden entities and a
 * device's settings are left out, as Home Assistant leaves them off its
 * dashboards.
 */
export function counted(hass: HomeAssistant | undefined, { count, area }: CountQuery): string[] {
  const def = COUNTS[count];
  if (!hass || !def) return [];
  let byQuery = cache.get(hass.states);
  if (!byQuery) cache.set(hass.states, (byQuery = new Map()));
  const key = `${count}|${area ?? ''}`;
  const hit = byQuery.get(key);
  if (hit) return hit;

  const areaId = area ? findArea(hass, area)?.area_id : undefined;
  const ids = Object.values(hass.states)
    .filter((s) => def.matches(s))
    .filter((s) => {
      const entry = hass.entities?.[s.entity_id];
      if (entry && (entry.hidden || entry.entity_category)) return false;
      if (!area) return true;
      const at = entry?.area_id ?? (entry?.device_id ? hass.devices?.[entry.device_id]?.area_id : undefined);
      return !!areaId && at === areaId;
    })
    .map((s) => s.entity_id)
    .sort((a, b) =>
      String(hass.states[a].attributes.friendly_name ?? a).localeCompare(
        String(hass.states[b].attributes.friendly_name ?? b),
      ),
    );
  byQuery.set(key, ids);
  return ids;
}

/** "3 lights on", "1 unlocked"; `words` in place of the kind's own. */
export function countLabel(kind: CountKind, n: number, words?: string): string {
  return words ? `${n} ${words}` : tn(...COUNTS[kind].words, n);
}

/** The words alone, as they are for several: "lights on". */
export const countWords = (kind: CountKind): string => tn(...COUNTS[kind].words, 2, { n: '' }).trim();
