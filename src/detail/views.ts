import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { act } from '../act';
import '../chart';
import { COUNTS, counted, type CountQuery } from '../counts';
import { entitiesInArea, findArea } from '../data';
import { define } from '../define';
import { domainOf, openDetail } from '../entity';
import { flowDiagram, flowStyles, flowWord, formatPower, readFlow, SOURCES, energySensors } from '../energy';
import { fetchSeries, type Point } from '../history';
import { decimal, lower, rich, t, tn } from '../i18n';
import { icon } from '../icons';
import '../santa/scene';
import { controls, glass } from '../theme';
import { groupLight, groupName, lightsOf, saidOnce, switchAll } from '../lights';
import { roomDevices, roomKind } from '../rooms/devices';
import { kindOf } from '../rooms/kinds';
import type { CalendarTileConfig, EnergyTileConfig, GridTileConfig, HassEntity, HomeAssistant, LightsTileConfig, RoomTileConfig } from '../types';

/** A widget's fuller view, for widgets that aren't one entity. */
export function renderWidgetView(hass: HomeAssistant | undefined, tile: GridTileConfig) {
  switch (tile.type) {
    case 'energy':
      return html`<luxframe-energy-view .hass=${hass} .config=${tile}></luxframe-energy-view>`;
    case 'room':
      return html`<luxframe-room-view .hass=${hass} .config=${tile}></luxframe-room-view>`;
    case 'lights':
      return html`<luxframe-lights-view .hass=${hass} .config=${tile}></luxframe-lights-view>`;
    case 'calendar':
      return html`<luxframe-calendar-page embedded .hass=${hass}
        .config=${{ type: 'calendar', entities: (tile as CalendarTileConfig).entities, days: 14 }}></luxframe-calendar-page>`;
    case 'santa':
      return html`<luxframe-santa page style="flex: 1; height: auto; min-height: 360px; --lf-nav-room: 0px; border-radius: var(--lf-radius)" .hass=${hass} .config=${tile}></luxframe-santa>`;
    default:
      return html`<div class="missing">${t('Nothing more to show.')}</div>`;
  }
}

const viewBase = [
  controls,
  glass,
  css`
    :host {
      display: flex;
      flex-direction: column;
      gap: 20px;
      width: 100%;
      height: 100%;
      min-height: 0;
      overflow-y: auto;
      color: var(--lf-text);
      font-family: var(--lf-font);
    }

    .panel {
      box-sizing: border-box;
      border-radius: var(--lf-radius);
    }
  `,
];

/**
 * The energy flow in full: the diagram large with what each part is doing,
 * and the last day of each sensor, readable at any moment by touch.
 */
export class LuxFrameEnergyView extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    _series: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: EnergyTileConfig;
  declare _series: Partial<Record<string, Point[]>>;

  private _loaded = '';

  constructor() {
    super();
    this._series = {};
  }

  protected willUpdate(changed: PropertyValues): void {
    if (!changed.has('hass') || !this.hass) return;
    const sensors = energySensors(this.hass, this.config);
    const key = `${Object.values(sensors).join()}|${Math.floor(Date.now() / 300_000)}`;
    if (key === this._loaded) return;
    this._loaded = key;
    for (const id of Object.values(sensors)) {
      const s = this.hass.states[id!];
      if (s) void fetchSeries(this.hass, s, 24).then((points) => (this._series = { ...this._series, [id!]: points }));
    }
  }

  protected render() {
    const sensors = energySensors(this.hass, this.config);
    if (!Object.keys(sensors).length) {
      return html`<div class="panel glass empty muted">
        ${rich('No power sensors found. Name them in the tile’s YAML: `solar`, `grid`, `battery`, `home`.')}
      </div>`;
    }
    const flow = readFlow(this.hass, sensors);
    return html`
      <div class="panel glass diagram">${flowDiagram(flow, sensors, true)}</div>
      <div class="graphs">
        ${SOURCES.filter((s) => sensors[s.key]).map((s) => {
          const id = sensors[s.key]!;
          const unit = this.hass?.states[id]?.attributes.unit_of_measurement ?? 'W';
          return html`<button class="panel glass graph" @click=${() => openDetail(this, id)}>
            <span class="head">
              <span class="name">${icon(s.icon, 20)} ${t(s.label)}</span>
              <span class="muted">${formatPower(flow[s.key])} · ${lower(flowWord(s.key, flow[s.key]))}</span>
            </span>
            <luxframe-chart .hass=${this.hass} .points=${this._series[id]} unit=${unit} style="--chart-color: ${s.color}"></luxframe-chart>
          </button>`;
        })}
      </div>
    `;
  }

  static styles = [
    viewBase,
    flowStyles,
    css`
      .diagram {
        flex: none;
        height: min(46vh, 420px);
        padding: 40px 80px;
        --ring: 64px;
        --value-size: 20px;
      }

      .graphs {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: var(--lf-gap, 12px);
        padding-bottom: 24px;
      }

      .graph {
        display: flex;
        flex-direction: column;
        gap: 10px;
        height: 170px;
        padding: 14px 18px;
        text-align: left;
      }

      .head {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .name {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 17px;
        font-weight: 600;
      }

      .head .muted {
        font-size: 15px;
      }

      luxframe-chart {
        flex: 1;
        pointer-events: none;
      }

      .empty {
        padding: 32px;
        font-size: 17px;
        text-align: center;
      }
    `,
  ];
}

