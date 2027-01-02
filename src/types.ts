import type { DrawingName } from './story/drawings';

// The slice of Home Assistant's frontend `hass` object LuxFrame relies on.
// HA passes the full object; keeping this narrow makes the mock in dev/ easy.

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed?: string;
  last_updated?: string;
}

/** Registry entries HA's frontend keeps on `hass` (2023.6 and later). */
export interface HassEntityRegistryEntry {
  entity_id: string;
  area_id?: string | null;
  device_id?: string | null;
  labels?: string[];
  hidden?: boolean;
  entity_category?: string | null;
  /** The integration that made it, e.g. `music_assistant`. */
  platform?: string;
  /** What the integration calls this kind of entity, e.g. `favorite_now_playing`. */
  translation_key?: string;
}

export interface HassDevice {
  id: string;
  area_id?: string | null;
  labels?: string[];
}

export interface HassArea {
  area_id: string;
  name: string;
  floor_id?: string | null;
  labels?: string[];
  /** The icon given it in Home Assistant's area settings. */
  icon?: string | null;
  /** The picture given it in Home Assistant's area settings. */
  picture?: string | null;
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  /** False while the connection to Home Assistant is down. */
  connected?: boolean;
  entities?: Record<string, HassEntityRegistryEntry>;
  devices?: Record<string, HassDevice>;
  areas?: Record<string, HassArea>;
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
  ): Promise<unknown>;
  locale?: { language: string; time_format?: '12' | '24' | 'language' | 'system' };
  themes?: { darkMode?: boolean };
  config?: { unit_system?: { temperature?: string; length?: string }; latitude?: number };
  formatEntityState?(stateObj: HassEntity, state?: string): string;
  formatEntityAttributeValue?(stateObj: HassEntity, attribute: string, value?: unknown): string;
  /** Sends a websocket command; used to read and save the dashboard. */
  callWS?<T>(message: Record<string, unknown>): Promise<T>;
  user?: { id?: string; name?: string; is_admin: boolean };
  language?: string;
  /** REST calls against Home Assistant's API, e.g. calendar events. */
  callApi?<T>(method: 'GET' | 'POST', path: string, data?: Record<string, unknown>): Promise<T>;
  /** A request to Home Assistant, signed in: for uploads, which callApi can't send. */
  fetchWithAuth?(path: string, init?: RequestInit): Promise<Response>;
  /** The websocket, for subscriptions such as weather forecasts. */
  connection?: {
    subscribeMessage<T>(callback: (message: T) => void, message: Record<string, unknown>): Promise<() => void>;
  };
}

/**
 * Something a hold or a double tap does, in Home Assistant's own format, so
 * one copied from a dashboard card works. LuxFrame adds `page`.
 */
export interface TileAction {
  action:
    | 'more-info'
    | 'toggle'
    | 'perform-action'
    /** What Home Assistant called `perform-action` before 2024.8. */
    | 'call-service'
    | 'page'
    | 'navigate'
    | 'url'
    | 'assist'
    | 'fire-dom-event'
    | 'none';
  /** With `more-info`, whose details open; default the tile's own entity. */
  entity?: string;
  /** With `perform-action`, what's called, such as `light.turn_on`; `service` in older configs. */
  perform_action?: string;
  service?: string;
  target?: Record<string, unknown>;
  data?: Record<string, unknown>;
  service_data?: Record<string, unknown>;
  /** With `page`: a page of this frame, by its title, its name in the page bar, its kind, or its number. */
  page?: string | number;
  /** With `navigate`: a path in Home Assistant, such as `/lovelace/cameras`. */
  navigation_path?: string;
  navigation_replace?: boolean;
  /** With `url`: an address. */
  url_path?: string;
  /** Asks first: `true`, or an object with the `text` to ask with. */
  confirmation?: boolean | { text?: string };
}

/** What a tile does when it's held or tapped twice, in place of what it does on its own. */
export interface TileActions {
  /** Default: a hold starts editing on a grid page, and opens the controls on a room or scenes page. */
  hold_action?: TileAction;
  /** Default: two taps are two taps. With one, a single tap waits a moment to be sure it's alone. */
  double_tap_action?: TileAction;
}

export type EntityRef =
  | string
  | ({
      entity: string;
      name?: string;
      /** `false` leaves its name off its tile. */
      show_name?: boolean;
      /** An `mdi:` icon, or an icon file: /local/…, a web address or a picture in Home Assistant's media. */
      icon?: string;
      /** The icon while it's off, as `image_off` is the picture. */
      icon_off?: string;
    } & Drawable &
      TilePictures &
      SceneTracking &
      TileActions);

