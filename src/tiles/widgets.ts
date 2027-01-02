import { css, html, nothing, type PropertyValues } from 'lit';
import { act } from '../act';
import { runService } from '../actions';
import '../chart';
import { alarmLook, armModes, isArmed, needsCode, setAlarm } from '../detail/alarm';
import { numberRange, optionLabel, selectOption, setNumber } from '../detail/helpers';
import { avatar, avatarStyles, whereLabel } from '../detail/person';
import { measureColor } from '../detail/sensor';
import { formatDuration, ringStyles, timerLeft, timerRing } from '../detail/timer';
import { batteryOf, isCleaning, startOrPause } from '../detail/vacuum';
import { define } from '../define';
import { SOURCES, energySensors, flowDiagram, flowStyles, formatPower, readFlow } from '../energy';
import { areaName, changedAgo, domainOf, openDetail, openView, resolve, shortUnit, stateLabel, withUnit } from '../entity';
import { fetchSeries, formatNumber, isNumeric, type Point } from '../history';
import { allOf } from '../house';
import { t, tn } from '../i18n';
import { stateIcon } from '../icon';
import { icon } from '../icons';
import { onKey } from '../keys';
import { DotCard, dotStyles } from '../nothing/card';
import { figure, pictogram } from '../nothing/dots';
import { flowDotStyles, power, powerFlow } from '../nothing/flow';
import { cells, matrix, pips, ring } from '../nothing/gauges';
import { OnScreen } from '../on-screen';
import { Pending } from '../pending';
import '../slider';
import { Story, mark, storyStyles, wallOf, work, type StoryView } from '../story/card';
import { bare, signpost, timer } from '../story/objects';
import { history, powered } from '../story/outdoors';
import { portrait, portraitStyles } from '../story/portrait';
import { drawingNamed, inAnother } from '../story/drawings';
import { drawn, modeOf, ownWall, thingFor, thingNow, type ThingKind, type ThingNow } from '../story/things';
import { controls, glass, tileBase } from '../theme';
import type {
  AlarmTileConfig,
  ButtonTileConfig,
  EnergyTileConfig,
  HassEntity,
  HomeAssistant,
  NumberTileConfig,
  PeopleTileConfig,
  SelectTileConfig,
  SensorTileConfig,
  TimerTileConfig,
  VacuumTileConfig,
} from '../types';
import { SizedTile } from './sized';
import { shownName } from './title';

/**
 * The look the widget tiles share with the entity tile: an icon over a name
 * and a line of state, centered, or in the corners with `tile_style: corner`.
 */
const widgetStyles = [
  tileBase,
  glass,
  controls,
  storyStyles,
  dotStyles,
  css`
    .tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 14px 12px;
      text-align: center;
      cursor: pointer;
      outline: none;
      -webkit-user-select: none;
      user-select: none;
      transition:
        background var(--lf-move),
        color var(--lf-move),
        transform var(--lf-fast);
    }

    .tile:focus-visible {
      box-shadow: 0 0 0 3px var(--lf-accent);
    }

    .tile.missing {
      cursor: default;
      opacity: 0.5;
    }

    .icon {
      position: relative;
      flex: none;
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      margin: -6px;
      padding: 0;
      border-radius: 50%;
      color: var(--icon-color, var(--lf-text));
      background: none;
      --mdc-icon-size: 34px;
      --state-icon-color: currentColor;
    }

    button.icon:active:not(:disabled) {
      background: color-mix(in srgb, currentColor 14%, transparent);
    }

    .words {
      position: relative;
      max-width: 100%;
      min-width: 0;
    }

    .name {
      font-size: 17px;
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .sub {
      margin-top: 2px;
      font-size: 15px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .glyph {
      font-size: 24px;
      font-weight: 600;
    }

    :host([size='m']) .icon,
    :host([size='l']) .icon {
      width: 72px;
      height: 72px;
      --mdc-icon-size: 48px;
    }

    :host([size='m']) .name,
    :host([size='l']) .name {
      font-size: 20px;
    }

    @container style(--lf-tile-style: corner) or style(--lf-tile-style: state) {
      .tile {
        align-items: flex-start;
        justify-content: space-between;
        text-align: left;
        padding: 14px 16px;
      }

      .icon {
        margin: -4px 0 0 -4px;
        background: var(--lf-control);
      }

      .words {
        width: 100%;
      }
    }

    /* tile_style: state: the icon in a chip, and the state in large type. */
    @container style(--lf-tile-style: state) {
      .icon {
        width: 44px;
        height: 44px;
        margin: 0;
        border-radius: 14px;
        --mdc-icon-size: 26px;
      }

      .icon svg {
        width: 26px;
        height: 26px;
      }

      .sub {
        margin-top: 4px;
        font-size: 24px;
        font-weight: 600;
        line-height: 1.1;
        color: var(--lf-text);
      }

      .active .sub {
        color: var(--lf-text-active);
      }

      :host([size='m']) .icon,
      :host([size='l']) .icon {
        width: 56px;
        height: 56px;
        border-radius: 18px;
        --mdc-icon-size: 34px;
      }

      :host([size='m']) .icon svg,
      :host([size='l']) .icon svg {
        width: 34px;
        height: 34px;
      }

      :host([size='m']) .sub,
      :host([size='l']) .sub {
        font-size: 36px;
      }
    }
  `,
];

/** A tile that can draw itself as Storybook does, and lay itself out as Nothing does. */
class WidgetTile extends SizedTile {
  protected _story = new Story(this);
  protected _dots = new DotCard(this);

  /** What it shows with nothing to show, and why. */
  protected _missing(what: string) {
    if (this._dots.on) return this._dots.message(what);
    return this._story.on ? this._story.message(what) : html`<div class="tile glass missing"><span class="muted">${what}</span></div>`;
  }

  /** The drawing of an entity, `as` something other than what it seems to be, and the wall it's on. */
  protected _drawn(s: HassEntity, name: string, how?: Partial<ThingNow>, as?: ThingKind): Pick<StoryView, 'scene' | 'tall' | 'now' | 'key' | 'wall' | 'mode'> {
    const room = wallOf(this.hass, s.entity_id);
    const likely = thingFor(s, name, room);
    const kind = as ?? likely;
    const now = { ...thingNow(s, false, null), ...how };
    return { ...drawn(kind, kind === likely ? now : inAnother(now)), wall: room ?? ownWall(s.entity_id, kind), mode: modeOf(s) };
  }
}

