import type { HassEntity, HomeAssistant } from '../src/types';

/** A camera Home Assistant can stream as video. */
const STREAM = 2;
const NAMES = ['Driveway', 'Garden', 'Garage', 'Side gate', 'Nursery'];

/** Five more cameras beside the front door's; `mjpeg` ones have only a motion JPEG stream. */
export function addCameras(hass: HomeAssistant, mjpeg: boolean): void {
  const attributes = { entity_picture: './camera.svg', access_token: 'dev', supported_features: mjpeg ? 0 : STREAM };
  const door = hass.states['camera.front_door'];
  hass.states['camera.front_door'] = { ...door, attributes: { ...door.attributes, ...attributes } };
  for (const name of NAMES) {
    const entity_id = `camera.${name.toLowerCase().replace(' ', '_')}`;
    hass.states[entity_id] = { ...door, entity_id, attributes: { ...attributes, friendly_name: name } };
  }
}

/**
 * Stands in for Home Assistant's `ha-camera-stream`: a second or so after it
 * starts, a ball crosses the picture and the seconds count. How many are
 * playing is on `window.players`.
 */
class DevCameraStream extends HTMLElement {
  stateObj?: HassEntity;
  fitMode?: string;
  private _frame = 0;
  private _start = 0;

  connectedCallback(): void {
    count(1);
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    canvas.style.cssText = `display:block;width:100%;height:100%;object-fit:${this.fitMode ?? 'contain'}`;
    (this.shadowRoot ?? this.attachShadow({ mode: 'open' })).replaceChildren(canvas);
    const g = canvas.getContext('2d')!;
    const began = performance.now();
    const draw = () => {
      const t = (performance.now() - began) / 1000;
      g.fillStyle = '#24465e';
      g.fillRect(0, 0, 640, 360);
      g.fillStyle = '#ffd60a';
      g.beginPath();
      g.arc(((t * 160) % 700) - 30, 180 + Math.sin(t * 3) * 60, 28, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '600 30px system-ui';
      g.fillText(`${this.stateObj?.attributes.friendly_name}  ${t.toFixed(1)} s`, 24, 48);
      this._frame = requestAnimationFrame(draw);
    };
    this._start = window.setTimeout(() => {
      draw();
      this.dispatchEvent(new CustomEvent('load', { bubbles: true, composed: true }));
    }, 1200);
  }

  disconnectedCallback(): void {
    count(-1);
    window.clearTimeout(this._start);
    cancelAnimationFrame(this._frame);
  }
}

const count = (by: number) => Object.assign(window, { players: ((window as { players?: number }).players ?? 0) + by });

/** As Home Assistant does, the player's code arrives a little after a picture card is asked for. */
export function loadDevPlayer(): void {
  setTimeout(() => {
    if (!customElements.get('ha-camera-stream')) customElements.define('ha-camera-stream', DevCameraStream);
  }, 300);
}
