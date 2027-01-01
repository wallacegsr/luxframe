import { css, html, nothing } from 'lit';
import { guard } from 'lit/directives/guard.js';
import { act } from '../act';
import { findArea } from '../data';
import { define } from '../define';
import { domainOf, openView } from '../entity';
import { decimal, t } from '../i18n';
import { icon, type IconName } from '../icons';
import { Pending } from '../pending';
import { pickRoomPicture, pictureStyles, renderPictures } from '../picture';
import { doing, litLights, roomDevices, roomKind, roomNow, type RoomDevices, type RoomNow } from '../rooms/devices';
import { kindOf } from '../rooms/kinds';
import { DotCard, dotStyles } from '../nothing/card';
import { pictogram } from '../nothing/dots';
import type { DotGlyph } from '../nothing/glyphs';
import { Story } from '../story/card';
import { paletteStyle, sceneStyles } from '../story/palette';
import { renderScene } from '../story/rooms';
import { floorFor, stageFor } from '../story/stage';
import { controls, glass, tileBase } from '../theme';
import { onMinute } from '../time';
import type { HassEntity, HomeAssistant, RoomKind, RoomTileConfig } from '../types';
import { goTo } from './goto';
import { SizedTile } from './sized';

/** Everything a drawing of the card needs. */
interface View {
  name: string;
  kind: RoomKind;
  devices: RoomDevices;
  now: RoomNow;
  /** What's going on, in words. */
  words: string;
}

/** Turns things on or off together, whatever they are: lamps on smart plugs go with the lights. */
function switchAll(hass: HomeAssistant | undefined, ids: string[], on: boolean): Promise<boolean> {
  const domains = new Set(ids.map(domainOf));
  return act(hass, domains.size === 1 ? [...domains][0] : 'homeassistant', on ? 'turn_on' : 'turn_off', { entity_id: ids });
}

/**
 * One room at a glance: its temperature, what's going on in it, and a button
 * each for its lights and its fan. A tap anywhere else goes to the room's
 * page, if there's one with its name, or else opens the room in a sheet with
 * a tile for everything in it. In Storybook it's a drawing of the room, doing
 * what the room does.
 */
export class LuxFrameRoomTile extends SizedTile {
  declare config?: RoomTileConfig;

  private _story = new Story(this, true);
  private _dots = new DotCard(this);
  /** What a button was just pressed to do, until the device says it has. */
  private _lights = new Pending<boolean>(this);
  private _fan = new Pending<boolean>(this);
  private _stop?: () => void;

  connectedCallback(): void {
    super.connectedCallback();
    // Bedtime comes round whether or not anything in the house changes.
    this._stop = onMinute(() => this.requestUpdate());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stop?.();
  }

  private _state(id: string | undefined): HassEntity | undefined {
    return id ? this.hass?.states[id] : undefined;
  }

  /** The room now, with whatever was just pressed done already. */
  private _now(devices: RoomDevices): RoomNow {
    const now = roomNow(this.hass, this.config!, devices);
    const lights = this._lights.get(now.on > 0);
    if (lights === false) Object.assign(now, { on: 0, lamp: 0 });
    else if (lights && !now.on) Object.assign(now, { on: devices.lights.length, lamp: 0.8 });
    const fan = this._fan.get(!!now.fan);
    if (fan !== undefined && now.fan !== undefined) now.fan = fan ? now.fan || 1.8 : 0;
    return now;
  }

  private _toggleLights(e: Event, { devices, now }: View): void {
    e.stopPropagation();
    const on = !now.on;
    const lit = litLights(this.hass, devices.lights).map((s) => s.entity_id);
    this._lights.release(on, switchAll(this.hass, on || !lit.length ? devices.lights : lit, on));
  }

  private _toggleFan(e: Event, { devices, now }: View): void {
    e.stopPropagation();
    this._fan.release(!now.fan, switchAll(this.hass, [devices.fan!], !now.fan));
  }