// ---- Action button ---------------------------------------------------------------

const CONFIRM_MS = 3000;
const DONE_MS = 1500;

/**
 * One big button that runs something: a script, scene, button or
 * automation, or any service with `action`. With `confirm`, the first tap
 * asks and a second runs it. A tick shows it went.
 */
export class LuxFrameButtonTile extends WidgetTile {
  static properties = { ...SizedTile.properties, _asking: { state: true }, _done: { state: true } };

  declare config?: ButtonTileConfig;
  declare _asking: boolean;
  declare _done: boolean;

  private _timer?: number;

  constructor() {
    super();
    this._asking = false;
    this._done = false;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this._timer);
  }

  private _run(): void {
    const c = this.config;
    if (!c || !this.hass) return;
    window.clearTimeout(this._timer);
    if (c.confirm && !this._asking) {
      this._asking = true;
      this._timer = window.setTimeout(() => (this._asking = false), CONFIRM_MS);
      return;
    }
    this._asking = false;
    const target = c.entity ? { entity_id: c.entity } : {};
    let sent: Promise<boolean>;
    if (c.action?.includes('.')) {
      const [domain, service] = c.action.split('.', 2);
      sent = act(this.hass, domain, service, { ...target, ...c.data });
    } else if (c.entity) {
      const service = runService(c.entity);
      sent = service ? act(this.hass, domainOf(c.entity), service, target) : act(this.hass, 'homeassistant', 'toggle', target);
    } else {
      return;
    }
    this._done = true;
    this._timer = window.setTimeout(() => (this._done = false), DONE_MS);
    void sent.then((done) => {
      if (!done) this._done = false;
    });
  }

  /** When it last ran, for the kinds Home Assistant tells. */
  private _last(s: HassEntity | undefined): string | undefined {
    if (!s) return undefined;
    const domain = domainOf(s.entity_id);
    if (domain === 'script' && s.state === 'on') return t('Running');
    const at =
      domain === 'script' || domain === 'automation'
        ? s.attributes.last_triggered
        : domain === 'scene' || domain === 'button' || domain === 'input_button'
          ? s.state
          : undefined;
    const ago = changedAgo(this.hass, at);
    return ago ? t('Ran {ago}', { ago }) : undefined;
  }

  protected render() {
    const c = this.config;
    if (!c || (!c.entity && !c.action)) return this._missing(t('Nothing to run'));
    const s = c.entity ? this.hass?.states[c.entity] : undefined;
    const name =
      c.name ??
      (c.entity ? resolve(this.hass, c.entity).name : c.action!.split('.').pop()!.replace(/_/g, ' ').replace(/^./, (l) => l.toUpperCase()));
    const title = shownName(c, name);
    const sub = this._asking
      ? t('Tap again to run')
      : this._done
        ? t('Done')
        : (this._last(s) ?? (domainOf(c.entity ?? c.action ?? '') === 'scene' ? t('Scene') : t('Tap to run')));
    const glyph = this._done
      ? icon('check', 34)
      : c.icon || s
        ? stateIcon(this.hass, s, c.icon, name)
        : icon('tap', 34);

    if (this._story.on) {
      const chosen = drawingNamed(c.drawing)?.kind;
      const likely = s ? thingFor(s, name) : 'button';
      const kind = chosen ?? (likely === 'other' ? 'button' : likely);
      const how = { active: this._done, busy: this._asking, on: this._done ? 1 : 0, lamp: this._done ? 1 : 0 };
      return this._story.tile(
        {
          ...(s ? this._drawn(s, name, how, kind) : { ...drawn(kind, inAnother({ asleep: false, ...how })), wall: chosen ? ownWall(undefined, chosen) : 'living' }),
          name: title,
          state: sub,
          lit: this._done,
          works: mark(this._done ? icon('check') : c.icon ? stateIcon(this.hass, s, c.icon, name) : icon(s && domainOf(s.entity_id) !== 'button' ? 'play' : 'tap'), this._done || this._asking),
        },
        c.confirm ? t('{name}, asks before running', { name }) : name,
        () => this._run(),
        'pushed',
      );
    }

    if (this._dots.on) {
      const { badge, dense } = this._dots.size;
      const lit = this._done || this._asking;
      return this._dots.tile(
        this._dots.front({
          badge: this._dots.badge(this._done ? pictogram('check', badge * 0.44, dense) : c.icon || s ? glyph : icon('tap')),
          corner: this._dots.lamp(lit),
          name: title,
          state: sub,
        }),
        c.confirm ? t('{name}, asks before running', { name }) : name,
        () => this._run(),
        `pushed ${lit ? 'red' : ''}`,
      );
    }

    return html`
      <div class="tile glass ${this._asking || this._done ? 'active' : ''}" role="button" tabindex="0"
        aria-label=${c.confirm ? t('{name}, asks before running', { name }) : name}
        @click=${this._run} @keydown=${onKey(() => this._run())}>
        <span class="icon well">${glyph}</span>
        <div class="words">
          <div class="name">${title}</div>
          <div class="sub muted" aria-live="polite">${sub}</div>
        </div>
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    css`
      .tile:active {
        transform: scale(0.97);
      }

      .pushed {
        transition: transform var(--lf-fast);
      }

      .nt.pushed {
        transition:
          transform var(--lf-fast),
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .pushed:active {
        transform: scale(0.98);
      }

      .well {
        color: var(--lf-accent);
        background: color-mix(in srgb, var(--lf-accent) 16%, transparent);
        --state-icon-color: var(--lf-accent);
      }

      .active .well {
        color: var(--lf-text-active);
        background: color-mix(in srgb, var(--lf-accent) 30%, transparent);
      }
    `,
  ];
}

// ---- Sensor ------------------------------------------------------------------------

const SENSOR_REFRESH_MS = 5 * 60_000;

/** A day's readings as a line of hills, 0 to 1 each way: no more points than there's width to show. */
function hillsOf(points: Point[]): Array<[number, number]> {
  if (points.length < 2) return [];
  const [from, to] = [points[0].t, points[points.length - 1].t];
  const values = points.map((p) => p.v);
  const [least, most] = [Math.min(...values), Math.max(...values)];
  const each = Math.max(1, Math.ceil(points.length / 48));
  const kept = points.filter((_, i) => i % each === 0 || i === points.length - 1);
  return kept.map((p) => [round((p.t - from) / (to - from || 1)), round(most > least ? (p.v - least) / (most - least) : 0.5)]);
}
const round = (n: number): number => Math.round(n * 1000) / 1000;

/** The same in this many columns, each 0 to 1: the average of what's in it, or what it still was. */
function columnsOf(points: Point[], count: number): Array<number | undefined> {
  const empty = Array.from({ length: count }, () => undefined);
  if (points.length < 2) return empty;
  const [from, to] = [points[0].t, points[points.length - 1].t];
  const sums = Array.from({ length: count }, () => [0, 0]);
  for (const p of points) {
    const at = sums[Math.min(count - 1, Math.floor(((p.t - from) / (to - from || 1)) * count))];
    at[0] += p.v;
    at[1]++;
  }
  let was = points[0].v;
  const values = sums.map(([sum, n]) => (was = n ? sum / n : was));
  // Now, rather than what it's been this last while.
  values[count - 1] = points[points.length - 1].v;
  const [least, most] = [Math.min(...values), Math.max(...values)];
  return values.map((v) => (most > least ? (v - least) / (most - least) : 0.4));
}

/** Where a sensor is, for under its drawing. */
const wordsOf = (hass: HomeAssistant | undefined, s: HassEntity): string | undefined => areaName(hass, s.entity_id);

/** A sensor's value, large, over a graph of the last day. A tap opens the graph in full. */
export class LuxFrameSensorTile extends WidgetTile {
  static properties = { ...SizedTile.properties, _points: { state: true } };

  declare config?: SensorTileConfig;
  declare _points?: Point[];

  private _loaded = '';

  protected willUpdate(changed: PropertyValues): void {
    if (!changed.has('hass') && !changed.has('config')) return;
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s || !isNumeric(s)) return;
    const hours = this.config?.hours ?? 24;
    const key = `${s.entity_id}|${hours}|${Math.floor(Date.now() / SENSOR_REFRESH_MS)}`;
    if (key === this._loaded) {
      // Keep the line's end on the value shown.
      const now = Number(s.state);
      const last = this._points?.[this._points.length - 1];
      if (last && Number.isFinite(now) && last.v !== now) this._points = [...this._points!.slice(0, -1), { t: Date.now(), v: now }];
      return;
    }
    this._loaded = key;
    void fetchSeries(this.hass, s, hours).then((points) => (this._points = points));
  }

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s) return this._missing(t('No sensor'));
    const { name } = resolve(this.hass, { entity: s.entity_id, name: this.config?.name });
    const title = shownName(this.config, name);
    const numeric = isNumeric(s) && s.state !== 'unavailable' && s.state !== 'unknown';
    const unit = s.attributes.unit_of_measurement ?? '';

    if (this._story.on) {
      const value = numeric ? withUnit(formatNumber(this.hass, Number(s.state), s.state), unit) : '';
      const view = this._drawn(s, name, undefined, drawingNamed(this.config?.drawing)?.kind);
      const line = numeric ? hillsOf(this._points ?? []) : [];
      return this._story.tile(
        {
          ...view,
          // Its last day, as the hills behind it.
          scene: () => ({ ...view.scene(), behind: history(line, view.tall * 0.62) }),
          key: [...view.key, line],
          name: title,
          big: value,
          state: numeric ? undefined : stateLabel(this.hass, s),
          place: numeric ? wordsOf(this.hass, s) : undefined,
        },
        `${name}, ${stateLabel(this.hass, s)}`,
        () => openDetail(this, s.entity_id),
      );
    }

    if (this._dots.on) {
      const { roomy } = this._dots.size;
      const sign = shortUnit(unit);
      const inDots = sign === '°' || sign === '%';
      const cell = roomy ? 12 : 9;
      const value = numeric ? formatNumber(this.hass, Number(s.state), s.state) : stateLabel(this.hass, s);
      return this._dots.tile(
        this._dots.front({
          big: numeric && inDots ? `${value}${sign}` : value,
          unit: numeric && !inDots ? sign : undefined,
          name: title,
          place: wordsOf(this.hass, s),
          gauge: numeric ? (w, h) => matrix(columnsOf(this._points ?? [], Math.floor(w / cell)), w, h, cell) : undefined,
        }),
        `${name}, ${stateLabel(this.hass, s)}`,
        () => openDetail(this, s.entity_id),
      );
    }

    return html`
      <div class="tile glass" role="button" tabindex="0" aria-label="${name}, ${stateLabel(this.hass, s)}"
        style="--chart-color: ${measureColor(s)}"
        @click=${() => openDetail(this, s.entity_id)} @keydown=${onKey(() => openDetail(this, s.entity_id))}>
        ${numeric && this.size !== 's' ? html`<luxframe-chart class="spark" .points=${this._points}></luxframe-chart>` : nothing}
        ${numeric && this.size === 's' ? html`<luxframe-chart class="spark low" .points=${this._points}></luxframe-chart>` : nothing}
        <div class="words">
          <div class="value">
            ${numeric
              ? html`${formatNumber(this.hass, Number(s.state), s.state)}<span class="unit">${shortUnit(unit)}</span>`
              : stateLabel(this.hass, s)}
          </div>
          <div class="name">${title}</div>
        </div>
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    css`
      .tile {
        justify-content: flex-start;
        padding-top: 18px;
      }

      .spark {
        position: absolute;
        inset: auto 0 0 0;
        height: 52%;
        pointer-events: none;
      }

      .spark.low {
        height: 38%;
        opacity: 0.8;
      }

      .value {
        font-size: 36px;
        font-weight: 300;
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .unit {
        margin-left: 3px;
        font-size: 0.5em;
        color: var(--lf-muted);
      }

      :host([size='m']) .value,
      :host([size='l']) .value {
        font-size: clamp(48px, 6vw, 72px);
        font-weight: 200;
      }

      .name {
        font-size: 15px;
        font-weight: 600;
        color: var(--lf-muted);
      }

      @container style(--lf-tile-style: corner) or style(--lf-tile-style: state) {
        .tile {
          justify-content: flex-start;
        }
      }
    `,
  ];
}

