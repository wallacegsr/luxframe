import '../src/luxframe';
import type { LuxFrameCard } from '../src/luxframe-card';
import type { LuxFrameConfig } from '../src/types';
import { addCameras, loadDevPlayer } from './cameras';
import { createMockHass, mockMusicWS } from './mock-hass';
import { addXBloomStudio } from './xbloom-studio-mock';

const params = new URLSearchParams(location.search);

// ?icons draws icons where Home Assistant would, instead of first letters.
if (params.has('icons')) await import('./state-icon');

// ?theme=ha previews against a stand-in for Home Assistant's default theme;
// ?override shows a --luxframe-* variable winning, as an HA theme would set it.
if (params.get('theme') === 'ha' || params.get('card_theme') === 'ha') {
  Object.entries({
    '--primary-background-color': '#fafafa',
    '--card-background-color': '#ffffff',
    '--primary-text-color': '#212121',
    '--secondary-text-color': '#727272',
    '--disabled-text-color': '#bdbdbd',
    '--state-icon-active-color': '#fdd835',
    '--primary-color': '#03a9f4',
    '--ha-card-box-shadow': '0 2px 2px rgb(0 0 0 / 14%), 0 1px 5px rgb(0 0 0 / 12%)',
    '--ha-card-border-radius': '12px',
  }).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));
}
if (params.has('override')) {
  document.documentElement.style.setProperty('--luxframe-accent', '#32d74b');
}

/** The living room's pictures as they follow the house: cozy, Christmas, lit, day and night. */
const LIVING_ROOM_PICTURES = {
  images: [
    {
      image: './ruud/livingroom-2-cozy.png',
      conditions: [{ condition: 'state', entity: 'input_boolean.cozy_mode', state: 'on' }],
    },
    {
      image: './ruud/livingroom_chrismass_lights on.png',
      conditions: [
        { condition: 'date', from: '12-01', to: '01-06' },
        { condition: 'state', entity: 'light.living_room', state: 'on' },
      ],
    },
    {
      image: './ruud/livingroom_christmas_night_off.png',
      conditions: [{ condition: 'date', from: '12-01', to: '01-06' }],
    },
  ],
  image: './ruud/livingroom-2-on.jpg',
  image_off: './ruud/livingroom-2-night-off.jpg',
};

/** Scenes that stay on, tracked by toggle helpers. */
const COZY = {
  entity: 'scene.dinner',
  name: 'Cozy',
  image: './ruud/livingroom-2-cozy.png',
  icon: './ruud/icons/cozy-scene-active.png',
  icon_off: './ruud/icons/cozy-scene.png',
  active: 'input_boolean.cozy_mode',
  scene_off: 'scene.arrive_home',
};
const MOVIE = { entity: 'scene.movie', image: './ruud/gaming_lounge_rgb_tv_on.png', active: 'input_boolean.movie_mode' };

/**
 * ?pictures: a first page of tiles with pictures, the living room's picture
 * as if set in its area settings, and the home page. The pictures are Rudy
 * Mens' (github.com/ruudmens/home-assistant-dashboard, MIT): put them in
 * dev/ruud, which git leaves out.
 */
function picturesPage(): LuxFrameConfig['pages'] {
  if (!params.has('pictures')) return [];
  return [
    {
      type: 'grid',
      title: 'Pictures',
      icon: './ruud/icons/house-line-light.svg',
      badges: [{ entity: 'sensor.living_temperature', icon: './ruud/icons/thermometer-simple-light.svg' }],
      tiles: [
        { entity: 'light.floor_lamp', size: 'm', image: './ruud/lights-on.jpg', image_off: './ruud/lights-off.jpg' },
        { type: 'switch', entity: 'light.kitchen', image: './ruud/carport-lights-on.jpg' },
        { entity: 'cover.blinds', name: 'Curtains', image: './ruud/curtains-open.png', image_off: './ruud/curtains-closed.png' },
        { entity: 'climate.living_room', name: 'Heat pump', image: './ruud/heatpump-on.png', image_off: './ruud/heatpump-off.png', image_fit: 'contain' },
        { type: 'room', area: 'living_room' },
        { type: 'room', area: 'bedroom', image: './ruud/bedroom_lights_on.png', image_off: './ruud/bedroom_lights_off.png' },
        {
          entity: 'vacuum.robbie',
          image: './ruud/robot-vacuum.jpg',
          images: { cleaning: './ruud/robot-vacuum-cleaning.png' },
        },
        { entity: 'media_player.living_room', name: 'TV', image: './ruud/tv-on.png', image_off: './ruud/tv-off.png' },
        { entity: 'lock.front_door', name: 'Car', image: './ruud/car.png', image_fit: 'contain' },
        { type: 'room', area: 'living_room', ...LIVING_ROOM_PICTURES },
        COZY,
        MOVIE,
        'scene.morning',
        // Icon files: SVGs take the tile's colors, PNGs show as drawn.
        { entity: 'light.reading', icon: './ruud/icons/lightbulb-light.svg' },
        { entity: 'switch.coffee', icon: './ruud/icons/coffee-light.svg' },
        { entity: 'light.island', icon: './ruud/icons/light-on.png', icon_off: './ruud/icons/light-off.png' },
        // A speaker with nothing playing shows the picture for no artwork.
        { type: 'now-playing', entity: 'media_player.kitchen_speaker', size: 'w' },
        { type: 'now-playing', entity: 'media_player.bedroom_speaker', size: 'm' },
      ],
    },
    // A wallpaper of its own, sliding with the page; cozy mode and the
    // evening each bring theirs.
    {
      type: 'home',
      scenes: [COZY, MOVIE, 'scene.morning', 'scene.goodnight'],
      background: './ruud/livingroom-day.jpg',
      backgrounds: [
        { background: './ruud/livingroom-2-cozy.png', conditions: [{ condition: 'state', entity: 'input_boolean.cozy_mode', state: 'on' }] },
        { background: './ruud/livingroom-2-night-off.jpg', conditions: [{ condition: 'time', after: '20:00', before: '06:00' }] },
      ],
    },
  ];
}

