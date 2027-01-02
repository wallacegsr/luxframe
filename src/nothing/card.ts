import { css, html, nothing, type ReactiveControllerHost, type TemplateResult } from 'lit';
import { ThemedCard } from '../themed';
import { figure, lettering, pictogram } from './dots';
import type { DotGlyph } from './glyphs';

// A tile as Nothing lays it out: a dark or off-white card with a faint grain,
// a round badge, its name and its figures in dots, and red for whatever's on.
// Each tile says what's on it; how large everything is, and how it's arranged
// on a card that shape, is worked out here.

const between = (least: number, n: number, most: number): number => Math.min(most, Math.max(least, n));

/** What a card this size has room for, in pixels. */
export interface Measures {
  w: number;
  h: number;
  /** How many of the screen's own pixels there are to each. */
  dense: number;
  pad: number;
  /** A badge across, and a round key. */
  badge: number;
  key: number;
  /** A bar down the side. */
  side: number;
  /** A dot, in a name. */
  cell: number;
  /** Plain type, for what goes with a name. */
  small: number;
  /** Too low for anything over anything else. */
  low: boolean;
  /** Much wider than it's high. */
  wide: boolean;
  /** Room for a large figure, and controls as well. */
  roomy: boolean;
}

export function measure(w: number, h: number, dense: number): Measures {
  const least = Math.min(w, h);
  const low = h < 132;
  return {
    w,
    h,
    dense,
    low,
    wide: w >= h * 1.8,
    roomy: w >= 260 && h >= 260,
    pad: Math.round(between(low ? 10 : 13, least * 0.088, 26)),
    badge: Math.round(between(36, least * 0.2, 60)),
    key: Math.round(between(44, least * 0.24, 64)),
    side: Math.round(between(40, w * 0.17, 92)),
    cell: between(1.6, Math.min(w * 0.72, h) / 100, 3.2),
    small: Math.round(between(13, least * 0.066, 17)),
  };
}

/** What's on a card with the usual things on it. */
export interface Front {
  badge?: unknown;
  /** At the top right. */
  corner?: unknown;
  /** How high those two are, if it's more than a badge. */
  topHigh?: number;
  name?: string;
  /** Under the name, in plain type: how it is, and under that where. */
  state?: string;
  place?: string;
  /** A reading, large, with a unit the dots haven't got. */
  big?: string;
  unit?: string;
  /** Letters of it in red. */
  marks?: string;
  /** Just after it. */
  aside?: unknown;
  /** What fills the height that's left, told how much there is. */
  gauge?: (width: number, height: number) => unknown;
  /** Its keys, at the bottom right, and how many there are. */
  works?: unknown;
  keys?: number;
  /** Its name at the top, and everything else from the bottom up. */
  split?: boolean;
  /** All down the right, such as a bar, and how wide if it isn't one. */
  side?: unknown;
  sideWide?: number;
  /** Under everything, such as a slider, and how high. */
  under?: unknown;
  underHigh?: number;
  /** A picture of its own, behind it all. */
  pictures?: unknown;
  cls?: string;
}

export class DotCard extends ThemedCard {
  constructor(host: ReactiveControllerHost & HTMLElement, always = false) {
    super(host, 'nothing', always);
  }

  /** How many times its size everything is drawn, which leaves that much less room for it. */
  zoom = 1;

  /** What there's room for; as on a tablet, until it's been measured. */
  get size(): Measures {
    const [w, h, dense] = this.box ?? [285, 202, 1];
    return measure(w / this.zoom, h / this.zoom, dense * this.zoom);
  }

  /** What a card's style needs to know of its size. */
  get style(): string {
    const { pad, badge, key, small, side } = this.size;
    return `${this.zoom === 1 ? '' : `zoom: ${this.zoom}; --zoom: ${this.zoom}; `}--pad: ${pad}px; --badge: ${badge}px; --key: ${key}px; --small: ${small}px; --side: ${side}px`;
  }

  /** The whole tile, a tap anywhere on it that isn't on something of its own doing `open`. */
  tile(body: unknown, label: string, open?: () => void, cls = '') {
    return html`<div class="nt ${cls}" style=${this.style} role=${open ? 'button' : 'group'} tabindex=${open ? 0 : nothing} aria-label=${label}
      @click=${open ?? nothing}
      @keydown=${(e: KeyboardEvent) => {
        if (!open || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        open();
      }}>${body}</div>`;
  }

