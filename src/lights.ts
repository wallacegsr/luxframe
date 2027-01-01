import { act } from './act';
import { entitiesInArea, findArea } from './data';
import { areaName, domainOf, fullName, resolve } from './entity';
import { t } from './i18n';
import { brightness, colorOf, isOn } from './rooms/devices';
import type { GroupLightRef, HassEntity, HomeAssistant, LightsTileConfig } from './types';

// A few lights in one tile: which they are, and how each of them is.

const LIGHTLIKE = new Set(['light', 'switch', 'input_boolean']);

/** What can be one of them: lamps on smart plugs go with the lights, but not a plug's own settings, such as a child lock. */
export const lightlike = (hass: HomeAssistant | undefined, { entity_id }: HassEntity): boolean =>
  LIGHTLIKE.has(domainOf(entity_id)) && !hass?.entities?.[entity_id]?.entity_category;

/** One of them, as its tile shows it. */
export interface GroupLight {
  id: string;
  name: string;
  state?: HassEntity;
  on: boolean;
  /** How bright it is, 0 (off) to 1. */
  level: number;
  /** Its own color, if that's what it's lit in. */
  glow?: string;
  /** Home Assistant can't reach it, or has no such light. */
  gone: boolean;
}

export const refId = (ref: GroupLightRef): string => (typeof ref === 'string' ? ref : ref.entity);

/** The lights a config names, however it's written: a list, or just the one. */
export function namedLights(config: LightsTileConfig): GroupLightRef[] | undefined {
  const { lights } = config;
  if (lights === undefined || lights === null) return undefined;
  return (Array.isArray(lights) ? lights : [lights]).filter((ref) => ref && typeof refId(ref) === 'string');
}

/** What's in a group Home Assistant has made of them; undefined for a light that's just a light. */
const membersOf = (s: HassEntity | undefined): string[] | undefined => {
  const ids = s?.attributes.entity_id;
  return Array.isArray(ids) && ids.length ? ids.filter((id): id is string => typeof id === 'string') : undefined;
};

/**
 * The tile's lights, in order: those it names, else every light in its area.
 * A group from Home Assistant on its own is the lights that are in it, and one
 * found in an area along with its lights is left out, as they're there already.
 */
export function lightsOf(hass: HomeAssistant | undefined, config: LightsTileConfig): GroupLightRef[] {
  const named = namedLights(config);
  if (named) return named.length === 1 ? (membersOf(hass?.states[refId(named[0])]) ?? named) : named;
  const area = config.area ? findArea(hass, config.area) : undefined;
  if (!area) return [];
  const inside = entitiesInArea(hass, area.area_id).filter((s) => domainOf(s.entity_id) === 'light');
  const ids = new Set(inside.map((s) => s.entity_id));
  const found = inside.filter((s) => !membersOf(s)?.some((id) => ids.has(id)));
  return found.length === 1 ? (membersOf(found[0]) ?? [found[0].entity_id]) : found.map((s) => s.entity_id);
}

/** The words for a light in LuxFrame's languages that put them last, which aren't a name on their own. */
const LIGHT = '(?:lights?|lamps?|licht(?:er)?|lampen?|leuchten?|verlichting)';
const ANY_LIGHT = new RegExp(`^${LIGHT}$`, 'iu');
const LAST = new RegExp(`[\\s-]+${LIGHT}$`, 'iu');

/** A name without the "light" at its end, where there's little room and it goes without saying. */
export const shortName = (name: string): string => name.replace(LAST, '') || name;

/** What goes without saying before its lights' names: the tile's own, and the room's when they're all in one. */
export function saidOnce(hass: HomeAssistant | undefined, config: LightsTileConfig): string[] {
  const rooms = new Set(lightsOf(hass, config).map((ref) => areaName(hass, refId(ref))));
  const room = rooms.size === 1 ? [...rooms][0] : undefined;
  // The longer first: of "TV" and "TV Room", it's all of the second that goes.
  return [groupName(hass, config), ...(room ? [room] : [])].sort((a, b) => b.length - a.length);
}

/** One of them now. It goes without any of `said` that its name starts with: "TV Room Motion Lights" in TV Room. */
export function groupLight(hass: HomeAssistant | undefined, ref: GroupLightRef, said: string[] = []): GroupLight {
  const id = refId(ref);
  const state = hass?.states[id];
  const full = fullName(hass, ref);
  const own = typeof ref !== 'string' && !!ref.name;
  const before = own ? undefined : said.find((text) => text && full.toLowerCase().startsWith(`${text.toLowerCase()} `));
  const rest = before ? full.slice(before.length + 1) : full;
  const name = ANY_LIGHT.test(rest) ? full : rest.charAt(0).toUpperCase() + rest.slice(1);
  const on = isOn(state);
  return { id, name, state, on, level: on ? brightness(state!) : 0, glow: on ? colorOf(state) : undefined, gone: !state || state.state === 'unavailable' };
}

/** What the tile is called: its own name, its area's, its group's, or the room all of them are in. */
export function groupName(hass: HomeAssistant | undefined, config: LightsTileConfig): string {
  if (config.name) return config.name;
  if (config.area) return findArea(hass, config.area)?.name ?? config.area;
  const named = namedLights(config) ?? [];
  if (named.length === 1 && membersOf(hass?.states[refId(named[0])])) return resolve(hass, named[0]).name;
  const rooms = new Set(named.map((ref) => areaName(hass, refId(ref))));
  return (rooms.size === 1 && [...rooms][0]) || t('Lights');
}

/** Turns things on or off together, whatever they are: lamps on smart plugs go with the lights. */
export function switchAll(hass: HomeAssistant | undefined, ids: string[], on: boolean): Promise<boolean> {
  const domains = new Set(ids.map(domainOf));
  return act(hass, domains.size === 1 ? [...domains][0] : 'homeassistant', on ? 'turn_on' : 'turn_off', { entity_id: ids });
}
