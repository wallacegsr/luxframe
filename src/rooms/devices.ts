import { conditionsMet } from '../conditions';
import { entitiesInArea, findArea } from '../data';
import { domainOf, levelOf } from '../entity';
import { t, tn } from '../i18n';
import type { HassEntity, HomeAssistant, RoomKind, RoomTileConfig } from '../types';
import { guessRoom, hasBed } from './kinds';

// What's in a room, and what it's all doing: the part of a room's card that
// isn't drawing. Each device is the one the card names, or else the first in
// the room's area that looks like it.

/** The devices a room has one of. */
export type Role = 'fan' | 'temperature' | 'thermostat' | 'tv' | 'speaker' | 'vacuum' | 'blinds' | 'occupancy';

/** A television by its name, in English, German, French, Spanish, Italian and Dutch. */
const TV = /(?:^|[^\p{L}\p{N}])(?:tv\b|television|fernseh|télé|televis|apple tv|chromecast|roku|shield\b|bravia)/u;

/** An entity's name and id as words to look through. */
const wordsOf = (s: HassEntity): string => `${s.attributes.friendly_name ?? ''} ${s.entity_id.replace(/[._]/g, ' ')}`.toLowerCase();

const isTv = (s: HassEntity): boolean =>
  domainOf(s.entity_id) === 'media_player' &&
  (s.attributes.device_class === 'tv' || (s.attributes.device_class !== 'speaker' && TV.test(wordsOf(s))));

const senses = (s: HassEntity, ...kinds: string[]): boolean =>
  domainOf(s.entity_id) === 'binary_sensor' && kinds.includes(String(s.attributes.device_class));

/** Whether an entity in the room can play each part: the first of these that anything there does. */
const PLAYS: Record<Role, Array<(s: HassEntity) => boolean>> = {
  fan: [(s) => domainOf(s.entity_id) === 'fan'],
  temperature: [
    (s) => domainOf(s.entity_id) === 'sensor' && s.attributes.device_class === 'temperature' && Number.isFinite(parseFloat(s.state)),
  ],
  thermostat: [(s) => domainOf(s.entity_id) === 'climate'],
  tv: [isTv],
  speaker: [(s) => domainOf(s.entity_id) === 'media_player' && !isTv(s)],
  vacuum: [(s) => domainOf(s.entity_id) === 'vacuum'],
  blinds: [(s) => domainOf(s.entity_id) === 'cover' && !['garage', 'door', 'gate', 'damper'].includes(String(s.attributes.device_class))],
  // One that knows someone's there over one that only sees them move.
  occupancy: [(s) => senses(s, 'occupancy', 'presence'), (s) => senses(s, 'motion', 'moving')],
};

export const ROLES = Object.keys(PLAYS) as Role[];

/** What a room has, by entity id. */
export type RoomDevices = Partial<Record<Role, string>> & { lights: string[] };

/** Whether an entity could play a part. */
export const plays = (role: Role, s: HassEntity): boolean => PLAYS[role].some((can) => can(s));

const areaOf = (hass: HomeAssistant | undefined, config: RoomTileConfig) => (config.area ? findArea(hass, config.area) : undefined);

/** The kind of room: the one chosen, else the one the area's name says. */
export const roomKind = (hass: HomeAssistant | undefined, config: RoomTileConfig): RoomKind =>
  config.room ?? guessRoom(areaOf(hass, config)?.name ?? config.area ?? '') ?? 'plain';

/** What's in the room: each device as named, else the first that's found; none where it's turned off. */
export function roomDevices(hass: HomeAssistant | undefined, config: RoomTileConfig): RoomDevices {
  const area = areaOf(hass, config);
  const inside = area ? entitiesInArea(hass, area.area_id) : [];
  const found: RoomDevices = {
    lights: Array.isArray(config.lights)
      ? config.lights
      : inside.filter((s) => domainOf(s.entity_id) === 'light').map((s) => s.entity_id),
  };
  for (const role of ROLES) {
    const chosen = config[role];
    if (chosen === false) continue;
    const id = chosen || PLAYS[role].map((can) => inside.find(can)).find((s) => !!s)?.entity_id;
    if (id) found[role] = id;
  }
  return found;
}

/** What the room is doing. A device it hasn't got is undefined. */
export interface RoomNow {
  /** How many of the room's lights are on. */
  on: number;
  /** How bright they are, 0 (off) to 1. */
  lamp: number;
  /** The color of the brightest light, when it has one. */
  glow?: string;
  /** Seconds the fan takes to go round, or 0 while it's off. */
  fan?: number;
  /** In degrees. */
  temperature?: number;
  climate?: 'heating' | 'cooling';
  tv?: boolean;
  speaker?: boolean;
  vacuum?: 'docked' | 'cleaning' | 'stopped';
  /** How far open the blinds are, 0 to 1. */
  blinds?: number;
  /** Someone's there. */
  occupied?: boolean;
  asleep: boolean;
}

const AWAY = new Set(['off', 'standby', 'unavailable', 'unknown']);
const THERE = new Set(['on', 'home', 'occupied', 'asleep', 'sleeping', 'in_bed']);

export const isOn = (s: HassEntity | undefined): boolean => s?.state === 'on';