  /** A tile with nothing to show, and why. */
  message(text: string) {
    return this.tile(html`<div class="nt-none">${pictogram('dot', 21, this.size.dense)}<span>${text}</span></div>`, text, undefined, 'missing');
  }

  /** A name in dots, no wider than this. */
  name(text: string, width: number, lines = 1, scale = 1): { high: number; words: unknown } {
    if (!text) return { high: 0, words: nothing };
    const { cell, dense } = this.size;
    return lettering(text, { width, cell: cell * scale, dense, lines, cls: 'nt-name' });
  }

  /** A dial or a ring, told how large it is, and the rest beside it; or under it, on a card higher than it's wide. */
  dialed(face: (across: number) => unknown, view: Front, { share = 0.6, under }: { share?: number; under?: number } = {}) {
    const { w, h, pad, key, small } = this.size;
    const [across, down] = [w - pad * 2, h - pad * 2];
    const beside = w > h * 1.15;
    // Under it: a line or two of its name and how it is, or a key.
    const foot = under ?? Math.max(key, 52 + small) + (view.under ? (view.underHigh ?? 44) + 10 : 0);
    const size = Math.round(Math.max(40, beside ? Math.min(down, across * share) : Math.min(across, down - foot - pad)));
    // Its name over its keys, where there isn't the width for them side by side.
    const rest = across - size - pad;
    const split = view.split ?? (beside && !!view.works && rest - (view.keys ?? 1) * (key + 8) < 104);
    return html`<div class="nt-dialed ${beside ? '' : 'over'}">
      <div class="nt-dial" style="width: ${size}px; height: ${size}px">${face(size)}</div>
      <div class="nt-rest">${this.front({ ...view, split }, beside ? [rest, down] : [across, foot])}</div>
    </div>`;
  }

  /** The card's usual arrangement, in a part of it `within` pixels across and down if it's not all of it. */
  front(view: Front, within?: [number, number]): TemplateResult {
    const { badge, corner, name, state, place, big, unit, marks, gauge, works, keys = works ? 1 : 0, side, under, underHigh = 44, pictures } = view;
    const size = this.size;
    const { w, h, pad, dense, low, roomy, small } = size;
    const { sideWide = size.side } = view;
    const [inner, down] = within ?? [w - pad * 2, h - pad * 2];
    const across = inner - (side ? sideWide + pad : 0);
    const room = across - (view.split ? 0 : keys) * (size.key + 8) - (low && badge ? size.badge + 12 : 0) - (low && big ? across * 0.3 : 0);
    const title = name ? this.name(name, room, low || h < 150 ? 1 : 2) : undefined;
    const lines = [state, low ? undefined : place].filter(Boolean);
    // Roughly how wide it is, for whether it takes a second line.
    const wraps = !low && h > 190 && !place && !!state && state.length * small * 0.52 > room;
    const words =
      title || lines.length
        ? html`<div class="nt-words">${title?.words ?? nothing}${lines.map((line) => html`<div class="nt-says ${wraps ? 'wraps' : ''}">${line}</div>`)}</div>`
        : nothing;
    const shade = pictures ?? nothing;
    const beside = side ? html`<div class="nt-side" style="width: ${sideWide}px">${side}</div>` : nothing;
    if (low) {
      return html`${shade}<div class="nt-main low">${badge ?? nothing}${words}${big ? figure(big, across * 0.3, Math.min(35, down), dense, { unit, marks }) : nothing}${works
        ? html`<div class="nt-works">${works}</div>`
        : (corner ?? nothing)}</div>${beside}`;
    }
    if (view.split) {
      return html`<div class="nt-main">${words}<div class="nt-stack">${works ? html`<div class="nt-works">${works}</div>` : nothing}${under ?? nothing}</div></div>`;
    }
    const top = badge || corner ? (view.topHigh ?? Math.max(badge ? size.badge : 0, 12)) : 0;
    const foot = Math.max(works ? size.key : 0, (title?.high ?? 0) + (lines.length + (wraps ? 1 : 0)) * (small * 1.3 + 2) + (title && lines.length ? 5 : 0));
    // With its name turned off and nothing else down there, what's over it stays where it was.
    const held = name === '' && !!big && !gauge && !foot;
    const gaps = 10 * ([top, foot || held, big, gauge, under].filter(Boolean).length - 1);
    const left = down - top - foot - gaps - (under ? underHigh : 0);
    // A figure on its own is as high as there's room for, within reason; with a gauge, they share it.
    const high = big ? between(0, left * (gauge ? 0.52 : 1), roomy ? h * 0.24 : 49) : 0;
    // No room for it in dots: it's still said.
    if (big && high < 11) return this.front({ ...view, big: undefined, state: [unit ? `${big} ${unit}` : big, state].filter(Boolean).join(' · ') }, within);
    const least = left - high;
    return html`${shade}
      <div class="nt-main">
        ${top ? html`<div class="nt-top">${badge ?? html`<span></span>`}${corner ?? nothing}</div>` : nothing}
        ${big
          ? view.aside
            ? html`<div class="nt-big">${figure(big, across - 40, high, dense, { unit, marks })}${view.aside}</div>`
            : figure(big, across, high, dense, { unit, marks })
          : nothing}
        ${gauge && least >= 12 ? html`<div class="nt-gauge">${gauge(across, least)}</div>` : nothing}
        ${title || lines.length || works || held ? html`<div class="nt-foot">${words}${works ? html`<div class="nt-works">${works}</div>` : nothing}</div>` : nothing}
        ${under ? html`<div class="nt-under" style="--under: ${underHigh}px">${under}</div>` : nothing}
      </div>
      ${beside}`;
  }

