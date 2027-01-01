import { css, html, nothing } from 'lit';
import { findArea } from '../data';
import { define } from '../define';
import { openDetail, openView } from '../entity';
import { t, tn } from '../i18n';
import { stateIcon } from '../icon';
import { icon } from '../icons';
import { groupLight, groupName, lightsOf, switchAll, type GroupLight } from '../lights';
import { DotCard, dotStyles } from '../nothing/card';
import { pictogram } from '../nothing/dots';
import { BULB_SHAPE, bulb } from '../nothing/gauges';
import { Pending } from '../pending';
import { guessRoom } from '../rooms/kinds';
import { Story, storyStyles, wallOf, work } from '../story/card';
import { lampStyles, lampsAlong } from '../story/lights';
import { controls, glass, tileBase } from '../theme';
import type { LightsTileConfig } from '../types';
import { SizedTile } from './sized';

/** The least a finger needs, and the space between two. */
const ROW = 44;
const GAP = 6;
/** The narrowest a row with a name and a switch can be, beside others or on its own, and a light that's a button all over. */
const ROW_WIDE = 216;
const ROW_LEAST = 190;
const PRESS_WIDE = 108;

/** How a card's lights are laid out: as rows with a switch each, packed as buttons that are one, or not at all. */
export interface Plan {
  kind: 'rows' | 'packed' | 'none';
  columns: number;
  /** How many of the lights show; the rest are behind a button in the last one's place. */
  shown: number;
}

/** The plainest way this many lights fit in a space this large. */
export function planFor(count: number, width: number, height: number, widest = Infinity, press = PRESS_WIDE): Plan {
  const down = Math.floor((height + GAP) / (ROW + GAP));
  const across = (least: number) => Math.max(1, Math.floor((width + GAP) / (least + GAP)));
  if (down < 1 || !count) return { kind: 'none', columns: 1, shown: 0 };
  const rows = width < ROW_LEAST ? 0 : across(ROW_WIDE);
  if (count <= rows * down) {
    // One under another for as long as there's the height, unless that makes them too long to follow across.
    const columns = Math.min(rows, count, Math.max(Math.ceil(count / down), Math.floor(width / widest) || 1));
    return { kind: 'rows', columns, shown: count };
  }
  const room = across(press) * down;
  if (room < 2) return { kind: 'none', columns: 1, shown: 0 };
  return { kind: 'packed', columns: Math.ceil(Math.min(count, room) / down), shown: count <= room ? count : room - 1 };
}

/** A name without the "light" at its end, where there's little room and it goes without saying. */
const short = (name: string): string => name.replace(/[\s-]+(?:lights?|lamps?|licht(?:er)?|lampen?|leuchten?|verlichting)$/iu, '') || name;

/** A group's lights, and what its tile says of them. */
interface View {
  name: string;
  lights: GroupLight[];
  /** How many are on, and in words. */
  on: number;
  words: string;
}

/**
 * A few lights in one tile: a switch for each, and one at the top for all of
 * them. A light's name opens its controls, and a tap anywhere else opens all of
 * the lights, to dim. In Storybook there's a lamp for each along a wall, and in
 * Nothing a bulb in dots, as full as the lights are up.
 */
export class LuxFrameLightsTile extends SizedTile {
  declare config?: LightsTileConfig;

  private _story = new Story(this, true);
  private _dots = new DotCard(this);
  /** What each was just asked to do, until it says it has. */
  private _asked = new Map<string, Pending<boolean>>();

  /** The lights now, with whatever was just pressed done already. */
  private _lights(config: LightsTileConfig): GroupLight[] {
    const within = groupName(this.hass, config);
    return lightsOf(this.hass, config).map((ref) => {
      const light = groupLight(this.hass, ref, within);
      const asked = this._asked.get(light.id)?.get(light.on);
      if (asked === undefined || asked === light.on) return light;
      return { ...light, on: asked, level: asked ? 0.8 : 0, glow: undefined };
    });
  }