/** More lights than a small tile has rows for. */
const DOWNSTAIRS = ['light.floor_lamp', 'light.reading', 'light.couch', 'light.tv_light', 'light.buffet', 'light.kitchen', 'light.island', 'light.study', 'light.porch', 'light.deck'];

/** Every kind of weather, each a pretend weather entity. */
const WEATHERS = ['sunny', 'partlycloudy', 'cloudy', 'rainy', 'pouring', 'lightning_rainy', 'snowy', 'snowy_rainy', 'hail', 'fog', 'windy', 'exceptional'];

/**
 * ?card_theme=storybook (or nothing, luxframe or ha): that theme, with three pages of
 * rooms first, everything in them going. ?rooms=quiet has it all off.
 */
function roomPages(): LuxFrameConfig['pages'] {
  if (!params.has('card_theme')) return [];
  const living = { type: 'room' as const, area: 'living_room', name: 'Living' };
  const kitchen = { type: 'room' as const, area: 'kitchen' };
  const guest = { type: 'room' as const, area: 'guest_room', name: 'Guest', sleep: 'sensor' as const };
  const rest = [
    { type: 'room' as const, area: 'study' },
    { type: 'room' as const, area: 'bedroom', name: 'Master', sleep: 'never' as const },
    { type: 'room' as const, area: 'dining_room', name: 'Dining' },
    { type: 'room' as const, area: 'kids_room', name: 'Kids' },
    { type: 'room' as const, area: 'deck' },
    { type: 'room' as const, area: 'entry', name: 'Foyer' },
    { type: 'room' as const, area: 'washroom' },
    { type: 'room' as const, room: 'plain' as const, name: 'Attic', lights: ['light.attic'] },
  ];
  return [
    { type: 'grid', title: 'Rooms', rows: 2, tiles: [{ ...living, size: 'w' }, kitchen, guest, rest[0], rest[1], { ...rest[7], size: 'w' }] },
    { type: 'grid', title: 'Rooms, other sizes', rows: 3, tiles: [{ ...living, size: 'm' }, { ...kitchen, size: 'w' }, { ...guest, size: 'w' }, living, kitchen, guest, rest[7]] },
    { type: 'grid', title: 'More rooms', rows: 3, tiles: rest },
    {
      type: 'grid',
      title: 'Devices',
      tiles: [
        'light.study',
        'light.dining',
        'light.guest_lamp',
        'light.deck',
        'fan.study',
        'cover.guest_curtains',
        'media_player.living_room_tv',
        'media_player.kitchen_speaker',
        'climate.study',
        'binary_sensor.front_door_person',
        'sensor.bedroom_temperature',
        'vacuum.robbie',
      ],
    },
    {
      type: 'grid',
      title: 'Lights',
      tiles: [
        { type: 'lights', name: 'Living Room', lights: ['light.iceland', 'light.queen', 'light.ladder', 'light.living_motion'] },
        { type: 'lights', lights: 'light.tv_room' },
        { type: 'lights', area: 'living_room', size: 's' },
        { type: 'lights', name: 'TV Room', lights: 'light.tv_room', size: 's' },
        { type: 'lights', name: 'Downstairs', lights: DOWNSTAIRS, size: 's' },
      ],
    },
    {
      type: 'grid',
      title: 'Lights, other sizes',
      tiles: [
        { type: 'lights', lights: 'light.tv_room', size: 'm' },
        { type: 'lights', name: 'Living Room', lights: ['light.iceland', 'light.queen', 'light.ladder', 'light.living_motion'], size: 'w' },
        { type: 'lights', name: 'Downstairs', lights: DOWNSTAIRS, size: 'w' },
        { type: 'lights', name: 'Downstairs', lights: DOWNSTAIRS, size: 'l' },
      ],
    },
    {
      type: 'grid',
      title: 'Live weather',
      tiles: [{ type: 'live-weather', size: 'm' }, { type: 'live-weather', size: '1x2' }, { type: 'live-weather' , size: 's', name: 'Garden' }, 'lock.front_door', { type: 'live-weather', size: 'w' }],
    },
    {
      type: 'grid',
      title: 'Calendars',
      tiles: [
        { type: 'calendar', view: 'week', size: 'l', entities: ['calendar.holidays', { entity: 'calendar.chores', color: '#ff453a' }, 'calendar.birthdays'] },
        { type: 'calendar', view: 'week', size: 'm', weather: 'weather.home' },
        { type: 'calendar', view: 'week', size: 's' },
        { type: 'calendar', view: 'week', size: '1x2' },
      ],
    },
    {
      type: 'grid',
      title: 'Locks',
      tiles: [
        { type: 'lock', entity: 'lock.front_door', size: 'm' },
        ...['back_door', 'patio', 'garage_lock', 'garden_gate', 'shed', 'car', 'gun_safe', 'cellar'].map((id) => ({ type: 'lock' as const, entity: `lock.${id}`, size: 's' as const })),
      ],
    },
    {
      type: 'grid',
      title: 'Every weather',
      tiles: WEATHERS.map((kind) => ({ type: 'live-weather', entity: `weather.try_${kind}`, size: 's' })),
    },
    {
      type: 'grid',
      title: 'Laundry',
      tiles: [{ type: 'laundry' }, { type: 'laundry', size: 'w' }, { type: 'laundry', size: 's' }, { type: 'laundry', size: 's', dryer: false, name: 'Washer' }],
    },
  ];
}