// ---- Alarm panel --------------------------------------------------------------------

/** An alarm panel's state on a shield. A tap opens arming, disarming and the keypad. */
export class LuxFrameAlarmTile extends WidgetTile {
  declare config?: AlarmTileConfig;

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s) return this._missing(t('No alarm panel'));
    const { name } = resolve(this.hass, { entity: s.entity_id, name: this.config?.name });
    const title = shownName(this.config, name);
    const look = alarmLook(s.state);
    const open = () => openDetail(this, s.entity_id);
    if (this._story.on) {
      const label = stateLabel(this.hass, s);
      return this._story.tile(
        { ...this._drawn(s, name), name: title, state: label, place: areaName(this.hass, s.entity_id) },
        `${name}, ${label}`,
        open,
        s.state === 'triggered' ? 'triggered' : '',
      );
    }
    if (this._dots.on) {
      const label = stateLabel(this.hass, s);
      const { roomy, low, w } = this._dots.size;
      const armed = isArmed(s);
      const unavailable = s.state === 'unavailable';
      // One that wants its code is asked for it where there's a keypad.
      const choose = (action: Parameters<typeof setAlarm>[2]) => (needsCode(s, action) ? open() : setAlarm(this.hass, s, action));
      const pill = (words: string, action: Parameters<typeof setAlarm>[2]) =>
        html`<button class="work" ?disabled=${unavailable} @click=${(e: Event) => {
          e.stopPropagation();
          choose(action);
        }}>${words}</button>`;
      return this._dots.tile(
        this._dots.front({
          badge: this._dots.badge(icon(look.icon), armed),
          corner: this._dots.lamp(armed),
          big: low ? undefined : label,
          name: title,
          state: low ? label : areaName(this.hass, s.entity_id),
          under: roomy
            ? html`<div class="pills ${w < 400 ? 'wrap' : ''}">${armed ? pill(t('Disarm'), 'disarm') : armModes(s).map((m) => pill(t(m.label), m.mode))}</div>`
            : undefined,
          // Three rows of them on a narrow card, and two on one that isn't as wide as most.
          underHigh: armed || w >= 400 ? 44 : w < 300 ? 148 : 96,
        }),
        `${name}, ${label}`,
        open,
        `${s.state === 'triggered' ? 'red' : ''} ${look.busy ? 'busy' : ''}`,
      );
    }
    return html`
      <div class="tile glass ${s.state === 'triggered' ? 'alarm' : ''}" role="button" tabindex="0"
        aria-label="${name}, ${stateLabel(this.hass, s)}" @click=${open} @keydown=${onKey(open)}>
        <span class="icon ${look.busy ? 'busy' : ''}" style="--icon-color: ${look.color}">${icon(look.icon, this.size === 's' || this.size === 'w' ? 34 : 48)}</span>
        <div class="words">
          <div class="name">${title}</div>
          <div class="sub muted">${stateLabel(this.hass, s)}</div>
        </div>
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    css`
      .tile.alarm {
        background: color-mix(in srgb, var(--lf-danger) 35%, var(--lf-surface));
      }

      .story.triggered {
        --wall: #dd6a4b !important;
        --floor: #b8452a !important;
      }

      .nt.busy .nt-badge > svg {
        animation: none;
      }

      .nt.busy .nt-lamp {
        animation: pulse 0.7s steps(1) infinite;
        animation-play-state: var(--lf-play, running);
      }

      .busy svg {
        animation: pulse 1.4s ease-in-out infinite;
        animation-play-state: var(--lf-play, running);
      }

      @keyframes pulse {
        50% {
          opacity: 0.4;
        }
      }

      @container style(--lf-tile-style: corner) or style(--lf-tile-style: state) {
        .icon {
          background: color-mix(in srgb, var(--icon-color) 18%, transparent);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .busy svg,
        .nt.busy .nt-lamp {
          animation: none;
        }
      }
    `,
  ];
}

// ---- Timer ---------------------------------------------------------------------------

/** A timer counting down in a ring, with start and pause beside it. */
export class LuxFrameTimerTile extends WidgetTile {
  declare config?: TimerTileConfig;

  private _tick?: number;
  private _screen = new OnScreen(this, (shown) => shown && this._count());

  connectedCallback(): void {
    super.connectedCallback();
    this._tick = window.setInterval(() => this._count(), 1000);
  }

  private _count(): void {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (this._screen.shown && s?.state === 'active') this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this._tick);
  }

  private _toggle(s: HassEntity, e: Event): void {
    e.stopPropagation();
    act(this.hass, 'timer', s.state === 'active' ? 'pause' : 'start', { entity_id: s.entity_id });
  }

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s) return this._missing(t('No timer'));
    const { name } = resolve(this.hass, { entity: s.entity_id, name: this.config?.name });
    const title = shownName(this.config, name);
    const { left, total } = timerLeft(s);
    const active = s.state === 'active';
    const open = () => openDetail(this, s.entity_id);
    const status = active ? t('Running') : s.state === 'paused' ? t('Paused') : t('Ready');
    if (this._story.on) {
      return this._story.tile(
        {
          wall: wallOf(this.hass, s.entity_id) ?? 'foyer',
          ...timer(total ? left / total : 0, active),
          name: title,
          big: formatDuration(left),
          state: status,
          lit: active,
          works: work(icon(active ? 'pause' : 'play'), active ? t('Pause {name}', { name }) : t('Start {name}', { name }), (e) => this._toggle(s, e), {
            on: active,
            disabled: s.state === 'unavailable',
          }),
        },
        t('{name}, {time} left, {status}', { name, time: formatDuration(left), status }),
        open,
      );
    }
    if (this._dots.on) {
      const { roomy, wide, low, dense } = this._dots.size;
      const share = total ? left / total : 0;
      const key = this._dots.key(active ? 'pause' : 'play', active ? t('Pause {name}', { name }) : t('Start {name}', { name }), (e) => this._toggle(s, e), {
        on: active,
        disabled: s.state === 'unavailable',
      });
      const round = (roomy || wide) && !low;
      const digits = formatDuration(left);
      const view = { name: title, state: status, works: key };
      return this._dots.tile(
        round
          ? this._dots.dialed(
              (size) => html`${ring(share, { count: size > 200 ? 60 : 40, size: size > 200 ? 3.2 : 4.4, cls: active ? '' : 'resting' })}
                <div class="within">${figure(digits, size * 0.68, size * 0.24, dense, { marks: active ? ':' : '' })}</div>`,
              view,
            )
          : this._dots.front({ ...view, big: digits, marks: active ? ':' : '', gauge: () => cells(share, 20, active ? '' : 'resting') }),
        t('{name}, {time} left, {status}', { name, time: digits, status }),
        open,
        'deep',
      );
    }
    return html`
      <div class="tile glass" role="button" tabindex="0" aria-label=${t('{name}, {time} left, {status}', { name, time: formatDuration(left), status })}
        @click=${open} @keydown=${onKey(open)}>
        <div class="dial">
          ${timerRing(total ? left / total : 0, active)}
          <span class="left">${formatDuration(left)}</span>
        </div>
        <div class="words">
          <div class="name">${title}</div>
          <div class="sub muted">${status}</div>
        </div>
        <button class="round small go ${active ? 'on' : ''}" aria-label=${active ? t('Pause {name}', { name }) : t('Start {name}', { name })}
          ?disabled=${s.state === 'unavailable'} @click=${(e: Event) => this._toggle(s, e)}>
          ${icon(active ? 'pause' : 'play', 20)}
        </button>
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    ringStyles,
    css`
      .tile {
        gap: 8px;
      }

      /* Nothing counting down. */
      .nt .ring.resting .lit {
        stroke: var(--dim);
      }

      .nt .cells.resting i.on {
        background: var(--dim);
      }

      .dial {
        position: relative;
        flex: 1;
        min-height: 0;
        aspect-ratio: 1;
        max-height: 110px;
      }

      :host([size='m']) .dial,
      :host([size='l']) .dial {
        max-height: 220px;
      }

      .left {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 22px;
        font-weight: 300;
        font-variant-numeric: tabular-nums;
      }

      :host([size='m']) .left,
      :host([size='l']) .left {
        font-size: 44px;
        font-weight: 200;
      }

      :host([size='w']) .tile {
        flex-direction: row;
        gap: 16px;
        padding-right: 64px;
      }

      :host([size='w']) .dial {
        flex: none;
        height: 100%;
      }

      :host([size='s']) .words .sub {
        display: none;
      }

      .go {
        position: absolute;
        top: 10px;
        right: 10px;
      }

      :host([size='w']) .go {
        top: 50%;
        right: 14px;
        margin-top: -22px;
      }
    `,
  ];
}

