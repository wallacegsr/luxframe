import { LitElement, css, html, nothing } from 'lit';
import { define } from '../define';
import { domainOf, resolve } from '../entity';
import { locale, lower, msg, t } from '../i18n';
import { icon } from '../icons';
import { isAddress, pictureUrl } from '../picture';
import type { BackgroundRule, HomeAssistant, TilePictures } from '../types';
import './entity-input';
import './image-input';
import { editorStyles } from './sheet';

// Pictures that follow the house, made on the tablet: a list of pictures,
// each shown while its condition is met, the first met winning. A condition
// is one of three kinds the editor can show: something's state, a time of
// day, or days of the year. Anything else (two conditions, a number above a
// value, weekdays) is kept as YAML wrote it, and said so.

type Condition = Record<string, unknown>;
type Kind = 'state' | 'time' | 'date';
/** A picture, or a wallpaper, under `image` or `background`, with its conditions. */
type Rule = Record<string, unknown> & { conditions?: Condition[] };

const KINDS: Array<{ kind: Kind; label: string }> = [
  { kind: 'state', label: msg('A state') },
  { kind: 'time', label: msg('Time of day') },
  { kind: 'date', label: msg('Days of the year') },
];

/** The states worth offering for a kind of entity, beyond the one it's in now. */
const STATES: Record<string, string[]> = {
  light: ['on', 'off'],
  switch: ['on', 'off'],
  fan: ['on', 'off'],
  input_boolean: ['on', 'off'],
  binary_sensor: ['on', 'off'],
  automation: ['on', 'off'],
  siren: ['on', 'off'],
  humidifier: ['on', 'off'],
  cover: ['open', 'closed', 'opening', 'closing'],
  lock: ['locked', 'unlocked', 'open', 'jammed'],
  media_player: ['playing', 'paused', 'idle', 'on', 'off'],
  vacuum: ['cleaning', 'docked', 'returning', 'paused', 'idle', 'error'],
  lawn_mower: ['mowing', 'docked', 'returning', 'paused', 'error'],
  person: ['home', 'not_home'],
  device_tracker: ['home', 'not_home'],
  sun: ['above_horizon', 'below_horizon'],
  alarm_control_panel: ['disarmed', 'armed_home', 'armed_away', 'armed_night', 'armed_vacation', 'triggered'],
  timer: ['active', 'paused', 'idle'],
  weather: ['sunny', 'clear-night', 'partlycloudy', 'cloudy', 'fog', 'rainy', 'pouring', 'snowy', 'snowy-rainy', 'hail', 'lightning', 'lightning-rainy', 'windy', 'exceptional'],
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Without the keys left undefined, so none is written out as empty. */
function clean(condition: Condition): Condition {
  return Object.fromEntries(Object.entries(condition).filter(([, v]) => v !== undefined && v !== ''));
}

/** Every state `entityId` can be in that's worth a picture, the one it's in now included. */
export function statesOf(hass: HomeAssistant | undefined, entityId: string): string[] {
  const stateObj = hass?.states[entityId];
  const domain = domainOf(entityId);
  const attributes = stateObj?.attributes ?? {};
  const listed =
    domain === 'input_select' || domain === 'select'
      ? attributes.options
      : domain === 'climate'
        ? attributes.hvac_modes
        : domain === 'water_heater'
          ? attributes.operation_list
          : undefined;
  // Someone can be in any zone, by its name.
  const zones =
    domain === 'person' || domain === 'device_tracker'
      ? Object.values(hass?.states ?? {})
          .filter((s) => domainOf(s.entity_id) === 'zone' && s.entity_id !== 'zone.home')
          .map((s) => String(s.attributes.friendly_name ?? ''))
          .filter(Boolean)
      : [];
  const all = [...(Array.isArray(listed) ? listed.map(String) : []), ...(STATES[domain] ?? []), ...zones];
  const now = stateObj?.state;
  if (now && now !== 'unavailable' && now !== 'unknown') all.push(now);
  return [...new Set(all)];
}

/** A state as Home Assistant words it: "Below horizon", "Away". */
function stateText(hass: HomeAssistant | undefined, entityId: string, state: string): string {
  const stateObj = hass?.states[entityId];
  if (stateObj && hass?.formatEntityState) return hass.formatEntityState(stateObj, state);
  return (state.charAt(0).toUpperCase() + state.slice(1)).replace(/_/g, ' ');
}

/**
 * The rule's one condition, when the editor can show it; null when it has
 * none; undefined when it has more, or one only YAML can say.
 */
function shownCondition(rule: Rule): Condition | null | undefined {
  const all = rule.conditions;
  if (!Array.isArray(all) || !all.length) return null;
  const c = all[0];
  if (all.length > 1 || !c || typeof c !== 'object') return undefined;
  switch (c.condition ?? 'state') {
    case 'state': {
      const entity = c.entity ?? c.entity_id;
      const plain = c.attribute === undefined && c.state_not === undefined;
      return (entity === undefined || typeof entity === 'string') && plain && (c.state === undefined || typeof c.state === 'string')
        ? c
        : undefined;
    }
    case 'time':
      return c.weekdays === undefined ? c : undefined;
    case 'date':
      return c;
    default:
      return undefined;
  }
}

const kindOf = (c: Condition): Kind => (c.condition === 'time' ? 'time' : c.condition === 'date' ? 'date' : 'state');
const entityOf = (c: Condition) => (typeof (c.entity ?? c.entity_id) === 'string' ? ((c.entity ?? c.entity_id) as string) : undefined);

/** "18:00" as this tablet writes a time: 6:00 PM, or 18:00. */
function clock(value: unknown): string | undefined {
  const m = typeof value === 'string' ? /^(\d{1,2}):(\d{2})/.exec(value) : null;
  return m ? new Date(2000, 0, 1, Number(m[1]), Number(m[2])).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }) : undefined;
}