  /** A button for the fan and one for the lights, for a room that has them. */
  private _renderButtons(view: View, face = (what: 'fan' | 'bulb'): unknown => icon(what, 24)) {
    const { name, devices, now } = view;
    const gone = (ids: string[]) => ids.every((id) => (this._state(id)?.state ?? 'unavailable') === 'unavailable');
    const fan = !!now.fan;
    const lights = now.on > 0;
    return html`<div class="works">
      ${devices.fan
        ? html`<button class="work fan" aria-pressed=${fan} ?disabled=${gone([devices.fan])}
            aria-label=${fan ? t('Turn off the {name} fan', { name }) : t('Turn on the {name} fan', { name })}
            @click=${(e: Event) => this._toggleFan(e, view)}>${face('fan')}</button>`
        : nothing}
      ${devices.lights.length
        ? html`<button class="work light" aria-pressed=${lights} ?disabled=${gone(devices.lights)}
            aria-label=${lights ? t('Turn off the {name} lights', { name }) : t('Turn on the {name} lights', { name })}
            @click=${(e: Event) => this._toggleLights(e, view)}>${face('bulb')}</button>`
        : nothing}
    </div>`;
  }

  /** On LuxFrame's glass: the room's icon, and what's going on in words. */
  private _renderGlass(view: View, pictures: unknown) {
    const { name, kind, now, words } = view;
    const [w, h] = this._story.box ?? [Infinity, Infinity];
    // A low or narrow card has the name along the top, beside the icon.
    const low = w < 230 || h < 160;
    // A large one says it all larger.
    const large = w >= 260 && h >= 240;
    const title = html`<div class="name">${name}</div>`;
    return html`
      ${pictures}
      <div class="top ${large ? 'large' : low ? 'low' : ''}">
        ${w < 200 ? nothing : html`<span class="icon">${icon(kindOf(kind).icon, low ? 24 : large ? 40 : 28)}</span>`}
        ${low ? title : nothing}
        <span class="temp">
          ${now.climate ? html`<span class="climate ${now.climate}">${icon(now.climate === 'heating' ? 'flame' : 'snow', low ? 18 : large ? 28 : 22)}</span>` : nothing}
          ${now.temperature === undefined ? nothing : html`${decimal(now.temperature)}°`}
        </span>
      </div>
      <div class="foot ${large ? 'large' : ''}">
        <div class="text">
          ${low ? nothing : title}
          ${w < 200 ? nothing : html`<div class="doing muted">${words}</div>`}
        </div>
        ${this._renderButtons(view)}
      </div>
    `;
  }

  /** In Storybook: the room, its name and temperature in its top corners, and its buttons on the floor. */
  private _renderStory(view: View, pictures: unknown) {
    const { name, kind, now } = view;
    const [w, h, dense] = this._story.box ?? [400, 260, 1];
    const stage = stageFor(w, h, dense);
    // The words, roughly, in the drawing's units, so the fan can hang between them.
    const type = Math.round(Math.min(28, Math.max(16, 19 * stage.scale)));
    const side = Math.round(Math.min(22, Math.max(12, 16 * stage.scale)));
    // Whoever's asleep can be seen to be there.
    const there = !!now.occupied && !now.asleep;
    const badges = (now.climate ? 1 : 0) + (there ? 1 : 0);
    const degrees = now.temperature === undefined ? '' : `${decimal(now.temperature, 0)}°`;
    const from = side + name.length * type * 0.56 + 8;
    const to = w - side - degrees.length * type * 0.6 - badges * (type * 1.8 + 6) - 8;
    const ground = floorFor(h);
    const button = Math.round(Math.max(44, ground - 10));
    const mark = Math.round(button * 0.55);
    const glyph = Math.round(type * 1.15);
    const buttons = (view.devices.fan ? 1 : 0) + (view.devices.lights.length ? 1 : 0);
    const clear: [number, number] = [from / stage.scale, Math.max(from + 20, to) / stage.scale];
    const floor = (w - buttons * (button * 1.27 + 8)) / stage.scale;
    return html`
      ${pictures !== nothing
        ? pictures
        : // Drawn again only when there's something else to draw.
          guard([kind, w, h, dense, JSON.stringify([now, clear, floor])], () => html`${renderScene(kind, now, stage, clear, floor)}`)}
      <div class="head" style="font-size: ${type}px; padding: ${Math.round(Math.max(9, 15 * stage.scale))}px ${side - 3}px 0 ${side}px">
        <div class="name">${name}</div>
        ${there ? html`<span class="badge here">${icon('person', glyph)}</span>` : nothing}
        ${now.climate
          ? html`<span class="badge ${now.climate}">${icon(now.climate === 'heating' ? 'story-flame' : 'snow', glyph)}
              <svg class="waves" viewBox="0 0 36 30" aria-hidden="true">
                ${[4, 16, 28].map((x) => html`<svg x=${x} width="8" height="30" overflow="visible"><path d="M4 27c-4-4.5 4-8 0-12.5s2-6.5 1.5-10" /></svg>`)}
              </svg>
            </span>`
          : nothing}
        ${degrees ? html`<span class="temp">${degrees}</span>` : nothing}
      </div>
      <div class="story-works" style="--button: ${button}px; padding: 0 6px ${Math.floor((ground - button) / 2)}px">
        ${this._renderButtons(view, (what) => icon(`story-${what}` as IconName, mark))}
      </div>
    `;
  }

