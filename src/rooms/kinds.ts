import { msg } from '../i18n';
import type { IconName } from '../icons';
import type { RoomKind } from '../types';

/** The kinds of room, in the order they're offered: each one's name, and its icon on LuxFrame's glass. */
export const ROOM_KINDS: Array<{ value: RoomKind; label: string; icon: IconName }> = [
  { value: 'living', label: msg('Living|room'), icon: 'sofa' },
  { value: 'dining', label: msg('Dining|room'), icon: 'table' },
  { value: 'kitchen', label: msg('Kitchen|room'), icon: 'pot' },
  { value: 'foyer', label: msg('Foyer|room'), icon: 'door' },
  { value: 'deck', label: msg('Deck|room'), icon: 'plant' },
  { value: 'kids', label: msg('Kids|room'), icon: 'blocks' },
  { value: 'study', label: msg('Study|room'), icon: 'desk' },
  { value: 'guest', label: msg('Guest|room'), icon: 'bed' },
  { value: 'master', label: msg('Master|room'), icon: 'bed-double' },
  { value: 'washroom', label: msg('Washroom|room'), icon: 'bath' },
  { value: 'plain', label: msg('Another room'), icon: 'room' },
];

export const kindOf = (kind: RoomKind) => ROOM_KINDS.find((one) => one.value === kind) ?? ROOM_KINDS[ROOM_KINDS.length - 1];

/**
 * Words in an area's name and the room they mean: English, then German,
 * French, Spanish, Italian and Dutch. The first that matches wins, so a guest
 * bathroom is a washroom and a kids' bedroom is the kids' room.
 */
const WORDS: Array<[RegExp, RoomKind]> = (
  [
    ['bath|washroom|wash room|shower|toilet|restroom|powder room|ensuite|en suite|lavatory|wc\\b|bad\\b|badezimmer|gästebad|dusche|salle de bain|douche|baño|ducha|aseo|bagno|doccia|badkamer', 'washroom'],
    ['deck\\b|patio|terrace|balcony|porch|veranda|terrasse|balkon|balcon|terraza|balcón|porche|terrazz|portico|terras\\b', 'deck'],
    // Anywhere else out of doors.
    ['outdoor|outside|exterior|(?:back|front|court)? ?yard\\b|garden(?! ?room)|lawn|driveway|pool\\b(?! ?(?:room|table))|außen|draußen|(?:vor)?garten(?!zimmer)|hof\\b|extérieur|jardin|cour\\b|jardín|esterno|giardino|cortile|buiten|(?:achter|voor)?tuin(?!kamer)|erf\\b', 'deck'],
    ['guest|spare|gäste|gast\\b|chambre d.ami|invité|invitad|huésped|ospiti|logeer|gasten', 'guest'],
    ['kid|child|nursery|baby|playroom|kinder|enfant|bébé|niñ|infantil|bambin|camerett', 'kids'],
    ['dining|ess(?:zimmer|platz)|salle à manger|comedor|sala da pranzo|eetkamer|eethoek', 'dining'],
    ['kitchen|küche|cuisine|cocina|cucina|keuken', 'kitchen'],
    ['office|study|desk|work(?:room|space)?\\b|büro|arbeit|bureau|oficina|despacho|estudio|ufficio|studio|kantoor|werkkamer', 'study'],
    ['hall|entry|entrance|foyer|corridor|landing|mudroom|flur|diele|eingang|entrée|couloir|pasillo|entrada|recibidor|ingresso|corridoio|gang\\b|inkom', 'foyer'],
    ['living|lounge|family|den\\b|sitting|wohn|stube|salon|séjour|salón|sala de estar|salotto|soggiorno|woon|zitkamer', 'living'],
    ['bed|master|schlaf|chambre|dormitorio|habitaci|camera|slaap', 'master'],
  ] as const
).map(([words, kind]) => [new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})`, 'u'), kind]);

/** The room an area's name says it is, in any of LuxFrame's languages; undefined for a garage, say, or "Upstairs". */
export function guessRoom(name: string): RoomKind | undefined {
  const lower = name.toLowerCase();
  return WORDS.find(([words]) => words.test(lower))?.[1];
}

/** Rooms with a bed for someone to be asleep in. */
export const hasBed = (kind: RoomKind): boolean => kind === 'master' || kind === 'guest' || kind === 'kids';
