import { html } from 'lit';
import { domainOf } from '../entity';
import { msg, t } from '../i18n';
import type { HassEntity, HomeAssistant, LiveWeatherTileConfig, Season } from '../types';
import { choices } from './room-rows';
import { entityRow, selectRow } from './rows';

// The live weather's settings: where it's from, sensors of one's own for what
// it is now, and what's put up for a time of the year.

type Set = (changes: Partial<Record<keyof LiveWeatherTileConfig, unknown>>) => void;
type Reading = 'temperature' | 'feels_like' | 'humidity' | 'wind';

const READINGS: Array<{ key: Reading; label: string; is: string[] }> = [
  { key: 'temperature', label: msg('Temperature'), is: ['temperature'] },
  { key: 'feels_like', label: msg('Feels like'), is: ['temperature'] },
  { key: 'humidity', label: msg('Humidity'), is: ['humidity'] },
  { key: 'wind', label: msg('Wind'), is: ['wind_speed', 'speed'] },
];

const SEASONS: Array<{ value: Season; label: string }> = [
  { value: 'christmas', label: msg('Christmas lights') },
  { value: 'new-year', label: msg('New Year’s fireworks') },
  { value: 'halloween', label: msg('Halloween') },
];

export function liveWeatherRows(hass: HomeAssistant | undefined, tile: LiveWeatherTileConfig, set: Set) {
  const { seasonal } = tile;
  const measures = (is: string[]) => (s: HassEntity) => domainOf(s.entity_id) === 'sensor' && is.includes(String(s.attributes.device_class));
  return html`
    <h3>${t('Weather')}</h3>
    <div class="group">
      ${entityRow(hass, t('Weather from'), tile.entity, ['weather'], t('The first one found'), (entity) => set({ entity }))}
      ${selectRow(
        t('Seasonal touches'),
        [{ value: '', label: t('In their season') }, { value: 'off', label: t('Off') }, ...SEASONS.map(({ value, label }) => ({ value, label: t(label) }))],
        seasonal === false ? 'off' : typeof seasonal === 'string' ? seasonal : '',
        (v) => set({ seasonal: v === 'off' ? false : v || undefined }),
        t('Christmas lights, fireworks at New Year and bats at Halloween. Choose one to see it now.'),
      )}
    </div>
    <h3>${t('Your own sensors')}</h3>
    <div class="group">
      ${READINGS.map(({ key, label, is }) =>
        selectRow(t(label), [{ value: '', label: t('From the weather') }, ...choices(hass, measures(is), tile[key])], tile[key] ?? '', (id) => set({ [key]: id || undefined })),
      )}
    </div>
    <p class="muted hint">${t('A weather station in the garden knows better than the forecast what it’s like right now.')}</p>
  `;
}
