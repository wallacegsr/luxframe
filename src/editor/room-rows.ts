import { html, nothing } from 'lit';
import { findArea } from '../data';
import { domainOf, resolve } from '../entity';
import { inOrder } from '../house';
import { msg, t } from '../i18n';
import { icon } from '../icons';
import { SLEEP_FROM, SLEEP_TO, clockTime, plays, roomDevices, roomKind, type Role } from '../rooms/devices';
import { ROOM_KINDS, guessRoom, hasBed, kindOf } from '../rooms/kinds';
import type { HassEntity, HomeAssistant, RoomTileConfig } from '../types';
import { selectRow, type Choice } from './rows';

// A room's settings: which room it is, what's in it, and when someone's asleep.

type Set = (changes: Partial<Record<keyof RoomTileConfig, unknown>>) => void;

const any = (...domains: string[]) => (s: HassEntity) => domains.includes(domainOf(s.entity_id));

/** The devices a room has one of, as they're asked for, and what each could be. */
const DEVICES: Array<{ role: Role; label: string; could: (s: HassEntity) => boolean }> = [
  { role: 'fan', label: msg('Fan'), could: any('fan') },
  { role: 'temperature', label: msg('Temperature'), could: (s) => plays('temperature', s) },
  { role: 'thermostat', label: msg('Thermostat'), could: any('climate') },
  { role: 'tv', label: msg('TV'), could: any('media_player') },
  { role: 'speaker', label: msg('Speaker'), could: any('media_player') },
  { role: 'vacuum', label: msg('Vacuum'), could: any('vacuum') },
  { role: 'blinds', label: msg('Blinds'), could: any('cover') },
  { role: 'occupancy', label: msg('Occupancy sensor'), could: any('binary_sensor', 'input_boolean') },
];

export const NONE = 'none';

/** Entities that could do, by name; one set in YAML that Home Assistant doesn't have still shows. */
export function choices(hass: HomeAssistant | undefined, could: (s: HassEntity) => boolean, set?: string): Choice[] {
  const found = Object.values(hass?.states ?? {})
    .filter(could)
    .map((s) => ({ value: s.entity_id, label: resolve(hass, s.entity_id).name }))
    .sort((a, b) => inOrder(a.label, b.label));
  return set && !found.some((c) => c.value === set) ? [{ value: set, label: resolve(hass, set).name }, ...found] : found;
}

/** The area something's in, or none. */
export function areaRow(hass: HomeAssistant | undefined, chosen: string | undefined, set: (area?: string) => void) {
  const areas = Object.values(hass?.areas ?? {}).sort((a, b) => inOrder(a.name, b.name));
  const area = chosen ? findArea(hass, chosen) : undefined;
  return selectRow(
    t('Area'),
    [
      { value: '', label: t('None') },
      ...(chosen && !area ? [{ value: chosen, label: chosen }] : []),
      ...areas.map((a) => ({ value: a.area_id, label: a.name })),
    ],
    area?.area_id ?? chosen ?? '',
    (id) => set(id || undefined),
  );
}

/** Which area it is, and what kind of room. */
export function roomRows(hass: HomeAssistant | undefined, tile: RoomTileConfig, set: Set) {
  const area = tile.area ? findArea(hass, tile.area) : undefined;
  const guessed = guessRoom(area?.name ?? tile.area ?? '');
  return html`<div class="group">
    ${areaRow(hass, tile.area, (id) => set({ area: id }))}
    ${selectRow(
      t('Kind of room'),
      [
        ...(tile.area ? [{ value: '', label: t('{room}, from its name', { room: t(kindOf(guessed ?? 'plain').label) }) }] : []),
        ...ROOM_KINDS.map(({ value, label }) => ({ value, label: t(label) })),
      ],
      tile.room ?? (tile.area ? '' : 'plain'),
      (room) => set({ room: room || undefined }),
    )}
  </div>`;
}