/** A button that turns off those that are on, or else all of them on. */
function allLights(hass: HomeAssistant | undefined, lights: HassEntity[]) {
  const on = lights.filter((s) => s.state === 'on');
  return html`<button class="chip ${on.length ? 'on' : ''}"
      @click=${() => switchAll(hass, (on.length ? on : lights).map((s) => s.entity_id), !on.length)}>
      ${icon('bulb', 20)} ${on.length ? tn('Turn off the light', 'Turn off {n} lights', on.length) : t('Turn on the lights')}
    </button>`;
}

/** Domains a room's view shows as tiles, in this order. */
const ROOM_KINDS = ['light', 'switch', 'fan', 'cover', 'climate', 'lock', 'media_player', 'vacuum', 'scene', 'script', 'input_boolean'];

/**
 * A room without a page of its own: its readings along the top, all its
 * lights at once, and a tile for everything in it.
 */
export class LuxFrameRoomView extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
  };

  declare hass?: HomeAssistant;
  declare config?: RoomTileConfig;

  protected render() {
    const config = this.config;
    if (!config) return nothing;
    const area = config.area ? findArea(this.hass, config.area) : undefined;
    if (config.area && !area) return html`<div class="muted">${t('No room “{name}”', { name: config.area })}</div>`;
    // Everything in its area, and whatever else its tile says is in it.
    const { lights: lamps, ...one } = roomDevices(this.hass, config);
    const states = (ids: string[]) => ids.map((id) => this.hass?.states[id]).filter((s): s is HassEntity => !!s);
    const entities = [...new Set([...(area ? entitiesInArea(this.hass, area.area_id) : []), ...states([...lamps, ...Object.values(one)])])];
    const devices = entities
      .filter((s) => ROOM_KINDS.includes(domainOf(s.entity_id)))
      .sort((a, b) => ROOM_KINDS.indexOf(domainOf(a.entity_id)) - ROOM_KINDS.indexOf(domainOf(b.entity_id)));
    const readings = entities.filter(
      (s) => domainOf(s.entity_id) === 'sensor' && s.attributes.unit_of_measurement && Number.isFinite(Number(s.state)),
    );
    const lights = states(lamps);

    return html`
      ${readings.length || lights.length
        ? html`<div class="row">
            ${readings.slice(0, 6).map(
              (s) => html`<button class="chip" @click=${() => openDetail(this, s.entity_id)}>
                <span class="muted">${s.attributes.device_class === 'temperature' ? t('Temperature') : s.attributes.device_class === 'humidity' ? t('Humidity') : (s.attributes.friendly_name ?? s.entity_id)}</span>
                ${decimal(Number(s.state))} ${s.attributes.unit_of_measurement}
              </button>`,
            )}
            ${lights.length ? allLights(this.hass, lights) : nothing}
          </div>`
        : nothing}
      ${devices.length
        ? html`<div class="tiles">
            ${devices.map((s) => html`<luxframe-tile subtitle="state" .hass=${this.hass} .entity=${s.entity_id}></luxframe-tile>`)}
          </div>`
        : html`<div class="muted empty">${t('Nothing to control in {name}.', { name: config.name ?? area?.name ?? t(kindOf(roomKind(this.hass, config)).label) })}</div>`}
    `;
  }

  static styles = [
    viewBase,
    css`
      .row {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
      }

      .chip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-variant-numeric: tabular-nums;
      }

      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        grid-auto-rows: minmax(140px, auto);
        gap: var(--lf-gap, 12px);
        padding-bottom: 24px;
      }

      .empty {
        padding: 32px;
        font-size: 17px;
        text-align: center;
      }
    `,
  ];
}

