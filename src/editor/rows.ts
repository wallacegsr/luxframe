import { css, html, nothing } from 'lit';
import { resolve } from '../entity';
import { allOf, inOrder } from '../house';
import { msg } from '../i18n';
import type { HomeAssistant } from '../types';

// Settings as rows on a card, as Customize and an alert's settings show them:
// a name on the left, and a switch or the choice made on the right.

/** Under "Live video", for a camera's tile and the Cameras page. */
export const LIVE_NOTE = msg('Up to four play at once; the rest show pictures');

export interface Choice {
  value: string;
  label: string;
}

/** Something that's on or off. */
export function switchRow(label: string, on: boolean, set: (on: boolean) => void, note?: string) {
  return html`<div class="line">
    <span class="line-text">${label}${note ? html`<span class="sub">${note}</span>` : nothing}</span>
    <button class="switch" role="switch" aria-checked=${on} aria-label=${label} @click=${() => set(!on)}></button>
  </div>`;
}

/** One of a few choices, showing the one chosen; a tap lists the rest. */
export function selectRow(label: string, options: Choice[], value: string, set: (value: string) => void, note?: string) {
  return html`<label class="line">
    <span class="line-text">${label}${note ? html`<span class="sub">${note}</span>` : nothing}</span>
    <span class="pick">
      <select @change=${(e: Event) => set((e.target as HTMLSelectElement).value)}>
        ${options.map((o) => html`<option value=${o.value} .selected=${o.value === value}>${o.label}</option>`)}
      </select>
      <span class="chevron" aria-hidden="true">›</span>
    </span>
  </label>`;
}

/** An entity, from the ones that would do. */
export function entityRow(
  hass: HomeAssistant | undefined,
  label: string,
  value: string | undefined,
  domains: string[],
  none: string,
  set: (id?: string) => void,
  note?: string,
) {
  const found = domains
    .flatMap((domain) => allOf(hass, domain))
    .map((s) => ({ value: s.entity_id, label: resolve(hass, s.entity_id).name }))
    .sort((a, b) => inOrder(a.label, b.label));
  // One set in YAML that Home Assistant doesn't have still shows.
  if (value && !found.some((c) => c.value === value)) found.unshift({ value, label: resolve(hass, value).name });
  return selectRow(
    label,
    [{ value: '', label: none }, ...found],
    value ?? '',
    (id) => set(id || undefined),
    note,
  );
}

export const rowStyles = css`
  /* Settings that belong together, as rows on one card. */
  .group {
    border-radius: var(--lf-radius-s);
    background: var(--lf-control-row);
  }

  /* Two with no heading between them. */
  .group + .group {
    margin-top: 18px;
  }

  .line {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 4px 8px 4px 16px;
    font-size: 17px;
    box-sizing: border-box;
  }

  .line + .line {
    border-top: 1px solid color-mix(in srgb, var(--lf-text) 9%, transparent);
  }

  .line-text {
    flex: 1;
    min-width: 0;
    /* Some languages have one long word for a few of English's. */
    hyphens: auto;
    overflow-wrap: break-word;
  }

  /* A row with buttons that go under its name where there's no room beside it. */
  .line.wraps {
    flex-wrap: wrap;
    padding-block: 8px;
  }

  .line.wraps .line-text {
    flex-basis: 9em;
  }

  .line .buttons {
    display: flex;
    gap: 6px;
  }

  .line .sub {
    display: block;
    font-size: 13px;
    color: var(--lf-muted);
  }

  /* A row whose control goes under its name. */
  .line.tall {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 12px 16px;
  }

  .line .chip {
    flex: none;
    margin-right: 6px;
    font-size: 15px;
  }

  .line > .switch,
  .line > input[type='color'] {
    margin-right: 8px;
  }

  .line .stepper {
    background: none;
  }

  /* The choice made, and a chevron: a tap lists the others. */
  .pick {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 62%;
    display: flex;
    align-items: center;
    gap: 4px;
    padding-right: 8px;
    color: var(--lf-muted);
  }

  .pick select {
    width: auto;
    min-width: 0;
    max-width: 100%;
    min-height: 44px;
    padding: 0 4px;
    color: inherit;
    background: none;
    text-align: right;
    text-align-last: right;
    text-overflow: ellipsis;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
  }

  /* A time of day, as plain as the choices are. */
  .line input[type='time'] {
    min-height: 44px;
    padding: 0 8px;
    border: 0;
    color: var(--lf-muted);
    background: none;
    font: inherit;
    font-variant-numeric: tabular-nums;
  }

  .foot {
    margin: 10px 4px 0;
  }

  .chevron {
    flex: none;
    font-size: 24px;
    line-height: 1;
    color: var(--lf-faint);
  }
`;
