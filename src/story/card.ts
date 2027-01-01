import { css, html, nothing, type ReactiveController, type ReactiveControllerHost } from 'lit';
import { guard } from 'lit/directives/guard.js';
import { CardThemeWatch } from '../card-theme';
import { areaName } from '../entity';
import type { RoomNow } from '../rooms/devices';
import { guessRoom } from '../rooms/kinds';
import type { HomeAssistant, RoomKind } from '../types';
import { zoomOf } from '../zoom';
import { objectStyles } from './objects-styles';
import { isSky, paletteStyle, sceneStyles, type Wall } from './palette';
import { drawScene, floorFor, stageOf, wallFor, type Corner, type Scene } from './stage';

// A tile as Storybook draws it: its name on the wall, its drawing, and on the
// floor how it is and its buttons. Each tile says what's in it; how large
// everything is, and where, is worked out here.

/** Where tiles keep LuxFrame's glass, whatever the theme. */
const POPUPS = new Set(['luxframe-detail', 'luxframe-popover', 'luxframe-quick-panel']);

function inPopup(host: Element): boolean {
  for (let at: Node | null = host; at; at = at.parentNode ?? (at as ShadowRoot).host ?? null) {
    if (POPUPS.has((at as Element).localName)) return true;
  }
  return false;
}

/** The wall of the room a device is in, if there's one for it. */
export function wallOf(hass: HomeAssistant | undefined, entityId: string | undefined): RoomKind | undefined {
  const area = entityId ? areaName(hass, entityId) : undefined;
  return area ? guessRoom(area) : undefined;
}

/** Nothing in particular: a room with everything off. */
export const QUIET: RoomNow = { on: 0, lamp: 0, asleep: false };

export interface StoryView {
  wall: Wall;
  /** What's drawn, and how high it reaches over the floor; drawn again only when something in `key` changes. */
  scene: () => Scene;
  tall: number;
  key: unknown[];
  now?: RoomNow;
  name?: string;
  /** A smaller line under the name. */
  note?: string;
  /** A reading, large under the name; what's drawn stands beside it. */
  big?: string;
  /** The drawing doesn't have to keep clear of the words: it's all behind them, as a sky is. */
  behind?: boolean;
  /** At the top right. */
  corner?: unknown;
  /** On the floor: how it is, and under that where. */
  state?: string;
  place?: string;
  /** Its buttons. */
  works?: unknown;
  /** A second row under them, such as a volume slider, where there's the height. */
  under?: unknown;
  /** On the wall in front of the drawing, under the name: a paper calendar, a list. */
  page?: unknown;
  /** A picture of its own, in place of the drawing. */
  pictures?: unknown;
  /** Its lamp is lit, or it's as awake as if it were. */
  lit?: boolean;
  /** The color of its mode, for what shows it. */
  mode?: string;
}

const between = (least: number, n: number, most: number): number => Math.round(Math.min(most, Math.max(least, n)));

export class Story implements ReactiveController {
  /** How large the card is, in pixels, and how many of the screen's own there are to each, once that's known. */
  box?: [width: number, height: number, dense: number];

  private _theme: CardThemeWatch;
  private _sizer?: ResizeObserver;
  private _popup = false;

  constructor(
    private readonly _host: ReactiveControllerHost & HTMLElement,
    /** Measured in every theme, not just this one. */
    private readonly _always = false,
  ) {
    this._theme = new CardThemeWatch(_host);
    _host.addController(this);
  }

  /** Whether to draw the tile this way. */
  get on(): boolean {
    return this._theme.storybook && !this._popup;
  }

  hostConnected(): void {
    this._popup = inPopup(this._host);
  }

  hostUpdate(): void {
    if (this._sizer || !(this.on || this._always) || !this._host.isConnected || typeof ResizeObserver === 'undefined') return;
    this._sizer = new ResizeObserver(([entry]) => this._measure(entry));
    try {
      // To the screen's own pixels, for edges as sharp as it can draw them.
      this._sizer.observe(this._host, { box: 'device-pixel-content-box' });
    } catch {
      this._sizer.observe(this._host);
    }
  }

  hostDisconnected(): void {
    this._sizer?.disconnect();
    this._sizer = undefined;
  }

  private _measure(entry: ResizeObserverEntry): void {
    const dense = window.devicePixelRatio * zoomOf(this._host) || 1;
    const { width, height } = entry.contentRect;
    const exact = entry.devicePixelContentBoxSize?.[0];
    // What the browser says it covers, unless it can't, or counts something else; then to the nearest.
    const whole = (size: number, pixels = 0) => (Math.abs(pixels - size * dense) < 1 ? pixels : Math.round(size * dense)) / dense;
    const box: [number, number, number] = [whole(width, exact?.inlineSize), whole(height, exact?.blockSize), dense];
    if (!box[0] || !box[1] || box.every((n, i) => n === this.box?.[i])) return;
    this.box = box;
    this._host.requestUpdate();
  }