  private _switch(lights: GroupLight[], on: boolean): void {
    const ids = lights.filter((l) => !l.gone && l.on !== on).map((l) => l.id);
    if (!ids.length) return;
    const sent = switchAll(this.hass, ids, on);
    for (const id of ids) {
      if (!this._asked.has(id)) this._asked.set(id, new Pending<boolean>(this));
      this._asked.get(id)!.release(on, sent);
    }
  }

  private _open = ({ name }: View): void => void openView(this, { title: name, tile: this.config! });

  // ---- What's the same in every theme -------------------------------------------------------------

  /** One's switch, or the one for all of them. */
  private _toggle(lights: GroupLight[], on: boolean, label: string, cls = '') {
    return html`<button class="switch ${cls}" role="switch" aria-checked=${on} aria-label=${label} ?disabled=${lights.every((l) => l.gone)}
      @click=${(e: Event) => {
        e.stopPropagation();
        this._switch(lights, !on);
      }}></button>`;
  }

  private _master({ name, lights, on }: View) {
    return this._toggle(lights, on > 0, t('Lights in {name}', { name }), 'all');
  }

  /** A light's row: its name, which opens its controls, and its switch. */
  private _row(light: GroupLight, face: unknown) {
    const { id, name, on, gone, glow, level } = light;
    return html`<div class="light ${on ? 'lit' : ''} ${gone ? 'gone' : ''}" style=${`--level: ${level.toFixed(2)}${glow ? `; --glow: ${glow}` : ''}`}>
      <button class="light-open" aria-label=${t('{name} controls', { name })} ?disabled=${!light.state}
        @click=${(e: Event) => {
          e.stopPropagation();
          openDetail(this, id);
        }}><span class="face">${face}</span><span class="light-name">${name}</span></button>
      ${this._toggle([light], on, name)}
    </div>`;
  }

  /** A light that's a button all over, where there's no room for both. */
  private _press(light: GroupLight, face: unknown, cls = 'light press') {
    const { name, on, gone, glow, level } = light;
    return html`<button class="${cls} ${on ? 'lit' : ''}" aria-pressed=${on} aria-label=${name} ?disabled=${gone}
      style=${`--level: ${level.toFixed(2)}${glow ? `; --glow: ${glow}` : ''}`}
      @click=${(e: Event) => {
        e.stopPropagation();
        this._switch([light], !on);
      }}>${face ? html`<span class="face">${face}</span>` : nothing}<span class="light-name">${short(name)}</span></button>`;
  }

  private _more(view: View, hidden: number, cls = 'light press more') {
    return html`<button class=${cls} @click=${(e: Event) => {
      e.stopPropagation();
      this._open(view);
    }}>${tn('{n} more', '{n} more', hidden)}</button>`;
  }

  private _list(view: View, { kind, columns, shown }: Plan, face: (light: GroupLight) => unknown, high?: number) {
    const { lights } = view;
    const rows = Math.ceil((shown + (shown < lights.length ? 1 : 0)) / columns);
    return html`<div class="list ${kind}" style=${`--columns: ${columns}; --rows: ${rows}${high ? `; --high: ${high}px` : ''}`}>
      ${lights.slice(0, shown).map((light) => (kind === 'rows' ? this._row(light, face(light)) : this._press(light, face(light))))}
      ${shown < lights.length ? this._more(view, lights.length - shown) : nothing}
    </div>`;
  }

  // ---- LuxFrame's glass, and Home Assistant's theme ---------------------------------------------

