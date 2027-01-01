import { html, nothing } from 'lit';
import { domainOf, resolve } from '../entity';
import { t } from '../i18n';
import { icon } from '../icons';
import { LIGHTLIKE, lightsOf, namedLights, refId } from '../lights';
import type { GroupLightRef, HomeAssistant, LightsTileConfig } from '../types';
import { areaRow, choices } from './room-rows';
import { selectRow } from './rows';

// A group of lights' settings: an area for all of its lights, or which lights
// they are, and in what order.

type Set = (changes: Partial<Record<keyof LightsTileConfig, unknown>>) => void;

export function lightsRows(hass: HomeAssistant | undefined, tile: LightsTileConfig, set: Set) {
  const chosen = namedLights(tile);
  const lights = (refs: GroupLightRef[]) => set({ lights: refs.length ? refs : undefined });
  const left = choices(hass, (s) => LIGHTLIKE.includes(domainOf(s.entity_id))).filter((c) => !chosen?.some((ref) => refId(ref) === c.value));
  // From an area to lights of one's own: the area's, to take from and add to.
  const start = () => set({ lights: lightsOf(hass, tile) });
  return html`
    <h3>${t('Lights')}</h3>
    <div class="group">
      ${areaRow(hass, tile.area, (area) => set({ area }))}
      ${(chosen ?? []).map((ref, i) => {
        const { name } = resolve(hass, ref);
        return html`<div class="line">
          <span class="line-text">${name}</span>
          <span class="buttons">
            ${i
              ? html`<button class="chip up" aria-label=${t('Move {name} up', { name })}
                  @click=${() => lights(chosen!.map((one, n) => (n === i - 1 ? ref : n === i ? chosen![i - 1] : one)))}>${icon('up', 18)}</button>`
              : nothing}
            <button class="chip" aria-label=${t('Remove {name}', { name })}
              @click=${() => lights(chosen!.filter((_, n) => n !== i))}>${icon('minus', 18)}</button>
          </span>
        </div>`;
      })}
      ${selectRow(
        chosen?.length ? t('Another light') : t('Lights'),
        [
          { value: '', label: chosen?.length ? t('Add…') : tile.area ? t('All in the area') : t('None') },
          ...(!chosen?.length && tile.area ? [{ value: 'some', label: t('Some of them…') }] : []),
          ...(chosen?.length && tile.area ? [{ value: 'all', label: t('All in the area') }] : []),
          ...left,
        ],
        '',
        (id) => (id === 'some' ? start() : id === 'all' ? set({ lights: undefined }) : id && lights([...(chosen ?? []), id])),
      )}
    </div>
    <p class="muted hint">${t('Choose an area for all of its lights, or the lights themselves. A light group on its own shows the lights in it.')}</p>
  `;
}
