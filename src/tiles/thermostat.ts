import { LitElement, css, html, nothing, svg } from 'lit';
import { act } from '../act';
import { HVAC_ICONS, TempSetter, actionLabel, climateColor, formatTemp, hvacLabel } from '../climate';
import { define } from '../define';
import { openDetail, resolve, stateLabel } from '../entity';
import { t } from '../i18n';
import { icon } from '../icons';
import { DotCard, dotStyles } from '../nothing/card';
import { figure, pictogram } from '../nothing/dots';
import { dial, scale } from '../nothing/gauges';
import type { DotGlyph } from '../nothing/glyphs';
import { Pending } from '../pending';
import { Story, storyStyles, wallOf, work } from '../story/card';
import { drawn, ownWall, thingNow } from '../story/things';
import { glass, tileBase } from '../theme';
import type { HomeAssistant, ThermostatTileConfig, TileSize } from '../types';
import { shownName } from './title';

export const chevron = (up: boolean, size = 26) => svg`
  <svg viewBox="0 0 24 24" width=${size} height=${size} aria-hidden="true">
    <path d=${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} fill="none" stroke="currentColor"
      stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

/** Each mode in dots. */
const MODE_GLYPHS: Record<string, DotGlyph> = { off: 'power', heat: 'flame', cool: 'flake', heat_cool: 'range', auto: 'auto', dry: 'drop', fan_only: 'fan' };

/**
 * A climate entity, always glass: its target large with ▼/▲, what it's doing
 * in the mode's color (orange heating, blue cooling), and on medium and large
 * tiles a row of its modes.
 */
export class LuxFrameThermostatTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    size: { reflect: true },
  };

  declare hass?: HomeAssistant;
  declare config?: ThermostatTileConfig;
  declare size: TileSize;

  private _setter = new TempSetter(this, (temperature) =>
    act(this.hass, 'climate', 'set_temperature', {
      entity_id: this.config!.entity,
      temperature,
    }),
  );

  private _mode = new Pending<string>(this);
  private _story = new Story(this);
  private _dots = new DotCard(this);

  constructor() {
    super();
    this.size = 'm';
  }

  private get _stateObj() {
    return this.config ? this.hass?.states[this.config.entity] : undefined;
  }

  private _step(direction: 1 | -1, e: Event): void {
    e.stopPropagation();
    const stateObj = this._stateObj;
    if (stateObj) this._setter.step(this.hass, stateObj, stateObj.attributes.temperature, direction);
  }

  private _setMode(mode: string, e: Event): void {
    e.stopPropagation();
    this._mode.release(
      mode,
      act(this.hass, 'climate', 'set_hvac_mode', { entity_id: this.config!.entity, hvac_mode: mode }),
    );
  }

  private _detail(): void {
    if (this.config) openDetail(this, this.config.entity);
  }

  private _renderModes(modes: string[], current: string) {
    return html`<div class="modes" role="group" aria-label=${t('Mode')}>
      ${modes.map(
        (mode) => html`<button
          class="mode ${mode === current ? 'on' : ''}"
          aria-label=${hvacLabel(mode)}
          aria-pressed=${mode === current}
          @click=${(e: Event) => this._setMode(mode, e)}
        >
          ${HVAC_ICONS[mode] ? icon(HVAC_ICONS[mode], 22) : hvacLabel(mode).charAt(0)}
        </button>`,
      )}
    </div>`;
  }

  protected render() {
    if (!this.config) return nothing;
    const stateObj = this._stateObj;
    if (!stateObj) {
      if (this._story.on) return this._story.message(t('No thermostat'));
      if (this._dots.on) return this._dots.message(t('No thermostat'));
      return html`<div class="tile glass empty muted">${t('No thermostat')}</div>`;
    }

    const { name, area } = resolve(this.hass, { entity: this.config.entity, name: this.config.name });
    const title = shownName(this.config, name);
    const a = stateObj.attributes;
    const unavailable = stateObj.state === 'unavailable';
    const mode = this._mode.get(stateObj.state) ?? stateObj.state;
    // A mode just tapped shows its own color, not what the old mode was doing.
    const color = unavailable
      ? undefined
      : climateColor(mode === stateObj.state ? stateObj : { ...stateObj, state: mode, attributes: {} });
    const target = this._setter.value(a.temperature);
    const current: number | undefined = a.current_temperature;
    const range =
      target === undefined && typeof a.target_temp_low === 'number' && typeof a.target_temp_high === 'number'
        ? `${formatTemp(a.target_temp_low)}–${formatTemp(a.target_temp_high)}`
        : undefined;
    const big =
      target !== undefined ? formatTemp(target) : (range ?? (current !== undefined ? formatTemp(current) : '–'));
    const sub = [area, current !== undefined ? `${formatTemp(current)}°` : undefined].filter(Boolean).join(' · ');

    const modeName = hvacLabel(mode);
    const action =
      a.hvac_action && a.hvac_action !== 'off' && mode === stateObj.state
        ? actionLabel(a.hvac_action)
        : undefined;
    const roomy = this.size === 'm' || this.size === 'l';
    const status = unavailable
      ? stateLabel(this.hass, stateObj)
      : mode === 'off'
        ? t('Off')
        : roomy && action
          ? `${modeName} · ${action}`
          : (action ?? modeName);
    const modes: string[] = a.hvac_modes ?? [];

    if (this._story.on) {
      // A mode just tapped is drawn as it will be, until it says what it's doing.
      const now = thingNow(mode === stateObj.state ? stateObj : { ...stateObj, state: mode, attributes: {} }, mode !== 'off', null);
      // On a phone's small tile, the buttons take all of the floor.
      const narrow = (this._story.box?.[0] ?? Infinity) < 190 && target !== undefined;
      const step = (up: boolean) => work(chevron(up, 24), up ? t('Raise') : t('Lower'), (e) => this._step(up ? 1 : -1, e), { disabled: unavailable });
      return this._story.tile(
        {
          ...drawn('climate', now),
          wall: wallOf(this.hass, stateObj.entity_id) ?? ownWall(stateObj.entity_id, 'climate'),
          name: title,
          big: /\d/.test(big) ? `${big}°` : big,
          state: narrow ? undefined : status,
          place: narrow ? undefined : sub || undefined,
          works: target === undefined ? undefined : html`${step(false)}${step(true)}`,
          under:
            roomy && modes.length > 1 && !unavailable
              ? html`<div class="chips">${modes.map((m) =>
                  work(HVAC_ICONS[m] ? icon(HVAC_ICONS[m], 22) : hvacLabel(m).charAt(0), hvacLabel(m), (e) => this._setMode(m, e), { on: m === mode }),
                )}</div>`
              : undefined,
        },
        `${t('{name}, set to {temp}. Open details', { name, temp: big })}. ${status}`,
        () => this._detail(),
      );
    }

    if (this._dots.on) {
      const { w, h, roomy, wide, low, dense } = this._dots.size;
      const shown = /\d/.test(big) ? `${big}°` : big;
      // Its scale runs from as low as it can be set to as high.
      const [least, most] = [Number(a.min_temp ?? 7), Number(a.max_temp ?? 35)];
      const along = (n: number) => Math.max(0, Math.min(1, (n - least) / (most - least || 1)));
      const set: [number, number] | undefined =
        mode === 'off' || unavailable ? undefined : target !== undefined ? [0, along(target)] : range ? [along(a.target_temp_low), along(a.target_temp_high)] : undefined;
      const now = current === undefined ? undefined : along(current);
      const key = (up: boolean) => this._dots.key(up ? 'plus' : 'minus', up ? t('Raise') : t('Lower'), (e) => this._step(up ? 1 : -1, e), { disabled: unavailable });
      const keys = target === undefined ? undefined : html`${key(false)}${key(true)}`;
      const heats = a.hvac_action === 'heating' || a.hvac_action === 'preheating' || (!a.hvac_action && mode === 'heat');
      const cools = a.hvac_action === 'cooling' || (!a.hvac_action && mode === 'cool');
      // On a card higher than it's wide, in the opening at the bottom of the dial.
      const inDial = roomy && w <= h * 1.15;
      const face = (size: number) => html`${dial(set, now, size > 220 ? 61 : 41)}
        <div class="within">
          ${size > 220 ? html`<span class="doing">${MODE_GLYPHS[mode] ? pictogram(MODE_GLYPHS[mode], 14, dense) : nothing}${status}</span>` : nothing}
          ${figure(shown, size * 0.62, size * 0.24, dense)}
          ${size > 220 && current !== undefined ? html`<span class="nt-says">${formatTemp(current)}°</span>` : nothing}
        </div>
        ${inDial && keys ? html`<div class="nt-opening">${keys}</div>` : nothing}`;
      const choices =
        roomy && modes.length > 1 && !unavailable
          ? html`<div class="pills ${w > h * 1.15 ? 'wrap' : ''}" role="group" aria-label=${t('Mode')}>${modes.map((m) =>
              this._dots.key(MODE_GLYPHS[m] ?? { face: hvacLabel(m).charAt(0) }, hvacLabel(m), (e) => this._setMode(m, e), { on: m === mode, cls: 'slim' }),
            )}</div>`
          : undefined;
      return this._dots.tile(
        html`<div class="nt-climate" style="--mode: ${heats ? 'var(--red)' : cools ? '#4da3ff' : 'var(--fg)'}">${
          (roomy || wide) && !low
            ? this._dots.dialed(face, { name: title, state: roomy ? area : status, place: roomy ? undefined : sub, works: inDial ? undefined : keys, keys: keys && !inDial ? 2 : 0, under: choices, split: (roomy && !inDial) || undefined }, { share: 0.56, under: inDial ? 52 + (choices ? 54 : 0) : undefined })
            : this._dots.front({
                name: title,
                big: shown,
                gauge: (w) => scale(set, now, Math.floor(w / 8)),
                state: status,
                side: keys && !low ? html`<div class="nt-updown">${keys}</div>` : undefined,
                sideWide: this._dots.size.key,
                works: low ? keys : undefined,
                keys: low && keys ? 2 : 0,
              })
        }</div>`,
        `${t('{name}, set to {temp}. Open details', { name, temp: big })}. ${status}`,
        () => this._detail(),
        'deep',
      );
    }

    return html`
      <div class="tile glass ${color ? 'tinted' : ''}" style=${color ? `--mode: ${color}` : ''}>
        <div class="status">${status}</div>
        <div
          class="value ${range ? 'range' : ''}"
          role="button"
          tabindex="0"
          aria-label=${t('{name}, set to {temp}. Open details', { name, temp: big })}
          @click=${this._detail}
        >
          ${big}
        </div>
        ${roomy && modes.length > 1 && !unavailable ? this._renderModes(modes, mode) : nothing}
        <div class="footer">
          ${target !== undefined
            ? html`<button class="step" aria-label=${t('Lower')} @click=${(e: Event) => this._step(-1, e)}>
                ${chevron(false)}
              </button>`
            : html`<span class="spacer"></span>`}
          <div class="label" @click=${this._detail}>
            <div class="name">${title}</div>
            <div class="muted">${sub || stateLabel(this.hass, stateObj)}</div>
          </div>
          ${target !== undefined
            ? html`<button class="step" aria-label=${t('Raise')} @click=${(e: Event) => this._step(1, e)}>
                ${chevron(true)}
              </button>`
            : html`<span class="spacer"></span>`}
        </div>
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    dotStyles,
    css`
      .tile {
        display: flex;
        flex-direction: column;
        padding: 12px 14px 14px;
        -webkit-user-select: none;
        user-select: none;
      }

      .nt-climate {
        flex: 1;
        min-width: 0;
        display: flex;
        gap: var(--pad);
      }

      .nt-opening {
        --key: 52px;
        position: absolute;
        inset: auto 0 -6px;
        display: flex;
        justify-content: center;
        gap: 10px;
      }

      .nt-updown {
        display: flex;
        flex-direction: column-reverse;
        justify-content: space-between;
      }

      .nt .doing {
        display: flex;
        align-items: center;
        gap: 7px;
        max-width: 64%;
        padding: 7px 12px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.2;
        color: var(--mode);
        background: var(--plate);
      }

      .empty {
        display: grid;
        place-items: center;
      }

      /* The mode's color as a soft glow from below, never a solid fill. */
      .tinted::before {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: radial-gradient(
          120% 70% at 50% 115%,
          color-mix(in srgb, var(--mode) 32%, transparent),
          transparent 70%
        );
      }

      .tile > * {
        position: relative;
      }

      .status {
        min-height: 20px;
        text-align: center;
        font-size: 15px;
        font-weight: 600;
        color: var(--mode, var(--lf-muted));
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .value.range {
        font-size: clamp(36px, 6vw, 84px);
      }

      .modes {
        display: flex;
        justify-content: center;
        gap: 10px;
        margin-bottom: 10px;
      }

      .mode {
        width: 44px;
        height: 44px;
        font-size: 17px;
        font-weight: 600;
        background: color-mix(in srgb, currentColor 10%, transparent);
      }

      .mode.on {
        background: var(--lf-surface-active);
        color: var(--lf-text-active);
      }

      .tinted .mode.on {
        background: var(--mode);
        color: #fff;
      }

      .value {
        flex: 1;
        display: grid;
        place-items: center;
        font-size: clamp(40px, 9vw, 120px);
        font-weight: 400;
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        outline: none;
      }

      :host([size='s']) .value,
      :host([size='w']) .value,
      :host([size='s']) .value.range,
      :host([size='w']) .value.range {
        font-size: 40px;
      }

      .footer {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .label {
        flex: 1;
        min-width: 0;
        text-align: center;
        cursor: pointer;
      }

      .name {
        font-size: 17px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .label .muted {
        font-size: 15px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .step,
      .spacer {
        flex: none;
        width: 44px;
        height: 44px;
      }

      button {
        position: relative;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: inherit;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        transition:
          background var(--lf-move),
          transform var(--lf-fast);
      }

      button:active {
        background: color-mix(in srgb, currentColor 12%, transparent);
        transform: scale(0.96);
      }

      button:focus-visible {
        outline: 3px solid var(--lf-accent);
        outline-offset: 2px;
      }

      :host([size='s']) .step,
      :host([size='s']) .spacer {
        width: 32px;
      }

      /* Narrower on a small tile, but a finger still gets 44px. */
      :host([size='s']) .step::before {
        content: '';
        position: absolute;
        inset: 0 -6px;
      }
    `,
  ];
}

define('luxframe-thermostat-tile', LuxFrameThermostatTile);