const config: LuxFrameConfig = {
  type: 'custom:luxframe-card',
  card_theme: (params.get('card_theme') as LuxFrameConfig['card_theme']) ?? undefined,
  home_after: 0,
  theme: (params.get('theme') as LuxFrameConfig['theme']) ?? 'auto',
  // ?tiles=corner or ?tiles=state previews the other tile layouts.
  tile_style: (params.get('tiles') as LuxFrameConfig['tile_style']) ?? undefined,
  // ?media=cassette shows what's playing as a tape.
  media_style: (params.get('media') as LuxFrameConfig['media_style']) ?? undefined,
  navigation: (params.get('nav') as 'dots' | 'bar' | 'icons' | 'none' | null) ?? undefined,
  // ?wall puts a sample wallpaper behind the pages; the glass tints to match it.
  background: params.has('wall') ? "center / cover no-repeat url('./wallpaper.svg')" : undefined,
  // ?tint=artwork tints the glass from what's playing; ?tint=%23a77d58 a color.
  tint: params.get('tint') ?? undefined,
  // ?pin: asks for 2468 before editing, and before a few devices.
  pin: params.has('pin') ? '2468' : undefined,
  pin_entities: params.has('pin') ? ['light.reading', 'light.porch', 'cover.garage', 'lock.front_door'] : undefined,
  // ?doorbell: someone's at the door three seconds after it loads, and again on `ring()`.
  alerts: params.has('doorbell')
    ? [{ entity: 'event.front_door_motion', message: 'Someone’s at the door', camera: 'camera.front_door' }]
    : undefined,
  quick_panel: {
    pinned: ['light.porch', 'lock.front_door', 'scene.movie'],
    dock: [
      'media',
      'media_player.patio',
      'climate.living_room',
      { name: 'Brew', icon: 'mdi:coffee', card: { type: 'button', name: 'Start Brew', glow: true } },
      { name: 'Front door', tile: { type: 'camera', entity: 'camera.front_door' } },
      {
        name: 'Garage',
        entity: 'cover.garage',
        open: true,
        visibility: [{ condition: 'state', entity: 'cover.garage', state: 'open' }],
      },
    ],
  },
  pages: [
    ...roomPages(),
    ...picturesPage(),
    {
      type: 'grid',
      title: 'At a glance',
      badges: [{ count: 'lights' }, { count: 'fans' }, { count: 'unlocked' }, { count: 'open' }, { count: 'playing' }],
      tiles: [
        { type: 'calendar' },
        { type: 'now-playing' },
        { type: 'switch', entity: 'light.floor_lamp' },
        { type: 'sun' },
        { type: 'room', area: 'living_room' },
        { type: 'todo', entity: 'todo.shopping' },
        { type: 'camera', entity: 'camera.front_door', live: params.has('live') || undefined },
        { type: 'calendar', view: 'month' },
        { type: 'room', area: 'bedroom' },
        { type: 'photo', folder: 'photos', interval: 8 },
      ],
    },
    {
      type: 'grid',
      title: 'Widgets',
      tiles: [
        { type: 'button', entity: 'script.all_lights_off', confirm: true },
        { type: 'sensor', entity: 'sensor.living_temperature' },
        { type: 'alarm', entity: 'alarm_control_panel.home' },
        { type: 'timer', entity: 'timer.kitchen' },
        { type: 'energy' },
        { type: 'people', size: 'w' },
        { type: 'vacuum', entity: 'vacuum.robbie' },
        { type: 'sensor', entity: 'sensor.living_humidity' },
        { type: 'select', entity: 'input_select.house_mode' },
        { type: 'number', entity: 'input_number.humidity_target' },
        { type: 'button', action: 'light.turn_off', data: { entity_id: 'all' }, name: 'Lights out', icon: 'mdi:lightbulb-off' },
        { type: 'weather' },
      ],
    },
    {
      type: 'grid',
      title: 'Cards',
      badge_align: 'left',
      badges: [
        { entity: 'event.front_door_motion', name: 'Front Door', show_name: true },
        { entity: 'sensor.living_temperature', show_name: false, show_icon: false },
        { entity: 'sensor.living_humidity', show_state: false },
        { entity: 'event.front_door_motion', name: 'Front Door' },
        { entity: 'sensor.bedroom_temperature', name: 'Bedroom', show_name: true },
        { entity: 'light.kitchen', name: 'Kitchen', show_name: true },
        { entity: 'light.island', name: 'Island', show_name: true },
        { entity: 'fan.ceiling', name: 'Ceiling fan', show_name: true },
      ],
      tiles: [
        { type: 'card', card: { type: 'thermostat', entity: 'climate.living_room' } },
        { type: 'card', size: 'w', card: { type: 'custom:late-card', text: 'Loaded late' } },
        { type: 'card', size: 'w', glass: false, card: { type: 'markdown', content: 'Its own background' } },
        { type: 'card', card: {} },
        {
          type: 'card',
          size: 'w',
          glass: false,
          card: { type: 'button', name: 'Start Brew', glow: true },
        },
        { type: 'card', size: '2x2', fit: 'cover', card: { type: 'picture-elements', image: 'laundry' } },
      ],
    },
    {
      type: 'grid',
      tiles: [
        { type: 'thermostat', entity: 'climate.living_room' },
        { type: 'analog-clock' },
        'light.bedside',
        { type: 'weather' },
        'lock.front_door',
        'scene.arrive_home',
        'fan.bedroom',
        'cover.shades',
        'light.porch',
      ],
    },
    {
      type: 'grid',
      title: 'Everywhere',
      tiles: [
        { type: 'clock', size: 'w' },
        { type: 'weather', size: 'w' },
        'light.living_room',
        'light.floor_lamp',
        'light.reading',
        'fan.ceiling',
        'cover.blinds',
        'cover.garage',
        'light.island',
        'switch.coffee',
      ],
    },
    { type: 'clock', weather: 'weather.home' },
    {
      type: 'room',
      title: 'Living room',
      sensors: ['sensor.living_temperature', 'sensor.living_humidity'],
      entities: [
        'light.living_room',
        'light.floor_lamp',
        'light.reading',
        'fan.ceiling',
        'cover.blinds',
        'lock.front_door',
      ],
    },
    {
      type: 'room',
      title: 'Kitchen',
      entities: ['light.kitchen', 'light.island', 'switch.coffee', 'cover.garage'],
    },
    { type: 'weather' },
    { type: 'calendar' },
    { type: 'cameras', live: params.has('live') || undefined },
    { type: 'photos', folder: 'photos', interval: 8 },
    { type: 'night', weather: 'weather.home' },
    {
      type: 'scenes',
      scenes: ['scene.morning', 'scene.dinner', 'scene.movie', 'scene.goodnight', 'script.leave_home'],
    },
  ],
};

