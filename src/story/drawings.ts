import { msg } from '../i18n';
import { domainOf } from '../entity';
import type { ThingKind, ThingNow } from './things';

// The drawings there are to choose from, for a tile whose name and room
// suggest the wrong one. Any of them goes with any device.

const ALL = [
  ['floor-lamp', 'lamp', msg('Floor lamp')],
  ['bedside-lamp', 'bedsideLamp', msg('Bedside lamp')],
  ['table-lamp', 'tableLamp', msg('Table lamp')],
  ['desk-lamp', 'deskLamp', msg('Desk lamp')],
  ['ceiling-light', 'ceilingLight', msg('Ceiling light')],
  ['pendant', 'pendant', msg('Pendant light')],
  ['porch-light', 'porchLight', msg('Porch light')],
  ['string-lights', 'stringLights', msg('String lights')],
  ['christmas-tree', 'tree', msg('Christmas tree')],
  ['wall-switch', 'wallSwitch', msg('Wall switch')],
  ['coffee', 'coffee', msg('Coffee')],
  ['fan', 'fan', msg('Fan')],
  ['radiator', 'climate', msg('Radiator')],
  ['tv', 'telly', msg('TV')],
  ['speaker', 'speaker', msg('Speaker')],
  ['curtains', 'curtains', msg('Curtains')],
  ['blinds', 'slats', msg('Blinds')],
  ['window', 'openWindow', msg('Window')],
  ['door', 'door', msg('Door')],
  ['front-door', 'frontDoor', msg('Front door')],
  ['back-door', 'backDoor', msg('Back door')],
  ['patio-door', 'patioDoor', msg('Patio door')],
  ['gate', 'gate', msg('Gate')],
  ['car', 'car', msg('Car')],
  ['shed', 'shed', msg('Shed')],
  ['safe', 'safe', msg('Safe|noun')],
  ['doorway', 'person', msg('Doorway')],
  ['garage', 'garage', msg('Garage door')],
  ['lock', 'lock', msg('Lock|noun')],
  ['button', 'button', msg('Button')],
  ['candles', 'mood', msg('Candles')],
  ['dinner', 'dinner', msg('Dinner')],
  ['bedtime', 'bedtime', msg('Bedtime')],
  ['sunrise', 'sunup', msg('Sunrise')],
  ['leaving', 'leaving', msg('Leaving home')],
  ['gauge', 'gauge', msg('Gauge')],
  ['thermometer', 'thermometer', msg('Temperature')],
  ['water', 'jar', msg('Humidity')],
  ['battery', 'battery', msg('Battery')],
  ['vacuum', 'vacuum', msg('Vacuum')],
  ['alarm', 'keypad', msg('Alarm')],
  ['sideboard', 'other', msg('Sideboard')],
] as const satisfies ReadonlyArray<readonly [name: string, kind: ThingKind, label: string]>;

export type DrawingName = (typeof ALL)[number][0];
export interface Drawing {
  name: DrawingName;
  kind: ThingKind;
  label: string;
}
export const DRAWINGS: Drawing[] = ALL.map(([name, kind, label]) => ({ name, kind, label }));

/** The one a config names, however it's written ("String Lights" too); undefined for none, or one there isn't. */
export function drawingNamed(name: unknown): Drawing | undefined {
  if (typeof name !== 'string') return undefined;
  const plain = name.trim().toLowerCase().replace(/[\s_]+/g, '-');
  return DRAWINGS.find((d) => d.name === plain);
}

const MOODS: DrawingName[] = ['button', 'candles', 'dinner', 'bedtime', 'sunrise', 'leaving', 'tv', 'string-lights'];
const PLUGS: DrawingName[] = ['wall-switch', 'floor-lamp', 'string-lights', 'christmas-tree', 'coffee', 'fan', 'radiator', 'tv', 'speaker'];
const READINGS: DrawingName[] = ['gauge', 'thermometer', 'water', 'battery'];
/** What a device of each kind most likely looks like, offered before the rest. */
const LIKELY: Record<string, DrawingName[]> = {
  light: ['floor-lamp', 'bedside-lamp', 'table-lamp', 'desk-lamp', 'ceiling-light', 'pendant', 'porch-light', 'string-lights', 'christmas-tree'],
  switch: PLUGS,
  input_boolean: PLUGS,
  cover: ['curtains', 'blinds', 'window', 'door', 'garage'],
  lock: ['front-door', 'back-door', 'patio-door', 'garage', 'gate', 'shed', 'car', 'safe', 'lock'],
  fan: ['fan', 'wall-switch'],
  media_player: ['tv', 'speaker'],
  climate: ['radiator', 'fan'],
  scene: MOODS,
  script: MOODS,
  automation: MOODS,
  button: MOODS,
  input_button: MOODS,
  sensor: READINGS,
  number: READINGS,
  input_number: READINGS,
  binary_sensor: ['doorway', 'door', 'window', 'garage', 'lock'],
};
export const likely = (entityId: string | undefined): DrawingName[] => (entityId ? LIKELY[domainOf(entityId)] : MOODS) ?? [];

/**
 * How a device is, for a drawing that isn't its kind's own: what it can't say
 * itself goes by whether it's on, so a radiator on a smart plug warms up with it.
 */
export function inAnother(now: ThingNow): ThingNow {
  const on = !!now.active;
  const level = now.level ?? (on ? now.lamp || 1 : 0);
  return {
    ...now,
    level,
    on: now.on || (on ? 1 : 0),
    lamp: now.lamp || (on ? level : 0),
    fan: now.fan || (on ? 1.4 : 0),
    tv: now.tv ?? on,
    blinds: now.blinds ?? level,
    air: now.air ?? (on ? 'heating' : undefined),
    vacuum: now.vacuum ?? (on ? 'cleaning' : 'docked'),
  };
}