/**
 * A picture shown while its conditions are met. In a list, the first whose
 * conditions are met wins; one with no conditions always is.
 */
export interface PictureRule {
  image: string;
  /** Home Assistant's visibility conditions, as on tiles, and LuxFrame's `date`. */
  conditions?: Array<Record<string, unknown>>;
}

/**
 * A wallpaper shown while its conditions are met: a picture or any CSS
 * background, as `background` takes. In a list, the first met wins.
 */
export interface BackgroundRule {
  background: string;
  conditions?: Array<Record<string, unknown>>;
}

/**
 * A room's pictures: its own over its area's in Home Assistant, one for when
 * its lights are off, and pictures that follow the house.
 */
export interface RoomPictures {
  /** The room's picture, over the one in Home Assistant's area settings. */
  image?: string;
  /** The picture while all its lights are off. Without one, the picture dims then. */
  image_off?: string;
  /** Pictures with conditions, the first whose conditions are met winning over the rest. */
  images?: PictureRule[];
}

/**
 * A scene that stays on, as Home Assistant's scenes don't: `active` names
 * what says it's on (an input_boolean, say), which lights its button, and a
 * second tap runs `scene_off`. LuxFrame switches an input_boolean to match.
 */
export interface SceneTracking {
  /** An entity that's on while the scene is. */
  active?: string;
  /** A scene or script a tap runs while it's on, to undo it. */
  scene_off?: string;
}

/**
 * Pictures on an entity's tile: an address under /local/ (Home Assistant's
 * www folder), a picture in its media (`media-source://…`) or on the web.
 */
export interface TilePictures {
  /**
   * The tile's picture: in every state, or while it's on when `image_off` is
   * given. When it's the only one, it dims while the thing is off.
   */
  image?: string;
  /** The picture while it's off. */
  image_off?: string;
  /**
   * Pictures for particular states, such as `cleaning` or `open`, or a list
   * of pictures with conditions; either wins over `image` and `image_off`.
   */
  images?: Record<string, string> | PictureRule[];
  /**
   * `cover` (default): the picture fills the tile, the words over it.
   * `contain`: the whole picture shows in place of the icon, for a cut-out
   * such as a lamp on a clear background.
   */
  image_fit?: 'cover' | 'contain';
}

export interface ClockPageConfig {
  type: 'clock';
  weather?: string;
  greeting?: boolean;
}

export interface RoomPageConfig extends BadgeLook, RoomPictures {
  type: 'room';
  title: string;
  /** The area whose picture and lights the banner follows. Default: the one the title names. */
  area?: string;
  /** `false`: no picture across the top, even when the area has one. */
  banner?: boolean;
  entities: EntityRef[];
  /** Sensors beside the title, e.g. temperature: badges that open details. */
  sensors?: string[];
  badges?: Badge[];
}

/** The whole home at a glance: summaries of lights, climate, security and speakers, then rooms and scenes. */
export interface HomePageConfig extends BadgeLook {
  type: 'home';
  /** Default "Home"; empty for none. */
  title?: string;
  badges?: Badge[];
  /** Areas to show as rooms, by id or name, in this order. Default: all of them. */
  areas?: string[];
  /** Scenes to offer. Default: the first eight; an empty list for none. */
  scenes?: EntityRef[];
}

export interface ScenesPageConfig extends BadgeLook {
  type: 'scenes';
  title?: string;
  badges?: Badge[];
  scenes: EntityRef[];
}

/** s = 1×1, w = 2×1, m = 2×2, l = 4×2 grid cells (clamped to the grid's columns). */
export type TileSize = 's' | 'w' | 'm' | 'l';

/** Any columns × rows, such as "3x2". */
export type TileSpan = `${number}x${number}`;

/** Where a tile goes on a phone, when that differs from the tablet. */
export interface PhoneTileLayout {
  /** Its size on a phone; the tablet's when left out. */
  size?: TileSize | TileSpan;
  /** Its place on a phone, counting from 1; tiles without one keep theirs. */
  order?: number;
  /** Left off a phone altogether. */
  hidden?: boolean;
}

