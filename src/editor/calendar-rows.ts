import { html, nothing } from 'lit';
import { calendarColor, calendarsOf, ownColor } from '../data';
import { resolve } from '../entity';
import { allOf } from '../house';
import { t, tn } from '../i18n';
import { icon } from '../icons';
import type { CalendarRef, CalendarTileConfig, CardTheme, HomeAssistant } from '../types';
import { entityRow, selectRow, switchRow } from './rows';

// A calendar tile's settings: what it shows, the days of a week, and which
// calendars are on it, each in a color of its own.

type Set = (changes: Partial<Record<keyof CalendarTileConfig, unknown>>) => void;

const DAYS = [3, 4, 5, 6, 7, 10, 14];
const HEX = /^#[0-9a-f]{6}$/i;

/** What there is to set depends on the theme it's drawn in. */
export function calendarRows(hass: HomeAssistant | undefined, tile: CalendarTileConfig, theme: CardTheme, set: Set) {
  const { view, weather, entities: refs } = tile;
  const days = Number(tile.days) || 7;
  const shown = calendarsOf(hass, refs);
  const usual = calendarsOf(hass);
  const every = allOf(hass, 'calendar').map((s) => s.entity_id).sort();
  /** One more, where it was if they're as they come, or else last. */
  const add = (id: string): string[] => {
    const inOrder = usual.filter((one) => one === id || shown.includes(one));
    return inOrder.length > shown.length && inOrder.filter((one) => one !== id).every((one, i) => one === shown[i]) ? inOrder : [...shown, id];
  };
  const keep = (ids: string[], color?: { id: string; is?: string }) => {
    const next = ids.map((id): CalendarRef => {
      const own = color?.id === id ? color.is : ownColor(refs, id);
      return own ? { entity: id, color: own } : id;
    });
    // All of them as they come needs no list, and then has the ones added later too.
    set({ entities: next.length === usual.length && next.every((ref, i) => ref === usual[i]) ? undefined : next });
  };
  return html`
    <h3>${t('Calendar')}</h3>
    <div class="group">
      ${selectRow(
        t('View'),
        [
          { value: 'upcoming', label: t('Up next') },
          { value: 'week', label: t('Week') },
          { value: 'month', label: t('Month') },
        ],
        view ?? 'upcoming',
        (v) => set({ view: v === 'upcoming' ? undefined : v }),
        view === 'month' ? t('On a small or wide tile, what’s up next instead') : undefined,
      )}
      ${view === 'week'
        ? html`${selectRow(
            t('Days'),
            [...new Set([...DAYS, days])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: tn('{n} day', '{n} days', n) })),
            String(days),
            (v) => set({ days: v === '7' ? undefined : Number(v) }),
            t('From today, as many as the tile has room for'),
          )}
          ${entityRow(hass, t('Weather'), weather, ['weather'], t('None'), (id) => set({ weather: id }), t('Each day’s, beside its date'))}`
        : nothing}
      ${theme === 'storybook'
        ? switchRow(t('Bar along the bottom'), tile.footer !== false, (on) => set({ footer: on ? undefined : false }), t('With the date and what’s next; off, there’s more room for the rest'))
        : nothing}
    </div>
    ${every.length
      ? html`<h3>${t('Calendars')}</h3>
          <div class="group">
            ${[...shown, ...every.filter((id) => !shown.includes(id))].map((id) => {
              const { name } = resolve(hass, id);
              const on = shown.includes(id);
              const own = ownColor(refs, id);
              // In Nothing, a calendar has no color until it's given one.
              const color = own ?? (theme === 'nothing' ? undefined : calendarColor(shown, id, refs));
              return html`<div class="line">
                <span class="line-text">${name}</span>
                ${on && own
                  ? html`<button class="chip" aria-label=${t('{name}: its usual color', { name })} @click=${() => keep(shown, { id })}>${icon('refresh', 18)}</button>`
                  : nothing}
                ${on
                  ? html`<label class="calendar-color" style="--swatch: ${color ?? 'transparent'}">
                      <input type="color" aria-label=${t('Color of {name}', { name })} .value=${color && HEX.test(color) ? color : '#ff9f0a'}
                        @change=${(e: Event) => keep(shown, { id, is: (e.target as HTMLInputElement).value })} />
                    </label>`
                  : nothing}
                <button class="switch" role="switch" aria-checked=${on} aria-label=${name} ?disabled=${on && shown.length === 1}
                  @click=${() => keep(on ? shown.filter((one) => one !== id) : add(id))}></button>
              </div>`;
            })}
          </div>`
      : nothing}
  `;
}
