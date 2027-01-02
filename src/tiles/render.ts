import { html } from 'lit';
import { html as staticHtml, literal, type StaticValue } from 'lit/static-html.js';
import { isLoading } from '../skeleton';
import { gestures } from './gestures';
import type { EntityRef, EntityTileConfig, GridTileConfig, GridTileType, HomeAssistant, SwitchTileConfig, TileSize } from '../types';

/** Tile kinds that are a plain element taking hass, config and size. */
const TILE_TAGS: Partial<Record<GridTileType, StaticValue>> = {
  thermostat: literal`luxframe-thermostat-tile`,
  weather: literal`luxframe-weather-tile`,
  calendar: literal`luxframe-calendar-tile`,
  'now-playing': literal`luxframe-now-playing-tile`,
  camera: literal`luxframe-camera-tile`,
  photo: literal`luxframe-photo-tile`,
  sun: literal`luxframe-sun-tile`,
  todo: literal`luxframe-todo-tile`,
  room: literal`luxframe-room-tile`,
  laundry: literal`luxframe-laundry-tile`,
  lights: literal`luxframe-lights-tile`,
  'live-weather': literal`luxframe-live-weather-tile`,
  lock: literal`luxframe-lock-tile`,
  card: literal`luxframe-card-tile`,
  button: literal`luxframe-button-tile`,
  sensor: literal`luxframe-sensor-tile`,
  alarm: literal`luxframe-alarm-tile`,
  timer: literal`luxframe-timer-tile`,
  people: literal`luxframe-people-tile`,
  vacuum: literal`luxframe-vacuum-tile`,
  number: literal`luxframe-number-tile`,
  select: literal`luxframe-select-tile`,
  energy: literal`luxframe-energy-tile`,
  santa: literal`luxframe-santa-tile`,
};

/** An entity tile's entity, name, icons, drawing, pictures, scene tracking and gestures, for the tile that draws it. */
function entityRef(tile: EntityTileConfig | SwitchTileConfig): EntityRef {
  const { entity, name, show_name, icon, icon_off, drawing, image, image_off, images, image_fit, hold_action, double_tap_action } = tile;
  const { active, scene_off } = tile as EntityTileConfig;
  return { entity, name, show_name, icon, icon_off, drawing, image, image_off, images, image_fit, active, scene_off, hold_action, double_tap_action };
}

/** Any LuxFrame tile, drawn as `size`; on a grid page or in the quick panel. */
export function renderTile(hass: HomeAssistant | undefined, tile: GridTileConfig, size: TileSize) {
  const type = tile.type ?? 'entity';
  // Until Home Assistant's states arrive, a tile shows its shape; a clock needs none.
  if (isLoading(hass) && type !== 'clock' && type !== 'analog-clock') {
    return html`<luxframe-skeleton></luxframe-skeleton>`;
  }
  // A Home Assistant card has a hold and a double tap of its own.
  const own = gestures(type === 'card' ? undefined : tile, hass, { entity: 'entity' in tile ? tile.entity : undefined });
  const tag = TILE_TAGS[type];
  if (tag) return staticHtml`<${tag} ${own} .hass=${hass} .config=${tile} size=${size}></${tag}>`;
  switch (tile.type ?? 'entity') {
    case 'clock':
      return html`<luxframe-clock-tile ${own} .hass=${hass} size=${size}></luxframe-clock-tile>`;
    case 'analog-clock':
      return html`<luxframe-analog-clock-tile ${own} .hass=${hass} size=${size}></luxframe-analog-clock-tile>`;
    case 'switch':
      return html`<luxframe-tile toggles .hass=${hass} .entity=${entityRef(tile as SwitchTileConfig)} size=${size}></luxframe-tile>`;
    default:
      return html`<luxframe-tile .hass=${hass} .entity=${entityRef(tile as EntityTileConfig)} size=${size}></luxframe-tile>`;
  }
}