// ?pictures: the living room page's banner follows the house too, the
// kitchen has a wallpaper of CSS, and a speaker with no artwork shows Ruud's
// picture for that.
if (params.has('pictures')) {
  const living = config.pages.find((p) => p.type === 'room' && p.title === 'Living room');
  if (living) Object.assign(living, LIVING_ROOM_PICTURES);
  const kitchen = config.pages.find((p) => p.type === 'room' && p.title === 'Kitchen');
  if (kitchen) kitchen.background = 'linear-gradient(160deg, #24485a, #101b24 70%)';
  config.media_image = './ruud/media-player-bg.jpg';
}

// A stand-in for Home Assistant's card factory. Real cards read the same
// --ha-card-* variables, so the glass treatment shows here too.
class DevCard extends HTMLElement {
  config: Record<string, any> = {};
  layout?: string;
  private _hass?: any;
  set hass(hass: any) {
    this._hass = hass;
    this._render();
  }
  connectedCallback() {
    this._render();
  }
  setConfig(config: Record<string, any>) {
    this.config = config;
    this._render();
  }
  private _render() {
    if (!this.isConnected) return;
    if (this.config.type === 'button') {
      // Like Home Assistant's: the icon is 40% of the card's width, but no
      // more than 80% of its height, which only holds when its height is set.
      const root = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
      const glow = this.config.glow ? 'box-shadow:0 0 18px 4px rgb(140 195 75 / 70%);' : '';
      root.innerHTML = `<style>
        ha-card { display:flex; flex-direction:column; align-items:center; justify-content:center; padding:4% 0;
          height:100%; box-sizing:border-box; overflow:hidden; border-radius:var(--ha-card-border-radius, 12px);
          background:var(--ha-card-background, #26232f); color:var(--primary-text-color, #eee); ${glow} }
        .icon { width:40%; height:auto; max-height:80%; aspect-ratio:1; border-radius:20%; background:#8bc34a; }
        span { margin-top:8px; font:16px system-ui; }
      </style><ha-card><div class="icon"></div><span>${this.config.name ?? ''}</span></ha-card>`;
      return;
    }
    if (this.config.type === 'picture-elements') {
      // Like Home Assistant's: as tall as its picture, badges placed in %.
      // An aspect_ratio ("104%" of the width) crops the picture to that shape.
      const ratio = parseFloat(String(this.config.aspect_ratio ?? ''));
      const shape = ratio > 0 ? `100 / ${ratio}` : '7 / 6';
      const badge = (left: number, text: string) =>
        `<div class="badge" style="position:absolute;left:${left}%;top:58%;width:38%;padding:10px 0;
          border-radius:14px;background:rgb(255 255 255 / 35%);color:#222;text-align:center;font:600 16px system-ui">${text}</div>`;
      this.innerHTML = `<div class="ha-card" style="position:relative;aspect-ratio:${shape};overflow:hidden;
        border-radius:var(--ha-card-border-radius, 12px);background:linear-gradient(160deg,#e9d7c3 0 55%,#7b2d2d 55%)">
        ${badge(6, 'Washer · Off')}${badge(56, 'Dryer · Done')}</div>`;
      return;
    }
    const s = this.config.entity ? this._hass?.states[this.config.entity] : undefined;
    const body = s
      ? `<b style="font-size:48px;font-weight:300">${s.attributes.temperature}°</b><div style="color:var(--secondary-text-color)">${s.attributes.friendly_name} · ${s.state}</div>`
      : `<div>${this.config.content ?? this.config.text ?? ''}</div>`;
    this.innerHTML = `<div class="ha-card" style="box-sizing:border-box;height:100%;padding:16px;
      background:var(--ha-card-background, #fff);color:var(--primary-text-color, #111);
      border-radius:var(--ha-card-border-radius, 12px);box-shadow:var(--ha-card-box-shadow, 0 2px 6px #0003)">
      <div style="color:var(--secondary-text-color, #666);font-size:13px">${this.config.type}</div>${body}</div>`;
  }
}
customElements.define('dev-card', DevCard);
window.loadCardHelpers = async () => ({
  createCardElement(config: Record<string, unknown>) {
    const type = String(config.type);
    if (type === 'picture-entity' && params.has('live')) loadDevPlayer();
    const element = document.createElement('dev-card') as DevCard;
    if (type.startsWith('custom:') && !customElements.get(type.slice(7))) {
      element.config = { type: 'Loading…' };
      // Like Home Assistant: ask to be rebuilt once the card's code arrives.
      customElements.whenDefined(type.slice(7)).then(() =>
        element.dispatchEvent(new Event('ll-rebuild', { bubbles: true, composed: true })),
      );
    } else {
      element.config = config;
    }
    return element as any;
  },
});
setTimeout(() => customElements.define('late-card', class extends HTMLElement {}), 1500);