  /** In Nothing: its badge, its temperature in dots, and its buttons. */
  private _renderDots(view: View, pictures: unknown, open: () => void) {
    const { name, kind, devices, now, words } = view;
    const { dense, key, low, roomy } = this._dots.size;
    const works = devices.fan || devices.lights.length ? this._renderButtons(view, (what: DotGlyph) => pictogram(what, key * 0.48, dense)) : undefined;
    const degrees = now.temperature === undefined ? undefined : `${decimal(now.temperature)}°`;
    return this._dots.tile(
      this._dots.front({
        badge: html`<span class="nt-badge ${now.on ? 'on' : ''}">${icon(kindOf(kind).icon)}</span>`,
        corner: low ? undefined : works,
        topHigh: works ? key : undefined,
        works: low ? works : undefined,
        keys: low ? (devices.fan ? 1 : 0) + (devices.lights.length ? 1 : 0) : 0,
        big: low ? undefined : degrees,
        aside: now.climate
          ? html`<span class="nt-air ${now.climate}">${pictogram(now.climate === 'heating' ? 'flame' : 'flake', roomy ? 35 : 21, dense)}</span>`
          : undefined,
        name,
        state: low && degrees ? degrees : words,
        pictures: pictures === nothing ? undefined : pictures,
      }),
      [name, words].filter(Boolean).join(', '),
      open,
      pictures === nothing ? '' : 'pictured',
    );
  }