// ---- People ---------------------------------------------------------------------------

/** Who's home: each person's picture, ringed when they're home, and where they are. */
export class LuxFramePeopleTile extends WidgetTile {
  declare config?: PeopleTileConfig;

  private get _people(): HassEntity[] {
    const states = this.hass?.states ?? {};
    const ids = this.config?.entities?.length
      ? this.config.entities
      : allOf(this.hass, 'person').map((s) => s.entity_id).sort();
    return ids.map((id) => states[id]).filter((s): s is HassEntity => !!s);
  }

  /** In Nothing: on a small one how many are home, under their faces; on the rest, everyone with their name in dots. */
  private _renderDots(people: HassEntity[], home: HassEntity[]) {
    const { w, h, pad, low, badge } = this._dots.size;
    const label = t('{n} of {count} home', { n: home.length, count: people.length });
    const away = people.length - home.length;
    if (this.size === 's') {
      return this._dots.tile(
        this._dots.front({
          badge: html`<div class="nt-faces">${people.slice(0, low ? 1 : 3).map((p) => avatar(p, Math.round(badge * 1.1)))}</div>`,
          corner: this._dots.lamp(!!home.length),
          name: home.length ? tn('{n} home', '{n} home', home.length) : t('Nobody home'),
          state: away ? tn('{n} away', '{n} away', away) : t('Everyone'),
        }),
        label,
        () => openDetail(this, (home[0] ?? people[0]).entity_id),
      );
    }
    // As many to a row as keeps the faces largest.
    const [across, down] = [w - pad * 2, h - pad * 2];
    const words = low ? 0 : 46;
    const faces = (columns: number) => Math.min(across / columns - 16, down / Math.ceil(people.length / columns) - words - 8, 132);
    const columns = people.map((_, i) => i + 1).reduce((best, n) => (faces(n) > faces(best) ? n : best), 1);
    const face = Math.round(Math.max(32, faces(columns)));
    return this._dots.tile(
      html`<div class="nt-people" style="grid-template-columns: repeat(${columns}, minmax(0, 1fr))">${people.map((p) => {
        const first = (p.attributes.friendly_name ?? p.entity_id).split(' ')[0];
        return html`<button class="person" data-face aria-label="${first}, ${whereLabel(this.hass, p)}" @click=${() => openDetail(this, p.entity_id)}>
          ${avatar(p, face)}
          ${low ? nothing : html`${this._dots.name(first, across / columns - 8).words}<span class="nt-says">${whereLabel(this.hass, p)}</span>`}
        </button>`;
      })}</div>`,
      label,
    );
  }

