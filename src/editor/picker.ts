import { LitElement, html, nothing, type PropertyValues } from 'lit';
import { define } from '../define';
import { areaName, domainOf, kindLabel, resolve } from '../entity';
import { isNumeric } from '../history';
import { labeled, msg, t, tn } from '../i18n';
import { stateIcon } from '../icon';
import { icon, type IconName } from '../icons';
import { ROOM_KINDS, guessRoom, kindOf } from '../rooms/kinds';
import type { GridTileConfig, HassEntity, HomeAssistant } from '../types';
import { cardTypes, newCard, type CardType } from './card-types';
import { dashboardCards, type FoundCard } from './dashboard-cards';
import { isUseful, pickable, tileFor } from './layout';
import { editorStyles } from './sheet';

/** A widget that shows one device asks which, from these domains, before it's added. */
interface Widget {
  label: string;
  icon: IconName;
  sub: string;
  tile: GridTileConfig;
  /** Shows nothing until it's been set up, so that's next. */
  setUp?: boolean;
  needs?: {
    domains: string[];
    prompt: string;
    none: string;
    make: (entity: string) => GridTileConfig;
    /** Narrows the domains further, e.g. to sensors that are numbers. */
    only?: (s: HassEntity) => boolean;
  };
}

/** A widget showing one device of these domains, asking which first. */
const forDevice = (
  label: string,
  iconName: IconName,
  sub: string,
  type: 'switch' | 'camera' | 'button' | 'sensor' | 'alarm' | 'lock' | 'timer' | 'vacuum' | 'number' | 'select',
  domains: string[],
  prompt: string,
  none: string,
  only?: (s: HassEntity) => boolean,
): Widget => ({
  label,
  icon: iconName,
  sub,
  tile: { type, entity: '' } as GridTileConfig,
  needs: { domains, prompt, none, only, make: (entity) => ({ type, entity }) as GridTileConfig },
});

