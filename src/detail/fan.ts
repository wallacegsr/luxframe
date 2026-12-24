import { LitElement, html, nothing } from 'lit';
import { act } from '../act';
import { define } from '../define';
import { kindColor, levelOf } from '../entity';
import { t } from '../i18n';
import { stateIcon } from '../icon';
import { LevelSetter } from '../live';
import type { HassEntity, HomeAssistant } from '../types';
import { detailStyles } from './styles';

/** A fan: a speed slider in its own steps, presets, oscillation, and Turn On / Off. */
export class LuxFrameFanDetail extends LitElement {
  static properties = {
    hass: { attribute: false },
    stateObj: { attribute: false },
  };

  declare hass?: HomeAssistant;
  declare stateObj?: HassEntity;

  private _speed = new LevelSetter(this, () => this.hass);

  private _call(service: string, data: Record<string, unknown> = {}): void {
    act(this.hass, 'fan', service, { entity_id: this.stateObj!.entity_id, ...data });
  }

  private _toggle(on: boolean): void {
    this._speed.clear();
    this._call(on ? 'turn_off' : 'turn_on');
  }

  protected render() {
    const s = this.stateObj;
    if (!s) return nothing;
    const a = s.attributes;
    const unavailable = s.state === 'unavailable';
    const reported = levelOf(s);
    const speed = reported === null ? null : (this._speed.get(reported) ?? reported);
    const on = speed !== null ? speed > 0 : s.state === 'on';
    const step: number = a.percentage_step ?? 1;
    const presets: string[] = a.preset_modes ?? [];
    const status = unavailable ? t('Unavailable') : speed !== null && on ? `${speed}%` : on ? t('On') : t('Off');

    return html`
      <div class="status" aria-live="polite">${status}</div>
      <div class="layout">
        ${speed !== null
          ? html`<luxframe-slider
              class="big"
              vertical
              .value=${speed}
              .step=${step}
              label=${t('Speed')}
              .valueText=${status}
              ?disabled=${unavailable}
              @input=${(e: CustomEvent<number>) => this._speed.drag(s, e.detail)}
              @change=${(e: CustomEvent<number>) => this._speed.drop(s, e.detail)}
            ></luxframe-slider>`
          : html`<button
              class="orb glass ${on ? 'on' : ''}"
              style="--tile-color: ${kindColor(s.entity_id)}"
              aria-label=${on ? t('Turn off') : t('Turn on')}
              ?disabled=${unavailable}
              @click=${() => this._toggle(on)}
            >
              ${stateIcon(this.hass, s, undefined, 'F')}
            </button>`}
        <div class="side">
          ${presets.length
            ? html`<div class="row" role="group" aria-label=${t('Modes')}>
                ${presets.map(
                  (mode) => html`<button
                    class="chip ${a.preset_mode === mode ? 'on' : 'glass'}"
                    aria-pressed=${a.preset_mode === mode}
                    @click=${() => this._call('set_preset_mode', { preset_mode: mode })}
                  >
                    ${mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </button>`,
                )}
              </div>`
            : nothing}
          ${typeof a.oscillating === 'boolean'
            ? html`<button
                class="chip ${a.oscillating ? 'on' : 'glass'}"
                aria-pressed=${a.oscillating}
                @click=${() => this._call('oscillate', { oscillating: !a.oscillating })}
              >
                ${t('Oscillate')}
              </button>`
            : nothing}
          <button class="pill ${on ? 'on' : 'glass'}" ?disabled=${unavailable} @click=${() => this._toggle(on)}>
            ${on ? t('Turn off') : t('Turn on')}
          </button>
        </div>
      </div>
    `;
  }

  static styles = detailStyles;
}

define('luxframe-fan-detail', LuxFrameFanDetail);