  protected render() {
    const people = this._people;
    if (!people.length) return this._missing(t('No people'));
    const home = people.filter((p) => p.state === 'home');
    if (this._story.on) {
      const small = this.size === 's';
      const [here, away] = [home.length, people.length - home.length];
      const first = (p: HassEntity) => (p.attributes.friendly_name ?? p.entity_id).split(' ')[0];
      // Everyone's portrait, to press for more on a tile with room to.
      const portraits = html`<div class="portraits ${small ? 'small' : ''}">
        ${(small ? people.slice(0, 3) : people).map((p, i) =>
          small
            ? portrait(p, i)
            : html`<button class="person" @click=${(e: Event) => {
                e.stopPropagation();
                openDetail(this, p.entity_id);
              }}>${portrait(p, i)}<span class="first">${first(p)}</span><span class="where">${whereLabel(this.hass, p)}</span></button>`,
        )}
      </div>`;
      const words = here ? tn('{n} home', '{n} home', here) : t('Nobody home');
      return this._story.tile(
        { wall: 'master', ...bare(), state: words, place: away ? tn('{n} away', '{n} away', away) : t('Everyone'), page: portraits },
        t('{n} of {count} home', { n: here, count: people.length }),
        small ? () => openDetail(this, (home[0] ?? people[0]).entity_id) : undefined,
      );
    }
    if (this._dots.on) return this._renderDots(people, home);
    if (this.size === 's') {
      return html`
        <div class="tile glass" role="button" tabindex="0" aria-label=${t('{n} of {count} home', { n: home.length, count: people.length })}
          @click=${() => openDetail(this, (home[0] ?? people[0]).entity_id)}>
          <div class="stack">${people.slice(0, 3).map((p) => avatar(p, 44))}</div>
          <div class="words">
            <div class="name">${home.length ? tn('{n} home', '{n} home', home.length) : t('Nobody home')}</div>
            <div class="sub muted">${people.length - home.length ? tn('{n} away', '{n} away', people.length - home.length) : t('Everyone')}</div>
          </div>
        </div>
      `;
    }
    const size = this.size === 'w' ? 52 : 72;
    return html`
      <div class="tile glass people">
        ${people.map(
          (p) => html`<button class="person" data-face @click=${() => openDetail(this, p.entity_id)}>
            ${avatar(p, size)}
            <span class="first">${(p.attributes.friendly_name ?? p.entity_id).split(' ')[0]}</span>
            <span class="muted where">${whereLabel(this.hass, p)}</span>
          </button>`,
        )}
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    avatarStyles,
    portraitStyles,
    css`
      .nt-faces {
        display: flex;
        padding: 3px;
      }

      .nt-faces .avatar + .avatar {
        margin-left: -10px;
      }

      .nt .avatar {
        color: var(--fg);
        background: var(--plate);
        box-shadow: 0 0 0 3px var(--card);
      }

      .nt .avatar.home {
        box-shadow: 0 0 0 3px var(--red);
      }

      .nt .avatar:not(.home) > * {
        filter: grayscale(1);
        opacity: 0.6;
      }

      .nt-people {
        flex: 1;
        display: grid;
        align-items: center;
        gap: 8px 0;
        min-width: 0;
      }

      .nt .person {
        gap: 0;
        max-width: none;
        padding: 3px;
        color: inherit;
      }

      .nt .person .lettering {
        align-items: center;
        margin: 12px 0 4px;
      }

      .stack {
        display: flex;
      }

      .stack .avatar + .avatar {
        margin-left: -12px;
      }

      .stack .avatar {
        border: 2px solid var(--lf-surface);
      }

      .people {
        flex-direction: row;
        flex-wrap: wrap;
        align-content: center;
        justify-content: space-evenly;
        gap: 10px 4px;
        cursor: default;
      }

      .person {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        min-width: 0;
        max-width: 110px;
        padding: 4px 6px;
        border-radius: var(--lf-radius-s);
        background: none;
      }

      .first {
        max-width: 100%;
        margin-top: 4px;
        font-size: 15px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .where {
        max-width: 100%;
        font-size: 13px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      @container style(--lf-tile-style: corner) or style(--lf-tile-style: state) {
        .people {
          align-items: center;
          justify-content: space-evenly;
        }
      }
    `,
  ];
}

// ---- Vacuum ---------------------------------------------------------------------------

/** A robot vacuum: the icon starts or pauses it; the rest opens its controls. */
export class LuxFrameVacuumTile extends WidgetTile {
  declare config?: VacuumTileConfig;

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s) return this._missing(t('No vacuum'));
    const { name } = resolve(this.hass, { entity: s.entity_id, name: this.config?.name });
    const title = shownName(this.config, name);
    const battery = batteryOf(this.hass, s);
    const cleaning = isCleaning(s);
    const open = () => openDetail(this, s.entity_id);
    const sub = [stateLabel(this.hass, s), battery !== undefined ? `${Math.round(battery)}%` : undefined]
      .filter(Boolean)
      .join(' · ');
    const does = s.state === 'cleaning' ? t('Pause {name}', { name }) : t('Start {name}', { name });
    if (this._story.on) {
      return this._story.tile(
        {
          ...this._drawn(s, name),
          name: title,
          state: stateLabel(this.hass, s),
          place: battery !== undefined ? `${t('Battery')} ${Math.round(battery)}%` : undefined,
          works: work(icon(s.state === 'cleaning' ? 'pause' : 'play'), does, () => startOrPause(this.hass, s), { on: cleaning, disabled: s.state === 'unavailable' }),
        },
        `${name}, ${sub}`,
        open,
      );
    }
    if (this._dots.on) {
      const { roomy, low } = this._dots.size;
      const charge = battery !== undefined ? `${Math.round(battery)}%` : undefined;
      return this._dots.tile(
        this._dots.front({
          badge: html`<span class="nt-badge ${cleaning ? 'on spin' : ''}" style="--spin: 3s">${icon('robot')}</span>`,
          corner: charge && !roomy ? this._dots.name(charge, 90).words : undefined,
          big: roomy ? charge : undefined,
          gauge: battery !== undefined ? () => cells(battery / 100, roomy ? 20 : 10, battery <= 20 ? 'hot' : '') : undefined,
          name: title,
          state: low && charge ? sub : stateLabel(this.hass, s),
          works: this._dots.key(s.state === 'cleaning' ? 'pause' : 'play', does, () => startOrPause(this.hass, s), {
            on: cleaning,
            disabled: s.state === 'unavailable',
          }),
        }),
        `${name}, ${sub}`,
        open,
      );
    }
    return html`
      <div class="tile glass ${cleaning ? 'active' : ''}" role="button" tabindex="0" aria-label="${name}, ${sub}"
        @click=${open} @keydown=${onKey(open)}>
        <button class="icon ${cleaning ? 'spin' : ''}" aria-label=${does}
          ?disabled=${s.state === 'unavailable'}
          @click=${(e: Event) => {
            e.stopPropagation();
            startOrPause(this.hass, s);
          }}>${icon('robot', this.size === 'm' || this.size === 'l' ? 48 : 34)}</button>
        <div class="words">
          <div class="name">${title}</div>
          <div class="sub muted">${sub}</div>
        </div>
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    css`
      /* A battery that isn't low is no alarm. */
      .nt .cells:not(.hot) i.on {
        background: var(--fg);
      }

      .active .icon {
        color: var(--lf-accent);
      }

      .spin svg {
        animation: spin 3s linear infinite;
        animation-play-state: var(--lf-play, running);
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }

      @container style(--lf-tile-style: corner) or style(--lf-tile-style: state) {
        .active .icon {
          background: color-mix(in srgb, var(--lf-accent) 18%, transparent);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .spin svg {
          animation: none;
        }
      }
    `,
  ];
}

// ---- Number and choice helpers ------------------------------------------------------------

/** A number helper: its value, and on a wide tile a slider to set it. */
export class LuxFrameNumberTile extends WidgetTile {
  declare config?: NumberTileConfig;

  private _value = new Pending<number>(this);

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s) return this._missing(t('No number'));
    const { name } = resolve(this.hass, { entity: s.entity_id, name: this.config?.name });
    const title = shownName(this.config, name);
    const { min, max, step, value: reported, unit } = numberRange(s);
    const value = this._value.get(reported) ?? reported;
    const shown = Number.isFinite(value) ? withUnit(formatNumber(this.hass, value, String(step)), unit) : stateLabel(this.hass, s);
    const open = () => openDetail(this, s.entity_id);
    const slider = html`<luxframe-slider filled label=${name} .value=${value} .min=${min} .max=${max} .step=${step}
      .valueText=${shown} ?disabled=${s.state === 'unavailable'}
      @click=${(e: Event) => e.stopPropagation()}
      @input=${(e: CustomEvent<number>) => this._value.hold(e.detail)}
      @change=${(e: CustomEvent<number>) => {
        this._value.release(e.detail, setNumber(this.hass, s, e.detail));
      }}></luxframe-slider>`;
    if (this._story.on) {
      const kind = drawingNamed(this.config?.drawing)?.kind ?? thingFor(s, name);
      const level = Number.isFinite(value) && max > min ? (value - min) / (max - min) : 0;
      return this._story.tile(
        {
          ...this._drawn(s, name, kind === 'thermometer' ? undefined : { level }, kind),
          name: title,
          big: shown,
          place: this.size === 's' ? areaName(this.hass, s.entity_id) : undefined,
          works: this.size === 's' ? undefined : slider,
        },
        `${name}, ${shown}`,
        open,
      );
    }
    if (this._dots.on) {
      const level = Number.isFinite(value) && max > min ? (value - min) / (max - min) : 0;
      const inDots = !unit || unit === '%' || shortUnit(unit) === '°';
      const { roomy, low } = this._dots.size;
      const slides = this.size !== 's' && !low;
      return this._dots.tile(
        this._dots.front({
          big: inDots || !Number.isFinite(value) ? shown : formatNumber(this.hass, value, String(step)),
          unit: inDots || !Number.isFinite(value) ? undefined : unit,
          name: title,
          place: areaName(this.hass, s.entity_id),
          gauge: slides ? undefined : () => cells(level, 16),
          under: slides ? slider : undefined,
          underHigh: roomy ? 64 : 48,
        }),
        `${name}, ${shown}`,
        open,
        'deep',
      );
    }
    return html`
      <div class="tile glass" role="button" tabindex="0" aria-label="${name}, ${shown}" @click=${open} @keydown=${onKey(open)}>
        <div class="words">
          <div class="value">${shown}</div>
          <div class="name">${title}</div>
        </div>
        ${this.size === 's'
          ? nothing
          : slider}
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    css`
      .tile {
        align-items: stretch;
        gap: 12px;
        padding: 14px 16px;
      }

      .value {
        font-size: 32px;
        font-weight: 300;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      .name {
        font-size: 15px;
        color: var(--lf-muted);
      }

      luxframe-slider {
        height: 44px;
      }

      .nt luxframe-slider {
        height: 100%;
      }
    `,
  ];
}

/** A choice helper: the chosen option, and on a wide tile every option to tap. */
export class LuxFrameSelectTile extends WidgetTile {
  declare config?: SelectTileConfig;

  private _chosen = new Pending<string>(this);

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s) return this._missing(t('No choice'));
    const { name } = resolve(this.hass, { entity: s.entity_id, name: this.config?.name });
    const title = shownName(this.config, name);
    const chosen = this._chosen.get(s.state) ?? s.state;
    const options: string[] = s.attributes.options ?? [];
    const open = () => openDetail(this, s.entity_id);
    if (this._story.on) {
      const label = optionLabel(this.hass, s, chosen);
      return this._story.tile(
        {
          wall: wallOf(this.hass, s.entity_id) ?? ownWall(s.entity_id, 'other'),
          ...signpost(options.indexOf(chosen), options.length),
          name: title,
          state: this.size === 's' ? label : undefined,
          works:
            this.size === 's'
              ? undefined
              : html`<div class="chips" role="radiogroup" aria-label=${name}>
                  ${options.map(
                    (o) => html`<button class="work chip ${o === chosen ? 'on' : ''}" role="radio" aria-checked=${o === chosen}
                      ?disabled=${s.state === 'unavailable'}
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._chosen.release(o, selectOption(this.hass, s, o));
                      }}>${optionLabel(this.hass, s, o)}</button>`,
                  )}
                </div>`,
        },
        `${name}, ${label}`,
        open,
      );
    }
    if (this._dots.on) {
      const label = optionLabel(this.hass, s, chosen);
      const { roomy, low } = this._dots.size;
      const choices = this.size !== 's' && !low && options.length > 0;
      return this._dots.tile(
        this._dots.front({
          big: label,
          name: title,
          place: choices ? undefined : areaName(this.hass, s.entity_id),
          gauge: choices || !options.length ? undefined : () => pips(options.length, options.indexOf(chosen)),
          under: choices
            ? html`<div class="pills ${roomy ? 'wrap' : ''}" role="radiogroup" aria-label=${name}>
                ${options.map(
                  (o) => html`<button class="work" role="radio" aria-checked=${o === chosen} ?disabled=${s.state === 'unavailable'}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      this._chosen.release(o, selectOption(this.hass, s, o));
                    }}>${optionLabel(this.hass, s, o)}</button>`,
                )}
              </div>`
            : undefined,
          underHigh: roomy ? 148 : 44,
        }),
        `${name}, ${label}`,
        open,
        'deep',
      );
    }
    return html`
      <div class="tile glass" role="button" tabindex="0" aria-label="${name}, ${optionLabel(this.hass, s, chosen)}"
        @click=${open} @keydown=${onKey(open)}>
        <div class="words">
          <div class="value">${optionLabel(this.hass, s, chosen)}</div>
          <div class="name">${title}</div>
        </div>
        ${this.size === 's'
          ? nothing
          : html`<div class="options" role="radiogroup" aria-label=${name}>
              ${options.map(
                (o) => html`<button class="chip ${o === chosen ? 'on' : ''}" role="radio" aria-checked=${o === chosen}
                  ?disabled=${s.state === 'unavailable'}
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._chosen.release(o, selectOption(this.hass, s, o));
                  }}>${optionLabel(this.hass, s, o)}</button>`,
              )}
            </div>`}
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    css`
      .tile {
        align-items: stretch;
        justify-content: space-between;
        gap: 10px;
        padding: 14px 16px;
      }

      .value {
        font-size: 24px;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .name {
        font-size: 15px;
        color: var(--lf-muted);
      }

      .options {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
        max-height: 100px;
        overflow: hidden;
      }

      :host([size='w']) .options {
        flex-wrap: nowrap;
        justify-content: safe center;
        overflow-x: auto;
        scrollbar-width: none;
      }

      @container style(--lf-tile-style: corner) or style(--lf-tile-style: state) {
        .options,
        :host([size='w']) .options {
          justify-content: flex-start;
        }
      }

      .chip {
        flex: none;
        min-height: 40px;
        padding: 0 14px;
        font-size: 15px;
      }
    `,
  ];
}

