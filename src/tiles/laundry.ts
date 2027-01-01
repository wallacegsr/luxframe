import { css, html, nothing } from 'lit';
import { define } from '../define';
import { openDetail } from '../entity';
import { ACT_MS, Hold, endPress } from '../gesture';
import { t } from '../i18n';
import { icon } from '../icons';
import { formatTime } from '../time';
import { LaundryWatch, MACHINES, leftLabel, machineName, type Load, type Machine } from '../laundry';
import { Story, storyStyles } from '../story/card';
import { laundry, laundryStyles } from '../story/laundry';
import { glass, tileBase } from '../theme';
import type { LaundryTileConfig } from '../types';
import { SizedTile } from './sized';

/**
 * A washer and a dryer side by side, each with a panel that says what it's
 * doing. A load that's done stays so until its machine is held, which clears
 * it, or is started again. A tap opens the machine's details.
 */
export class LuxFrameLaundryTile extends SizedTile {
  declare config?: LaundryTileConfig;

  private _story = new Story(this, true);
  private _watch = new LaundryWatch(this);
  /** The machine a finger is holding, to clear it. */
  private _held?: Machine;
  private _hold = new Hold(() => {
    endPress();
    this._clear(this._held);
  }, ACT_MS);

  private _clear(machine: Machine | undefined): void {
    this._letGo();
    if (machine && this.config) this._watch.clear(this.hass, this.config, machine);
  }

  private _letGo(): void {
    this._hold.cancel();
    this._held = undefined;
    this.requestUpdate();
  }

  private _down(e: PointerEvent, load: Load): void {
    // Until there's something to clear, a hold is the page's.
    if (e.button !== 0 || load.phase !== 'done' || !this._hold.down(e)) return;
    this._held = load.machine;
    this.requestUpdate();
  }

  private _move(e: PointerEvent): void {
    this._hold.move(e);
    if (this._held && !this._hold.waiting) this._letGo();
  }

  /** One machine's panel, this many pixels wide, and its icon if there's to be one. A `tall` one has three lines. */
  private _renderLoad(load: Load, width: number, tall: boolean, glyph?: number) {
    const { machine, phase, says, left, ends, cycle = '', opens } = load;
    const name = machineName(machine);
    const done = phase === 'done';
    const more = done ? t('Hold to clear') : left === undefined ? cycle : leftLabel(left, width < 120);
    const until = ends === undefined ? '' : t('done {time}', { time: formatTime(this.hass, new Date(ends)) });
    const dot = (words: string) => (words ? html`<span>${`\u00a0· ${words}`}</span>` : nothing);
    // Roughly, at 15 pixels; without the width, its picture stands for its name.
    const fits = name.length * 8.7 < width - 24;
    return html`<button class="load ${phase} ${this._held === machine ? 'holding' : ''}"
      aria-label=${[name, says, left === undefined ? more : leftLabel(left), until].filter(Boolean).join(', ')} aria-keyshortcuts=${done ? 'Delete' : nothing}
      @click=${() => openDetail(this, opens)}
      @pointerdown=${(e: PointerEvent) => this._down(e, load)}
      @pointermove=${this._move}
      @pointerup=${this._letGo}
      @pointercancel=${this._letGo}
      @pointerleave=${this._letGo}
      @contextmenu=${(e: Event) => done && e.preventDefault()}
      @keydown=${(e: KeyboardEvent) => done && e.key === 'Delete' && this._clear(machine)}>
      ${glyph || !fits ? html`<span class="glyph">${icon(done && fits ? 'check' : machine, glyph ?? 22)}</span>` : nothing}
      ${fits ? html`<span class="load-name">${name}</span>` : nothing}
      ${tall
        ? html`<span class="load-says"><span>${says}</span></span>
            ${more ? html`<span class="load-says"><span>${more}</span>${dot(until)}</span>` : nothing}`
        : left === undefined
          ? html`<span class="load-says"><span>${says}</span>${dot(more)}</span>`
          : html`<span class="load-says"><span class="last"><span>${`${says} ·\u00a0`}</span><span>${more}</span></span>${dot(until)}</span>`}
    </button>`;
  }