  /** The whole tile, a tap anywhere on it that isn't on something of its own doing `open`. */
  tile(view: StoryView, label: string, open?: () => void, cls = '') {
    const card = this.card(view);
    return html`<div class="${card.cls} ${cls}" style=${card.style} role=${open ? 'button' : 'group'} tabindex=${open ? 0 : nothing} aria-label=${label}
      @click=${open ?? nothing}
      @keydown=${(e: KeyboardEvent) => {
        if (!open || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        open();
      }}>${card.body}</div>`;
  }

  /** A tile with nothing to show, and why. */
  message(text: string) {
    return this.tile({ wall: 'plain', scene: () => EMPTY, tall: 100, key: ['message'], name: text }, text, undefined, 'missing');
  }

  /** The card's class and style, for the element that takes the taps, and what's in it. */
  card(view: StoryView) {
    const { wall: colors, scene, tall, key, now = QUIET, name = '', note = '', big = '', corner, state, place, works, under, page, pictures, lit } = view;
    const [w, h, dense] = this.box ?? [285, 202, 1];
    const row = Math.round(floorFor(h));
    const ground = row + (under ? 52 : 0);
    const wall = wallFor(h, dense, ground);
    let type = between(16, (wall / 222) * 19, 26);
    const side = between(12, (wall / 222) * 16, 20);
    const top = between(8, (wall / 222) * 15, 18);
    let large = Math.round(type * (wall < 112 ? 1.7 : 2.1));
    // A low card has the words beside what's drawn, rather than over it.
    const low = wall < 112;
    const small = Math.round(Math.max(14, type * 0.76));
    const line = name ? top + type * 1.3 + (note ? small * 1.3 : 0) : 6;
    // Where the words end, which is where what's beside them starts.
    let end = 0;
    if (low || big) {
      // Half the card for them, and more for a long word; smaller if it's longer than that.
      const longest = low ? Math.max(...name.split(/[\s-]+/).map((word) => word.length)) : 0;
      const most = w * 0.68 - side;
      if (low) type = between(13, most / (longest * 0.58), type);
      if (big) large = between(16, most / (big.length * 0.58), large);
      const least = Math.max(longest * type * 0.58, big.length * large * 0.58);
      end = Math.min(w * 0.75, side + 10 + Math.max(least, low ? Math.min(name.length * type * 0.58, w * 0.56 - side - 10) : 0));
    }
    const from = view.behind ? 0 : end;
    const clear = view.behind || low ? 6 : line + 6;
    const scale = Math.max(0.12, Math.min((wall - clear) / tall, wall / (tall + 8)));
    const stage = stageOf(w, h, dense, wall, scale);
    const named: Corner = low || !name ? [0, 0] : [(side + name.length * type * 0.56 + 10) / scale, (wall - line) / scale];
    const button = Math.round(Math.max(44, row - 10));
    return {
      cls: `story ${lit ? 'lit' : ''} ${pictures ? 'pictured' : ''} ${low ? 'low' : ''} ${isSky(colors) ? `sky ${colors === 'dark' ? 'night' : ''}` : ''}`,
      style: `${paletteStyle(colors)};${view.mode ? ` --mode: ${view.mode};` : ''} --type: ${type}px; --large: ${large}px; --side: ${side}px; --top: ${top}px; --small: ${small}px; --ground: ${ground}px; --row: ${row}px; --line: ${Math.round(line)}px; --button: ${button}px; --beside: ${low && end ? Math.round(end) : side}px; --words: ${low && end ? `${Math.round(Math.max(end, w * 0.4))}px` : '100%'}`,
      body: html`
        ${pictures ||
        // Drawn again only when there's something else to draw.
        guard([w, h, dense, ground, end, tall, named.join(), JSON.stringify([colors, key, now])], () => html`${drawScene(scene(), now, stage, { from: from / scale, start: end / scale, name: named })}`)}
        ${page ? html`<div class="story-page">${page}</div>` : nothing}
        ${name || big || corner
          ? html`<div class="story-head">
              <div class="story-words">
                ${name ? html`<div class="story-name">${name}</div>` : nothing}
                ${note ? html`<div class="story-note">${note}</div>` : nothing}
                ${big ? html`<div class="story-big">${big}</div>` : nothing}
              </div>
              ${corner ?? nothing}
            </div>`
          : nothing}
        ${state || place || works
          ? html`<div class="story-floor">
              ${state || place
                ? html`<div class="story-says">
                    ${state ? html`<div class="story-state">${state}</div>` : nothing}
                    ${place ? html`<div class="story-place">${place}</div>` : nothing}
                  </div>`
                : nothing}
              ${works ? html`<div class="works">${works}</div>` : nothing}
            </div>`
          : nothing}
        ${under ? html`<div class="story-under">${under}</div>` : nothing}
      `,
    };
  }
}