/** A `card` tile leaves its hold and double tap to the card, which has its own. */
interface GridTileBase extends TileActions {
  /** A preset, or any columns × rows such as "3x2". */
  size?: TileSize | TileSpan;
  /** Its own size, place or absence on a phone. */
  phone?: PhoneTileLayout;
  /** `false` leaves off its title: the name of what's on it, or what it says it is, such as "Laundry". Default true. */
  show_name?: boolean;
  /**
   * Home Assistant's visibility conditions: the tile shows only while they're
   * all met, and the tiles after it close up. A card tile also takes them
   * from its card, as a dashboard card carries them.
   */
  visibility?: Array<Record<string, unknown>>;
}

/** What Storybook draws for it, in place of what its name and room suggest. */
interface Drawable {
  drawing?: DrawingName;
}

export interface EntityTileConfig extends GridTileBase, TilePictures, SceneTracking, Drawable {
  type?: 'entity';
  entity: string;
  name?: string;
  icon?: string;
  icon_off?: string;
}

/** A light switch: a tap anywhere turns it on or off, a drag up or down dims it. */
export interface SwitchTileConfig extends GridTileBase, TilePictures, Drawable {
  type: 'switch';
  entity: string;
  name?: string;
  icon?: string;
  icon_off?: string;
}

export interface ThermostatTileConfig extends GridTileBase {
  type: 'thermostat';
  entity: string;
  name?: string;
}

export interface WeatherTileConfig extends GridTileBase {
  type: 'weather';
  /** Defaults to the first weather entity in Home Assistant. */
  entity?: string;
}

/** What's put up for a time of the year, over the weather. */
export type Season = 'christmas' | 'new-year' | 'halloween';

/**
 * The weather as it is, moving: its sky by the time of day, and the hours
 * ahead to drag through.
 */
export interface LiveWeatherTileConfig extends GridTileBase {
  type: 'live-weather';
  /** Defaults to the first weather entity in Home Assistant. */
  entity?: string;
  /** Where it is, such as "Garden". Default: nothing. */
  name?: string;
  /** Sensors of one's own, in place of what the weather entity says it is now. */
  temperature?: string;
  feels_like?: string;
  humidity?: string;
  wind?: string;
  /** `false` leaves out what's put up for a time of the year; or one of them, whatever the date, to see it. */
  seasonal?: boolean | Season;
}

export interface ClockTileConfig extends GridTileBase {
  type: 'clock' | 'analog-clock';
}

/** A calendar, and its color when it isn't to be one of LuxFrame's. */
export type CalendarRef = string | { entity: string; color?: string };

export interface CalendarTileConfig extends GridTileBase {
  type: 'calendar';
  /** Calendars to show; all of them when left out. */
  entities?: CalendarRef[];
  /** Coming events (default), this month with marked days, or the days ahead side by side. */
  view?: 'upcoming' | 'month' | 'week';
  /** For a week: how many days, from today. Default 7. */
  days?: number;
  /** For a week: a weather entity, to say each day's. */
  weather?: string;
  /** `false` leaves out the bar Storybook has along the bottom, with today's date and what's next, for more room over it. Default true. */
  footer?: boolean;
}

export interface NowPlayingTileConfig extends GridTileBase {
  type: 'now-playing';
  /** Defaults to whichever speaker is playing, Music Assistant's first. */
  entity?: string;
  /** The picture when there's no artwork, over the frame's `media_image`. */
  image?: string;
}

export interface CameraTileConfig extends GridTileBase {
  type: 'camera';
  entity: string;
  /** Plays while it's on screen, in place of a still every ten seconds. Four cameras at most play at once. */
  live?: boolean;
}

/** Where photos come from: a media folder, or an album from Home Assistant's Immich integration. */
export interface PhotoSource {
  /** A media source folder; default `media-source://media_source/local`. */
  folder?: string;
  /** An Immich album's name or id, from Home Assistant's Immich integration. Wins over `folder`. */
  album?: string;
}

export interface PhotoTileConfig extends GridTileBase, PhotoSource {
  type: 'photo';
  /** Seconds per photo. Default 30. */
  interval?: number;
}

export interface SunTileConfig extends GridTileBase {
  type: 'sun';
  /** Default `sun.sun`. */
  entity?: string;
}

export interface TodoTileConfig extends GridTileBase {
  type: 'todo';
  entity: string;
}

/** Any Home Assistant card, built by Home Assistant. */
export interface CardTileConfig extends GridTileBase {
  type: 'card';
  /** The card's config, as in a dashboard's YAML. */
  card: Record<string, unknown>;
  /** Default true: glass behind the card instead of its own background. */
  glass?: boolean;
  /**
   * How the card meets the tile. `stretch` (default): the card fills the tile
   * if it can grow, and shrinks to fit if it's taller. `scroll`: fills the
   * same way, but a taller card keeps its size and scrolls. `cover`: the whole card scales
   * evenly until it fills the tile, centered, with the overflow trimmed.
   * `contain`: the whole card shows, centered, shrunk if it's too tall.
   */
  fit?: 'stretch' | 'scroll' | 'cover' | 'contain';
}