/** "12-01" as month and day; undefined when it isn't one. */
function monthDay(value: unknown): [number, number] | undefined {
  const m = typeof value === 'string' ? /^(\d{1,2})-(\d{1,2})$/.exec(value.trim()) : null;
  return m ? [Number(m[1]), Number(m[2])] : undefined;
}

/** "12-01" as this tablet writes a day: Dec 1. */
function day(value: unknown): string | undefined {
  const md = monthDay(value);
  return md ? new Date(2000, md[0] - 1, md[1]).toLocaleDateString(locale(), { month: 'short', day: 'numeric' }) : undefined;
}

const span = (from: string | undefined, to: string | undefined, none: string) =>
  from && to ? t('From {from} to {to}', { from, to }) : from ? t('From {from}', { from }) : to ? t('Until {to}', { to }) : none;

/** Days in a month, February's 29 included. */
const daysIn = (month: number) => new Date(2000, month, 0).getDate();

/**
 * A list of pictures, each shown while its condition is met, the first met
 * winning. `rules` is a tile's `images`: a list, or (on an entity's tile) a
 * picture for each state, which becomes a list once it's changed. With
 * `key` background, it's a list of wallpapers, `backgrounds`, and with
 * `css` each can be any CSS background too. Fires `rules-change` with the
 * list, or undefined when it's empty.
 */
export class LuxFramePictureRules extends LitElement {
  static properties = {
    hass: { attribute: false },
    rules: { attribute: false },
    entity: {},
    key: {},
    css: { type: Boolean },
    _open: { state: true },
    _new: { state: true },
  };

  declare hass?: HomeAssistant;
  declare rules?: TilePictures['images'] | BackgroundRule[];
  /** The tile's own entity: what a new picture waits on first, and "it" in what's said. */
  declare entity?: string;
  /** Where each holds its picture: `image`, or `background` for wallpapers. */
  declare key: 'image' | 'background';
  /** Takes any CSS background as well as a picture, shown as a swatch. */
  declare css: boolean;
  /** Which picture's settings are open. */
  declare private _open: number | undefined;
  /** A picture being added, until it has its picture. */
  declare private _new: Rule | undefined;

  constructor() {
    super();
    this.key = 'image';
    this.css = false;
  }

  private _value(rule: Rule): string {
    const value = rule[this.key];
    return typeof value === 'string' ? value : '';
  }

