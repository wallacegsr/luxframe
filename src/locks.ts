import { areaName, changedAgo, resolve, stateLabel } from './entity';
import { batteryOf, siblings } from './detail/vacuum';
import { t } from './i18n';
import { drawingNamed, type DrawingName } from './story/drawings';
import type { ThingKind } from './story/things';
import type { HassEntity, HomeAssistant, LockTileConfig } from './types';

// A lock as its tile needs it: whether it's locked, whether the door it's on
// is shut, how long it has been that way, and which door that is.

/** What a lock can be on. */
export type DoorKind = Extract<ThingKind, 'frontDoor' | 'backDoor' | 'patioDoor' | 'garage' | 'gate' | 'car' | 'shed' | 'safe' | 'lock'>;

/** Words in a name, in any of LuxFrame's languages, each where a word starts. */
const named = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})`, 'iu');
const NAMED: Array<[RegExp, DoorKind]> = [
  [named('garage|cochera|box auto|carport'), 'garage'],
  [named('patio|sliding|deck\\b|terrace|balcon|balkon|balcón|schiebe|terrass|coulissante|baie vitrée|véranda|corredera|terraza|scorrevole|terrazz|portafinestra|schuif|terras|veranda|glass'), 'patioDoor'],
  [named('gate\\b|gates\\b|gartent(?:ür|or)|hoftor|tor\\b|portail|portillon|verja|portón|cancell|poort|hek\\b'), 'gate'],
  [named('car\\b|auto\\b|vehicle|tesla|truck|van\\b|wagen|voiture|coche\\b|macchina'), 'car'],
  [named('shed\\b|barn|workshop|bike|cabin\\b|schuppen|gartenhaus|werkstatt|fahrrad|abri\\b|cabanon|atelier|cobertizo|taller|capanno|officina|schuur|berging|werkplaats|fiets'), 'shed'],
  [named('safe\\b|vault|cabinet|locker|tresor|schrank|coffre|armoire|caja fuerte|armario|cassaforte|armadi|kluis|kast\\b'), 'safe'],
  [named('back\\b|rear|side\\b|basement|cellar|laundry|mudroom|kitchen|hinter|keller|neben|waschküche|küche|arrière|cave\\b|buanderie|cuisine|trasera|sótano|lavadero|cocina|retro|cantina|lavanderia|cucina|achter|kelder|bijkeuken|keuken'), 'backDoor'],
];

/** The door a lock's on, by its name, then by the room it's in; the front door when neither says. */
export const doorNamed = (name: string, area = ''): DoorKind =>
  (NAMED.find(([words]) => words.test(name)) ?? (named('front|main|entr|haust|voordeur|ingresso|principal').test(name) ? undefined : NAMED.find(([words]) => words.test(area))))?.[1] ?? 'frontDoor';

/** The door a tile's lock is on, as far as its names tell. */
export const doorOf = (hass: HomeAssistant | undefined, { entity, name }: Pick<LockTileConfig, 'entity' | 'name'>): DoorKind =>
  doorNamed(resolve(hass, { entity, name }).name, areaName(hass, entity));

/** What other drawings have in common with a door, for the themes that have only those. */
const AS: Partial<Record<DrawingName, DoorKind>> = { door: 'backDoor', doorway: 'frontDoor', window: 'patioDoor', curtains: 'patioDoor' };
const DOORS = new Set<string>(['frontDoor', 'backDoor', 'patioDoor', 'garage', 'gate', 'car', 'shed', 'safe', 'lock']);

/** The door a drawing stands for, or a padlock for one that's of something else. */
export function doorDrawn(drawing: LockTileConfig['drawing']): DoorKind | undefined {
  const own = drawingNamed(drawing);
  return own && (DOORS.has(own.kind) ? (own.kind as DoorKind) : (AS[own.name] ?? 'lock'));
}

/** How low a battery is before it's said. */
const LOW = 20;
/** What says whether something's open. */
export const OPENINGS = new Set(['door', 'opening', 'garage_door', 'window']);

export interface LockNow {
  s: HassEntity;
  name: string;
  /** What Storybook draws for it, and the nearest to that there is in the other themes. */
  drawing: ThingKind;
  kind: DoorKind;
  locked: boolean;
  unlocked: boolean;
  /** On its way from one to the other. */
  busy: boolean;
  /** It can't be reached. */
  gone: boolean;
  /** Whether the door's open, when something says. */
  open?: boolean;
  /** Something's wrong: it's jammed, or it's locked with the door open. */
  alarm?: string;
  /** Its battery's low, in words. */
  low?: string;
  state: string;
  ago?: string;
}

const chosen = (hass: HomeAssistant | undefined, id: unknown): HassEntity | undefined => (typeof id === 'string' && id ? hass?.states[id] : undefined);

/** The sensor on a lock's device that says whether its door is open, if it has one. */
export const contactOf = (hass: HomeAssistant | undefined, lock: string): HassEntity | undefined =>
  siblings(hass, lock).find((o) => o.entity_id.startsWith('binary_sensor.') && OPENINGS.has(String(o.attributes.device_class)));

/** What says how a lock's battery is: one on its device that measures it, or only says that it's low. */
export const batterySensorOf = (hass: HomeAssistant | undefined, lock: string): HassEntity | undefined => {
  const all = siblings(hass, lock).filter((o) => o.attributes.device_class === 'battery');
  return all.find((o) => o.entity_id.startsWith('sensor.')) ?? all.find((o) => o.entity_id.startsWith('binary_sensor.'));
};

/** How low a battery is, in words, or nothing while it isn't. */
function lowBattery(hass: HomeAssistant | undefined, s: HassEntity, battery: LockTileConfig['battery']): string | undefined {
  if (battery === false) return undefined;
  const sensor = chosen(hass, battery) ?? batterySensorOf(hass, s.entity_id);
  if (sensor?.entity_id.startsWith('binary_sensor.')) return sensor.state === 'on' ? t('Battery low') : undefined;
  // Some locks say it themselves.
  const level = sensor ? parseFloat(sensor.state) : batteryOf(hass, s);
  return level !== undefined && level <= LOW ? t('Battery low, {n}%', { n: Math.round(level) }) : undefined;
}

/** How a tile's lock is now; undefined when there's none. */
export function lockNow(hass: HomeAssistant | undefined, config: LockTileConfig): LockNow | undefined {
  const s = chosen(hass, config.entity);
  if (!s) return undefined;
  const { name } = resolve(hass, { entity: s.entity_id, name: config.name });
  const own = drawingNamed(config.drawing);
  const kind = doorDrawn(config.drawing) ?? doorOf(hass, config);
  const contact = config.door === false ? undefined : (chosen(hass, config.door) ?? contactOf(hass, s.entity_id));
  const open = s.state === 'open' ? true : contact && ['on', 'off', 'open', 'closed'].includes(contact.state) ? contact.state === 'on' || contact.state === 'open' : undefined;
  const locked = s.state === 'locked';
  const busy = ['locking', 'unlocking', 'opening'].includes(s.state);
  return {
    s,
    name,
    drawing: own?.kind ?? kind,
    kind,
    locked,
    unlocked: s.state === 'unlocked' || s.state === 'open',
    busy,
    gone: s.state === 'unavailable',
    open,
    alarm: s.state === 'jammed' ? t('The lock is jammed') : locked && open ? t('Locked while open') : undefined,
    low: lowBattery(hass, s, config.battery),
    state: stateLabel(hass, s),
    ago: s.state === 'unavailable' || busy ? undefined : changedAgo(hass, s.last_changed),
  };
}