/** A few lights from one tile: all of them at once, and a tile for each, to dim. */
export class LuxFrameLightsView extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
  };

  declare hass?: HomeAssistant;
  declare config?: LightsTileConfig;

  protected render() {
    const { hass, config } = this;
    if (!config) return nothing;
    const said = saidOnce(hass, config);
    const lights = lightsOf(hass, config).map((ref) => groupLight(hass, ref, said)).filter((light) => light.state);
    if (!lights.length) return html`<div class="muted empty">${t('No lights in {name}', { name: groupName(hass, config) })}</div>`;
    return html`
      <div class="row">${allLights(hass, lights.map((light) => light.state!))}</div>
      <div class="tiles">
        ${lights.map(({ id, name }) => html`<luxframe-tile subtitle="state" .hass=${hass} .entity=${{ entity: id, name }}></luxframe-tile>`)}
      </div>
    `;
  }

  static styles = LuxFrameRoomView.styles;
}

/**
 * What a count badge counts, as tiles. One turned off stays in the list
 * while it's open, so it can be turned back on; the button acts on all
 * those still counted.
 */
export class LuxFrameCountView extends LitElement {
  static properties = {
    hass: { attribute: false },
    query: { attribute: false },
  };

  declare hass?: HomeAssistant;
  declare query?: CountQuery;

  /** Everything counted since the view opened, in the order first seen. */
  private _seen: string[] = [];
  private _for?: CountQuery;

  protected willUpdate(): void {
    if (this.query !== this._for) {
      this._for = this.query;
      this._seen = [];
    }
    if (!this.query) return;
    const now = counted(this.hass, this.query).filter((id) => !this._seen.includes(id));
    if (now.length) this._seen = [...this._seen, ...now];
  }

  protected render() {
    const query = this.query;
    const def = query && COUNTS[query.count];
    if (!query || !def) return nothing;
    const current = counted(this.hass, query);
    const ids = this._seen.filter((id) => this.hass?.states[id]);
    return html`
      ${def.all && current.length
        ? html`<div class="row">
            <button class="chip on" @click=${() => act(this.hass, def.all!.domain, def.all!.service, { entity_id: current })}>
              ${icon(def.glyph, 20)} ${t(current.length === 1 ? def.all.one : def.all.label)}
            </button>
          </div>`
        : nothing}
      ${ids.length
        ? html`<div class="tiles">
            ${ids.map((id) => html`<luxframe-tile subtitle="state" .hass=${this.hass} .entity=${id}></luxframe-tile>`)}
          </div>`
        : html`<div class="muted empty">${t(def.none)}</div>`}
    `;
  }

  static styles = [
    viewBase,
    css`
      .row {
        display: flex;
        justify-content: center;
      }

      .chip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        grid-auto-rows: minmax(140px, auto);
        gap: var(--lf-gap, 12px);
        padding-bottom: 24px;
      }

      .empty {
        padding: 32px;
        font-size: 17px;
        text-align: center;
      }
    `,
  ];
}

define('luxframe-energy-view', LuxFrameEnergyView);
define('luxframe-count-view', LuxFrameCountView);
define('luxframe-room-view', LuxFrameRoomView);
define('luxframe-lights-view', LuxFrameLightsView);