  private _list(): Rule[] {
    const rules = this.rules;
    if (Array.isArray(rules)) {
      return (rules as unknown as Rule[]).filter((r) => !!r && typeof r === 'object' && typeof r[this.key] === 'string');
    }
    if (!rules || typeof rules !== 'object') return [];
    // A picture for each of the entity's states: the same as a list of them.
    return Object.entries(rules)
      .filter(([, image]) => typeof image === 'string')
      .map(([state, image]) => ({ image, conditions: [{ condition: 'state', entity: this.entity, state }] }));
  }

  private _emit(rules: Rule[]): void {
    this.dispatchEvent(new CustomEvent('rules-change', { detail: rules.length ? rules : undefined }));
  }

  private _replace(index: number, rule: Rule): void {
    this._emit(this._list().map((r, i) => (i === index ? rule : r)));
  }

  private _move(index: number, by: number): void {
    const rules = this._list();
    const to = index + by;
    if (to < 0 || to >= rules.length) return;
    [rules[index], rules[to]] = [rules[to], rules[index]];
    if (this._open === index) this._open = to;
    else if (this._open === to) this._open = index;
    this._emit(rules);
  }

  private _remove(index: number): void {
    this._open = undefined;
    this._emit(this._list().filter((_, i) => i !== index));
  }

  /** The new picture so far; once it has its picture, it joins the list. */
  private _draft(rule: Rule): void {
    if (!this._value(rule)) {
      this._new = rule;
      return;
    }
    const rules = [...this._list(), rule];
    this._new = undefined;
    this._open = rules.length - 1;
    this._emit(rules);
  }