  private _renderGlass(view: View) {
    const { name, lights, on, words } = view;
    const [w, h] = this._story.box ?? [285, 419];
    const pad = h < 150 ? 10 : 14;
    const large = w >= 260 && h >= 300;
    const narrow = w < 230;
    const head = large ? 58 : narrow && h >= 200 ? 44 : 36;
    const plan = planFor(lights.length, w - pad * 2, h - pad * 2 - head - 8, 420);
    const bare = plan.kind === 'none';
    return html`<div class="tile glass group ${large ? 'large' : ''} ${large && w >= 420 ? 'broad' : ''} ${bare ? 'bare' : ''} ${narrow ? 'narrow' : ''}" style="--pad: ${pad}px; --head: ${head}px" role="group" aria-label=${name}
      @click=${() => this._open(view)}>
      <div class="top">
        ${large || (bare && w > 200) ? html`<span class="lamp-icon ${on ? 'lit' : ''}">${icon('bulb', large ? 26 : 22)}</span>` : nothing}
        ${this._title(view, large || bare ? words : undefined)}
        ${this._master(view)}
      </div>
      ${bare ? nothing : this._list(view, plan, ({ state, name: called }) => stateIcon(this.hass, state, undefined, called))}
    </div>`;
  }

  /** What it's called, which is a button to open all of them for a keyboard. */
  private _title(view: View, words?: string) {
    return html`<button class="title" @click=${(e: Event) => {
      e.stopPropagation();
      this._open(view);
    }}><span class="title-name">${view.name}</span>${words ? html`<span class="muted">${words}</span>` : nothing}</button>`;
  }

  // ---- Storybook ----------------------------------------------------------------------------------

  private _renderStory(view: View) {
    const { name, lights, on, words } = view;
    const [w, h] = this._story.box ?? [285, 419];
    const first = lights[0]?.id;
    const wall = guessRoom(name) ?? wallOf(this.hass, first) ?? 'living';
    const common = { wall, name, lit: on > 0, corner: this._master(view) };
    const open = () => this._open(view);
    // How wide each one's share of the wall is, in the drawing's units, near enough.
    const share = (n: number, high: number) => w / n / Math.min((high - 44) / 150, high / 158);

    // Higher than it's wide: the lamps over a list of their switches.
    const high = h >= 330 && h > w * 0.9;
    if (high || (h >= 250 && w < 230)) {
      const plan = planFor(lights.length, w - 20, h - (high ? 150 : 126) - 20, 460, 64);
      const rows = Math.ceil((plan.shown + (plan.shown < lights.length ? 1 : 0)) / plan.columns);
      const floor = rows * (ROW + GAP) - GAP + 20;
      const drawn = lights.slice(0, Math.max(1, Math.floor(w / 46)));
      return this._story.tile(
        {
          ...common,
          ...lampsAlong(drawn, share(drawn.length, h - floor)),
          rows: this._list(view, plan, () => (plan.kind === 'rows' ? icon('story-bulb', 24) : undefined)),
          rowsHigh: floor,
        },
        name,
        open,
        `lights listed ${high && w < 230 ? 'narrow' : ''}`,
      );
    }

    // Each lamp over a switch of its own, with its name on it.
    const room = Math.floor((w - 12 + GAP) / (62 + GAP));
    if (h >= 164 && room >= 2) {
      const shown = lights.length <= room ? lights.length : room - 1;
      const more = lights.length - shown;
      const n = shown + (more ? 1 : 0);
      return this._story.tile(
        {
          ...common,
          ...lampsAlong(lights.slice(0, shown), share(n, h - Math.max((h * 54) / 276, 54)), more > 0),
          works: html`<div class="stands">
            ${lights.slice(0, shown).map((light) => this._press(light, undefined, 'stand'))}
            ${more ? this._more(view, more, 'stand more') : nothing}
          </div>`,
        },
        name,
        open,
        'lights',
      );
    }

    const drawn = lights.slice(0, 2);
    return this._story.tile(
      {
        ...common,
        ...lampsAlong(drawn, 76),
        corner: undefined,
        state: words,
        works: work(icon('story-bulb'), t('Lights in {name}', { name }), () => this._switch(lights, !on), { on: on > 0, disabled: lights.every((l) => l.gone) }),
      },
      `${name}, ${words}`,
      open,
      'lights',
    );
  }

  // ---- Nothing --------------------------------------------------------------------------------------