// A custom card with a visual editor, as HACS cards have: a layout to pick.
class DemoCardEditor extends HTMLElement {
  hass?: unknown;
  private _config: Record<string, any> = {};
  setConfig(config: Record<string, any>) {
    if (config.layout && !['vertical', 'horizontal'].includes(config.layout)) {
      throw new Error(`layout "${config.layout}" isn't in the editor`);
    }
    this._config = config;
    this.innerHTML = `<label style="display:flex;gap:10px;align-items:center;color:var(--primary-text-color)">Layout
      <select>${['vertical', 'horizontal']
        .map((l) => `<option ${(config.layout ?? 'vertical') === l ? 'selected' : ''}>${l}</option>`)
        .join('')}</select></label>`;
    this.querySelector('select')!.addEventListener('change', (e) => {
      const layout = (e.target as HTMLSelectElement).value;
      this.dispatchEvent(
        new CustomEvent('config-changed', { detail: { config: { ...this._config, layout } }, bubbles: true, composed: true }),
      );
    });
  }
}
customElements.define('demo-layout-card-editor', DemoCardEditor);
customElements.define(
  'demo-layout-card',
  class extends HTMLElement {
    static getConfigElement() {
      return document.createElement('demo-layout-card-editor');
    }
  },
);

if (params.has('xbloom')) {
  config.pages = [{ type: 'xbloom', beans_loaded: 'input_boolean.xbloom_beans_loaded' }, ...(config.pages ?? [])];
}
// ?santa puts Santa's page first, with a page of his tiles after it; ?santa=preview
// flies the whole route in 25 minutes, and ?santa=world or village shows that.
if (params.has('santa')) {
  const how = params.get('santa');
  const santa = {
    preview: how === 'preview' || undefined,
    view: how === 'world' || how === 'village' ? how : undefined,
  } as const;
  config.pages = [
    { type: 'santa', ...santa },
    {
      type: 'grid',
      title: 'Santa',
      tiles: [
        { type: 'santa', ...santa },
        { type: 'santa', size: 's', ...santa },
        { type: 'santa', size: 's', view: 'village' },
        { type: 'santa', size: 'w', ...santa, view: 'world' },
        'light.living_room',
        { type: 'clock' },
        { type: 'weather', size: 'w' },
      ],
    },
    ...(config.pages ?? []),
  ];
}
const card = document.createElement('luxframe-card') as LuxFrameCard;
card.setConfig(config);
const hass = createMockHass((next) => (card.hass = next));

// Another dashboard, as Add tile → From your dashboards finds it.
const OTHER_DASHBOARD = {
  views: [
    {
      title: 'Default',
      type: 'sections',
      sections: [
        {
          type: 'grid',
          cards: [
            { type: 'heading', heading: 'Weather' },
            {
              type: 'custom:clock-weather-card',
              entity: 'weather.home',
              sections: { forecast_list: { count: 7 } },
              grid_options: { rows: 7 },
            },
            { type: 'thermostat', entity: 'climate.living_room', grid_options: { columns: 12, rows: 6 } },
            { type: 'tile', entity: 'light.living_room' },
          ],
        },
      ],
    },
    {
      path: 'laundry',
      cards: [
        { type: 'vertical-stack', cards: [{ type: 'tile', entity: 'light.reading' }, { type: 'markdown', title: 'Notes' }] },
        { type: 'tile', entity: 'light.living_room' },
      ],
    },
  ],
};