/** What a room is, which decides its icon, how Storybook draws it, and whether it has a bed. */
export type RoomKind =
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'foyer'
  | 'deck'
  | 'kids'
  | 'study'
  | 'guest'
  | 'master'
  | 'washroom'
  | 'plain';

/** One of a tile's lights, and a name of its own for it there. */
export type GroupLightRef = string | { entity: string; name?: string };

/**
 * A few lights in one tile: each with its own switch, and one for all of them.
 */
export interface LightsTileConfig extends GridTileBase {
  type: 'lights';
  /** Default: the area's name, the group's, or "Lights". */
  name?: string;
  /** An area id or name, for every light in it. */
  area?: string;
  /** The lights, in order, in place of the area's. A light group on its own shows the lights in it. */
  lights?: GroupLightRef | GroupLightRef[];
}

/**
 * A washer and a dryer, side by side: what each is doing, and when a load is
 * done, until it's held to clear it. Each is found by its name when it's left
 * out; `false` leaves it out of the card.
 */
export interface LaundryTileConfig extends GridTileBase {
  type: 'laundry';
  name?: string;
  /** What says what it's doing: a sensor of its state or its power, or anything that's on while it runs. */
  washer?: string | false;
  /** A helper that's on while there's a finished load in it, which clearing it turns off; `false` for none. */
  washer_done?: string | false;
  /** A sensor of the time left, or of when it will be done; `false` for none. */
  washer_time?: string | false;
  /** What a tap opens, when that's not what says what it's doing. */
  washer_details?: string;
  dryer?: string | false;
  dryer_done?: string | false;
  dryer_time?: string | false;
  dryer_details?: string;
}

/**
 * A room: its lights and fan to switch, its temperature, and what's going on
 * in it. Each device is found in the area when it's left out; `false` leaves
 * it out of the card.
 */
export interface RoomTileConfig extends GridTileBase, RoomPictures {
  type: 'room';
  /** An area id or name. Without one, only the devices named here are in the room. */
  area?: string;
  /** Default: the area's name, else the room's. */
  name?: string;
  /** Default: the one the area's name says. */
  room?: RoomKind;
  /** What the light button switches. Default: every light in the area. */
  lights?: string[];
  fan?: string | false;
  temperature?: string | false;
  thermostat?: string | false;
  /** A media player that's a television. */
  tv?: string | false;
  /** A media player that isn't. */
  speaker?: string | false;
  vacuum?: string | false;
  blinds?: string | false;
  /** A sensor that's on while someone's there, or in bed. */
  occupancy?: string | false;
  /**
   * When someone's asleep in a kids', guest or master bedroom: at the `hours`
   * below (default), while the occupancy `sensor` is on, or `never`.
   */
  sleep?: 'hours' | 'sensor' | 'never';
  /** Default `"22:00"` to `"07:00"`. */
  sleep_from?: string;
  sleep_to?: string;
}

/** A button that runs something: a script, scene, button or automation, or any service. */
export interface ButtonTileConfig extends GridTileBase, Drawable {
  type: 'button';
  /** What it runs; with `action`, what the action acts on. */
  entity?: string;
  /** A service to call instead, such as `light.turn_off`. */
  action?: string;
  data?: Record<string, unknown>;
  name?: string;
  icon?: string;
  /** Ask for a second tap before running. */
  confirm?: boolean;
}

/** A sensor's value over a graph of its recent history. */
export interface SensorTileConfig extends GridTileBase, Drawable {
  type: 'sensor';
  entity: string;
  name?: string;
  /** Hours of history behind the value. Default 24. */
  hours?: number;
}

/** An alarm panel: armed or not; arm and disarm in its details. */
export interface AlarmTileConfig extends GridTileBase {
  type: 'alarm';
  entity: string;
  name?: string;
}

/** A door's lock: locked or not and since when, with buttons for both. */
export interface LockTileConfig extends GridTileBase, Drawable {
  type: 'lock';
  entity: string;
  name?: string;
  /** What says the door's open: a sensor on the same device, or this one; `false` for none. */
  door?: string | false;
  /** Its battery, found the same way. */
  battery?: string | false;
}