  /** A condition of this kind to start from. */
  private _fresh(kind: Kind): Condition {
    if (kind === 'time') return { condition: 'time', after: '18:00', before: '06:00' };
    if (kind === 'date') {
      const now = new Date();
      const today = `${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      return { condition: 'date', from: today, to: today };
    }
    return clean({ condition: 'state', entity: this.entity });
  }

  private _summary(rule: Rule): string {
    const c = shownCondition(rule);
    if (c === undefined) return t('Conditions set in YAML');
    if (c === null) return t('Always');
    if (kindOf(c) === 'time') return span(clock(c.after), clock(c.before), t('Any time'));
    if (kindOf(c) === 'date') return c.from && c.from === c.to ? t('On {day}', { day: day(c.from) ?? '' }) : span(day(c.from), day(c.to), t('Every day'));
    const id = entityOf(c);
    if (!id) return t('Choose what it waits for');
    const own = id === this.entity;
    const state = typeof c.state === 'string' && c.state ? lower(stateText(this.hass, id, c.state)) : '…';
    return own ? t('While it’s {state}', { state }) : t('While {name} is {state}', { name: resolve(this.hass, id).name, state });
  }

  protected render() {
    const rules = this._list();
    return html`
      ${rules.length
        ? html`<ol class="rules">
            ${rules.map((rule, i) => this._renderRule(rule, i, rules.length))}
          </ol>`
        : nothing}
      ${this._new
        ? html`<div class="rule new">${this._renderForm(this._new, -1)}</div>`
        : html`<div class="row">
            <button
              class="chip"
              @click=${() => ((this._open = undefined), (this._new = { [this.key]: '', conditions: [this._fresh(this.css ? 'time' : 'state')] }))}
            >
              ${this.key === 'background' ? t('Add a wallpaper…') : t('Add a picture…')}
            </button>
          </div>`}
    `;
  }

  private _renderRule(rule: Rule, i: number, count: number) {
    const open = this._open === i;
    const value = this._value(rule);
    // CSS rather than a picture: a swatch of it.
    const swatch = this.css && !!value && !isAddress(value) ? value : undefined;
    const url = swatch ? undefined : pictureUrl(this.hass, value, this);
    const file = swatch ? (value.startsWith('linear-gradient') || value.startsWith('radial-gradient') ? t('A gradient') : value) : value.slice(value.lastIndexOf('/') + 1);
    return html`<li class="rule ${open ? 'open' : ''}">
      <div class="head">
        <button class="what" aria-expanded=${open} @click=${() => ((this._new = undefined), (this._open = open ? undefined : i))}>
          <span class="thumb" style=${swatch ? `background: ${swatch}` : ''}>
            ${swatch ? nothing : url ? html`<img src=${url} alt="" decoding="async" />` : icon('photo', 20)}
          </span>
          <span class="text">
            <span class="name">${this._summary(rule)}</span>
            <span class="sub">${file || t('No picture yet')}</span>
          </span>
        </button>
        <button class="chip step" aria-label=${t('Check it sooner')} ?disabled=${i === 0} @click=${() => this._move(i, -1)}>↑</button>
        <button class="chip step" aria-label=${t('Check it later')} ?disabled=${i === count - 1} @click=${() => this._move(i, 1)}>↓</button>
      </div>
      ${open ? this._renderForm(rule, i) : nothing}
    </li>`;
  }

  private _renderForm(rule: Rule, i: number) {
    const c = shownCondition(rule);
    const set = (next: Rule) => (i < 0 ? this._draft(next) : this._replace(i, next));
    return html`<div class="form">
      <luxframe-image-input
        .hass=${this.hass}
        ?css=${this.css}
        .value=${this._value(rule)}
        label=${this.key === 'background' ? t('Wallpaper') : t('Picture')}
        placeholder=${this.css ? t('A picture, or any CSS background') : t('Choose one')}
        @image-change=${(e: CustomEvent<string>) => {
          e.stopPropagation();
          set({ ...rule, [this.key]: e.detail });
        }}
      ></luxframe-image-input>
      ${c === undefined
        ? html`<p class="note">${t('Its conditions are set in YAML, and stay as they are.')}</p>`
        : this._renderCondition(rule, c, set)}
      <div class="row end">
        ${i < 0
          ? html`<button class="chip" @click=${() => (this._new = undefined)}>${t('Cancel')}</button>`
          : html`<button class="chip" @click=${() => this._remove(i)}>${t('Remove')}</button>
              <button class="chip on" @click=${() => (this._open = undefined)}>${t('Done')}</button>`}
      </div>
    </div>`;
  }

  private _renderCondition(rule: Rule, c: Condition | null, set: (rule: Rule) => void) {
    const kind = c ? kindOf(c) : undefined;
    const put = (next: Condition) => set({ ...rule, conditions: [clean(next)] });
    return html`
      <div class="field">
        ${t('Shows')}
        <div class="row kinds" role="group" aria-label=${t('Shows')}>
          ${KINDS.map(
            (k) => html`<button
              class="chip ${kind === k.kind ? 'on' : ''}"
              aria-pressed=${kind === k.kind}
              @click=${() => kind !== k.kind && put(this._fresh(k.kind))}
            >
              ${t(k.label)}
            </button>`,
          )}
        </div>
      </div>
      ${!c
        ? html`<p class="note">${t('It always shows, over the ones after it.')}</p>`
        : kind === 'time'
          ? this._renderTime(c, put)
          : kind === 'date'
            ? this._renderDate(c, put)
            : this._renderState(c, put)}
    `;
  }

  private _renderState(c: Condition, put: (c: Condition) => void) {
    const id = entityOf(c);
    const state = typeof c.state === 'string' ? c.state : '';
    const options = id ? statesOf(this.hass, id) : [];
    if (state && !options.includes(state)) options.push(state);
    return html`<div class="stack">
      <label class="field">
        ${t('While')}
        <luxframe-entity-input
          .hass=${this.hass}
          .value=${id}
          label=${t('While')}
          placeholder=${t('Search for a device, helper or person')}
          @entity-change=${(e: CustomEvent<string>) => {
            const next = e.detail;
            put({ condition: 'state', entity: next, state: statesOf(this.hass, next).includes('on') ? 'on' : undefined });
          }}
        ></luxframe-entity-input>
      </label>
      ${id
        ? html`<label class="field">
            ${t('is')}
            ${options.length
              ? html`<select @change=${(e: Event) => put({ condition: 'state', entity: id, state: (e.target as HTMLSelectElement).value })}>
                  <option value="" ?selected=${!state}>${t('Choose…')}</option>
                  ${options.map((s) => html`<option value=${s} ?selected=${s === state}>${stateText(this.hass, id, s)}</option>`)}
                </select>`
              : html`<input
                  type="text"
                  .value=${state}
                  placeholder=${t('Its state, as Home Assistant has it')}
                  @change=${(e: Event) => put({ condition: 'state', entity: id, state: (e.target as HTMLInputElement).value.trim() })}
                />`}
          </label>`
        : nothing}
    </div>`;
  }

  private _renderTime(c: Condition, put: (c: Condition) => void) {
    const after = typeof c.after === 'string' ? c.after : '';
    const before = typeof c.before === 'string' ? c.before : '';
    const time = (key: 'after' | 'before') => (e: Event) => put({ ...c, condition: 'time', [key]: (e.target as HTMLInputElement).value });
    return html`<div class="pair">
        <label class="field">${t('From')} <input type="time" .value=${after} @change=${time('after')} /></label>
        <label class="field">${t('To')} <input type="time" .value=${before} @change=${time('before')} /></label>
      </div>
      <p class="note">${t('Overnight works too: from 10:00 PM to 6:00 AM.')}</p>`;
  }

  private _renderDate(c: Condition, put: (c: Condition) => void) {
    const pick = (key: 'from' | 'to', label: string) => {
      const [month, date] = monthDay(c[key]) ?? [1, 1];
      const write = (m: number, d: number) => put({ ...c, condition: 'date', [key]: `${pad(m)}-${pad(Math.min(d, daysIn(m)))}` });
      return html`<div class="field" role="group" aria-label=${label}>
        ${label}
        <div class="day">
          <select
            aria-label=${t('Month')}
            @change=${(e: Event) => write(Number((e.target as HTMLSelectElement).value), date)}
          >
            ${Array.from({ length: 12 }, (_, m) => html`<option value=${m + 1} ?selected=${m + 1 === month}>
                ${new Date(2000, m, 1).toLocaleDateString(undefined, { month: 'short' })}
              </option>`)}
          </select>
          <select aria-label=${t('Day')} @change=${(e: Event) => write(month, Number((e.target as HTMLSelectElement).value))}>
            ${Array.from({ length: daysIn(month) }, (_, d) => html`<option value=${d + 1} ?selected=${d + 1 === date}>${d + 1}</option>`)}
          </select>
        </div>
      </div>`;
    };
    return html`<div class="pair">${pick('from', t('From'))}${pick('to', t('To'))}</div>
      <p class="note">${t('Both days are included, and it can run over the new year: December 1 to January 6.')}</p>`;
  }

  static styles = [
    editorStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .rules {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .rule {
        border-radius: var(--lf-radius-s);
        background: var(--lf-control-row);
      }

      .head {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px 6px 6px;
      }

      .what {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 2px;
        border: 0;
        border-radius: 10px;
        background: none;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }

      .thumb {
        flex: none;
        display: grid;
        place-items: center;
        width: 46px;
        height: 46px;
        overflow: hidden;
        border-radius: 10px;
        background: var(--lf-control);
        color: var(--lf-faint);
      }

      .thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .text {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .name,
      .sub {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .name {
        font-size: 16px;
        font-weight: 500;
      }

      .sub {
        font-size: 14px;
        color: var(--lf-muted);
      }

      .chip.step {
        flex: none;
        min-width: 44px;
        padding: 0;
        font-size: 18px;
      }

      .form {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 6px 12px 12px;
      }

      .new .form {
        padding-top: 12px;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 15px;
        color: var(--lf-muted);
      }

      .stack {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .pair {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .day {
        display: flex;
        gap: 6px;
      }

      .day select {
        min-width: 0;
      }

      .day select {
        flex: 1;
        padding: 0 10px;
      }

      input[type='time'] {
        box-sizing: border-box;
        width: 100%;
        min-height: 46px;
        padding: 0 12px;
        border: 0;
        border-radius: var(--lf-radius-s);
        font: inherit;
        font-size: 17px;
        color: var(--lf-text);
        background: var(--lf-control);
        color-scheme: inherit;
      }

      .note {
        margin: 0;
        font-size: 14px;
        color: var(--lf-muted);
      }

      .end {
        justify-content: flex-end;
      }
    `,
  ];
}

define('luxframe-picture-rules', LuxFramePictureRules);