// ---- Energy now ------------------------------------------------------------------------------

/** Power flowing now: the home's use; on a larger tile, the flow between solar, grid, battery and home. */
export class LuxFrameEnergyTile extends WidgetTile {
  declare config?: EnergyTileConfig;

  protected render() {
    const sensors = energySensors(this.hass, this.config);
    if (!Object.keys(sensors).length) return this._missing(t('No power sensors'));
    const flow = readFlow(this.hass, sensors);
    const open = () => openView(this, { title: t('Energy now'), tile: this.config ?? { type: 'energy' } });
    const title = shownName(this.config, t('Energy now'));
    const roomy = this.size === 'm' || this.size === 'l';
    const parts = (['solar', 'grid', 'battery'] as const)
      .filter((k) => sensors[k])
      .map((k) => `${k === 'grid' && (flow.grid ?? 0) < 0 ? t('Export') : t(SOURCES.find((s) => s.key === k)!.label)} ${formatPower(flow[k])}`);

    if (this._story.on) {
      // On a phone's small tile, the house by itself.
      const beside = (this._story.box?.[0] ?? Infinity) >= 190;
      const has = { solar: !!sensors.solar, grid: beside && !!sensors.grid, battery: beside && !!sensors.battery };
      return this._story.tile(
        {
          ...powered(flow, has, this.hass?.states['sun.sun']?.state === 'below_horizon', roomy ? formatPower : undefined),
          name: title,
          big: formatPower(flow.home),
          state: this.size === 's' || !parts.length ? t('Home now') : parts.join(' · '),
        },
        t('Energy now: home {power}', { power: formatPower(flow.home) }),
        open,
      );
    }

    if (this._dots.on) {
      const size = this._dots.size;
      const { wide, low, w } = size;
      const label = t('Energy now: home {power}', { power: formatPower(flow.home) });
      if (size.roomy) return this._dots.tile(powerFlow(this._dots, flow, sensors, title), label, open);
      const beside = wide && !low && parts.length > 0;
      return this._dots.tile(
        this._dots.front({
          badge: this._dots.badge(pictogram('bolt', size.badge * 0.56, size.dense)),
          ...power(flow.home),
          name: title,
          state: t('Home now'),
          side: beside ? html`<div class="nt-parts">${parts.map((part) => html`<span>${part}</span>`)}</div>` : undefined,
          sideWide: Math.round(w * 0.36),
        }),
        label,
        open,
      );
    }

    return html`
      <div class="tile glass ${roomy ? 'roomy' : ''}" role="button" tabindex="0" aria-label=${t('Energy now: home {power}', { power: formatPower(flow.home) })}
        @click=${open} @keydown=${onKey(open)}>
        ${roomy
          ? flowDiagram(flow, sensors, false)
          : html`<span class="icon" style="--icon-color: var(--lf-color-light)">${icon('bolt', 30)}</span>
              <div class="words">
                <div class="value">${formatPower(flow.home)}</div>
                <div class="sub muted">${this.size === 'w' ? parts.join(' · ') || t('Home|energy') : t('Home now')}</div>
              </div>`}
      </div>
    `;
  }

  static styles = [
    widgetStyles,
    flowStyles,
    flowDotStyles,
    css`
      .nt-parts {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .nt-parts span {
        flex: 1;
        display: flex;
        align-items: center;
        min-height: 0;
        padding: 0 12px;
        border-radius: 14px;
        background: var(--plate);
        white-space: nowrap;
        font-size: 14px;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
      }

      .tile.roomy {
        padding: 30px 48px;
      }

      .value {
        font-size: 28px;
        font-weight: 300;
        font-variant-numeric: tabular-nums;
      }

      :host([size='w']) .tile {
        flex-direction: row;
        gap: 18px;
      }
    `,
  ];
}

define('luxframe-button-tile', LuxFrameButtonTile);
define('luxframe-sensor-tile', LuxFrameSensorTile);
define('luxframe-alarm-tile', LuxFrameAlarmTile);
define('luxframe-timer-tile', LuxFrameTimerTile);
define('luxframe-people-tile', LuxFramePeopleTile);
define('luxframe-vacuum-tile', LuxFrameVacuumTile);
define('luxframe-number-tile', LuxFrameNumberTile);
define('luxframe-select-tile', LuxFrameSelectTile);
define('luxframe-energy-tile', LuxFrameEnergyTile);