/** A timer helper, counting down in a ring. */
export interface TimerTileConfig extends GridTileBase {
  type: 'timer';
  entity: string;
  name?: string;
}

/** Who's home: each person's picture and where they are. */
export interface PeopleTileConfig extends GridTileBase {
  type: 'people';
  /** People to show; everyone when left out. */
  entities?: string[];
}

/** A robot vacuum: what it's doing, its battery, start and pause. */
export interface VacuumTileConfig extends GridTileBase {
  type: 'vacuum';
  entity: string;
  name?: string;
}

/** A number helper (`input_number` or `number`) with a slider. */
export interface NumberTileConfig extends GridTileBase, Drawable {
  type: 'number';
  entity: string;
  name?: string;
}

/** A choice helper (`input_select` or `select`) with its options. */
export interface SelectTileConfig extends GridTileBase {
  type: 'select';
  entity: string;
  name?: string;
}

/**
 * Power flowing now between solar, the grid, a battery and the home. Each is
 * a power sensor; any left out is found by its name.
 */
export interface EnergyTileConfig extends GridTileBase {
  type: 'energy';
  /** Solar production. */
  solar?: string;
  /** Positive while importing from the grid, negative while exporting. */
  grid?: string;
  /** Positive while discharging, negative while charging. */
  battery?: string;
  /** The home's use; worked out from the others when left out. */
  home?: string;
}

/** How Santa's flight shows, on his page or a tile. */
export interface SantaOptions {
  /** While he's flying: close up behind him (`follow`, the default), the whole `world`, or his `village` all the same. */
  view?: 'follow' | 'world' | 'village';
  /** Shows the whole flight in 25 minutes, over and over, to see it on any other day. */
  preview?: boolean;
}

/** Where Santa is on Christmas Eve, and a countdown until then. */
export interface SantaTileConfig extends GridTileBase, SantaOptions {
  type: 'santa';
}

export type GridTileConfig =
  | EntityTileConfig
  | SwitchTileConfig
  | ThermostatTileConfig
  | WeatherTileConfig
  | ClockTileConfig
  | CalendarTileConfig
  | NowPlayingTileConfig
  | CameraTileConfig
  | PhotoTileConfig
  | SunTileConfig
  | TodoTileConfig
  | RoomTileConfig
  | LaundryTileConfig
  | LightsTileConfig
  | LiveWeatherTileConfig
  | LockTileConfig
  | ButtonTileConfig
  | SensorTileConfig
  | AlarmTileConfig
  | TimerTileConfig
  | PeopleTileConfig
  | VacuumTileConfig
  | NumberTileConfig
  | SelectTileConfig
  | EnergyTileConfig
  | SantaTileConfig
  | CardTileConfig;

export type GridTileType = NonNullable<GridTileConfig['type']>;

/**
 * A small pill in a page's title bar: an entity's icon and state, or a button
 * that runs something. A bare entity id is the short form.
 */
/** What a count badge counts. */
export type CountKind = 'lights' | 'fans' | 'switches' | 'unlocked' | 'open' | 'playing';

export interface BadgeConfig {
  entity?: string;
  /**
   * Instead of an entity: how many lights are on, locks unlocked, doors
   * and windows open, players playing. Hidden while there are none; a tap
   * lists them.
   */
  count?: CountKind;
  /** With `count`, counts in this area only, by its name or id. */
  area?: string;
  /**
   * Shown before the state; a run-something badge shows it alone. On a
   * count badge, the words after the number.
   */
  name?: string;
  icon?: string;
  /**
   * What a tap does. `details` (the default) opens the entity's details;
   * `toggle` switches it, except locks and garage doors, which open details.
   * Scenes, scripts and buttons run whatever this says.
   */
  tap?: 'details' | 'toggle';
  /** A service to call on tap, such as `script.turn_on`, instead of the above. */
  action?: string;
  data?: Record<string, unknown>;
  /** Home Assistant's visibility conditions, as on tiles. */
  visibility?: Array<Record<string, unknown>>;
  /**
   * The name over the state, as Home Assistant's badges show it. Unset, a
   * badge with its own `name` shows it before the state, and one without
   * shows only the state.
   */
  show_name?: boolean;
  /** Default true. */
  show_state?: boolean;
  /** Default true. */
  show_icon?: boolean;
  /**
   * What the state part says: `state` (the default), `last_changed`,
   * `last_updated` or an attribute's name; a list joins them with " · ".
   */
  state_content?: string | string[];
}