  protected render() {
    const { config } = this;
    if (!config) return nothing;
    const loads = MACHINES.map((m) => this._watch.read(this.hass, config, m)).filter((l) => !!l);
    const [w, h] = this._story.box ?? [585, 419];
    if (!loads.length) {
      const none = t('No washer or dryer');
      return this._story.on ? this._story.message(none) : html`<div class="tile glass missing muted">${none}</div>`;
    }
    const each = w / loads.length;
    const panels = (tall: boolean, glyph?: number) => loads.map((load) => this._renderLoad(load, each, tall, glyph));
    const label = config.name ?? t('Laundry');
    const low = h < 166;
    if (!this._story.on) {
      return html`<div class="tile glass loads ${h < 150 ? 'short' : h > 260 && each > 200 ? 'large' : ''} ${each < 110 ? 'narrow' : ''}" role="group" aria-label=${label}>${panels(h > 190, h > 260 && each > 200 ? 52 : 30)}</div>`;
    }
    // The floor is a fifth of the card, and has to hold three lines.
    const tall = h >= 388;
    return this._story.tile(
      {
        ...laundry(loads, low ? 'low' : h < 260 ? 'small' : 'full'),
        // On a small one the machines need the width, and have their own names under them.
        name: low && w < 230 ? undefined : label,
        lit: loads.some((l) => l.phase !== 'off'),
        works: html`<div class="loads ${tall ? 'tall' : ''}">${panels(tall)}</div>`,
      },
      label,
    );
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    laundryStyles,
    css`
      .missing {
        display: grid;
        place-items: center;
        padding: 14px;
        text-align: center;
      }

      .loads {
        display: flex;
        gap: 8px;
      }

      .load {
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 0 5px;
        border: 0;
        color: inherit;
        background: none;
        font: inherit;
        line-height: 1.22;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        transition:
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .load:focus-visible {
        outline: 3px solid var(--lf-accent);
        outline-offset: -3px;
      }

      .load-name,
      .load-says span:not(.last) {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .load-name {
        font-weight: 600;
      }

      /* One line, with as much on it as there's the width for: what doesn't fit goes to a second, out of sight. */
      .load-says,
      .last {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-content: flex-start;
        max-width: 100%;
        height: 1.22em;
        overflow: hidden;
      }

      /* How long it has left says more than what it's doing. */
      .last {
        align-content: flex-end;
      }

      /* Fills while it's held, and is cleared when it's full. */
      .load::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: currentColor;
        opacity: 0;
        transform: scaleX(0);
        transform-origin: 0 50%;
        pointer-events: none;
      }

      .load.holding::after {
        opacity: 0.18;
        transform: scaleX(1);
        transition: transform ${ACT_MS}ms linear;
      }

      /* ---- LuxFrame's glass ---- */

      .glass.loads {
        padding: 10px;
      }

      .glass .load {
        gap: 2px;
        border-radius: calc(var(--lf-radius) - 8px);
        background: color-mix(in srgb, currentColor 6%, transparent);
      }

      .glass .glyph {
        display: grid;
        margin-bottom: 6px;
        opacity: 0.75;
      }

      .glass .load-name {
        font-size: 17px;
      }

      .glass .load-says {
        font-size: 15px;
        opacity: 0.75;
      }

      .glass.short .glyph {
        margin-bottom: 0;
      }

      .glass.narrow .load-name {
        font-size: 15px;
      }

      .glass.large .glyph {
        margin-bottom: 10px;
      }

      .glass.large .load-name {
        font-size: 24px;
      }

      .glass.large .load-says {
        font-size: 18px;
      }

      .glass .load:is(.running, .paused) {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      .glass .load:is(.running, .paused) .glyph {
        color: var(--lf-accent);
        opacity: 1;
      }

      .glass .load.done {
        background: color-mix(in srgb, var(--lf-success) 24%, transparent);
        box-shadow:
          inset 0 0 0 2px var(--lf-success),
          0 0 14px color-mix(in srgb, var(--lf-success) 45%, transparent);
      }

      .glass .load.done .glyph {
        padding: 3px;
        border-radius: 50%;
        color: #fff;
        background: var(--lf-success);
        opacity: 1;
      }

      .glass .load.error {
        box-shadow: inset 0 0 0 2px var(--lf-danger);
      }

      .glass .load.error .glyph {
        color: var(--lf-danger);
        opacity: 1;
      }

      /* ---- Storybook: on the floor, each under its own machine ---- */

      .story .story-floor {
        padding: 0 6px;
      }

      .story .works,
      .story .loads {
        flex: 1;
        min-width: 0;
      }

      .story .load {
        height: var(--button);
        border-radius: calc(var(--button) * 0.24);
        color: #fff3dc;
        background: #8a5a22;
      }

      /* The machine over it is part of it. */
      .story .load::before {
        content: '';
        position: absolute;
        inset: -800px 0 0;
      }

      .story .load-name {
        font-size: max(15px, calc(var(--type) * 0.84));
      }

      .story .load-says {
        font-size: var(--small);
      }

      .story .tall .load-says {
        font-size: min(var(--small), calc((var(--button) - var(--type) * 1.03 - 6px) / 2.5));
      }

      /* Yellow is on and brown is off, as on a button; green is done. */
      .story .load:is(.running, .paused) {
        color: #2b1a0e;
        background: #ffdb80;
      }

      .story .load.done {
        color: #0f2b18;
        background: #8fd6a1;
      }

      .story .load.error {
        color: #fff4ea;
        background: #b8402a;
      }
    `,
  ];
}

define('luxframe-laundry-tile', LuxFrameLaundryTile);