  private _renderDots(view: View) {
    const { name, lights, on, words } = view;
    const { w, h, pad, dense, small } = this._dots.size;
    const [across, down] = [w - pad * 2, h - pad * 2];
    const level = lights.reduce((sum, l) => sum + l.level, 0) / lights.length;
    // Its bulb stands beside the list on a wide card.
    const beside = w >= 520 && h >= 180;
    const art = beside ? Math.min(down - (h >= 300 ? 0 : 40), across * (w > 900 ? 0.22 : 0.34)) : 0;
    const list = across - (beside ? art + pad * 1.5 : 0);
    const head = 40;
    const plan = planFor(lights.length, list, down - head - 8, 460);
    const title = this._dots.name(name, list - 64, list < 200 ? 2 : 1, list < 200 ? 0.7 : 1);
    if (plan.kind === 'none') {
      return this._dots.tile(
        this._dots.front({
          badge: w < 200 ? undefined : this._dots.badge(pictogram('bulb', 21, dense), on > 0),
          name,
          state: words,
          works: this._master(view),
        }),
        `${name}, ${words}`,
        () => this._open(view),
      );
    }
    const rows = Math.ceil((plan.shown + (plan.shown < lights.length ? 1 : 0)) / plan.columns);
    // Over the list on a high one, with what's left.
    const spare = down - head - 8 - rows * (ROW + GAP) - pad;
    const over = !beside && spare >= 84;
    const picture = (high: number) => html`<div class="bulb-art" style="width: ${Math.round(high * BULB_SHAPE)}px; height: ${Math.round(high)}px">${bulb(level)}</div>`;
    const count = (width: number, high: number) => html`<div class="count">
      ${this._dots.name(`${on}/${lights.length}`, width, 1, high / (7 * this._dots.size.cell)).words}
      <span class="nt-says" style="font-size: ${small}px">${t('Lights on')}</span>
    </div>`;
    const main = html`<div class="nt-main nt-lights">
      <div class="nt-top"><button class="title" @click=${(e: Event) => {
        e.stopPropagation();
        this._open(view);
      }}>${title.words}</button>${this._master(view)}</div>
      ${over ? html`<div class="nt-over">${picture(Math.min(spare, 190, across * 0.6))}${across < 200 ? nothing : count(across - Math.min(spare, 190, across * 0.6) * BULB_SHAPE - pad, 28)}</div>` : nothing}
      ${this._list(view, plan, () => pictogram('bulb', plan.kind === 'rows' ? 21 : 14, dense), over ? undefined : Math.min(66, Math.floor((down - head - 8) / rows)))}
    </div>`;
    const wide = Math.min(art, (down - (h >= 300 ? 76 : 0)) * BULB_SHAPE);
    return this._dots.tile(
      beside
        ? html`<div class="nt-beside" style="width: ${Math.round(art)}px">${picture(wide / BULB_SHAPE)}${h >= 300 ? count(art, 28) : nothing}</div>${main}`
        : main,
      name,
      () => this._open(view),
      'nt-group',
    );
  }

  protected render() {
    const { config, hass } = this;
    if (!config) return nothing;
    const lights = this._lights(config);
    if (!lights.length) {
      const none = config.area && !findArea(hass, config.area) ? t('No room “{name}”', { name: config.area }) : config.area ? t('No lights in {name}', { name: groupName(hass, config) }) : t('Choose its lights');
      if (this._dots.on) return this._dots.message(none);
      return this._story.on ? this._story.message(none) : html`<div class="tile glass missing muted">${none}</div>`;
    }
    const on = lights.filter((l) => l.on).length;
    const view: View = { name: groupName(hass, config), lights, on, words: on ? tn('{n} light on', '{n} lights on', on) : t('Lights off') };
    if (this._dots.on) return this._renderDots(view);
    return this._story.on ? this._renderStory(view) : this._renderGlass(view);
  }

