import { css, html, nothing } from 'lit';
import { define } from '../define';
import { openDetail } from '../entity';
import { ACT_MS, Hold, endPress } from '../gesture';
import { t } from '../i18n';
import { icon } from '../icons';
import { formatTime } from '../time';
import { LaundryWatch, MACHINES, leftLabel, machineName, type Load, type Machine } from '../laundry';
import { DotCard, dotStyles } from '../nothing/card';
import { figure, pictogram } from '../nothing/dots';
import { ring } from '../nothing/gauges';
import { Story, storyStyles } from '../story/card';
import { laundry, laundryStyles } from '../story/laundry';
import { glass, tileBase } from '../theme';
import type { LaundryTileConfig } from '../types';
import { SizedTile } from './sized';
import { shownName } from './title';

/**
 * A washer and a dryer side by side, each with a panel that says what it's
 * doing. A load that's done stays so until its machine is held, which clears
 * it, or is started again. A tap opens the machine's details.
 */
export class LuxFrameLaundryTile extends SizedTile {
  declare config?: LaundryTileConfig;

  private _story = new Story(this, true);
  private _dots = new DotCard(this);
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
    const { machine, phase, says, left } = load;
    const name = machineName(machine);
    const done = phase === 'done';
    const { more, until } = this._saysOf(load, width < 120);
    const dot = (words: string) => (words ? html`<span>${`\u00a0· ${words}`}</span>` : nothing);
    // Roughly, at 15 pixels; without the width, its picture stands for its name.
    const fits = name.length * 8.7 < width - 24;
    return this._button(
      load,
      html`${glyph || !fits ? html`<span class="glyph">${icon(done && fits ? 'check' : machine, glyph ?? 22)}</span>` : nothing}
      ${fits ? html`<span class="load-name">${name}</span>` : nothing}
      ${tall
        ? html`<span class="load-says"><span>${says}</span></span>
            ${more ? html`<span class="load-says"><span>${more}</span>${dot(until)}</span>` : nothing}`
        : left === undefined
          ? html`<span class="load-says"><span>${says}</span>${dot(more)}</span>`
          : html`<span class="load-says"><span class="last"><span>${`${says} ·\u00a0`}</span><span>${more}</span></span>${dot(until)}</span>`}`,
    );
  }

  /** What goes with what a machine's doing: how long it has left, or its program, and when it'll be done. */
  private _saysOf({ phase, left, ends, cycle = '' }: Load, short = false): { more: string; until: string } {
    return {
      more: phase === 'done' ? t('Hold to clear') : left === undefined ? cycle : leftLabel(left, short),
      until: ends === undefined ? '' : t('done {time}', { time: formatTime(this.hass, new Date(ends)) }),
    };
  }

  /** In Nothing: a drum in dots, going round, with the minutes left in it, and its name beside or under it. */
  private _renderDrum(load: Load, width: number, height: number, most: number) {
    const { machine, phase, says, left } = load;
    const { dense, cell, small } = this._dots.size;
    const beside = width > height * 1.2 && width >= 150;
    const { more, until } = this._saysOf(load, width < (beside ? 200 : 130));
    const lines = [says, more, until].filter(Boolean).slice(0, most);
    // As if they all had as much to say, so their names come out level.
    const under = 7 * cell + 5 + most * (small * 1.3 + 2);
    const size = Math.round(beside ? Math.min(height, width * 0.52) : Math.min(width, height - under - 12));
    const over = beside ? 0 : Math.max(0, (height - size - 12 - under) / 2);
    const running = phase === 'running';
    const inside = Math.round(size * 0.3);
    const within =
      phase === 'done'
        ? html`<span class="nt-done">${pictogram('check', size * 0.3, dense)}</span>`
        : phase === 'error'
          ? pictogram('warning', inside, dense, 'hot')
          : left !== undefined
            ? figure(String(left), size * 0.56, inside, dense)
            : phase === 'paused'
              ? pictogram('pause', inside, dense)
              : icon(machine, Math.round(size * 0.4));
    return this._button(
      load,
      html`<span class="nt-dial" style="width: ${size}px; height: ${size}px; margin-top: ${over}px">
          ${ring(phase === 'done' ? 1 : left === undefined ? 0 : left / 60, { count: size > 150 ? 60 : 36, size: size > 150 ? 3.4 : 5, going: running && left === undefined, cls: running || phase === 'done' ? '' : 'resting' })}
          <span class="within">${within}</span>
        </span>
        <span class="nt-words">${this._dots.name(machineName(machine), beside ? width - size - 16 : width).words}${lines.map((line) => html`<span class="nt-says">${line}</span>`)}</span>`,
      beside ? 'beside' : '',
    );
  }

  /** All of a machine's part of the tile, to tap for its details, or hold once it's done. */
  private _button(load: Load, face: unknown, cls = '') {
    const { machine, phase, says, left, opens } = load;
    const done = phase === 'done';
    const { more, until } = this._saysOf(load);
    return html`<button class="load ${phase} ${cls} ${this._held === machine ? 'holding' : ''}"
      aria-label=${[machineName(machine), says, left === undefined ? more : leftLabel(left), until].filter(Boolean).join(', ')} aria-keyshortcuts=${done ? 'Delete' : nothing}
      @click=${() => openDetail(this, opens)}
      @pointerdown=${(e: PointerEvent) => this._down(e, load)}
      @pointermove=${this._move}
      @pointerup=${this._letGo}
      @pointercancel=${this._letGo}
      @pointerleave=${this._letGo}
      @contextmenu=${(e: Event) => done && e.preventDefault()}
      @keydown=${(e: KeyboardEvent) => done && e.key === 'Delete' && this._clear(machine)}>
      ${face}
    </button>`;
  }

  protected render() {
    const { config } = this;
    if (!config) return nothing;
    const loads = MACHINES.map((m) => this._watch.read(this.hass, config, m)).filter((l) => !!l);
    const [w, h] = this._story.box ?? [585, 419];
    if (!loads.length) {
      const none = t('No washer or dryer');
      if (this._dots.on) return this._dots.message(none);
      return this._story.on ? this._story.message(none) : html`<div class="tile glass missing muted">${none}</div>`;
    }
    const each = w / loads.length;
    const panels = (tall: boolean, glyph?: number) => loads.map((load) => this._renderLoad(load, each, tall, glyph));
    const label = config.name ?? t('Laundry');
    if (this._dots.on) {
      const size = this._dots.size;
      const gap = Math.round(size.pad * 0.8);
      // One over the other, on a card higher than it's wide.
      const stacked = size.h > size.w * 1.1 && loads.length > 1;
      const [across, down] = [size.w - size.pad * 2, size.h - size.pad * 2];
      const share = (whole: number) => (whole - gap * (loads.length - 1)) / loads.length;
      const [width, height] = stacked ? [across, share(down)] : [share(across), down];
      const most = width > height * 1.2 ? (width < 150 ? 0 : height < 110 || width < 200 ? 2 : 3) : height < 140 ? 1 : height < 220 ? 2 : loads.some((l) => l.ends !== undefined) ? 3 : 2;
      return this._dots.tile(
        loads.map((load) => this._renderDrum(load, width, height, most)),
        label,
        undefined,
        `deep nt-laundry ${stacked ? 'stacked' : ''}`,
      );
    }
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
        name: low && w < 230 ? undefined : shownName(config, label),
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
    dotStyles,
    css`
      .nt-laundry {
        gap: calc(var(--pad) * 0.8);
        cursor: auto;
      }

      .nt-laundry.stacked {
        flex-direction: column;
      }

      .nt .load {
        justify-content: flex-start;
        gap: 12px;
        padding: 0;
        border-radius: 18px;
      }

      .nt .load.beside {
        flex-direction: row;
        justify-content: flex-start;
        gap: 16px;
      }

      .nt .load .nt-words {
        max-width: 100%;
        align-items: center;
      }

      .nt .load.beside .nt-words {
        align-items: flex-start;
        text-align: left;
      }

      .nt .load.beside .nt-says {
        white-space: normal;
      }

      .nt .load .nt-says {
        max-width: 100%;
      }

      .nt .load:is(.off, .paused) .within {
        color: var(--dim);
      }

      .nt .load .resting .lit {
        stroke: var(--dim);
      }

      .nt .load .hot path {
        stroke: var(--red);
      }

      .nt .load.error .hot {
        animation: nt-blink 1.4s steps(1) infinite;
        animation-play-state: var(--lf-play, running);
      }

      @keyframes nt-blink {
        50% {
          opacity: 0.25;
        }
      }

      .nt-done {
        display: grid;
        place-items: center;
        width: 62%;
        height: 62%;
        border-radius: 50%;
        color: #fff;
        background: var(--red);
      }

      @media (prefers-reduced-motion: reduce) {
        .nt .load.error .hot {
          animation: none;
        }
      }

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
