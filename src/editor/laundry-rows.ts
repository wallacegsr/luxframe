import { html, nothing } from 'lit';
import { resolve } from '../entity';
import { t } from '../i18n';
import { MACHINES, couldSayDone, couldSayWhen, couldTell, isCalled, machineName, sourcesOf } from '../laundry';
import type { HassEntity, HomeAssistant, LaundryTileConfig } from '../types';
import { NONE, choices } from './room-rows';
import { selectRow } from './rows';

// A washer's and a dryer's settings: what each is read from, which is found by
// its name unless it's chosen here.

type Set = (changes: Partial<Record<keyof LaundryTileConfig, unknown>>) => void;

/** One thing that's read from somewhere: what was found, another that could do, or none. */
export function foundRow(
  hass: HomeAssistant | undefined,
  label: string,
  chosen: string | false | undefined,
  found: string | undefined,
  could: (s: HassEntity) => boolean,
  none: string,
  set: (value: string | false | undefined) => void,
) {
  return selectRow(
    label,
    [
      { value: '', label: found ? t('Found: {name}', { name: resolve(hass, found).name }) : none },
      ...(found ? [{ value: NONE, label: none }] : []),
      ...choices(hass, could, chosen || undefined).filter((c) => c.value !== found || c.value === chosen),
    ],
    chosen === false ? (found ? NONE : '') : (chosen ?? ''),
    (id) => set(id === NONE ? false : id || undefined),
  );
}

export function laundryRows(hass: HomeAssistant | undefined, tile: LaundryTileConfig, set: Set) {
  return html`${MACHINES.map((machine) => {
    const chosen = tile[machine];
    // What there'd be with nothing chosen, and what goes with the machine that is.
    const usual = sourcesOf(hass, { type: 'laundry' }, machine);
    const found = sourcesOf(hass, { type: 'laundry', [machine]: chosen }, machine);
    return html`
      <h3>${machineName(machine)}</h3>
      <div class="group">
        ${foundRow(hass, t('What it’s doing'), chosen, usual.entity, couldTell, t('None'), (value) => set({ [machine]: value }))}
        ${found.entity
          ? html`${foundRow(hass, t('Time left'), tile[`${machine}_time`], found.time, couldSayWhen, t('None'), (value) => set({ [`${machine}_time`]: value }))}
              ${foundRow(hass, t('Done while this is on'), tile[`${machine}_done`], found.done, couldSayDone, t('None, LuxFrame keeps track'), (value) =>
                set({ [`${machine}_done`]: value }),
              )}
              ${foundRow(hass, t('A tap opens'), tile[`${machine}_details`], undefined, (s) => isCalled(machine, s) && s.entity_id !== found.entity, resolve(hass, found.entity).name, (value) =>
                set({ [`${machine}_details`]: value }),
              )}`
          : nothing}
      </div>
    `;
  })}
  <p class="muted hint">
    ${t('What it’s doing can be its state, a plug that measures its power, or anything that’s on while it runs.')}
    ${t('A finished load stays done until you hold its machine, on each screen for itself. With a toggle helper that’s on while a load waits, clearing it on one clears it on all.')}
  </p>`;
}
