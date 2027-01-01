import { LitElement, css, html, nothing } from 'lit';
import { act } from '../act';
import { define } from '../define';
import { stateLabel } from '../entity';
import { msg, t, tn } from '../i18n';
import { icon, type IconName } from '../icons';
import type { HassEntity, HomeAssistant } from '../types';
import { detailStyles } from './styles';

/** Home Assistant's arm modes, by the feature bit that offers each. */
export const ARM_MODES = [
  { mode: 'home', label: msg('Arm home'), bit: 1 },
  { mode: 'away', label: msg('Arm away'), bit: 2 },
  { mode: 'night', label: msg('Arm night'), bit: 4 },
  { mode: 'vacation', label: msg('Arm vacation'), bit: 32 },
  { mode: 'custom_bypass', label: msg('Arm custom'), bit: 16 },
] as const;

type Mode = (typeof ARM_MODES)[number]['mode'];

/** How an alarm panel looks in a state: its color and shield. */
export function alarmLook(state: string): { color: string; icon: IconName; busy: boolean } {
  if (state === 'triggered') return { color: 'var(--lf-danger)', icon: 'shield-alert', busy: true };
  if (state === 'arming' || state === 'pending' || state === 'disarming') {
    return { color: 'var(--lf-accent)', icon: 'shield', busy: true };
  }
  if (state.startsWith('armed')) return { color: 'var(--lf-color-lock)', icon: 'shield-check', busy: false };
  if (state === 'disarmed') return { color: 'var(--lf-color-switch)', icon: 'shield', busy: false };
  return { color: 'var(--lf-muted)', icon: 'shield', busy: false };
}

/** The modes this panel offers; Home and Away when it doesn't say. */
export function armModes(s: HassEntity) {
  const features = s.attributes.supported_features;
  if (typeof features !== 'number') return ARM_MODES.filter((m) => m.mode === 'home' || m.mode === 'away');
  return ARM_MODES.filter((m) => features & m.bit);
}

/** Whether a panel asks for its code before it's armed this way, or disarmed. */
export function needsCode(s: HassEntity, action: Mode | 'disarm'): boolean {
  if (!s.attributes.code_format) return false;
  return action === 'disarm' || s.attributes.code_arm_required !== false;
}

/** Arms a panel this way, or disarms it. */
export function setAlarm(hass: HomeAssistant | undefined, s: HassEntity, action: Mode | 'disarm', code?: string): void {
  const service = action === 'disarm' ? 'alarm_disarm' : `alarm_arm_${action}`;
  void act(hass, 'alarm_control_panel', service, { entity_id: s.entity_id, ...(code ? { code } : {}) });
}

/** Whether what there is to do with it is disarm it. */
export const isArmed = (s: HassEntity): boolean => s.state.startsWith('armed') || ['triggered', 'arming', 'pending'].includes(s.state);

/**
 * An alarm panel: its state on a large shield, a button for each arm mode it
 * offers, and Disarm while armed. A panel that wants a code asks for it on a
 * keypad (or a text field, for a text code) before sending.
 */
export class LuxFrameAlarmDetail extends LitElement {
  static properties = {
    hass: { attribute: false },
    stateObj: { attribute: false },
    _asking: { state: true },
    _code: { state: true },
  };

  declare hass?: HomeAssistant;
  declare stateObj?: HassEntity;
  /** What's waiting for the code: an arm mode, or disarming. */
  declare _asking?: Mode | 'disarm';
  declare _code: string;

  constructor() {
    super();
    this._code = '';
  }

  private _choose(action: Mode | 'disarm'): void {
    if (needsCode(this.stateObj!, action)) {
      this._asking = action;
      this._code = '';
    } else {
      this._send(action);
    }
  }

  private _send(action: Mode | 'disarm', code?: string): void {
    setAlarm(this.hass, this.stateObj!, action, code);
    this._asking = undefined;
    this._code = '';
  }

  private _key(k: string): void {
    if (k === 'back') this._code = this._code.slice(0, -1);
    else if (this._code.length < 12) this._code += k;
  }