  /** A round key with a pictogram on it, or something else. */
  key(
    glyph: DotGlyph | { face: unknown },
    label: string,
    press: (e: Event) => void,
    { on, disabled = false, cls = '', size = this.size.key }: { on?: boolean; disabled?: boolean; cls?: string; size?: number } = {},
  ) {
    return html`<button class="work ${cls}" style=${size === this.size.key ? nothing : `--key: ${size}px`} aria-label=${label} aria-pressed=${on ?? nothing} ?disabled=${disabled}
      @click=${(e: Event) => {
        e.stopPropagation();
        press(e);
      }}>${typeof glyph === 'string' ? pictogram(glyph, size * 0.48, this.size.dense) : glyph.face}</button>`;
  }

  /** Whether it's on, as a light at the corner of a card. */
  lamp(on: boolean) {
    return html`<span class="nt-lamp ${on ? 'on' : ''}" aria-hidden="true"></span>`;
  }

  /** A badge that's only a picture. */
  badge(face: unknown, on = false) {
    return html`<span class="nt-badge ${on ? 'on' : ''}">${face}</span>`;
  }
}

/** The only red there is, for what's in Nothing without being one of its cards. */
export const RED = css`#e01f26`;

export const dotStyles = css`
  .nt {
    --red: ${RED};
    --card: #f0efeb;
    --fg: #171717;
    --dim: #57544e;
    --faint: rgb(23 23 23 / 17%);
    --plate: #dedcd5;
    --face: #171717;
    --on-face: #f0efeb;
    --hot: var(--red);
    /* Not the one that's set: that's for what stays glass. */
    --lf-accent: var(--hot);
    --lf-text: var(--fg);
    --lf-muted: var(--dim);
    position: relative;
    box-sizing: border-box;
    display: flex;
    gap: var(--pad, 16px);
    height: 100%;
    padding: var(--pad, 16px);
    overflow: hidden;
    border-radius: var(--lf-page-radius, var(--luxframe-radius, 28px));
    color: var(--fg);
    background:
      radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--fg) 8%, transparent) 1px, transparent 1.3px) 0 0 / 8px 8px,
      var(--card);
    font-family: var(--lf-font);
    cursor: pointer;
    outline: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    transition:
      background-color var(--lf-move),
      color var(--lf-move);
  }

  @container style(--lf-appearance: dark) {
    .nt {
      --card: #171717;
      --fg: #f5f4f0;
      --dim: #a9a69f;
      --faint: rgb(245 244 240 / 16%);
      --plate: #2e2e2e;
      --face: #f0efeb;
      --on-face: #0d0d0d;
    }

    .nt.deep {
      --card: #0d0d0d;
      --plate: #262626;
    }
  }

  /* What's on, all over. */
  .nt.red,
  .nt.pictured {
    --fg: #fff;
    --dim: rgb(255 255 255 / 88%);
    --faint: rgb(255 255 255 / 34%);
    --face: #fff;
    --hot: #fff;
  }

  .nt.red {
    --card: var(--red);
    --plate: rgb(0 0 0 / 22%);
    --on-face: var(--red);
  }

  .nt.pictured {
    --plate: rgb(0 0 0 / 48%);
    --on-face: #0d0d0d;
  }

  /* Words at the top as well as the bottom, so a shade under both. */
  .nt.pictured .pictures.cover::after {
    background: linear-gradient(rgb(0 0 0 / 44%), rgb(0 0 0 / 14%) 40%, rgb(0 0 0 / 68%));
  }

  .nt:focus-visible {
    box-shadow: inset 0 0 0 3px var(--lf-accent);
  }

  /* Again over its picture, which covers the card's own. */
  .nt.pictured:focus-visible::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inherit;
    pointer-events: none;
  }

  .nt.missing,
  .nt.still {
    cursor: default;
  }

  .nt-none {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    font-size: 15px;
    line-height: 1.3;
    color: var(--dim);
  }

  /* ---- Dots ---- */

  .dots {
    display: block;
    flex: none;
    overflow: visible;
  }

  .dots path,
  .nt :is(.ring, .matrix, .sky-arc) path {
    fill: none;
    stroke: currentColor;
    stroke-width: 8.4;
    stroke-linecap: round;
  }

  /* Small ones touch, or there's more space than dot. */
  .dots.fine path {
    stroke-width: 10.4;
  }

  .nt :is(.dots, .matrix) path.hot {
    stroke: var(--hot);
  }

  .nt .unlit {
    stroke: var(--faint) !important;
  }

  .said {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .nt .lettering {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    font-weight: 400;
  }

  .nt .lettering.plain {
    display: -webkit-box;
    font-weight: 600;
    line-height: 1.2;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: normal;
    -webkit-box-orient: vertical;
  }

  .nt .figure {
    flex: none;
    display: flex;
    align-items: flex-end;
    gap: 8px;
    min-width: 0;
  }

  .nt .figure.plain {
    display: block;
    line-height: 1.15;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .nt .unit {
    font: 500 var(--small) / 1 var(--lf-font);
    color: var(--dim);
  }

  /* ---- How a card is arranged ---- */

  .nt-main {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
  }

  .nt-main.low {
    flex-direction: row;
    align-items: center;
    gap: 12px;
  }

  .nt-main.low > .nt-words {
    flex: 1;
  }

  .nt-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
  }

  .nt-big {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .nt-gauge {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: flex-end;
  }

  .nt-gauge > * {
    max-width: 100%;
  }

  .nt-foot {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
    margin-top: auto;
  }

  .nt-words {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .nt-words .lettering:not(:last-child) {
    margin-bottom: 5px;
  }

  .nt-says {
    font: 500 var(--small) / 1.3 var(--lf-font);
    letter-spacing: -0.01em;
    color: var(--dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .nt-says.wraps {
    display: -webkit-box;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .nt-dialed {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--pad);
  }

  .nt-dialed.over {
    flex-direction: column;
    justify-content: space-between;
  }

  .nt-rest {
    align-self: stretch;
    flex: 1;
    min-width: 0;
    display: flex;
    gap: var(--pad);
  }

  .nt-dialed.over > .nt-rest {
    flex: none;
  }

  .nt-dial {
    position: relative;
    flex: none;
  }

  .nt-dial > .within {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .nt-side {
    position: relative;
    flex: none;
  }

  .nt-side > * {
    width: 100%;
    height: 100%;
  }

  .nt-stack {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .nt-works {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .nt-under {
    height: var(--under);
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  /* No higher than it needs, which may be a row or three. */
  .nt-under:has(> .wrap) {
    height: auto;
    max-height: var(--under);
  }

  /* ---- Badges, keys and lights ---- */

  .nt .nt-badge {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    width: var(--badge);
    height: var(--badge);
    padding: 0;
    border: 0;
    border-radius: 50%;
    color: var(--on-face);
    background: var(--face);
    font: 600 calc(var(--badge) * 0.42) var(--lf-font);
    --mdc-icon-size: calc(var(--badge) * 0.56);
    --state-icon-color: currentColor;
    transition:
      transform var(--lf-fast),
      background-color var(--lf-move),
      color var(--lf-move);
  }

  /* A finger-sized target around a small one. */
  button.nt-badge::before {
    content: '';
    position: absolute;
    inset: min(0px, calc((var(--badge) - 48px) / 2));
  }

  .nt:not(.red) .nt-badge.on {
    color: #fff;
    background: var(--red);
  }

  .nt-badge > svg:not(.dots) {
    width: calc(var(--badge) * 0.56);
    height: calc(var(--badge) * 0.56);
  }

  .nt-badge.spin > * {
    animation: nt-turn var(--spin, 2s) linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes nt-turn {
    to {
      transform: rotate(360deg);
    }
  }

  .nt .work {
    flex: none;
    display: grid;
    place-items: center;
    width: var(--key);
    height: var(--key);
    padding: 0;
    border: 0;
    border-radius: 50%;
    color: var(--fg);
    background: var(--plate);
    font: 600 15px var(--lf-font);
    cursor: pointer;
    outline: none;
    transition:
      transform var(--lf-fast),
      background-color var(--lf-move),
      color var(--lf-move);
  }

  .nt .work:is(.on, [aria-pressed='true'], [aria-checked='true']) {
    color: #fff;
    background: var(--red);
  }

  .nt.red .work:is(.on, [aria-pressed='true']) {
    color: var(--red);
    background: #fff;
  }

  .nt button:is(.work, .nt-badge):active:not(:disabled) {
    transform: scale(0.92);
  }

  .nt .work:disabled {
    cursor: inherit;
    opacity: 0.4;
  }

  .nt button:focus-visible {
    outline: 3px solid var(--lf-accent);
    outline-offset: 2px;
  }

  /* A choice, as a pill. */
  .nt .pills {
    flex: 1;
    display: flex;
    justify-content: safe flex-start;
    gap: 8px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .nt .pills.wrap {
    flex-wrap: wrap;
    align-content: flex-end;
    overflow: hidden;
  }

  .nt .pills .work {
    width: auto;
    min-width: 44px;
    height: 44px;
    padding: 0 16px;
    border-radius: 999px;
    white-space: nowrap;
  }

  .nt .pills .work.slim {
    padding: 0 8px;
  }

  .nt-lamp {
    flex: none;
    width: 9px;
    height: 9px;
    margin: 4px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--red) 42%, transparent);
    transition: background-color var(--lf-move);
  }

  .nt-lamp.on {
    background: var(--hot);
  }

  /* ---- Bars, steps and slats ---- */

  .nt .bar {
    position: relative;
    box-sizing: border-box;
    overflow: hidden;
    border-radius: min(18px, calc(var(--side) * 0.36));
    background:
      radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--fg) 13%, transparent) 1px, transparent 1.3px) 0 0 / 8px 8px,
      var(--plate);
  }

  .nt .bar-fill {
    position: absolute;
    inset: auto 0 0;
    min-height: 16px;
    border-radius: inherit;
    background: color-mix(in srgb, var(--fg) 20%, transparent);
    transition:
      height var(--lf-move) var(--lf-ease),
      background-color var(--lf-move);
  }

  .nt .bar.lit .bar-fill {
    background:
      radial-gradient(circle at 1px 1px, rgb(255 255 255 / 18%) 1px, transparent 1.3px) 0 0 / 8px 8px,
      var(--red);
  }

  /* The handle. */
  .nt .bar-fill::after {
    content: '';
    position: absolute;
    top: 6px;
    left: 50%;
    width: 44%;
    height: 5px;
    border-radius: 3px;
    background: #fff;
    transform: translateX(-50%);
  }

  .nt.dragging :is(.bar-fill, .steps i, .slats i) {
    transition: none;
  }

  .nt :is(.steps, .slats) {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .nt :is(.steps, .slats, .cells) i {
    flex: 1;
    border-radius: 4px;
    background: var(--plate);
    transition:
      background-color var(--lf-move),
      transform var(--lf-move);
  }

  .nt .steps i:first-child {
    border-radius: 16px 16px 4px 4px;
  }

  .nt .steps i:last-child {
    border-radius: 4px 4px 16px 16px;
  }

  .nt .steps.lit i.on,
  .nt .cells i.on {
    background: var(--hot);
  }

  .nt .slats {
    box-sizing: border-box;
    padding: 7px;
    border-radius: min(18px, calc(var(--side) * 0.36));
    background:
      radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--fg) 13%, transparent) 1px, transparent 1.3px) 0 0 / 8px 8px,
      var(--plate);
  }

  .nt .slats.sides {
    flex-direction: row;
    gap: 3px;
  }

  /* Turned edge on, to see out between them. */
  .nt .slats i {
    border-radius: 3px;
    background: color-mix(in srgb, var(--fg) 26%, transparent);
    transform: scaleY(0.16);
  }

  .nt .slats.sides i {
    transform: scaleX(0.4);
  }

  .nt .slats i.on {
    background: var(--face);
    transform: none;
  }

  .nt .cells {
    display: flex;
    gap: 3px;
    width: 100%;
    height: 12px;
  }

  .nt .cells i {
    border-radius: 3px;
  }

  .nt .pips {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
  }

  .nt .pips i {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: var(--faint);
  }

  .nt .pips i.on {
    background: var(--hot);
  }

  /* ---- Rings, dials and matrices ---- */

  .nt .ring {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .nt .ring path {
    stroke-width: var(--dot);
  }

  .nt .ring .lit {
    stroke: var(--hot);
  }

  .nt .ring .runner {
    stroke: var(--hot);
    transform-origin: 50px 50px;
    animation: nt-turn 2.4s linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  .nt .ticks {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .nt .ticks path {
    fill: none;
    stroke: var(--mode, var(--fg));
    stroke-width: 1.3;
    stroke-linecap: round;
  }

  .nt .ticks .now {
    stroke: var(--fg);
    stroke-width: 2;
  }

  .nt .scale {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    height: 14px;
  }

  .nt .scale i {
    width: 2px;
    height: 9px;
    border-radius: 1px;
    background: var(--faint);
  }

  .nt .scale i.on {
    background: var(--mode, var(--fg));
  }

  .nt .scale i.now {
    width: 3px;
    height: 14px;
    background: var(--fg);
  }

  .nt .matrix,
  .nt .sky-arc {
    display: block;
    overflow: visible;
  }

  .nt .sky-arc path {
    stroke-width: 4.5;
  }

  .nt .sky-arc .ground {
    stroke: var(--faint);
    stroke-width: 2.5;
  }

  .nt .sky-arc .sun {
    stroke: var(--hot);
    stroke-width: 15;
  }

  /* ---- Sliders ---- */

  .nt luxframe-slider {
    flex: 1;
    min-width: 0;
    height: 44px;
    --lf-radius-icon: 16px;
    --slider-track: var(--plate);
    --slider-fill: var(--red);
    --slider-grip: #fff;
  }

  /* ---- Plain type: a list, a month, another card ---- */

  .nt.flat {
    display: block;
    padding: 0;
    --lf-radius: var(--lf-page-radius, var(--luxframe-radius, 28px));
    --lf-control: var(--plate);
    --lf-sheet: var(--card);
    cursor: auto;
    -webkit-user-select: auto;
    user-select: auto;
  }

  /* ---- A picture in a frame: a camera's, a photo ---- */

  .nt.framed {
    padding: 8px;
  }

  .nt.framed > .view {
    position: absolute;
    inset: 8px;
    display: block;
    width: auto;
    height: auto;
    overflow: hidden;
    border-radius: max(0px, calc(var(--lf-page-radius, var(--luxframe-radius, 28px)) - 8px));
    background: var(--plate);
  }

  .nt-plate {
    position: absolute;
    left: 16px;
    bottom: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: calc(100% - 32px);
    box-sizing: border-box;
    padding: 9px 13px;
    border-radius: 999px;
    color: #fff;
    background: rgb(13 13 13 / 82%);
  }

  .nt-plate .nt-lamp {
    margin: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .nt-badge.spin > *,
    .nt .ring .runner {
      animation: none;
    }

    .nt :is(.bar-fill, .steps i, .slats i, .cells i) {
      transition: none;
    }
  }
`;
