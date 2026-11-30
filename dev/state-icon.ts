import { LitElement, css, html, svg } from 'lit';
import { icon, type IconName } from '../src/icons';
import type { HassEntity } from '../src/types';

// ?icons stands in for Home Assistant's <ha-state-icon> and <ha-icon> with LuxFrame's own
// line icons, by kind, so the dev page (and README screenshots) show icons
// rather than the first letter LuxFrame falls back to outside Home Assistant.

const EXTRA = {
  lock: svg`<rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />`,
  unlock: svg`<rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 7.5-2" />`,
  blinds: svg`<rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 8h16M4 13h16" />`,
  garage: svg`<path d="M3 10l9-6 9 6v10H3z" /><path d="M7 20v-7h10v7M7 16h10" />`,
  coffee: svg`<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M11 3v3" />`,
};

const draw = (paths: unknown) =>
  html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** Material Design icon names the dev page uses, drawn with LuxFrame's own. */
function mdi(name = ''): unknown {
  if (name === 'mdi:coffee') return draw(EXTRA.coffee);
  if (name.includes('lightbulb')) return icon('bulb');
  if (name === 'mdi:fan') return icon('fan');
  if (name === 'mdi:home') return icon('room');
  if (name === 'mdi:sofa') return icon('room');
  if (name === 'mdi:view-dashboard') return icon('grid');
  if (name === 'mdi:clock-outline') return icon('clock');
  if (name === 'mdi:calendar') return icon('calendar');
  if (name === 'mdi:cctv') return icon('camera');
  if (name === 'mdi:image-multiple') return icon('photo');
  if (name === 'mdi:palette') return icon('sun');
  if (name === 'mdi:silverware-fork-knife') return icon('range');
  if (name === 'mdi:view-grid-plus') return icon('sliders');
  if (name === 'mdi:shield-home') return icon('shield');
  if (name === 'mdi:lightning-bolt') return icon('bolt');
  if (name === 'mdi:music') return icon('music');
  if (name === 'mdi:play') return icon('play');
  if (name === 'mdi:toggle-switch') return icon('power');
  if (name === 'mdi:lock-open-variant') return draw(EXTRA.unlock);
  if (name === 'mdi:door-open') return draw(EXTRA.garage);
  if (name.includes('night')) return icon('moon');
  if (/snow|hail/.test(name)) return icon('snow');
  if (/rain|pour|lightning/.test(name)) return icon('drop');
  if (name.includes('weather')) return icon('sun');
  return icon('circle');
}

const BY_DOMAIN: Record<string, IconName> = {
  light: 'bulb',
  switch: 'power',
  input_boolean: 'power',
  fan: 'fan',
  media_player: 'speaker',
  scene: 'sun',
  script: 'play',
  button: 'tap',
  input_button: 'tap',
  climate: 'range',
  camera: 'camera',
  binary_sensor: 'target',
  event: 'target',
  alarm_control_panel: 'shield',
  vacuum: 'robot',
  input_number: 'sliders',
  number: 'sliders',
  input_select: 'choice',
  select: 'choice',
  timer: 'timer',
  todo: 'list',
  calendar: 'calendar',
  weather: 'sun',
  person: 'person',
};

class DevStateIcon extends LitElement {
  static properties = { stateObj: { attribute: false }, icon: { attribute: false } };

  declare stateObj?: HassEntity;
  declare icon?: string;

  protected render() {
    const s = this.stateObj;
    if (this.icon) return mdi(this.icon);
    if (!s) return icon('tap');
    const domain = s.entity_id.split('.')[0];
    if (domain === 'lock') return draw(s.state === 'locked' ? EXTRA.lock : EXTRA.unlock);
    if (domain === 'cover') return draw(s.attributes.device_class === 'garage' ? EXTRA.garage : EXTRA.blinds);
    if (domain === 'sensor') {
      const kind = s.attributes.device_class;
      return icon(kind === 'humidity' || s.attributes.unit_of_measurement === '%' ? 'drop' : kind === 'power' ? 'bolt' : 'range');
    }
    return icon(BY_DOMAIN[domain] ?? 'circle');
  }

  static styles = css`
    :host {
      display: inline-flex;
      color: var(--state-icon-color, currentColor);
    }

    svg {
      width: var(--mdc-icon-size, 24px);
      height: var(--mdc-icon-size, 24px);
    }
  `;
}

/** <ha-icon .icon="mdi:…">, the same way. */
class DevIcon extends LitElement {
  static properties = { icon: { attribute: false } };

  declare icon?: string;

  protected render() {
    return mdi(this.icon);
  }

  static styles = DevStateIcon.styles;
}

customElements.define('ha-state-icon', DevStateIcon);
customElements.define('ha-icon', DevIcon);

// Home Assistant serves its icon list at /static/mdi/iconList.json, which the
// icon field searches; stand in for it with a few icons, some named for words.
const ICON_LIST = [
  ['coffee', ['cup', 'drink', 'tea']],
  ['coffee-maker', ['espresso', 'machine']],
  ['coffee-outline', ['cup', 'drink', 'tea']],
  ['coffee-to-go', ['takeaway', 'cup']],
  ['cog', ['settings', 'gear']],
  ['sofa', ['couch', 'living room']],
  ['sofa-outline', ['couch', 'living room']],
  ['home', ['house']],
  ['lightbulb', ['idea', 'bulb', 'light']],
  ['lightbulb-group', ['bulbs', 'lights']],
  ['fan', []],
  ['television', ['tv']],
  ['bed', ['bedroom', 'sleep']],
  ['shower', ['bathroom']],
  ['silverware-fork-knife', ['kitchen', 'dining', 'cutlery']],
  ['cctv', ['camera', 'security']],
  ['flower', ['garden']],
].map(([name, keywords]) => ({ name, keywords }));

const realFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
  String(input) === '/static/mdi/iconList.json'
    ? Promise.resolve(new Response(JSON.stringify(ICON_LIST), { headers: { 'Content-Type': 'application/json' } }))
    : realFetch(input, init);