/** The lights its button works: all there are in the area, or the ones chosen. */
function lightRows(hass: HomeAssistant | undefined, tile: RoomTileConfig, set: Set) {
  const chosen = tile.lights;
  const left = choices(hass, any('light', 'switch', 'input_boolean')).filter((c) => !chosen?.includes(c.value));
  const lights = (ids: string[]) => set({ lights: ids.length || !tile.area ? ids : undefined });
  return html`
    ${(chosen ?? []).map(
      (id) => html`<div class="line">
        <span class="line-text">${resolve(hass, id).name}</span>
        <button class="chip" aria-label=${t('Remove {name}', { name: resolve(hass, id).name })}
          @click=${() => lights(chosen!.filter((one) => one !== id))}>${icon('minus', 18)}</button>
      </div>`,
    )}
    ${selectRow(
      chosen?.length ? t('Another light') : t('Lights'),
      [
        { value: '', label: chosen?.length ? t('Add…') : chosen || !tile.area ? t('None') : t('All in the area') },
        ...(!chosen && tile.area ? [{ value: NONE, label: t('None') }] : []),
        ...(chosen && !chosen.length && tile.area ? [{ value: 'all', label: t('All in the area') }] : []),
        ...left,
      ],
      '',
      (id) => (id === NONE ? set({ lights: [] }) : id === 'all' ? set({ lights: undefined }) : id && lights([...(chosen ?? []), id])),
    )}
  `;
}

/** What's in the room: each thing found in its area, chosen here, or left out. */
export function roomDeviceRows(hass: HomeAssistant | undefined, tile: RoomTileConfig, set: Set) {
  // What's found is what there'd be with nothing chosen.
  const found = roomDevices(hass, { type: 'room', area: tile.area });
  return html`<div class="group">
      ${lightRows(hass, tile, set)}
      ${DEVICES.map(({ role, label, could }) => {
        const chosen = tile[role];
        const usual = found[role] ? resolve(hass, found[role]).name : undefined;
        return selectRow(
          t(label),
          [
            { value: '', label: usual ? t('{name}, from the area', { name: usual }) : t('None') },
            ...(usual ? [{ value: NONE, label: t('None') }] : []),
            ...choices(hass, could, chosen || undefined).filter((c) => c.value !== found[role] || c.value === chosen),
          ],
          chosen === false ? (usual ? NONE : '') : (chosen ?? ''),
          (id) => set({ [role]: id === NONE ? false : id || undefined }),
        );
      })}
    </div>
    <p class="muted hint">${tile.area ? t('Each is found in the room’s area, unless you choose another.') : t('With no area, choose what’s in the room.')}</p>`;
}

/** For a room with a bed: when someone's asleep in it. */
export function roomSleepRows(hass: HomeAssistant | undefined, tile: RoomTileConfig, set: Set) {
  if (!hasBed(roomKind(hass, tile))) return nothing;
  const sleep = tile.sleep ?? 'hours';
  const time = (label: string, key: 'sleep_from' | 'sleep_to', usual: string) => html`<label class="line">
    <span class="line-text">${label}</span>
    <input type="time" .value=${(clockTime(tile[key]) ?? usual).padStart(5, '0').slice(0, 5)}
      @change=${(e: Event) => {
        const value = (e.target as HTMLInputElement).value;
        set({ [key]: value === usual ? undefined : value || undefined });
      }} />
  </label>`;
  return html`
    <h3>${t('Someone asleep in bed')}</h3>
    <div class="group">
      ${selectRow(
        t('Asleep'),
        [
          { value: 'hours', label: t('At set hours') },
          { value: 'sensor', label: t('While the occupancy sensor is on') },
          { value: 'never', label: t('Never') },
        ],
        sleep,
        (value) => set({ sleep: value === 'hours' ? undefined : value }),
      )}
      ${sleep === 'hours' ? html`${time(t('From|time'), 'sleep_from', SLEEP_FROM)}${time(t('To|time'), 'sleep_to', SLEEP_TO)}` : nothing}
    </div>
    <p class="muted hint">${t('Storybook draws them in the bed.')}</p>
  `;
}