export type Badge = BadgeConfig | string;

/** Where badges sit in the title bar. Default `right`. */
export type BadgeAlign = 'left' | 'center' | 'right';
/** `pill` (default) draws a soft cell behind each badge; `plain` draws none. */
export type BadgeStyle = 'pill' | 'plain';

/** A page's own badge look, over the frame's `badge_align` and `badge_style`. */
export interface BadgeLook {
  badge_align?: BadgeAlign;
  badge_style?: BadgeStyle;
}

export interface GridPageConfig extends BadgeLook {
  type: 'grid';
  title?: string;
  badges?: Badge[];
  /** Rows that fit on one screen; more tiles than that scroll. Default 3. */
  rows?: number;
  /** Rows on one screen when the tablet is upright. Default `rows` + 2. */
  portrait_rows?: number;
  /** Default 4. */
  columns?: number;
  /** Columns on a phone held upright. Default 2. */
  phone_columns?: number;
  /** Rows on one screen of a phone held upright. Default 5. */
  phone_rows?: number;
  /** A tile, or a bare entity id for a small entity tile. */
  tiles: Array<GridTileConfig | string>;
}

export interface WeatherPageConfig {
  type: 'weather';
  /** Defaults to the first weather entity. */
  entity?: string;
}

export interface CalendarPageConfig extends BadgeLook {
  type: 'calendar';
  title?: string;
  badges?: Badge[];
  /** Calendars to show; all of them when left out. */
  entities?: CalendarRef[];
  /** How many days ahead. Default 7. */
  days?: number;
}

export interface CamerasPageConfig extends BadgeLook {
  type: 'cameras';
  title?: string;
  badges?: Badge[];
  /** Cameras to show; all of them when left out. */
  entities?: string[];
  /** Plays them on the page, as a camera tile's `live` does. */
  live?: boolean;
}

export interface PhotosPageConfig extends PhotoSource {
  type: 'photos';
  interval?: number;
  /** Show the time over the photos. Default true. */
  clock?: boolean;
}

export interface NightPageConfig {
  type: 'night';
  /** A weather entity for the temperature under the clock. */
  weather?: string;
}

/** The colors the xBloom Studio comes in; `sage-gold` has gold knobs, and `twilight` is white with black. */
export type MachineColor = 'white' | 'black' | 'sage' | 'sage-gold' | 'twilight' | 'blue';

/** A card on the xBloom page's Brew or Manual tab (xBloom Studio). */
export type XBloomCardName = 'machine' | 'graph' | 'recipe' | 'brew' | 'today' | 'grinder' | 'pour' | 'scale';

export interface XBloomCardConfig {
  card: XBloomCardName;
  /** A preset, or any columns × rows such as "3x2", as on a grid page. */
  size?: TileSize | TileSpan;
  /**
   * `shrink` (default): the card's contents shrink to fit it. `scroll`: full size, scrolling.
   * Storybook and Nothing lay a card out to its size, and go by neither.
   */
  fit?: 'shrink' | 'scroll';
}

/** The xBloom machine, as a page: LuxFrame's own view for xBloom Studio, or ha-xbloom's panel. */
export interface XBloomPageConfig {
  type: 'xbloom';
  /** xBloom Studio: the page's heading. Default "xBloom"; empty for none. */
  title?: string;
  /** The tab it opens on. Default `home` (Brew). */
  tab?: 'home' | 'recipes' | 'manual' | 'settings';
  /** ha-xbloom: `auto` (default) follows Home Assistant's dark mode, as the sidebar panel does. */
  theme?: 'auto' | 'light' | 'dark';
  /** ha-xbloom: show the frame's background behind the panel's cards. Default false. */
  backdrop?: boolean;
  /** xBloom Studio: columns of the Brew and Manual tabs' grid. Default 6. */
  columns?: number;
  /** xBloom Studio: columns when the tablet is upright. Default 2. */
  portrait_columns?: number;
  /** xBloom Studio: rows that fit on one screen. Default 2. */
  rows?: number;
  /** xBloom Studio: rows on one screen when upright. Default `rows` + 2. */
  portrait_rows?: number;
  /** xBloom Studio: how big everything on the page is drawn; 1 is normal. Default 1. */
  scale?: number;
  /** xBloom Studio: the Brew tab's cards, in order. Left out, the default layout. */
  brew?: XBloomCardConfig[];
  /** xBloom Studio: the Manual tab's cards, in order. */
  manual?: XBloomCardConfig[];
  /**
   * xBloom Studio: an entity that's on once beans are in the machine, such
   * as an input_boolean. Start brew waits for it too.
   */
  beans_loaded?: string;
  /** xBloom Studio: the Start brew card glows once it's ready to brew. Default true. */
  glow?: boolean;
  /** xBloom Studio: the color of the machine Storybook draws. Default white. */
  machine_color?: MachineColor;
}

