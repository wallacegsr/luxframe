import { css, html } from 'lit';
import { t } from '../i18n';

// Editing a page that lists its tiles, as a room page lists its devices and
// the scenes page its scenes: while editing, the tiles wiggle as a grid's do,
// a tap opens one's settings, − takes it off, and + at the end adds one. The
// frame does the rest, as `luxframe-item-edit`, `-remove` and `-add`.

/** Which of a page's lists: a room page's `entities`, or `scenes`. */
export type ItemList = 'entities' | 'scenes';

export interface ItemDetail {
  list: ItemList;
  index: number;
}

function fire(host: HTMLElement, name: string, detail: unknown): void {
  host.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
}

/** Over a tile while editing: a tap opens its settings, − removes it. */
export function itemControls(host: HTMLElement, list: ItemList, index: number, label: string) {
  return html`<button class="shield" aria-label=${t('Edit {label}', { label })} @click=${() => fire(host, 'luxframe-item-edit', { list, index })}></button>
    <button class="remove" aria-label=${t('Remove {label}', { label })} @click=${() => fire(host, 'luxframe-item-remove', { list, index })}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M6 12h12" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
      </svg>
    </button>`;
}

/** At the end of the list while editing: adds one. */
export function addItem(host: HTMLElement, list: ItemList, label: string) {
  return html`<button class="add" aria-label=${label} @click=${() => fire(host, 'luxframe-item-add', { list })}>
    <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
    </svg>
  </button>`;
}

/** What a tile does while it can be moved. */
export const wiggle = css`
  @keyframes wiggle {
    from {
      transform: rotate(-0.7deg);
    }
    to {
      transform: rotate(0.7deg);
    }
  }
`;

export const editableStyles = css`
  .cell {
    position: relative;
    display: grid;
    min-width: 0;
  }

  :host([editing]) .cell {
    animation: wiggle 260ms ease-in-out infinite alternate;
    animation-delay: calc(var(--i, 0) * -97ms);
    animation-play-state: var(--lf-play, running);
  }

  .shield {
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 0;
    border: 0;
    border-radius: var(--lf-radius);
    background: transparent;
    cursor: pointer;
  }

  .shield:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--lf-accent);
  }

  .remove {
    position: absolute;
    top: -8px;
    left: -8px;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    color: var(--lf-text-active);
    background: var(--lf-surface-active);
    box-shadow: 0 2px 6px rgb(0 0 0 / 25%);
    cursor: pointer;
  }

  .add {
    display: grid;
    place-items: center;
    min-height: 120px;
    border: 2px dashed var(--lf-faint);
    border-radius: var(--lf-radius);
    color: var(--lf-text);
    background: transparent;
    font: inherit;
    cursor: pointer;
  }

  .add:focus-visible,
  .remove:focus-visible {
    outline: 3px solid var(--lf-accent);
    outline-offset: 2px;
  }

  ${wiggle}

  @media (prefers-reduced-motion: reduce) {
    :host([editing]) .cell {
      animation: none;
    }
  }
`;
