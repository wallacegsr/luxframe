import { html, nothing } from 'lit';
import { domainOf } from '../entity';
import { msg, t } from '../i18n';
import { batterySensorOf, contactOf, doorDrawn, OPENINGS, type DoorKind } from '../locks';
import type { DrawingName } from '../story/drawings';
import type { HassEntity, HomeAssistant, LockTileConfig } from '../types';
import { foundRow } from './laundry-rows';
import { selectRow } from './rows';

// A lock's settings: which door it's on, and the sensors that go with it.

type Set = (changes: Partial<Record<keyof LockTileConfig, unknown>>) => void;

/** The doors there are, by the drawing that stands for each. */
const DOORS: Array<{ value: DrawingName; kind: DoorKind; label: string }> = [
  { value: 'front-door', kind: 'frontDoor', label: msg('Front door') },
  { value: 'back-door', kind: 'backDoor', label: msg('Back door') },
  { value: 'patio-door', kind: 'patioDoor', label: msg('Patio door') },
  { value: 'garage', kind: 'garage', label: msg('Garage door') },
  { value: 'gate', kind: 'gate', label: msg('Gate') },
  { value: 'shed', kind: 'shed', label: msg('Shed') },
  { value: 'car', kind: 'car', label: msg('Car') },
  { value: 'safe', kind: 'safe', label: msg('Safe|noun') },
  { value: 'lock', kind: 'lock', label: msg('Lock|noun') },
];

const couldOpen = (s: HassEntity): boolean => {
  const is = String(s.attributes.device_class);
  return domainOf(s.entity_id) === 'cover' ? ['garage', 'gate', 'door'].includes(is) : domainOf(s.entity_id) === 'binary_sensor' && OPENINGS.has(is);
};
const couldRunLow = (s: HassEntity): boolean => ['sensor', 'binary_sensor'].includes(domainOf(s.entity_id)) && s.attributes.device_class === 'battery';

/** `kind` is the door it has by itself, and `pictured` says it's chosen elsewhere, from Storybook's drawings. */
export function lockRows(hass: HomeAssistant | undefined, tile: LockTileConfig, kind: DoorKind, pictured: boolean, set: Set) {
  const own = DOORS.find((d) => d.kind === kind)!;
  return html`
    <h3>${t('Door')}</h3>
    <div class="group">
      ${pictured
        ? nothing
        : selectRow(
            t('Picture'),
            [{ value: '', label: t('Automatic: {name}', { name: t(own.label) }) }, ...DOORS.map(({ value, label }) => ({ value, label: t(label) }))],
            DOORS.find((d) => d.kind === doorDrawn(tile.drawing))?.value ?? '',
            (drawing) => set({ drawing: drawing || undefined }),
          )}
      ${foundRow(hass, t('Open or closed'), tile.door, contactOf(hass, tile.entity)?.entity_id, couldOpen, t('None'), (door) => set({ door }))}
      ${foundRow(hass, t('Battery'), tile.battery, batterySensorOf(hass, tile.entity)?.entity_id, couldRunLow, t('None'), (battery) => set({ battery }))}
    </div>
    <p class="muted hint">${t('With a sensor for the door, the picture opens when it does, and the tile warns when it’s locked while open. The battery shows once it’s low.')}</p>
  `;
}