  protected render() {
    const config = this.config;
    if (!config) return nothing;
    const area = config.area ? findArea(this.hass, config.area) : undefined;
    if (config.area && !area && this._dots.on) return this._dots.message(t('No room “{name}”', { name: config.area }));
    if (config.area && !area) return html`<div class="tile glass message muted">${t('No room “{name}”', { name: config.area })}</div>`;
    const kind = roomKind(this.hass, config);
    const devices = roomDevices(this.hass, config);
    const now = this._now(devices);
    const name = config.name ?? area?.name ?? t(kindOf(kind).label);
    const words = doing(now, devices, config).join(' · ');
    const view = { name, kind, devices, now, words };
    const story = this._story.on;
    // Its own picture, or on glass the one in Home Assistant's area settings;
    // dimmed while its lights are all off, if it has lights and no picture for off.
    const picked = pickRoomPicture(this.hass, config, story ? undefined : area?.picture, !devices.lights.length || now.on > 0);
    const pictures = picked.all.length ? renderPictures(this.hass, this, picked) : nothing;
    const open = () =>
      goTo(this, { title: area?.name ?? name }) || openView(this, { title: name, tile: config });
    if (this._dots.on) return this._renderDots(view, pictures, open);
    return html`
      <div class="tile ${story ? 'story room' : 'glass'} ${now.on ? (story ? 'lit' : 'active') : ''} ${picked.all.length ? 'pictured' : ''}"
        style=${story ? paletteStyle(kind) : nothing} role="button" tabindex="0" aria-label=${[name, words].filter(Boolean).join(', ')}
        @click=${open}>
        ${story ? this._renderStory(view, pictures) : this._renderGlass(view, pictures)}
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    controls,
    pictureStyles,
    sceneStyles,
    dotStyles,
    css`
      .nt-air {
        color: var(--red);
      }

      .nt-air.cooling {
        color: #4da3ff;
      }

      .tile {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        cursor: pointer;
        outline: none;
        transition:
          background var(--lf-move),
          color var(--lf-move);
      }

      .tile:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      .message {
        padding: 14px 16px;
        justify-content: center;
        text-align: center;
        cursor: default;
      }

      .name {
        min-width: 0;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .temp {
        flex: none;
        margin-left: auto;
        font-variant-numeric: tabular-nums;
      }

      .works {
        flex: none;
        display: flex;
        gap: 8px;
      }

      .work {
        display: grid;
        place-items: center;
        padding: 0;
        transition:
          transform var(--lf-fast),
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .work:active:not(:disabled) {
        transform: scale(0.94);
      }

      .work:disabled {
        cursor: inherit;
        opacity: 0.45;
      }

      /* ---- LuxFrame's glass ---- */

      .glass:not(.message) {
        padding: 14px;
      }

      .top,
      .foot {
        position: relative;
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .foot {
        align-items: flex-end;
        justify-content: space-between;
      }

      .text {
        min-width: 0;
        padding: 0 0 2px 2px;
      }

      .glass .icon {
        flex: none;
        display: grid;
        margin: 2px;
      }

      .glass .name {
        font-size: 17px;
      }

      .glass .temp {
        display: flex;
        align-items: center;
        gap: 4px;
        padding-right: 2px;
        font-size: 20px;
        font-weight: 500;
      }

      .glass .large .name {
        font-size: 20px;
      }

      .glass .large .temp {
        font-size: 30px;
      }

      /* The name's own line, so it gets the most of it. */
      .low {
        gap: 7px;
      }

      .glass .low .name {
        font-size: 16px;
      }

      .glass .low .temp {
        font-size: 16px;
      }

      .large .doing {
        font-size: 16px;
      }

      .glass .large .work {
        width: 54px;
        height: 54px;
      }

      .climate {
        display: grid;
        color: #ff7a2f;
      }

      .climate.cooling {
        color: #2fa8ff;
      }

      .doing {
        display: -webkit-box;
        margin-top: 2px;
        font-size: 15px;
        line-height: 1.25;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .glass .work {
        width: 46px;
        height: 46px;
        border-radius: 50%;
        color: inherit;
        background: color-mix(in srgb, currentColor 12%, transparent);
      }

      .glass .work[aria-pressed='true'] {
        color: #1c1b1a;
        background: var(--lf-color-light);
      }

      .glass .work.fan[aria-pressed='true'] {
        background: var(--lf-color-fan);
      }

      /* Words at the top as well as the bottom, so a shade under both. */
      .pictured .pictures.cover::after {
        background: linear-gradient(rgb(0 0 0 / 46%), rgb(0 0 0 / 12%) 42%, rgb(0 0 0 / 64%));
      }

      /* ---- Storybook ---- */

      .story {
        border-radius: var(--lf-page-radius, var(--luxframe-radius, 6px));
        color: var(--ink);
      }

      .story.pictured {
        color: #fff;
      }

      .head {
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
        line-height: 1.3;
      }

      .head .name,
      .head .temp {
        font-weight: 600;
        letter-spacing: -0.01em;
      }

      .head .name {
        margin-right: auto;
      }

      .head .temp {
        margin-left: 2px;
        font-weight: 500;
      }

      .badge {
        position: relative;
        flex: none;
        display: grid;
        place-items: center;
        width: 1.75em;
        height: 1.75em;
        margin: -0.25em 0;
        border-radius: 50%;
        color: #fdf3e6;
        background: #b34a1c;
      }

      .badge.cooling {
        background: #2f7fb5;
      }

      .badge.here {
        background: var(--deep);
      }

      .waves {
        position: absolute;
        top: calc(100% + 0.25em);
        width: 1.9em;
        fill: none;
        stroke: #b34a1c;
        stroke-width: 2.6;
        stroke-linecap: round;
        overflow: visible;
      }

      .cooling .waves {
        stroke: #2f7fb5;
      }

      .waves path {
        animation: warm 2.8s ease-in-out infinite;
        animation-play-state: var(--lf-play, running);
      }

      .waves svg:nth-child(2) path {
        animation-delay: -0.9s;
      }

      .waves svg:nth-child(3) path {
        animation-delay: -1.8s;
      }

      @keyframes warm {
        0%,
        100% {
          opacity: 0.2;
          transform: translateY(3px);
        }
        50% {
          opacity: 0.8;
          transform: translateY(-1px);
        }
      }

      .story-works {
        position: relative;
        align-self: flex-end;
      }

      /* Yellow is on, brown is off. */
      .story .work {
        width: round(calc(var(--button) * 1.27), 1px);
        height: var(--button);
        border-radius: calc(var(--button) * 0.32);
        color: #fff3dc;
        background: #8a5a22;
      }

      .story .work[aria-pressed='true'] {
        color: #2b1a0e;
        background: #ffdb80;
      }

      .work:focus-visible {
        outline: 3px solid var(--lf-accent);
        outline-offset: 2px;
      }

      @media (prefers-reduced-motion: reduce) {
        .waves path {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-room-tile', LuxFrameRoomTile);