/** Santa's flight round the world on Christmas Eve, edge to edge, and his village until then. */
export interface SantaPageConfig extends SantaOptions {
  type: 'santa';
}

export type PageConfig = (
  | HomePageConfig
  | ClockPageConfig
  | RoomPageConfig
  | ScenesPageConfig
  | GridPageConfig
  | WeatherPageConfig
  | CalendarPageConfig
  | CamerasPageConfig
  | PhotosPageConfig
  | NightPageConfig
  | XBloomPageConfig
  | SantaPageConfig
) & {
  /** Kept in the config but left out of the frame. */
  hidden?: boolean;
  /** The page the frame opens on and goes back to when idle. Default: the first. */
  home?: boolean;
  /** Its icon in the page bar, with `navigation: bar`, such as `mdi:sofa`. Default: one for its kind. */
  icon?: string;
  /**
   * `false` hides its title: the heading across its top, and its name in the
   * page bar. The title is kept, for its icon and for going to it by name.
   */
  show_title?: boolean;
  /** Its name in the page bar, in place of its title, so a page can go untitled and still be named there. */
  bar_name?: string;
  /** `false` leaves it out of the page bar; it's still a swipe away. */
  in_bar?: boolean;
  /**
   * Its own wallpaper, over the frame's: a picture (/local/…, a web address
   * or one in Home Assistant's media) or any CSS background.
   */
  background?: string;
  /** Wallpapers that follow the house: the first whose conditions are met, over `background`. */
  backgrounds?: BackgroundRule[];
};

/** Something that shows a banner on every page while it needs attention. */
export interface AlertConfig {
  entity: string;
  /**
   * The state, or states, that raise it. Default: `on`; `triggered` for an
   * alarm panel; `unlocked` or `jammed` for a lock; `open` for a cover. For
   * an `event`, the types of event that do, such as `ring`; default any.
   */
  state?: string | string[];
  /** What the banner says. Default: the entity's name and state. */
  message?: string;
  /** A camera to show live, over whatever page is up, when it's raised. */
  camera?: string;
  /**
   * How long the camera stays up, in seconds, or the banner of a doorbell or
   * button, which has no state to last. Default 30; 0 waits to be closed.
   */
  seconds?: number;
  /**
   * With a camera: turns the screen on and ends the screensaver, in Kiosk
   * Satellite. Default true.
   */
  wake?: boolean;
}