  static styles = [
    tileBase,
    glass,
    controls,
    storyStyles,
    lampStyles,
    dotStyles,
    css`
      .missing {
        display: grid;
        place-items: center;
        padding: 14px;
        text-align: center;
      }

      /* ---- A list of lights: rows with a switch each, or buttons that are one ---- */

      .list {
        display: grid;
        grid-template: repeat(var(--rows), minmax(${ROW}px, 1fr)) / repeat(var(--columns), minmax(0, 1fr));
        grid-auto-flow: column;
        gap: ${GAP}px;
        min-width: 0;
      }

      .light {
        --tint: var(--glow, var(--lf-color-light));
        box-sizing: border-box;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        color: inherit;
        font: 500 17px var(--lf-font);
        text-align: left;
        transition:
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .light-open,
      .title {
        flex: 1;
        min-width: 0;
        display: flex;
        padding: 0;
        color: inherit;
        background: none;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }

      .light-open {
        align-self: stretch;
        align-items: center;
        gap: 10px;
      }

      .light-open:focus-visible,
      .title:focus-visible {
        border-radius: 10px;
      }

      .light-name,
      .title-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .face {
        flex: none;
        display: grid;
        place-items: center;
        --mdc-icon-size: 24px;
        --state-icon-color: currentColor;
      }

      .press {
        cursor: pointer;
      }

      .list.packed {
        grid-auto-flow: row;
      }

      .press.more {
        justify-content: center;
      }

      .light.gone {
        opacity: 0.45;
      }

      /* ---- LuxFrame's glass ---- */

      .group {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: var(--pad);
        cursor: pointer;
      }

      .group .top {
        flex: none;
        display: flex;
        align-items: center;
        gap: 12px;
        height: var(--head);
      }

      .group.bare .top {
        height: 100%;
      }

      .group .title {
        flex-direction: column;
        gap: 2px;
        font-size: 15px;
      }

      .group .title .muted {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .title-name {
        font-size: 19px;
        font-weight: 600;
        letter-spacing: -0.01em;
      }

      .large .title-name {
        font-size: 20px;
      }

      .narrow:not(.bare) .title-name {
        display: -webkit-box;
        font-size: 17px;
        line-height: 1.2;
        white-space: normal;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .broad .title-name {
        font-size: 24px;
      }

      .lamp-icon {
        flex: none;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: var(--lf-control);
        transition:
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .lamp-icon.lit {
        color: #2b1a0e;
        background: var(--lf-color-light);
        box-shadow: 0 0 22px color-mix(in srgb, var(--lf-color-light) 55%, transparent);
      }

      .glass .list {
        flex: 1;
        min-height: 0;
        grid-template-rows: repeat(var(--rows), minmax(${ROW}px, 80px));
        align-content: start;
      }

      .glass .light {
        padding: 0 10px 0 8px;
        border-radius: var(--lf-radius-s);
        background: color-mix(in srgb, currentColor 6%, transparent);
      }

      .glass .face {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        opacity: 0.6;
        transition: color var(--lf-move);
      }

      /* As bright as it is, in its own color. */
      .glass .light.lit:not(.press) .face {
        color: var(--tint);
        background: color-mix(in srgb, var(--tint) calc(10% + 16% * var(--level)), transparent);
        box-shadow: 0 0 calc(18px * var(--level)) color-mix(in srgb, var(--tint) 40%, transparent);
        opacity: 1;
      }

      .glass .press {
        gap: 4px;
        padding: 0 10px 0 6px;
        font-size: 15px;
      }

      .glass .press.more {
        padding: 0 8px;
      }

      .glass .press.lit {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      .glass .press.lit .face {
        color: var(--tint);
        opacity: 1;
      }

      .glass .press:disabled {
        opacity: 0.4;
      }

      /* ---- Storybook: yellow is on, and brown is off ---- */

      .story .switch {
        background: color-mix(in srgb, var(--deep) 58%, transparent);
      }

      .story .switch::after {
        background: #fff6e6;
      }

      .story .switch[aria-checked='true'] {
        background: #ffdb80;
      }

      .story .switch[aria-checked='true']::after {
        background: #6b3a1c;
      }

      .story .switch.all {
        margin-top: calc((var(--type) * 1.3 - 31px) / 2);
        pointer-events: auto;
      }

      .story .list {
        height: 100%;
        padding: 10px;
        box-sizing: border-box;
      }

      .story .light {
        padding: 0 10px 0 12px;
        border-radius: 12px;
        color: #fff3dc;
        background: #8a5a22;
      }

      .story .light.lit {
        color: #2b1a0e;
        background: #ffdb80;
      }

      .story .light .switch {
        background: rgb(0 0 0 / 30%);
      }

      .story .light .switch[aria-checked='true'] {
        background: #a9661c;
      }

      .story .light .switch[aria-checked='true']::after {
        background: #fff6e6;
      }

      .story .press {
        justify-content: center;
        padding: 0 8px;
        font-size: 15px;
        font-weight: 600;
      }

      /* Room for both words of a name, where the wall goes on above the lamps. */
      .story.listed.narrow .story-name {
        display: -webkit-box;
        line-height: 1.18;
        white-space: normal;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .story .works:has(.stands) {
        flex: 1;
        min-width: 0;
      }

      .story.lights .story-floor:has(.stands) {
        padding: 0 6px;
      }

      .stands {
        flex: 1;
        display: flex;
        gap: ${GAP}px;
        min-width: 0;
      }

      .stand {
        position: relative;
        flex: 1 1 0;
        min-width: 0;
        height: var(--button);
        padding: 0 5px;
        border-radius: calc(var(--button) * 0.24);
        color: #fff3dc;
        background: #8a5a22;
        font: 600 min(17px, max(13px, calc(var(--button) * 0.3))) / 1.12 var(--lf-font);
        cursor: pointer;
        transition:
          transform var(--lf-fast),
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .stand .light-name {
        display: -webkit-box;
        white-space: normal;
        hyphens: auto;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      /* The lamp over it is part of it, as far up as the card's name. */
      .stand::before {
        content: '';
        position: absolute;
        inset: -84px 0 0;
      }

      .stand.lit {
        color: #2b1a0e;
        background: #ffdb80;
      }

      .story :is(.stand, .press).more {
        color: var(--ink);
        background: color-mix(in srgb, var(--deep) 45%, transparent);
      }

      .stand:active:not(:disabled) {
        transform: scale(0.96);
      }

      /* ---- Nothing ---- */

      .nt-group {
        gap: calc(var(--pad) * 1.5);
      }

      .nt-lights {
        justify-content: flex-start;
        gap: 8px;
      }

      .nt-lights .nt-top {
        flex: none;
        align-items: center;
        height: 40px;
      }

      .nt .title {
        align-items: center;
        min-height: 40px;
      }

      .nt .switch {
        background: var(--plate);
        box-shadow: inset 0 0 0 1.5px var(--faint);
      }

      .nt .switch::after {
        background: var(--dim);
        box-shadow: none;
      }

      .nt .switch[aria-checked='true'] {
        background: var(--red);
        box-shadow: none;
      }

      .nt .switch[aria-checked='true']::after {
        background: #fff;
      }

      .nt .list {
        flex: none;
        margin-top: auto;
      }

      .nt .rows {
        gap: 0 calc(var(--pad) * 1.5);
      }

      .nt .rows .light {
        height: var(--high, ${ROW + GAP}px);
        border-top: 1px solid var(--faint);
      }

      .nt .face {
        color: var(--dim);
        transition: color var(--lf-move);
      }

      .nt .light.lit .face {
        color: var(--red);
      }

      .nt .press {
        height: ${ROW}px;
        padding: 0 14px;
        border-radius: 999px;
        background: var(--plate);
        font-size: 15px;
      }

      .nt .press.lit,
      .nt .press.lit .face {
        color: #fff;
      }

      .nt .press.lit {
        background: var(--red);
      }

      .nt-beside {
        flex: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 18px;
      }

      .nt-over {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: safe center;
        gap: var(--pad);
      }

      .bulb-art {
        flex: none;
      }

      .bulb-art > svg {
        width: 100%;
        height: 100%;
      }

      .count {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .nt-beside .count {
        align-items: center;
      }
    `,
  ];
}

define('luxframe-lights-tile', LuxFrameLightsTile);