// A stand-in for the dashboard LuxFrame lives in, so Done can save to it.
// ?guest signs in as a non-admin; ?yaml makes the dashboard refuse saves;
// ?stale doesn't hand LuxFrame its saved config back, like Home Assistant
// with its editor open.
let dashboard: { views: Array<{ type: string; cards: LuxFrameConfig[] }> } = {
  views: [{ type: 'panel', cards: [config] }],
};
hass.user = { name: 'Dev', is_admin: !params.has('guest') };
// ?live plays six cameras on their pages; ?live=mjpeg gives them only a motion
// JPEG stream, for a server that has one at /api/camera_proxy_stream.
if (params.has('live')) addCameras(hass, params.get('live') === 'mjpeg');
// Home Assistant's media upload, kept in memory: a media id for each picture, and its address.
const uploads = new Map<string, string>();
hass.fetchWithAuth = async (path: string, init?: RequestInit) => {
  if (path === '/api/media_source/local_source/upload' && init?.body instanceof FormData) {
    const folder = String(init.body.get('media_content_id'));
    const file = init.body.get('file') as File;
    const id = `${folder}/${file.name}`;
    console.log('upload', id, file.type, file.size);
    await new Promise((r) => setTimeout(r, 400));
    uploads.set(id, URL.createObjectURL(file));
    return new Response(JSON.stringify({ media_content_id: id }), { headers: { 'Content-Type': 'application/json' } });
  }
  return new Response('Not found', { status: 404 });
};
// As if the living room had a picture in its area settings.
if (params.has('pictures') && hass.areas?.living_room) hass.areas.living_room.picture = './ruud/livingroom-2.png';
hass.callWS = (async (message: Record<string, any>) => {
  console.log('callWS', message.type, message.url_path);
  await new Promise((r) => setTimeout(r, 300));
  if (message.type === 'lovelace/dashboards/list') {
    return [
      { url_path: 'dashboard-home', title: 'Home', mode: 'storage' },
      { url_path: 'dashboard-admin', title: 'Admin', mode: 'storage', require_admin: true },
      { url_path: 'dashboard-auto', title: 'Generated', mode: 'storage' },
    ];
  }
  if (message.type === 'lovelace/config' && message.url_path === 'dashboard-home') return OTHER_DASHBOARD;
  if (message.type === 'lovelace/config' && message.url_path === 'dashboard-admin') {
    return { views: [{ title: 'Secret', cards: [{ type: 'markdown', content: 'Admins only' }] }] };
  }
  if (message.type === 'lovelace/config' && message.url_path === 'dashboard-auto') {
    throw new Error('No config found.');
  }
  if (message.type === 'lovelace/config') return structuredClone(dashboard);
  if (message.type === 'lovelace/config/save') {
    if (params.has('yaml')) throw new Error('Not supported');
    dashboard = message.config;
    // Home Assistant reloads the dashboard and hands each card its new config.
    if (!params.has('stale')) setTimeout(() => card.setConfig(dashboard.views[0].cards[0]), 200);
    return null;
  }
  if (message.type === 'conversation/process') return converse(message.text, message.conversation_id);
  if (message.type === 'todo/item/list') return { items: todo };
  if (message.type === 'history/history_during_period') return mockHistory(message);
  if (message.type === 'recorder/statistics_during_period') return mockStatistics(message);
  if (message.type === 'media_source/browse_media') {
    const immich = mockImmich(String(message.media_content_id));
    if (immich) return immich;
    const id = String(message.media_content_id);
    // Pictures uploaded from the editor, in whichever folder they went to.
    const uploaded = [...uploads.keys()]
      .filter((u) => u.slice(0, u.lastIndexOf('/')) === id)
      .map((u) => ({ title: u.split('/').pop(), media_content_id: u, media_class: 'image', media_content_type: 'image/webp' }));
    if (id.endsWith('/luxframe')) return { title: 'luxframe', children: uploaded };
    // The media folder: the photos, and Rudy Mens' pictures with ?pictures.
    if (id === 'media-source://media_source/local') {
      return {
        title: 'My media',
        children: [
          { title: 'photos', media_content_id: `${id}/photos`, media_class: 'directory', can_expand: true },
          ...(params.has('pictures')
            ? [{ title: 'ruud', media_content_id: `${id}/ruud`, media_class: 'directory', can_expand: true }]
            : []),
          ...([...uploads.keys()].some((u) => u.startsWith(`${id}/luxframe/`))
            ? [{ title: 'luxframe', media_content_id: `${id}/luxframe`, media_class: 'directory', can_expand: true }]
            : []),
          ...uploaded,
        ],
      };
    }
    if (id.endsWith('/ruud')) {
      const files = ['lights-on.jpg', 'lights-off.jpg', 'livingroom-2.png', 'bedroom_lights_on.png', 'curtains-open.png', 'tv-on.png'];
      return {
        title: 'ruud',
        children: [
          ...files.map((f) => ({ title: f, media_content_id: `${id}/${f}`, media_class: 'image', media_content_type: 'image/png' })),
          ...uploaded,
        ],
      };
    }
    if (!id.endsWith('/photos')) return { children: [] };
    return {
      children: [1, 2, 3].map((n) => ({
        media_content_id: `media-source://media_source/local/photos/${n}.svg`,
        media_class: 'image',
        media_content_type: 'image/svg+xml',
      })),
    };
  }
  if (message.type === 'media_source/resolve_media') {
    const id = String(message.media_content_id);
    if (uploads.has(id)) return { url: uploads.get(id) };
    if (id.startsWith('media-source://immich/')) return { url: `./photos/${id.split('|')[4]}` };
    if (id.includes('/local/ruud/')) return { url: `./ruud/${id.split('/').pop()}` };
    return { url: `./photos/${String(message.media_content_id).split('/').pop()}` };
  }
  const music = mockMusicWS(message, hass);
  if (music !== undefined) return music;
  throw new Error(`Unknown command ${message.type}`);
}) as typeof hass.callWS;
// Home Assistant's Immich integration, as a media source: one server, two albums and favorites.
function mockImmich(id: string): { children: Array<Record<string, string>> } | undefined {
  const server = 'media-source://immich/demo';
  const albums: Record<string, number[]> = { holidays: [1, 2], garden: [3], favorites: [2, 3] };
  const photos = (album: string) =>
    albums[album].map((n) => ({
      title: `${n}.svg`,
      media_content_id: `${server}|albums|${album}|asset${n}|${n}.svg|image/svg+xml`,
      media_class: 'image',
      media_content_type: 'image/svg+xml',
    }));
  if (id === 'media-source://immich') return { children: [{ title: 'Immich', media_content_id: server }] };
  if (id === `${server}|albums`) {
    return {
      children: [
        { title: 'Holidays', media_content_id: `${server}|albums|holidays` },
        { title: 'Garden', media_content_id: `${server}|albums|garden` },
      ],
    };
  }
  if (id === `${server}|favorites|favorites`) return { children: photos('favorites') };
  const album = id.startsWith(`${server}|albums|`) ? id.split('|')[2] : undefined;
  return album && albums[album] ? { children: photos(album) } : undefined;
}

