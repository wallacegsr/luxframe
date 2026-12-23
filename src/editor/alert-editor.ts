import { LitElement, css, html, nothing } from 'lit';
import { alertWhen, isMoment } from '../alerts';
import { define } from '../define';
import { resolve } from '../entity';
import { CALL_SECONDS } from '../frame/calls';
import type { AlertConfig, HomeAssistant } from '../types';
import { entityRow, rowStyles, selectRow, switchRow } from './rows';
import { editorStyles } from './sheet';

const LENGTHS = [
  { value: '15', label: '15 seconds' },
  { value: '30', label: '30 seconds' },
  { value: '60', label: '1 minute' },
  { value: '120', label: '2 minutes' },
  { value: '300', label: '5 minutes' },
  { value: '0', label: 'Until it’s closed' },
];

/**
 * One alert's settings: the camera it shows, for how long, and whether that
 * wakes the tablet; its place, and removing it. Its states and message are
 * YAML's. Fires `change` with the new alert, `move` (-1 or 1) and `remove`.
 */
export class LuxFrameAlertEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    alert: { attribute: false },
    first: { type: Boolean },
    last: { type: Boolean },
  };

  declare hass?: HomeAssistant;
  declare alert?: AlertConfig;
  declare first: boolean;
  declare last: boolean;

  constructor() {
    super();
    this.first = false;
    this.last = false;
  }

  private _fire(name: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }

  private _set(changes: Partial<AlertConfig>): void {
    this._fire('change', { ...this.alert!, ...changes });
  }

  protected render() {
    const { alert } = this;
    if (!alert) return nothing;
    const seconds = alert.seconds ?? CALL_SECONDS;
    const lengths = LENGTHS.some((l) => l.value === String(seconds))
      ? LENGTHS
      : [{ value: String(seconds), label: `${seconds} seconds` }, ...LENGTHS];
    const length = (label: string) =>
      selectRow(label, lengths, String(seconds), (v) =>
        this._set({ seconds: Number(v) === CALL_SECONDS ? undefined : Number(v) }));
    return html`
      <p class="muted when">${alertWhen(this.hass, alert)}</p>
      <h3>Camera</h3>
      <div class="group">
        ${entityRow(this.hass, 'Show a camera', alert.camera, ['camera'], 'None', (camera) =>
          // Without a camera, how long and waking the tablet are about nothing.
          this._set(camera || isMoment(alert.entity) ? { camera, ...(!camera && { wake: undefined }) } : { camera, seconds: undefined, wake: undefined }),
          'Live, over whatever page is up')}
        ${alert.camera
          ? html`${length('It stays up for')}
              ${switchRow('Wake the tablet', alert.wake !== false, (on) => this._set({ wake: on ? undefined : false }),
                'Turns the screen on, in Kiosk Satellite')}`
          : nothing}
      </div>
      ${!alert.camera && isMoment(alert.entity)
        ? html`<h3>Banner</h3><div class="group">${length('It stays up for')}</div>`
        : nothing}
      <div class="row end">
        <button class="chip" ?disabled=${this.first} @click=${() => this._fire('move', -1)}>Move earlier</button>
        <button class="chip" ?disabled=${this.last} @click=${() => this._fire('move', 1)}>Move later</button>
        <button class="chip danger" aria-label="Remove the alert for ${resolve(this.hass, alert.entity).name}"
          @click=${() => this._fire('remove')}>Remove</button>
      </div>
    `;
  }

  static styles = [
    editorStyles,
    rowStyles,
    css`
      .when {
        margin: 0 4px;
      }

      .end {
        margin-top: 24px;
      }
    `,
  ];
}

define('luxframe-alert-editor', LuxFrameAlertEditor);