const WIDGETS: Widget[] = [
  forDevice(msg('Light switch'), 'bulb', msg('Tap to turn on and off; drag up or down to dim'), 'switch',
    ['light', 'switch', 'fan', 'input_boolean'], msg('Which light or switch?'), msg('No lights or switches in Home Assistant.')),
  { label: msg('Lights'), icon: 'bulb', sub: msg('A few lights in one tile, each with its own switch'), tile: { type: 'lights' }, setUp: true },
  forDevice(msg('Action button'), 'tap', msg('Runs a script, scene or button with one tap'), 'button',
    ['script', 'scene', 'button', 'input_button', 'automation'], msg('What should it run?'), msg('No scripts, scenes or buttons in Home Assistant.')),
  forDevice(msg('Camera'), 'camera', msg('A camera’s picture; a tap shows it live'), 'camera',
    ['camera'], msg('Which camera?'), msg('No cameras in Home Assistant.')),
  forDevice(msg('Sensor'), 'graph', msg('A reading over a graph of the last day'), 'sensor',
    ['sensor'], msg('Which sensor?'), msg('No sensors with numbers in Home Assistant.'), isNumeric),
  forDevice(msg('Alarm panel'), 'shield', msg('Armed or not; arm and disarm with the keypad'), 'alarm',
    ['alarm_control_panel'], msg('Which alarm panel?'), msg('No alarm panels in Home Assistant.')),
  forDevice(msg('Door lock'), 'lock', msg('Locked or not, over a picture of the door; lock and unlock it'), 'lock',
    ['lock'], msg('Which lock?'), msg('No locks in Home Assistant.')),
  forDevice(msg('Timer'), 'timer', msg('A countdown ring with start and pause'), 'timer',
    ['timer'], msg('Which timer?'), msg('No timers in Home Assistant. Add one under Settings → Devices & services → Helpers.')),
  { label: msg('People'), icon: 'person', sub: msg('Who’s home, and where everyone else is'), tile: { type: 'people' } },
  forDevice(msg('Vacuum'), 'robot', msg('What it’s doing and its battery; start and dock'), 'vacuum',
    ['vacuum'], msg('Which vacuum?'), msg('No vacuums in Home Assistant.')),
  forDevice(msg('Number'), 'sliders', msg('A number helper with a slider'), 'number',
    ['input_number', 'number'], msg('Which number?'), msg('No number helpers in Home Assistant.')),
  forDevice(msg('Choice'), 'choice', msg('A choice helper with its options'), 'select',
    ['input_select', 'select'], msg('Which choice?'), msg('No choice helpers in Home Assistant.')),
  { label: msg('Washer and dryer'), icon: 'washer', sub: msg('What each is doing, and when a load is done'), tile: { type: 'laundry' } },
  { label: msg('Energy now'), icon: 'bolt', sub: msg('Power flowing between solar, the grid, a battery and home'), tile: { type: 'energy' } },
  { label: msg('Live weather'), icon: 'sun', sub: msg('The weather as it is, moving, with the hours to drag through'), tile: { type: 'live-weather' } },
  { label: msg('Clock'), icon: 'clock', sub: msg('The time and date'), tile: { type: 'clock' } },
  { label: msg('Analog clock'), icon: 'clock', sub: msg('A clock face on the background'), tile: { type: 'analog-clock' } },
  { label: msg('Up next'), icon: 'list', sub: msg('Coming events from every calendar'), tile: { type: 'calendar' } },
  { label: msg('Week'), icon: 'calendar', sub: msg('The days ahead side by side, with what’s on each'), tile: { type: 'calendar', view: 'week', size: 'l' } },
  { label: msg('Month'), icon: 'calendar', sub: msg('This month, with busy days marked'), tile: { type: 'calendar', view: 'month' } },
  { label: msg('Now playing'), icon: 'music', sub: msg('Whichever speaker is playing'), tile: { type: 'now-playing' } },
  { label: msg('Photos'), icon: 'photo', sub: msg('A slideshow from a media folder or an Immich album'), tile: { type: 'photo' } },
  { label: msg('Sunrise and sunset'), icon: 'sunrise', sub: msg('When the sun next rises or sets'), tile: { type: 'sun' } },
  { label: msg('Santa'), icon: 'tree', sub: msg('Where he is on Christmas Eve, and a countdown until then'), tile: { type: 'santa' } },
];

/** Shown first; the rest of Home Assistant follows under "Everything else". */
const LIMIT = 200;

/** Dashboard cards shown before "Show all", unless searching. */
const FEW_CARDS = 5;

/**
 * Choosing what a tile shows: a Home Assistant card (a new one of any kind
 * installed, or one from the user's dashboards), a widget, or any entity,
 * searchable by name, id or area. Thermostats and weather entities become
 * their own tile kinds. Fires `pick` with the tile, and `edit` set when the
 * tile wants setting up next.
 */
export class LuxFramePicker extends LitElement {
  static properties = {
    hass: { attribute: false },
    entitiesOnly: { type: Boolean, attribute: 'entities-only' },
    domains: { attribute: false },
    _query: { state: true },
    _found: { state: true },
    _allCards: { state: true },
    _widget: { state: true },
    _newCard: { state: true },
    _making: { state: true },
  };

  declare hass?: HomeAssistant;
  /** Leave out the clocks, for choosing an entity rather than a tile. */
  declare entitiesOnly: boolean;
  /** With `entities-only`, only entities of these kinds, such as scene and script. */
  declare domains?: string[];
  declare _query: string;
  /** Cards on the user's dashboards; undefined while they're being read. */
  declare _found?: FoundCard[];
  declare _allCards: boolean;
  /** A widget waiting for its device to be chosen. */
  declare _widget?: Widget;
  /** Choosing which kind of card to make. */
  declare _newCard: boolean;
  /** The card type being made, while Home Assistant loads it. */
  declare _making?: string;

  private _looking = false;