// To-do items, calendar events and forecasts, made up around today.
const todo: Array<{ uid: string; summary: string; status: string; due?: string; description?: string }> = [
  { uid: '1', summary: 'Oat milk', status: 'needs_action' },
  { uid: '2', summary: 'Lemons', status: 'needs_action', due: new Date().toLocaleDateString('en-CA') },
  { uid: '3', summary: 'Coffee beans', status: 'needs_action', description: 'The dark roast from the market' },
  { uid: '4', summary: 'Bread', status: 'completed' },
];

// The recorder: a gentle daily swing for numbers, a change every hour or two for the rest.
function mockHistory(message: Record<string, any>) {
  const start = Date.parse(message.start_time);
  const out: Record<string, Array<{ s: string; lu: number }>> = {};
  for (const id of message.entity_ids as string[]) {
    const s = hass.states[id];
    if (!s) continue;
    const base = Number(s.state);
    const rows: Array<{ s: string; lu: number }> = [];
    if (Number.isFinite(base)) {
      const swing = id.includes('power') ? Math.max(300, Math.abs(base) * 0.6) : Math.max(1.5, Math.abs(base) * 0.08);
      for (let t = start; t < Date.now(); t += 10 * 60_000) {
        const phase = ((t / 3600_000) % 24) / 24;
        const v = base + swing * Math.sin(phase * Math.PI * 2 + id.length) + (Math.sin(t / 900_000) * swing) / 6;
        rows.push({ s: v.toFixed(1), lu: t / 1000 });
      }
    } else {
      const states = id.startsWith('binary_sensor') ? ['off', 'on'] : [s.state, 'unknown'];
      let n = 0;
      for (let t = start; t < Date.now(); t += (45 + ((n * 37) % 90)) * 60_000) rows.push({ s: states[n++ % 2], lu: t / 1000 });
    }
    out[id] = rows;
  }
  return out;
}

function mockStatistics(message: Record<string, any>) {
  const history = mockHistory({ start_time: message.start_time, entity_ids: message.statistic_ids });
  return Object.fromEntries(
    Object.entries(history).map(([id, rows]) => [
      id,
      rows.filter((_, i) => i % 6 === 0).map((r) => ({ start: r.lu * 1000, mean: Number(r.s) })),
    ]),
  );
}
const originalCall = hass.callService.bind(hass);
hass.callService = async (domain, service, data) => {
  if (domain === 'todo' && service === 'update_item') {
    const item = todo.find((t) => t.uid === data?.item);
    if (item) item.status = String(data?.status);
  }
  if (domain === 'todo' && service === 'add_item') {
    todo.push({ uid: String(Date.now()), summary: String(data?.item), status: 'needs_action' });
  }
  if (domain === 'todo' && service === 'remove_completed_items') {
    todo.splice(0, todo.length, ...todo.filter((t) => t.status !== 'completed'));
  }
  return originalCall(domain, service, data);
};

const at = (days: number, hour: number, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};
const day = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const EVENTS: Record<string, Array<Record<string, unknown>>> = {
  'calendar.family': [
    { summary: 'Swimming lessons', start: { dateTime: at(0, 17, 30) }, end: { dateTime: at(0, 18, 30) }, location: 'Leisure centre' },
    { summary: "Grandma's birthday", start: { date: day(2) }, end: { date: day(3) } },
    { summary: 'Bins out', start: { dateTime: at(3, 19) }, end: { dateTime: at(3, 19, 15) } },
    { summary: 'Dinner with the Okafors', start: { dateTime: at(5, 19, 30) }, end: { dateTime: at(5, 22) } },
  ],
  'calendar.work': [
    { summary: 'Design review', start: { dateTime: at(1, 10) }, end: { dateTime: at(1, 11) } },
    { summary: 'Team offsite', start: { date: day(8) }, end: { date: day(10) } },
  ],
};
// A week like a family's: some days with nothing on them, and one with too much.
EVENTS['calendar.holidays'] = [{ summary: "New Year's Day", start: { date: day(0) }, end: { date: day(1) } }];
EVENTS['calendar.birthdays'] = [{ summary: 'Robin’s birthday', start: { date: day(6) }, end: { date: day(7) } }];
EVENTS['calendar.chores'] = [
  { summary: 'Coffee with Sam', start: { dateTime: at(0, 23, 30) }, end: { dateTime: at(0, 23, 50) }, location: 'The corner café' },
  { summary: 'Museum trip', start: { dateTime: at(1, 9) }, end: { dateTime: at(1, 12) } },
  { summary: 'Wax the skis', start: { dateTime: at(5, 20, 30) }, end: { dateTime: at(5, 21) } },
  { summary: 'Water the ferns', start: { dateTime: at(6, 19) }, end: { dateTime: at(6, 19, 10) } },
  { summary: 'Return the library books', start: { dateTime: at(6, 19, 30) }, end: { dateTime: at(6, 20) } },
];
hass.callApi = (async (_method: string, path: string) => {
  const match = /^calendars\/([^?]+)\?start=([^&]+)&end=(.+)$/.exec(path);
  if (!match) throw new Error(`Unknown API ${path}`);
  const [start, end] = [new Date(decodeURIComponent(match[2])), new Date(decodeURIComponent(match[3]))];
  const date = (v: any) => new Date(v.dateTime ?? `${v.date}T00:00:00`);
  return (EVENTS[match[1]] ?? []).filter((e: any) => date(e.end) > start && date(e.start) < end);
}) as typeof hass.callApi;