  private _renderCode(action: Mode | 'disarm') {
    const label = action === 'disarm' ? t('Disarm') : t(ARM_MODES.find((m) => m.mode === action)!.label);
    const text = this.stateObj?.attributes.code_format === 'text';
    return html`
      <div class="code">
        <div class="prompt">${action === 'disarm' ? t('Enter the code to disarm') : t('Enter the code to arm')}</div>
        ${text
          ? html`<input type="password" class="field" aria-label=${t('Code')} autocomplete="off" .value=${this._code}
              @input=${(e: Event) => (this._code = (e.target as HTMLInputElement).value)}
              @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && this._code && this._send(action, this._code)} />`
          : html`<div class="dots" aria-label=${tn('{n} digit entered', '{n} digits entered', this._code.length)}>
                ${this._code ? [...this._code].map(() => html`<span></span>`) : html`<span class="none"></span>`}
              </div>
              <div class="keypad" role="group" aria-label=${t('Keypad')}>
                ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(
                  (k) => html`<button class="round big glass" @click=${() => this._key(k)}>${k}</button>`,
                )}
                <button class="round big plain" aria-label=${t('Delete')} ?disabled=${!this._code}
                  @click=${() => this._key('back')}>${icon('backspace', 28)}</button>
                <button class="round big glass" @click=${() => this._key('0')}>0</button>
                <span></span>
              </div>`}
        <div class="row">
          <button class="pill glass" @click=${() => (this._asking = undefined)}>${t('Cancel')}</button>
          <button class="pill on" ?disabled=${!this._code} @click=${() => this._send(action, this._code)}>${label}</button>
        </div>
      </div>
    `;
  }

  protected render() {
    const s = this.stateObj;
    if (!s) return nothing;
    const look = alarmLook(s.state);
    const armed = isArmed(s);
    const unavailable = s.state === 'unavailable';

    return html`
      <div class="status" aria-live="polite">${stateLabel(this.hass, s)}</div>
      <div class="layout">
        <div class="orb glass ${look.busy ? 'busy' : ''}" style="color: ${look.color}" aria-hidden="true">
          ${icon(look.icon, 72)}
        </div>
        <div class="side">
          ${this._asking
            ? this._renderCode(this._asking)
            : armed
              ? html`<button class="pill ${s.state === 'triggered' ? 'danger' : 'on'}" ?disabled=${unavailable}
                  @click=${() => this._choose('disarm')}>${t('Disarm')}</button>`
              : html`<div class="modes">
                  ${armModes(s).map(
                    (m) => html`<button class="pill glass" ?disabled=${unavailable} @click=${() => this._choose(m.mode)}>
                      ${t(m.label)}
                    </button>`,
                  )}
                </div>`}
        </div>
      </div>
    `;
  }

  static styles = [
    detailStyles,
    css`
      .orb {
        width: 180px;
        height: 180px;
      }

      .busy svg {
        animation: pulse 1.4s ease-in-out infinite;
      }

      @keyframes pulse {
        50% {
          opacity: 0.45;
        }
      }

      .modes {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .code {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 18px;
      }

      .prompt {
        font-size: 17px;
        color: var(--lf-muted);
      }

      .dots {
        display: flex;
        gap: 12px;
        height: 14px;
      }

      .dots span {
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: var(--lf-text);
      }

      .dots .none {
        background: var(--lf-faint);
      }

      .keypad {
        display: grid;
        grid-template-columns: repeat(3, 72px);
        gap: 14px 22px;
      }

      .keypad .round {
        font-size: 28px;
        font-weight: 400;
      }

      .field {
        box-sizing: border-box;
        width: 260px;
        min-height: 52px;
        padding: 0 18px;
        border: 0;
        border-radius: 999px;
        background: var(--lf-control);
        color: inherit;
        font: inherit;
        font-size: 20px;
        text-align: center;
      }

      .code .pill {
        min-width: 140px;
      }

      @media (prefers-reduced-motion: reduce) {
        .busy svg {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-alarm-detail', LuxFrameAlarmDetail);