export interface LuxFrameConfig {
  type: string;
  pages: PageConfig[];
  /**
   * How cards are drawn: `luxframe` (default), its glass; `storybook`,
   * illustrated scenes; `nothing`, dot-matrix type on black or off-white; or
   * `ha`, the active Home Assistant theme.
   */
  card_theme?: CardTheme;
  /**
   * Light or dark, or `auto` (default) for whichever the house is in. `ha`,
   * from before there was a `card_theme`, is the same as `card_theme: ha`.
   */
  theme?: 'auto' | 'light' | 'dark' | 'ha';
  /**
   * The language of LuxFrame's own words, by code, such as `de`, whatever Home
   * Assistant is in. Default `auto`: Home Assistant's, or English for one
   * LuxFrame doesn't have.
   */
  language?: string;
  /** CSS background behind the pages, e.g. `center / cover url('/local/wall.jpg')`, or a picture's address. */
  background?: string;
  /** Wallpapers that follow the house: the first whose conditions are met, over `background`. */
  backgrounds?: BackgroundRule[];
  /**
   * Color the glass is tinted with. Default: the wallpaper's average color.
   * `artwork`: what's playing's artwork while something plays, else the wallpaper's.
   */
  tint?: string;
  /** Seconds without a touch before swinging back to the first page; 0 turns it off. */
  home_after?: number;
  /** CSS height of the frame. Defaults to the viewport minus HA's header. */
  height?: string;
  /** The panel pulled down from the top edge, or `false` for none. */
  quick_panel?: QuickPanelConfig | false;
  /** Asking Home Assistant by typing; an `agent_id` picks the conversation agent. */
  assist?: boolean | { agent_id?: string };
  /** `glass` blurs; `flat` uses solid tiles; `auto` (default) goes flat on slow devices. */
  style?: 'auto' | 'glass' | 'flat';
  /**
   * How a tile lays out: `center` (default) stacks icon, name and state;
   * `corner` puts the icon top left and the words bottom left, as Apple's
   * Home app does; `state` puts an icon chip top left, the name under it and
   * the state in large type at the bottom, glowing when it's on.
   */
  tile_style?: 'center' | 'corner' | 'state';
  /**
   * How what's playing looks in the quick panel and a speaker's details:
   * `standard` (default), or `cassette`, a tape with the artwork for its
   * label whose reels turn while it plays.
   */
  media_style?: MediaStyle;
  /**
   * A picture for what's playing when there's no artwork, and when nothing
   * is: on the player, its details and the cassette's label.
   */
  media_image?: string;
  /** How round the corners of tiles, panels and sheets are, in px; 0 is square. Defaults to the theme's: 22, 28 on Nothing's cards, 6 on Storybook's, or the HA theme's card radius. */
  corner_radius?: number;
  /**
   * Lights dim as you drag on them. Default true; false sends the brightness
   * only when you let go, for lights that can't keep up.
   */
  live_dimming?: boolean;
  /**
   * Holding a tile or page doesn't start editing. To edit all the same, open
   * the dashboard with `?luxframe-edit` at the end of its address.
   */
  lock_editing?: boolean;
  /**
   * 4 to 8 digits, in quotes, asked for before editing and before using any
   * of `pin_entities`.
   */
  pin?: string | number;
  /** The devices, scenes and scripts that ask for the `pin` before they're used, wherever they are. */
  pin_entities?: string[];
  /**
   * How to move between pages besides swiping: `dots` (default) along the
   * bottom, a `bar` of each page's icon and name, a bar of `icons` alone, or
   * `none`, which leaves the room along the bottom to the pages.
   */
  navigation?: 'dots' | 'bar' | 'icons' | 'none';
  /** Badges on every page that has a title bar, after the page's own. */
  badges?: Badge[];
  /** Where badges sit in the title bar, on pages that don't say. Default `right`. */
  badge_align?: BadgeAlign;
  /** The badges' look on pages that don't say. Default `pill`. */
  badge_style?: BadgeStyle;
  /** The color of sliders, focus rings and things that are on. Defaults to the theme's. */
  accent?: string;
  /** How big everything is drawn; 1 is normal, 0.7 to 1.5. For a tablet read from across the room, or a small one. */
  scale?: number;
  /** Entities that show a banner on every page while they need attention: a door left open, a leak, the alarm. */
  alerts?: Array<string | AlertConfig>;
}

export type MediaStyle = 'standard' | 'cassette';

export type CardTheme = 'luxframe' | 'storybook' | 'nothing' | 'ha';

export interface QuickPanelConfig {
  /** Defaults to whichever speaker is playing, Music Assistant's first. */
  media_player?: string;
  /** Up to eight entities shown as small tiles: a light, a lock, a scene. */
  pinned?: string[];
  /**
   * Icons along the top of the panel, each opening its own view under them:
   * `media`, an entity's controls, a Home Assistant `card` or a LuxFrame
   * `tile`. Default: media alone, which then shows without an icon.
   */
  dock?: QuickDockItem[];
  /** The screen brightness slider. Default true. */
  brightness?: boolean;
}

/** `media`, an entity id (its controls), or a full item. */
export type QuickDockItem = string | QuickDockConfig;

export interface QuickDockConfig {
  /** `media` for what's playing. Otherwise `card`, `tile` or `entity` says what opens. */
  type?: 'media';
  /** The entity's controls, as LuxFrame's details show them. */
  entity?: string;
  /** Any Home Assistant card. */
  card?: Record<string, unknown>;
  /** Any LuxFrame tile, such as a camera or a thermostat. */
  tile?: GridTileConfig;
  /** How tall a `tile` is in the panel, in pixels. Default 300. */
  height?: number;
  /** A card in LuxFrame's glass (the default), or `false` for its own look. */
  glass?: boolean;
  name?: string;
  icon?: string;
  /** Opens first when the panel comes down, while it shows. */
  open?: boolean;
  /** Home Assistant's visibility conditions: the icon shows only while they're met. */
  visibility?: Array<Record<string, unknown>>;
}

/** Every page element receives these two properties from the frame. */
export interface PageElement extends HTMLElement {
  hass?: HomeAssistant;
  config?: PageConfig;
}