// Hours that start as the weather is, dry up, and turn to rain in the evening; and a mixed week.
const LATER = ['cloudy', 'partlycloudy', 'partlycloudy', 'sunny', 'cloudy', 'rainy', 'rainy', 'pouring', 'rainy', 'cloudy'];
const WEEK = ['sunny', 'partlycloudy', 'cloudy', 'rainy', 'partlycloudy', 'sunny', 'pouring'];
const CHANCE: Record<string, number> = { cloudy: 20, partlycloudy: 5, sunny: 0, rainy: 70, pouring: 95, snowy: 80, 'lightning-rainy': 85, 'snowy-rainy': 75, hail: 60 };
hass.connection = {
  async subscribeMessage<T>(callback: (message: T) => void, message: Record<string, unknown>) {
    const hourly = message.forecast_type === 'hourly';
    const current = hass.states[String(message.entity_id)];
    const warm = Number(current?.attributes.temperature ?? 16);
    const forecast = Array.from({ length: hourly ? 48 : 7 }, (_, i) => {
      const t = new Date();
      if (hourly) t.setHours(t.getHours() + i, 0, 0, 0);
      else t.setDate(t.getDate() + i);
      const condition = hourly ? (i < 4 ? current.state : LATER[(i - 4) % LATER.length]) : WEEK[i % WEEK.length];
      const wet = CHANCE[condition] ?? 10;
      return {
        datetime: t.toISOString(),
        condition,
        temperature: hourly ? warm + 4 * (Math.cos(((t.getHours() - 15) * Math.PI) / 12) - Math.cos(((new Date().getHours() - 15) * Math.PI) / 12)) : warm + ((i * 3) % 7) - 2,
        templow: hourly ? undefined : warm - 8 + ((i * 2) % 5),
        precipitation_probability: wet,
        precipitation: wet > 90 ? 6 : wet > 50 ? 1.4 : 0,
        wind_speed: 10 + ((i * 5) % 17),
        humidity: 55 + Math.round(wet * 0.4),
      };
    });
    setTimeout(() => callback({ forecast } as T), 100);
    return () => undefined;
  },
};

// Home, for how far away Santa is.
hass.states['zone.home'] = {
  entity_id: 'zone.home',
  state: '0',
  attributes: { friendly_name: 'Home', latitude: 51.5, longitude: -0.12 },
};

// ?xbloom adds a pretend xBloom Studio and its page, first.
if (params.has('xbloom')) {
  addXBloomStudio(hass, (next) => (card.hass = next));
}
// The rooms with everything going: the television, music, the robot, and a guest in bed.
if (params.has('card_theme') && params.get('rooms') !== 'quiet') {
  const going: Record<string, [state: string, attributes?: Record<string, unknown>]> = {
    'media_player.living_room_tv': ['on'],
    'fan.ceiling': ['on', { percentage: 50 }],
    'vacuum.robbie': ['cleaning'],
    'media_player.living_room': ['playing'],
    'climate.study': ['heat', { hvac_action: 'heating' }],
    'climate.living_room': ['heat', { hvac_action: 'idle' }],
    'light.study': ['on'],
    'light.kitchen': ['on'],
    'binary_sensor.guest_bed': ['on'],
  };
  for (const [id, [state, attributes]] of Object.entries(going)) {
    hass.states[id] = { ...hass.states[id], state, attributes: { ...hass.states[id].attributes, ...attributes } };
  }
}
// Or with everything off.
if (params.get('rooms') === 'quiet') {
  for (const [id, state] of Object.entries(hass.states)) {
    if (/^(light|fan|switch)\./.test(id)) hass.states[id] = { ...state, state: 'off' };
    if (id.startsWith('media_player.')) hass.states[id] = { ...state, state: id.endsWith('_tv') ? 'off' : 'idle' };
  }
}
// ?slow holds Home Assistant's states back a few seconds, to see tiles load.
if (params.has('doorbell')) {
  const ring = () => {
    const at = new Date().toISOString();
    const id = 'event.front_door_motion';
    const now = card.hass!;
    const rung = { ...now.states[id], state: at, last_changed: at, last_updated: at };
    card.hass = { ...now, states: { ...now.states, [id]: rung } };
  };
  Object.assign(window, { ring });
  setTimeout(ring, 3000);
}
if (params.has('slow')) {
  card.hass = { ...hass, states: {} };
  setTimeout(() => (card.hass = hass), 4000);
} else {
  card.hass = hass;
}
document.body.append(card);

// Just enough of Assist to try the sheet: "turn on/off <name>" works on
// lights and switches; anything else gets HA's "didn't understand" answer.
async function converse(text: string, conversationId?: string) {
  const match = /turn (on|off) (?:the )?(.+)/i.exec(text);
  const target = match
    ? Object.values(hass.states).find(
        (s) =>
          /^(light|switch)\./.test(s.entity_id) &&
          String(s.attributes.friendly_name ?? '').toLowerCase().includes(match[2].replace(/ lights?$/i, '').toLowerCase()),
      )
    : undefined;
  const reply = (speech: string, type = 'action_done') => ({
    conversation_id: conversationId ?? 'dev-conversation',
    response: { response_type: type, speech: { plain: { speech } } },
  });
  if (!match || !target) return reply("Sorry, I couldn't understand that", 'error');
  await hass.callService('homeassistant', match[1] === 'on' ? 'turn_on' : 'turn_off', { entity_id: target.entity_id });
  return reply(`Turned ${match[1]} the ${target.attributes.friendly_name}`);
}

document.addEventListener('hass-more-info', (e) => {
  console.log('more-info', (e as CustomEvent).detail.entityId);
});