/** How bright a light that's on is, 0 to 1; a plain switch is all the way on. */
export const brightness = (s: HassEntity): number => Math.max(0.05, (levelOf(s) ?? 100) / 100);

/** The room's lights that are on, the brightest first. */
export function litLights(hass: HomeAssistant | undefined, lights: string[]): HassEntity[] {
  return lights
    .map((id) => hass?.states[id])
    .filter((s): s is HassEntity => isOn(s))
    .sort((a, b) => brightness(b) - brightness(a));
}

/** A time of day as `HH:MM`. YAML reads an unquoted 22:00 as a number of minutes, so that's one too. */
export function clockTime(value: unknown): string | undefined {
  if (typeof value === 'number' && value >= 0 && value < 1440) {
    return [value / 60, value % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
  }
  return typeof value === 'string' && /^\d{1,2}:\d{2}/.test(value) ? value : undefined;
}

export const SLEEP_FROM = '22:00';
export const SLEEP_TO = '07:00';

/** Whether someone's asleep in there: during the hours set, or while the room's sensor is on. */
export function isAsleep(hass: HomeAssistant | undefined, config: RoomTileConfig, sensor: string | undefined): boolean {
  if (!hass || config.sleep === 'never' || !hasBed(roomKind(hass, config))) return false;
  if (config.sleep === 'sensor') return !!sensor && THERE.has(hass.states[sensor]?.state.toLowerCase() ?? '');
  const after = clockTime(config.sleep_from) ?? SLEEP_FROM;
  const before = clockTime(config.sleep_to) ?? SLEEP_TO;
  return conditionsMet([{ condition: 'time', after, before }], hass);
}

/** A light's own color, for the glow it gives; undefined for one that's just white. */
export function colorOf(s: HassEntity | undefined): string | undefined {
  const rgb = s?.attributes.rgb_color;
  return Array.isArray(rgb) && rgb.length === 3 && s?.attributes.color_mode !== 'color_temp' ? `rgb(${rgb.map(Number).join(' ')})` : undefined;
}

/** How far open a cover is, 0 to 1, whether or not it says. */
function openness(s: HassEntity): number {
  const position = Number(s.attributes.current_position ?? NaN);
  return Number.isFinite(position) ? position / 100 : ['closed', 'closing'].includes(s.state) ? 0 : 1;
}

/** What the thermostat is doing now, rather than what it's set to. */
function climateOf(s: HassEntity | undefined): RoomNow['climate'] {
  const action = s?.attributes.hvac_action;
  if (action === 'heating' || action === 'preheating') return 'heating';
  return action === 'cooling' ? 'cooling' : undefined;
}

export function roomNow(hass: HomeAssistant | undefined, config: RoomTileConfig, devices: RoomDevices): RoomNow {
  const state = (role: Role): HassEntity | undefined => (devices[role] ? hass?.states[devices[role]] : undefined);
  const lit = litLights(hass, devices.lights);
  const [fan, tv, speaker, vacuum, blinds, occupancy, thermostat] = (
    ['fan', 'tv', 'speaker', 'vacuum', 'blinds', 'occupancy', 'thermostat'] as const
  ).map(state);
  // A room with a thermostat and no sensor has the thermostat's.
  const degrees = parseFloat(String(state('temperature')?.state ?? (config.temperature === false ? '' : thermostat?.attributes.current_temperature)));
  return {
    on: lit.length,
    lamp: lit[0] ? brightness(lit[0]) : 0,
    glow: colorOf(lit[0]),
    // As a fan's own tile turns: 3 seconds at a crawl, 0.6 flat out.
    fan: fan && (isOn(fan) ? 3 - 2.4 * ((levelOf(fan) ?? 100) / 100) : 0),
    temperature: Number.isFinite(degrees) ? degrees : undefined,
    climate: climateOf(thermostat),
    tv: tv && !AWAY.has(tv.state),
    speaker: speaker && speaker.state === 'playing',
    vacuum:
      vacuum &&
      (['cleaning', 'returning'].includes(vacuum.state) ? 'cleaning' : ['paused', 'idle', 'error', 'on'].includes(vacuum.state) ? 'stopped' : 'docked'),
    blinds: blinds && openness(blinds),
    occupied: occupancy && THERE.has(occupancy.state.toLowerCase()),
    asleep: isAsleep(hass, config, devices.occupancy),
  };
}

/** What's going on in there, in words, the most telling first; its lights last. */
export function doing(now: RoomNow, devices: RoomDevices, config: RoomTileConfig): string[] {
  return [
    now.climate === 'heating' ? t('Heating') : now.climate === 'cooling' ? t('Cooling') : '',
    now.vacuum === 'cleaning' ? t('Cleaning') : '',
    // Asleep by the clock is a guess, which only a drawing should make.
    config.sleep === 'sensor' && now.asleep ? t('Asleep') : now.occupied ? t('Occupied') : '',
    now.tv ? t('TV on') : '',
    now.speaker ? t('Music playing') : '',
    devices.lights.length ? (now.on ? tn('{n} light on', '{n} lights on', now.on) : t('Lights off')) : '',
  ].filter(Boolean);
}