/** Drawn on a tile that's one button all over, to say what it does; `on` for yellow. */
export const mark = (glyph: unknown, on = false) => html`<span class="work ${on ? 'on' : ''}" aria-hidden="true">${glyph}</span>`;

/** Nothing drawn but the wall and the floor. */
export const EMPTY: Scene = { pieces: [], pad: 0, gap: 0 };

/** A button on the floor: yellow for on, brown for off. */
export const work = (
  glyph: unknown,
  label: string,
  press: (e: Event) => void,
  { on, disabled = false, cls = '' }: { on?: boolean; disabled?: boolean; cls?: string } = {},
) => html`<button class="work ${cls}" aria-label=${label} aria-pressed=${on ?? nothing} ?disabled=${disabled}
    @click=${(e: Event) => {
      e.stopPropagation();
      press(e);
    }}>${glyph}</button>`;

export const storyStyles = [
  sceneStyles,
  objectStyles,
  css`
    .story {
      position: relative;
      box-sizing: border-box;
      height: 100%;
      overflow: hidden;
      border-radius: var(--lf-page-radius, var(--luxframe-radius, 6px));
      color: var(--ink);
      font-family: var(--lf-font);
      cursor: pointer;
      outline: none;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }

    .story:focus-visible {
      box-shadow: 0 0 0 3px var(--lf-accent);
    }

    .story.pictured {
      color: #fff;
    }

    /* Words at the top as well as the bottom, so a shade under both. */
    .story.pictured .pictures.cover::after {
      background: linear-gradient(rgb(0 0 0 / 46%), rgb(0 0 0 / 12%) 42%, rgb(0 0 0 / 64%));
    }

    .story-page {
      position: absolute;
      inset: calc(var(--line) + 8px) var(--side) calc(var(--ground) + 10px);
    }

    .low .story-page {
      inset: 10px var(--side) calc(var(--ground) + 8px) var(--beside);
    }

    /* A cut-out picture of its own stands on the floor, in place of the drawing. */
    .story-page > .pictures.contain {
      inset: 0 0 calc(var(--ground) * -0.4);
    }

    .story-page > .pictures.contain img {
      object-position: 50% 100%;
    }

    /* A finger's on it: everything keeps up. */
    .story.dragging .scene * {
      transition: none;
    }

    .story.missing {
      opacity: 0.5;
    }

    .story-head {
      position: absolute;
      inset: 0 0 auto;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: var(--top) var(--side) 0;
      font-size: var(--type);
      line-height: 1.3;
      pointer-events: none;
    }

    .story-words {
      min-width: 0;
      max-width: calc(var(--words) - var(--side));
    }

    .story-name {
      font-weight: 600;
      letter-spacing: -0.01em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Beside what's drawn there's height for a second line. */
    .low .story-name {
      display: -webkit-box;
      line-height: 1.18;
      white-space: normal;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }

    .story-note {
      font-size: var(--small);
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .story-big {
      font-size: var(--large);
      font-weight: 600;
      line-height: 1.1;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .story-floor {
      position: absolute;
      inset: auto 0 calc(var(--ground) - var(--row));
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      height: var(--row);
      padding: 0 6px 0 var(--side);
      box-sizing: border-box;
    }

    .story-under {
      --button: 44px;
      position: absolute;
      inset: auto 0 0;
      display: flex;
      align-items: center;
      gap: 12px;
      height: 52px;
      padding: 0 var(--side) 8px;
      box-sizing: border-box;
    }

    .story-under luxframe-slider,
    .works luxframe-slider {
      flex: 1;
      height: 44px;
      --lf-radius-icon: 14px;
      --slider-track: color-mix(in srgb, var(--deep) 38%, transparent);
      --slider-fill: #ffdb80;
    }

    .story-says {
      flex: 1;
      min-width: 0;
      line-height: 1.22;
    }

    .story-state,
    .story-place {
      font-size: max(15px, calc(var(--type) * 0.86));
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-variant-numeric: tabular-nums;
    }

    .story-state {
      font-weight: 600;
    }

    .story-state + .story-place {
      font-size: max(13px, calc(var(--type) * 0.74));
    }

    .works {
      flex: none;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Yellow is on, brown is off. */
    .story .work {
      flex: none;
      display: grid;
      place-items: center;
      width: round(calc(var(--button) * 1.27), 1px);
      height: var(--button);
      padding: 0;
      border: 0;
      border-radius: calc(var(--button) * 0.32);
      color: #fff3dc;
      background: #8a5a22;
      cursor: pointer;
      outline: none;
      transition:
        transform var(--lf-fast),
        background-color var(--lf-move),
        color var(--lf-move);
    }

    .story .work {
      --mdc-icon-size: round(calc(var(--button) * 0.55), 1px);
      --state-icon-color: currentColor;
    }

    .story .work > svg {
      width: round(calc(var(--button) * 0.55), 1px);
      height: round(calc(var(--button) * 0.55), 1px);
    }

    .story .work.on,
    .story .work[aria-pressed='true'] {
      color: #2b1a0e;
      background: #ffdb80;
    }

    .story button.work:active:not(:disabled) {
      transform: scale(0.94);
    }

    .story .work:disabled {
      cursor: inherit;
      opacity: 0.45;
    }

    .story .work:focus-visible {
      outline: 3px solid var(--lf-accent);
      outline-offset: 2px;
    }

    .works:has(luxframe-slider),
    .works:has(.chips) {
      flex: 1 1 60%;
    }

    .chips {
      flex: 1;
      display: flex;
      justify-content: safe flex-end;
      gap: 8px;
      overflow-x: auto;
      scrollbar-width: none;
    }

    /* In line with the buttons above. */
    .story-under .chips {
      margin-right: calc(6px - var(--side));
    }

    .story .work.chip {
      width: auto;
      min-height: 0;
      padding: 0 16px;
      font: 600 15px var(--lf-font);
      white-space: nowrap;
    }

    /* ---- What hangs in a frame of its own: a camera's picture, a photo ---- */

    .story.hung {
      background: color-mix(in srgb, var(--pale), var(--night) var(--dim));
    }

    .hung > .view {
      position: absolute;
      inset: 8px;
      display: block;
      width: auto;
      height: auto;
      overflow: hidden;
      border-radius: 3px;
      background: color-mix(in srgb, var(--main), var(--night) var(--dim));
    }

    .hung > .plate {
      position: absolute;
      left: 50%;
      bottom: 0;
      max-width: calc(100% - 16px);
      box-sizing: border-box;
      padding: 5px 14px 4px;
      transform: translateX(-50%);
      border-radius: 8px 8px 0 0;
      font-size: 15px;
      font-weight: 600;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--ink);
      background: inherit;
    }

    /* ---- What LuxFrame doesn't draw, such as Home Assistant's own cards: flat, on paper ---- */

    .story.flat {
      --lf-text: var(--on-paper);
      --lf-muted: color-mix(in srgb, var(--on-paper) 76%, transparent);
      --lf-control: color-mix(in srgb, var(--on-paper) 10%, transparent);
      --lf-radius: var(--lf-page-radius, var(--luxframe-radius, 6px));
      color: var(--on-paper);
      background: var(--paper);
      cursor: auto;
      user-select: auto;
    }

    /* ---- Paper: a calendar, a list ---- */

    .paper {
      --lf-text: var(--on-paper);
      --lf-muted: color-mix(in srgb, var(--on-paper) 76%, transparent);
      --lf-accent: #cb623c;
      --lf-surface-active: #cb623c;
      --lf-text-active: #fff;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 8px;
      height: 100%;
      padding: 10px 16px;
      overflow: hidden;
      color: var(--on-paper);
      background: var(--paper);
      border-radius: 6px;
      box-shadow: 5px 5px 0 color-mix(in srgb, var(--deep) 30%, transparent);
    }

    /* A second column for what there isn't the height for, where there's the width. */
    .paper > ul {
      flex: 1;
      flex-flow: column wrap;
      align-content: flex-start;
      min-height: 0;
      overflow: hidden;
    }

    .paper > ul > li {
      box-sizing: border-box;
      width: 100%;
    }

    :host([size='l']) .paper > ul > li {
      width: 50%;
      padding-right: 20px;
    }

    /* The top of a page off a calendar. */
    .paper > .binding {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin: -10px -16px 0;
      padding: 7px 16px;
      font-size: 17px;
      font-weight: 600;
      color: #fff6ea;
      background: #b8502c;
    }

    /* Beside what's drawn, on a wide tile. */
    .story-page > .beside {
      margin-left: 40%;
    }

    .low .story-page > .beside {
      margin-left: 0;
    }
  `,
];
