import { LitElement, css, html, nothing } from 'lit';
import { define } from '../define';
import { conditionLabel } from '../data';
import { openDetail } from '../entity';
import { ForecastWatch } from '../forecast';
import { t } from '../i18n';
import { DotCard, dotStyles } from '../nothing/card';
import { weatherCard, weatherDotStyles } from '../nothing/weather';
import { Story, storyStyles } from '../story/card';
import { weather } from '../story/outdoors';
import { glass, tileBase } from '../theme';
import type { HomeAssistant, TileSize, WeatherTileConfig } from '../types';

/** Current conditions: temperature large, the condition, and more on bigger tiles. */
export class LuxFrameWeatherTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    size: { reflect: true },
  };

  declare hass?: HomeAssistant;
  declare config?: WeatherTileConfig;
  declare size: TileSize;

  private _story = new Story(this);
  private _dots = new DotCard(this);
  /** Only Nothing's has the hours and days ahead on it. */
  private _ahead = new ForecastWatch(this);

  constructor() {
    super();
    this.size = 's';
  }

  /** The configured entity, else the first weather entity Home Assistant has. */
  private get _entityId(): string | undefined {
    if (this.config?.entity) return this.config.entity;
    return Object.keys(this.hass?.states ?? {}).find((id) => id.startsWith('weather.'));
  }

  protected willUpdate(): void {
    this._ahead.follow(this.hass, this._dots.on && this.size !== 's' ? this._entityId : undefined);
  }

  protected render() {
    const id = this._entityId;
    const stateObj = id ? this.hass?.states[id] : undefined;
    if (!stateObj && this._dots.on) return this._dots.message(t('No weather'));
    if (!stateObj) return this._story.on ? this._story.message(t('No weather')) : html`<div class="tile glass empty muted">${t('No weather')}</div>`;

    const a = stateObj.attributes;
    const roomy = this.size !== 's';
    const icon = customElements.get('ha-state-icon')
      ? html`<ha-state-icon class="icon" .hass=${this.hass} .stateObj=${stateObj}></ha-state-icon>`
      : nothing;
    const details = [
      typeof a.humidity === 'number' ? t('Humidity {n}%', { n: Math.round(a.humidity) }) : undefined,
      typeof a.wind_speed === 'number'
        ? t('Wind {speed}', { speed: `${Math.round(a.wind_speed)} ${a.wind_speed_unit ?? ''}`.trim() })
        : undefined,
    ].filter((d): d is string => !!d);

    if (this._story.on) {
      const night = this.hass?.states['sun.sun']?.state === 'below_horizon';
      const temperature = `${typeof a.temperature === 'number' ? Math.round(a.temperature) : '–'}°`;
      const label = conditionLabel(this.hass, stateObj);
      return this._story.tile(
        {
          ...weather(stateObj.state, night),
          name: label,
          big: temperature,
          state: roomy ? details.join(' · ') : details[0],
          place: roomy ? undefined : details[1],
        },
        [label, temperature, ...details].join(', '),
        () => openDetail(this, stateObj.entity_id),
      );
    }

    if (this._dots.on) {
      const label = conditionLabel(this.hass, stateObj);
      return this._dots.tile(
        weatherCard(this._dots, this.hass, stateObj, label, details, this._ahead),
        [label, `${typeof a.temperature === 'number' ? Math.round(a.temperature) : '–'}°`, ...details].join(', '),
        () => openDetail(this, stateObj.entity_id),
      );
    }

    return html`
      <div
        class="tile glass"
        role="button"
        tabindex="0"
        @click=${() => openDetail(this, stateObj.entity_id)}
      >
        <div class="top">
          ${icon}
          <span class="temp">${typeof a.temperature === 'number' ? Math.round(a.temperature) : '–'}°</span>
        </div>
        <div class="condition">${conditionLabel(this.hass, stateObj)}</div>
        ${roomy && details.length ? html`<div class="muted">${details.join(' · ')}</div>` : nothing}
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    dotStyles,
    weatherDotStyles,
    css`
      .tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 12px;
        text-align: center;
        cursor: pointer;
        outline: none;
      }

      .empty {
        cursor: default;
      }

      .top {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .icon {
        --mdc-icon-size: 30px;
        color: var(--lf-text);
      }

      .temp {
        font-size: 40px;
        font-weight: 300;
        font-variant-numeric: tabular-nums;
      }

      :host([size='m']) .temp,
      :host([size='l']) .temp {
        font-size: clamp(56px, 7vw, 96px);
        font-weight: 200;
      }

      :host([size='m']) .icon,
      :host([size='l']) .icon {
        --mdc-icon-size: 48px;
      }

      .condition {
        font-size: 17px;
        font-weight: 600;
      }

      .muted {
        font-size: 15px;
      }
    `,
  ];
}

define('luxframe-weather-tile', LuxFrameWeatherTile);