  constructor() {
    super();
    this._query = '';
    this.entitiesOnly = false;
    this._allCards = false;
    this._newCard = false;
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('hass') && this.hass && !this.entitiesOnly && !this._looking) {
      this._looking = true;
      dashboardCards(this.hass)
        .catch(() => [])
        .then((found) => (this._found = found));
    }
  }

  protected firstUpdated(): void {
    // On a wall tablet the keyboard would cover half the list; wait for a tap.
    if (!matchMedia('(pointer: coarse)').matches) {
      (this.renderRoot.querySelector('input') as HTMLInputElement | null)?.focus();
    }
  }

  private _choose(w: Widget): void {
    if (!w.needs) return this._pick(w.tile, w.setUp);
    this._widget = w;
    this._query = '';
  }

  /** The second step of a widget that shows one device: which one. */
  private _renderDevices(w: Widget) {
    const needs = w.needs!;
    const q = this._query.trim().toLowerCase();
    const found = this._entities().filter(
      ({ s }) => needs.domains.includes(domainOf(s.entity_id)) && (!needs.only || needs.only(s)),
    );
    return html`
      <div class="row">
        <button class="chip" @click=${() => ((this._widget = undefined), (this._query = ''))}>‹ ${t('Back')}</button>
      </div>
      <h3>${t(needs.prompt)}</h3>
      <input
        type="search"
        placeholder=${t('Search by name or room…')}
        aria-label=${t('Search')}
        .value=${this._query}
        @input=${(e: Event) => (this._query = (e.target as HTMLInputElement).value)}
      />
      ${found.length
        ? html`<ul class="list">
            ${found.slice(0, LIMIT).map(
              ({ s, name, area }) => html`<li>
                <button class="item" @click=${() => this._pick(needs.make(s.entity_id))}>
                  <span class="icon">${stateIcon(this.hass, s, undefined, name)}</span>
                  <span class="text"><span class="name">${name}</span>
                    <div class="sub">${[area, kindLabel(s)].filter(Boolean).join(' · ')}</div></span>
                </button>
              </li>`,
            )}
          </ul>`
        : html`<p class="muted">${q ? t('Nothing matches “{query}”.', { query: this._query }) : t(needs.none)}</p>`}
    `;
  }

  private _pick(tile: GridTileConfig | string, edit = false): void {
    this.dispatchEvent(new CustomEvent('pick', { detail: { tile, edit } }));
  }

  /** Makes a card of a type, with the entities Home Assistant would start it with. */
  private async _make(kind: CardType): Promise<void> {
    if (this._making) return;
    this._making = kind.type;
    const card = await newCard(this.hass, kind.type);
    this._making = undefined;
    this._pick({ type: 'card', size: kind.size, card }, true);
  }

  /** The second step of a new card: which kind. */
  private _renderCardTypes() {
    const q = this._query.trim().toLowerCase();
    const types = cardTypes().filter(
      (c) => !q || [c.name, c.description, c.type].some((text) => text.toLowerCase().includes(q)),
    );
    const builtIn = types.filter((c) => !c.type.startsWith('custom:'));
    const custom = types.filter((c) => c.type.startsWith('custom:'));
    const row = (c: CardType) => html`<li>
      <button class="item" ?disabled=${!!this._making} @click=${() => this._make(c)}>
        <span class="icon">${icon('grid', 24)}</span>
        <span class="text"><span class="name">${c.name}</span>
          <div class="sub">${this._making === c.type ? t('Loading…') : c.description}</div></span>
      </button>
    </li>`;
    return html`
      <div class="row">
        <button class="chip" @click=${() => ((this._newCard = false), (this._query = ''))}>‹ ${t('Back')}</button>
      </div>
      <h3>${t('Which card?')}</h3>
      <input
        type="search"
        placeholder=${t('Search cards…')}
        aria-label=${t('Search cards')}
        .value=${this._query}
        @input=${(e: Event) => (this._query = (e.target as HTMLInputElement).value)}
      />
      ${custom.length ? html`<h3>${t('Custom cards')}</h3><ul class="list">${custom.map(row)}</ul>` : nothing}
      ${builtIn.length ? html`<h3>Home Assistant</h3><ul class="list">${builtIn.map(row)}</ul>` : nothing}
      ${types.length ? nothing : html`<p class="muted">${t('Nothing matches “{query}”.', { query: this._query })}</p>`}
      <p class="muted">
        ${t('Custom cards show here once they’re installed, even if no dashboard uses them yet.')}
      </p>
    `;
  }

  private _entities() {
    const q = this._query.trim().toLowerCase();
    return pickable(this.hass)
      .filter((s) => !this.domains || this.domains.includes(domainOf(s.entity_id)))
      .map((s) => {
        const { name } = resolve(this.hass, s.entity_id);
        return { s, name, area: areaName(this.hass, s.entity_id) ?? '' };
      })
      .filter(({ s, name, area }) =>
        !q || [name, area, s.entity_id].some((text) => text.toLowerCase().includes(q)),
      )
      .sort(
        (a, b) =>
          Number(isUseful(b.s.entity_id)) - Number(isUseful(a.s.entity_id)) ||
          a.area.localeCompare(b.area) ||
          a.name.localeCompare(b.name),
      );
  }

  private _matchingCards(q: string): FoundCard[] {
    if (this.entitiesOnly) return [];
    return (this._found ?? []).filter(
      (f) =>
        !q ||
        [f.name, f.shows ?? '', f.where, String(f.card.type)].some((text) => text.toLowerCase().includes(q)),
    );
  }

  private _renderCards(q: string) {
    if (this.entitiesOnly) return nothing;
    const paste = !q || `new paste yaml home assistant card ${t('New card')} ${t('Paste a card’s YAML')} ${t('Home Assistant cards')}`.toLowerCase().includes(q);
    const matching = this._matchingCards(q);
    const shown = q || this._allCards ? matching : matching.slice(0, FEW_CARDS);
    if (!paste && !matching.length && this._found) return nothing;

    return html`<h3>${t('Home Assistant cards')}</h3>
      <ul class="list">
        ${paste
          ? html`<li>
                <button class="item" @click=${() => ((this._newCard = true), (this._query = ''))}>
                  <span class="icon">${icon('plus', 24)}</span>
                  <span class="text"><span class="name">${t('New card')}</span>
                    <div class="sub">${t('Any card Home Assistant has, set up here')}</div></span>
                </button>
              </li>
              <li>
                <button class="item" @click=${() => this._pick({ type: 'card', card: {} }, true)}>
                  <span class="icon">${icon('list', 24)}</span>
                  <span class="text"><span class="name">${t('Paste a card’s YAML')}</span>
                    <div class="sub">${t('Copied from another dashboard or a card’s instructions')}</div></span>
                </button>
              </li>`
          : nothing}
        ${shown.map(
          (f) => html`<li>
            <button class="item" @click=${() => this._pick({ type: 'card', size: f.size, card: f.card })}>
              <span class="icon">
                ${f.entity && this.hass?.states[f.entity]
                  ? stateIcon(this.hass, this.hass.states[f.entity], undefined, f.name)
                  : icon('grid', 24)}
              </span>
              <span class="text"><span class="name">${f.name}</span>
                <div class="sub">${[f.shows, f.where].filter(Boolean).join(' · ')}</div></span>
            </button>
          </li>`,
        )}
      </ul>
      ${!this._found
        ? html`<p class="muted">${t('Looking through your dashboards…')}</p>`
        : shown.length < matching.length
          ? html`<button class="chip" @click=${() => (this._allCards = true)}>
              ${tn('Show all {n} cards', 'Show all {n} cards', matching.length)}
            </button>`
          : nothing}`;
  }

  protected render() {
    if (this._widget) return this._renderDevices(this._widget);
    if (this._newCard) return this._renderCardTypes();
    const q = this._query.trim().toLowerCase();
    const widgets = this.entitiesOnly ? [] : labeled(WIDGETS).filter((w) => !q || w.label.toLowerCase().includes(q));
    const rooms = this.entitiesOnly
      ? []
      : Object.values(this.hass?.areas ?? {})
          .filter((a) => !q || a.name.toLowerCase().includes(q))
          .sort((a, b) => a.name.localeCompare(b.name));
    // Every kind of room can be added, with an area of its own in Home Assistant or without.
    const known = new Set(Object.values(this.hass?.areas ?? {}).map((a) => guessRoom(a.name)));
    const others = this.entitiesOnly
      ? []
      : ROOM_KINDS.filter((k) => !known.has(k.value) && (!q || t(k.label).toLowerCase().includes(q)));
    const entities = this._entities();
    const scenesOnly = !!this.domains?.length && this.domains.every((d) => d === 'scene' || d === 'script');
    const useful = entities.filter(({ s }) => isUseful(s.entity_id));
    const rest = entities.filter(({ s }) => !isUseful(s.entity_id));

    const row = ({ s, name, area }: (typeof entities)[number]) => html`
      <li>
        <button class="item" @click=${() => this._pick(tileFor(s.entity_id))}>
          <span class="icon">${stateIcon(this.hass, s, undefined, name)}</span>
          <span class="text">
            <span class="name">${name}</span>
            <div class="sub">${[area, kindLabel(s)].filter(Boolean).join(' · ')}</div>
          </span>
        </button>
      </li>
    `;

    return html`
      <input
        type="search"
        placeholder=${scenesOnly ? t('Search scenes…') : t('Search devices, rooms…')}
        aria-label=${t('Search')}
        .value=${this._query}
        @input=${(e: Event) => (this._query = (e.target as HTMLInputElement).value)}
      />
      ${this._renderCards(q)}
      ${widgets.length
        ? html`<h3>${t('Widgets')}</h3>
            <ul class="list">
              ${widgets.map(
                (w) => html`<li>
                  <button class="item" @click=${() => this._choose(w)}>
                    <span class="icon">${icon(w.icon, 24)}</span>
                    <span class="text"><span class="name">${w.label}</span>
                      <div class="sub">${t(w.sub)}</div></span>
                  </button>
                </li>`,
              )}
            </ul>`
        : nothing}
      ${rooms.length || others.length
        ? html`<h3>${t('Rooms')}</h3>
            <ul class="list">
              ${rooms.map(
                (a) => html`<li>
                  <button class="item" @click=${() => this._pick({ type: 'room', area: a.area_id })}>
                    <span class="icon">${icon(kindOf(guessRoom(a.name) ?? 'plain').icon, 24)}</span>
                    <span class="text"><span class="name">${a.name}</span>
                      <div class="sub">${t('Its lights, fan and temperature, and what’s going on')}</div></span>
                  </button>
                </li>`,
              )}
              ${others.map(
                (k) => html`<li>
                  <button class="item" @click=${() => this._pick({ type: 'room', room: k.value }, true)}>
                    <span class="icon">${icon(k.icon, 24)}</span>
                    <span class="text"><span class="name">${t(k.label)}</span>
                      <div class="sub">${t('Not an area in Home Assistant; choose what’s in it')}</div></span>
                  </button>
                </li>`,
              )}
            </ul>`
        : nothing}
      ${useful.length
        ? html`<h3>${scenesOnly ? t('Scenes and scripts') : t('Devices')}</h3><ul class="list">${useful.slice(0, LIMIT).map(row)}</ul>`
        : nothing}
      ${rest.length && q
        ? html`<h3>${t('Everything else')}</h3><ul class="list">${rest.slice(0, LIMIT).map(row)}</ul>`
        : nothing}
      ${!rest.length && !useful.length && !widgets.length && !rooms.length && !others.length && !this._matchingCards(q).length
        ? html`<p class="muted">${t('Nothing matches “{query}”.', { query: this._query })}</p>`
        : nothing}
      ${rest.length && !q
        ? html`<p class="muted">${t('Search to find sensors and everything else.')}</p>`
        : nothing}
    `;
  }

  static styles = editorStyles;
}

define('luxframe-picker', LuxFramePicker);
