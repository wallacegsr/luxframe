import { allOf } from '../house';
import { lower, msg, t } from '../i18n';
import { parseYaml, toYaml, yamlError } from './yaml';
import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { CardThemeWatch } from '../card-theme';
import { define } from '../define';
import { energySensors, SOURCES } from '../energy';
import { domainOf, fullName, resolve } from '../entity';
import { WORKED } from '../guard';
import { withPhone } from '../screens';
import { doorOf } from '../locks';
import { MAX_ROWS, shapeOf, sizeFor, sizeOf, spanOf } from '../sizes';
import { findArea } from '../data';
import { wallOf } from '../story/card';
import type { DrawingName } from '../story/drawings';
import { thingFor } from '../story/things';
import { hasTitle } from '../tiles/title';
import type {
  ButtonTileConfig,
  CalendarTileConfig,
  CameraTileConfig,
  CardTileConfig,
  EnergyTileConfig,
  EntityTileConfig,
  GridTileConfig,
  HomeAssistant,
  LaundryTileConfig,
  LightsTileConfig,
  LiveWeatherTileConfig,
  LockTileConfig,
  NowPlayingTileConfig,
  NumberTileConfig,
  PageConfig,
  PhotoTileConfig,
  RoomTileConfig,
  SantaTileConfig,
  SensorTileConfig,
  SwitchTileConfig,
  TileActions,
  TileSize,
} from '../types';
import { actionRows } from './action-rows';
import { normalizeTile, tileLabel } from './layout';
import './card-visual';
import './drawing-input';
import './icon-input';
import './image-input';
import './photo-settings';
import './picture-rules';
import type { PhotoSettings } from './photo-settings';

/** What a tap on a device's tile does: open its controls, or work it like a switch. */
const SWITCHABLE = new Set(['light', 'switch', 'fan', 'input_boolean']);
/** Tile kinds Storybook guesses a drawing for, so that another can be chosen. */
const DRAWN = new Set(['entity', 'switch', 'button', 'sensor', 'number', 'lock']);
type DrawnTile = EntityTileConfig | SwitchTileConfig | ButtonTileConfig | SensorTileConfig | NumberTileConfig | LockTileConfig;
/** Tile kinds that show one entity under a name of their own. */
const NAMED = new Set(['entity', 'switch', 'thermostat', 'button', 'sensor', 'alarm', 'timer', 'vacuum', 'number', 'select', 'room', 'laundry', 'lights', 'lock', 'live-weather']);
import { LIVE_NOTE, entityChoices, rowStyles, switchRow } from './rows';
import { calendarRows } from './calendar-rows';
import { laundryRows } from './laundry-rows';
import { lightsRows } from './lights-rows';
import { liveWeatherRows } from './live-weather-rows';
import { lockRows } from './lock-rows';
import { roomDeviceRows, roomRows, roomSleepRows } from './room-rows';
import { santaRows } from './santa-rows';
import { editorStyles } from './sheet';
import { canUpload } from './upload';

const FITS: Array<{ fit: NonNullable<CardTileConfig['fit']>; label: string; hint: string }> = [
  { fit: 'stretch', label: msg('Stretch'), hint: msg('Fills the tile if the card can grow; shrinks to fit if it’s taller.') },
  { fit: 'scroll', label: msg('Scroll'), hint: msg('Fills the tile like Stretch, but a taller card keeps its size and scrolls.') },
  {
    fit: 'cover',
    label: msg('Fill and crop'),
    hint: msg('Fills the tile. Picture cards crop the picture and keep their badges inside; other cards scale as a whole and lose their edges.'),
  },
  { fit: 'contain', label: msg('Fit inside'), hint: msg('Shows all of the card, centered, smaller if it’s too tall.') },
];

const SIZES: Array<{ size: TileSize; label: string; w: number; h: number }> = [
  { size: 's', label: msg('Small'), w: 1, h: 1 },
  { size: 'w', label: msg('Wide'), w: 2, h: 1 },
  { size: 'm', label: msg('Medium'), w: 2, h: 2 },
  { size: 'l', label: msg('Large'), w: 4, h: 2 },
];

/**
 * One tile's settings: its size (a preset, or any width and height in grid
 * cells), its name, what it shows, where it sits, and removing it. Fires `change` with the new tile, `replace` to choose what it
 * shows, `move` with -1 or 1, and `remove`.
 *
 * With `phone`, its size and place are the phone's: a size goes under the
 * tile's `phone`, `move` is in the phone's order, and `hide` leaves it off the
 * phone (or puts it back).
 *
 * With `listed`, it's one of a list on a room or scenes page, which lays its
 * tiles out itself: no size, and a tap works as on any device's tile.
 */
export class LuxFrameTileEditor extends LitElement {
  static properties = {
    hass: { attribute: false },
    tile: { attribute: false },
    first: { type: Boolean },
    last: { type: Boolean },
    columns: { type: Number },
    phone: { type: Boolean },
    listed: { type: Boolean },
    asks: { attribute: false },
    pages: { attribute: false },
    holdEdits: { type: Boolean },
    _yaml: { state: true },
    _error: { state: true },
    _mode: { state: true },
    _noVisual: { state: true },
    _choosing: { state: true },
  };

  declare hass?: HomeAssistant;
  declare tile?: GridTileConfig | string;
  declare first: boolean;
  declare last: boolean;
  /** The grid's width in columns, the widest a tile can be. */
  declare columns: number;
  /** Editing the phone's layout: size, place and hiding apply to the phone alone. */
  declare phone: boolean;
  /** Whether what it shows asks for the frame's PIN; unset when there's no PIN. */
  declare asks?: boolean;
  /** One of a room or scenes page's tiles, which have no size of their own. */
  declare listed: boolean;
  /** The frame's pages, for a hold or a double tap that goes to one. */
  declare pages: PageConfig[];
  /** Holding it starts editing, as on a grid; else it opens its controls. */
  declare holdEdits: boolean;
  /** A card tile's YAML while it's being edited, before Apply. */
  declare _yaml?: string;
  declare _error?: string;
  /** A card tile edited with the card's own editor, or as YAML. */
  declare _mode: 'visual' | 'yaml';
  /** Why the card's visual editor can't be used, once it's known. */
  declare _noVisual?: string;
  /** What a hold or a double tap is to run, or go to, while that's still being chosen. */
  declare _choosing: Partial<Record<keyof TileActions, 'run' | 'page'>>;
  private _theme = new CardThemeWatch(this);
  /** The card type `_noVisual` is about. */
  private _cardType?: string;

  constructor() {
    super();
    this.first = false;
    this.last = false;
    this.columns = 4;
    this.phone = false;
    this.listed = false;
    this.pages = [];
    this.holdEdits = false;
    this._choosing = {};
    this._mode = 'visual';
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('tile')) {
      this._yaml = undefined;
      this._error = undefined;
      const tile = this.tile && typeof this.tile === 'object' && this.tile.type === 'card' ? this.tile : undefined;
      const type = typeof tile?.card?.type === 'string' ? tile.card.type : undefined;
      if (type !== this._cardType) {
        // A new card: its own editor, if it has one; a blank one is pasted.
        this._cardType = type;
        this._noVisual = undefined;
        this._mode = type ? 'visual' : 'yaml';
      }
    }
  }

  private _applyCard(): void {
    if (this._yaml === undefined) return;
    let card: unknown;
    try {
      card = parseYaml(this._yaml);
    } catch (e) {
      this._error = yamlError(e);
      return;
    }
    if (!card || typeof card !== 'object' || Array.isArray(card) || typeof (card as { type?: unknown }).type !== 'string') {
      this._error = t('A card needs a type, such as “type: thermostat”');
      return;
    }
    this._set({ card });
  }

  private _renderCard(tile: CardTileConfig) {
    const text = this._yaml ?? (tile.card?.type ? toYaml(tile.card) : '');
    const visual = this._mode === 'visual' && !this._noVisual && !!tile.card?.type;
    return html`
      <h3>${t('Card')}</h3>
      <div class="row" role="group" aria-label=${t('Edit the card')}>
        <button class="chip ${visual ? 'on' : ''}" aria-pressed=${visual}
          ?disabled=${!!this._noVisual || !tile.card?.type}
          @click=${() => (this._mode = 'visual')}>${t('Visual editor')}</button>
        <button class="chip ${visual ? '' : 'on'}" aria-pressed=${!visual}
          @click=${() => (this._mode = 'yaml')}>YAML</button>
      </div>
      ${visual
        ? html`<luxframe-card-visual
            .hass=${this.hass}
            .card=${tile.card}
            @change=${(e: CustomEvent<{ card: Record<string, unknown> }>) => this._set({ card: e.detail.card })}
            @unavailable=${(e: CustomEvent<{ message: string }>) => (this._noVisual = e.detail.message)}
          ></luxframe-card-visual>`
        : this._renderYaml(text)}
      ${this._noVisual ? html`<p class="hint muted">${this._noVisual}</p>` : nothing}
      ${this._renderFitAndLook(tile)}
    `;
  }

  private _renderYaml(text: string) {
    return html`
      <textarea
        aria-label=${t('Card YAML')}
        spellcheck="false"
        autocapitalize="off"
        placeholder=${'type: thermostat\nentity: climate.living_room'}
        .value=${text}
        @input=${(e: Event) => {
          this._yaml = (e.target as HTMLTextAreaElement).value;
          this._error = undefined;
        }}
      ></textarea>
      <p class="hint muted">
        ${t('Paste a card from Home Assistant: open the card’s editor there and choose Show code editor.')}
      </p>
      ${this._error ? html`<p class="error" role="alert">${this._error}</p>` : nothing}
      <div class="row">
        <button class="chip on" ?disabled=${this._yaml === undefined} @click=${this._applyCard}>${t('Apply')}</button>
      </div>
    `;
  }

  private _renderFitAndLook(tile: CardTileConfig) {
    const glassy = tile.glass !== false;
    const fit = tile.fit ?? 'stretch';
    return html`
      <h3>${t('Fit')}</h3>
      <div class="row" role="group" aria-label=${t('Fit')}>
        ${FITS.map(
          (f) => html`<button
            class="chip ${fit === f.fit ? 'on' : ''}"
            aria-pressed=${fit === f.fit}
            @click=${() => this._set({ fit: f.fit === 'stretch' ? undefined : f.fit })}
          >
            ${t(f.label)}
          </button>`,
        )}
      </div>
      <p class="hint muted">${t(FITS.find((f) => f.fit === fit)?.hint ?? '')}</p>

      <h3>${t('Background')}</h3>
      <div class="row" role="group" aria-label=${t('Background')}>
        <button class="chip ${glassy ? 'on' : ''}" aria-pressed=${glassy} @click=${() => this._set({ glass: undefined })}>
          ${t('Glass')}
        </button>
        <button class="chip ${glassy ? '' : 'on'}" aria-pressed=${!glassy} @click=${() => this._set({ glass: false })}>
          ${t('The card’s own')}
        </button>
      </div>
    `;
  }

  private _renderButton(tile: ButtonTileConfig) {
    const asks = !!tile.confirm;
    return html`
      <h3>${t('A tap')}</h3>
      <div class="row" role="group" aria-label=${t('A tap')}>
        <button class="chip ${asks ? '' : 'on'}" aria-pressed=${!asks} @click=${() => this._set({ confirm: undefined })}>
          ${t('Runs it at once')}
        </button>
        <button class="chip ${asks ? 'on' : ''}" aria-pressed=${asks} @click=${() => this._set({ confirm: true })}>
          ${t('Asks first')}
        </button>
      </div>
      <p class="hint muted">
        ${asks
          ? t('The first tap asks; a second within three seconds runs it. For things you wouldn’t want to set off by brushing past.')
          : t('To run any action instead, such as light.turn_off for a whole area, give the tile action and data in YAML.')}
      </p>
    `;
  }

  private _renderEnergy(tile: EnergyTileConfig) {
    const found = energySensors(this.hass, tile);
    const power = allOf(this.hass, 'sensor').filter(
      (s) => s.attributes.device_class === 'power' || /^(k|M)?W$/.test(s.attributes.unit_of_measurement ?? ''),
    );
    return html`
      <h3>${t('Power sensors')}</h3>
      <div class="settings">
        ${SOURCES.map(
          (src) => html`<label class="field">
            ${t(src.label)}
            <select @change=${(e: Event) => this._set({ [src.key]: (e.target as HTMLSelectElement).value || undefined })}>
              <option value="" ?selected=${!tile[src.key]}>
                ${!tile[src.key] && found[src.key]
                  ? t('Found: {name}', { name: resolve(this.hass, found[src.key]!).name })
                  : src.key === 'home'
                    ? t('Worked out from the others')
                    : t('None')}
              </option>
              ${entityChoices(this.hass, power, tile[src.key]).map(
                (c) => html`<option value=${c.value} ?selected=${tile[src.key] === c.value}>${c.label}</option>`,
              )}
            </select>
          </label>`,
        )}
      </div>
      <p class="hint muted">${t('The grid reads positive while importing; a battery, positive while discharging.')}</p>
    `;
  }

  /** What Storybook draws for it: what its name and room suggest, or another. */
  private _renderDrawing(tile: DrawnTile) {
    const s = tile.entity ? this.hass?.states[tile.entity] : undefined;
    // On a room or scenes page each has its own color, rather than its room's.
    const room = s ? wallOf(this.hass, s.entity_id) : undefined;
    const button = tile.type === 'button';
    const likely = tile.type === 'lock' ? doorOf(this.hass, tile) : s ? thingFor(s, resolve(this.hass, { entity: s.entity_id, name: tile.name }).name, button ? undefined : room) : 'other';
    return html`
      <h3>${t('Drawing')}</h3>
      <luxframe-drawing-input
        .entity=${tile.entity}
        .value=${tile.drawing}
        .automatic=${button && likely === 'other' ? 'button' : likely}
        .room=${this.listed ? undefined : room}
        @drawing-change=${(e: CustomEvent<DrawingName | ''>) => this._set({ drawing: e.detail })}
      ></luxframe-drawing-input>
      <p class="hint muted">${t('Automatic goes by its name and its room.')}</p>
    `;
  }

  /** Its own icon, by name or file, and with `offToo`, one for while it's off. */
  private _renderIcon(tile: EntityTileConfig | ButtonTileConfig, offToo: boolean) {
    const offIcon = (tile as EntityTileConfig).icon_off;
    return html`
      <h3>${t('Icon')}</h3>
      <luxframe-icon-input
        .hass=${this.hass}
        placeholder=${t('Its own')}
        .value=${tile.icon}
        @icon-change=${(e: CustomEvent<string>) => this._set({ icon: e.detail, ...(e.detail || !offToo ? {} : { icon_off: undefined }) })}
      ></luxframe-icon-input>
      ${offToo && (tile.icon || offIcon)
        ? html`<label class="field off-icon">
            ${t('When it’s off')}
            <luxframe-icon-input
              .hass=${this.hass}
              label=${t('Icon when it’s off')}
              placeholder=${t('The same')}
              .value=${offIcon}
              @icon-change=${(e: CustomEvent<string>) => this._set({ icon_off: e.detail })}
            ></luxframe-icon-input>
          </label>`
        : nothing}
      <p class="hint muted">
        ${t('Type part of a name, such as sofa, to find one, or an icon file’s address, such as /local/icons/sofa.svg.')}
        ${canUpload(this.hass) ? t('The button at the field’s end uploads one of your own.') : nothing}
        ${t('An SVG takes the tile’s colors and lights with it; a PNG shows as it’s drawn.')}
      </p>
    `;
  }

  /**
   * A scene or script that stays on: the helper that says it's on, which
   * lights the tile, and what a second tap runs to undo it.
   */
  private _renderTracking(tile: EntityTileConfig) {
    const helpers = entityChoices(this.hass, allOf(this.hass, 'input_boolean'), tile.active);
    const undos = entityChoices(this.hass, [...allOf(this.hass, 'scene'), ...allOf(this.hass, 'script')], tile.scene_off).filter(
      (c) => c.value !== tile.entity,
    );
    // One set in YAML that isn't a helper still shows as chosen.
    const other = tile.active && !helpers.some((c) => c.value === tile.active) ? tile.active : undefined;
    return html`
      <h3>${t('Stays on')}</h3>
      <div class="settings">
        <label class="field">
          ${t('On while')}
          <select
            @change=${(e: Event) => {
              const active = (e.target as HTMLSelectElement).value || undefined;
              this._set({ active, ...(active ? {} : { scene_off: undefined }) });
            }}
          >
            <option value="" ?selected=${!tile.active}>${t('Nothing, it just runs')}</option>
            ${other ? html`<option value=${other} selected>${fullName(this.hass, other)}</option>` : nothing}
            ${helpers.map((c) => html`<option value=${c.value} ?selected=${tile.active === c.value}>${c.label}</option>`)}
          </select>
        </label>
        ${tile.active
          ? html`<label class="field">
              ${t('A second tap runs')}
              <select @change=${(e: Event) => this._set({ scene_off: (e.target as HTMLSelectElement).value || undefined })}>
                <option value="" ?selected=${!tile.scene_off}>${t('It again')}</option>
                ${undos.map((c) => html`<option value=${c.value} ?selected=${tile.scene_off === c.value}>${c.label}</option>`)}
              </select>
            </label>`
          : nothing}
      </div>
      <p class="muted hint">
        ${tile.active
          ? t('The tile lights while it’s on. LuxFrame turns the helper on when it runs, and off when a second tap undoes it.')
          : helpers.length
            ? t('Home Assistant can’t tell whether a scene is still on. Pair it with a toggle helper, and the tile lights while it’s on.')
            : t('Home Assistant can’t tell whether a scene is still on. Make a toggle helper for it (Settings → Devices & services → Helpers), and the tile can light while it’s on.')}
      </p>
    `;
  }

  /** Pictures that follow the house: each shown while its condition is met, the first met winning. */
  private _renderRules(rules: EntityTileConfig['images'], entity: string | undefined, set: (rules: unknown) => void) {
    return html`
      <h3>${t('Pictures that follow the house')}</h3>
      <luxframe-picture-rules
        .hass=${this.hass}
        .rules=${rules}
        .entity=${entity}
        @rules-change=${(e: CustomEvent<unknown>) => set(e.detail)}
      ></luxframe-picture-rules>
      <p class="muted hint">
        ${t('While one’s condition is met, its picture shows instead: one for cozy mode, for the evening, or for Christmas. The first in the list wins.')}
      </p>
    `;
  }

  /** An entity's tile: a picture, one for when it's off, how they show, and pictures that follow the house. */
  private _renderPictures(tile: EntityTileConfig | SwitchTileConfig) {
    const rules = tile.images;
    const ruled = Array.isArray(rules) ? rules.length > 0 : !!rules && Object.keys(rules).length > 0;
    const has = !!(tile.image || tile.image_off) || ruled;
    const fit = tile.image_fit ?? 'cover';
    // With no picture left, how one shows goes too.
    const set = (key: 'image' | 'image_off' | 'images', value: unknown) => {
      const left = { image: tile.image, image_off: tile.image_off, images: ruled ? rules : undefined, [key]: value };
      this._set({ [key]: value, ...(left.image || left.image_off || left.images ? {} : { image_fit: undefined }) });
    };
    return html`
      <h3>${t('Picture')}</h3>
      <div class="settings">
        <luxframe-image-input
          .hass=${this.hass}
          .value=${tile.image}
          label=${t('Picture')}
          placeholder=${t('None, just the icon')}
          @image-change=${(e: CustomEvent<string>) => set('image', e.detail)}
        ></luxframe-image-input>
        ${tile.image || tile.image_off
          ? html`<luxframe-image-input
              .hass=${this.hass}
              .value=${tile.image_off}
              label=${t('When it’s off')}
              placeholder=${tile.image ? t('The picture, dimmed') : t('None')}
              @image-change=${(e: CustomEvent<string>) => set('image_off', e.detail)}
            ></luxframe-image-input>`
          : nothing}
      </div>
      ${has
        ? html`<div class="row fit" role="group" aria-label=${t('How the picture shows')}>
              <button class="chip ${fit === 'cover' ? 'on' : ''}" aria-pressed=${fit === 'cover'}
                @click=${() => this._set({ image_fit: undefined })}>${t('Fills the tile')}</button>
              <button class="chip ${fit === 'contain' ? 'on' : ''}" aria-pressed=${fit === 'contain'}
                @click=${() => this._set({ image_fit: 'contain' })}>${t('In place of the icon')}</button>
            </div>
            <p class="muted hint">
              ${fit === 'contain'
                ? t('All of the picture shows, larger than an icon: for a cut-out, such as a lamp on a clear background.')
                : t('The name and state sit over the picture, on a shade.')}
            </p>`
        : nothing}
      ${this._renderRules(rules, tile.entity, (next) => set('images', next))}
    `;
  }

  /** A room's tile: which room it is, what's in it, and its picture. */
  private _renderRoom(tile: RoomTileConfig) {
    const set = (changes: Partial<Record<string, unknown>>) => this._set(changes);
    return html`
      <h3>${t('Room')}</h3>
      ${roomRows(this.hass, tile, set)}
      <h3>${t('In the room')}</h3>
      ${roomDeviceRows(this.hass, tile, set)}
      ${roomSleepRows(this.hass, tile, set)}
      ${this._renderRoomPicture(tile)}
    `;
  }

  /** A room's own picture, over the area's in Home Assistant. */
  private _renderRoomPicture(tile: RoomTileConfig) {
    // Storybook draws the room, unless its tile has a picture of its own.
    const { storybook } = this._theme;
    const theirs = tile.area && !storybook ? findArea(this.hass, tile.area)?.picture : undefined;
    return html`
      <h3>${t('Picture')}</h3>
      <div class="settings">
        <luxframe-image-input
          .hass=${this.hass}
          .value=${tile.image}
          label=${t('Picture')}
          placeholder=${theirs ? t('The area’s picture in Home Assistant') : storybook ? t('None, the room is drawn') : t('None')}
          @image-change=${(e: CustomEvent<string>) => this._set({ image: e.detail })}
        ></luxframe-image-input>
        ${tile.image || theirs
          ? html`<luxframe-image-input
              .hass=${this.hass}
              .value=${tile.image_off}
              label=${t('When its lights are off')}
              placeholder=${t('The picture, dimmed')}
              @image-change=${(e: CustomEvent<string>) => this._set({ image_off: e.detail })}
            ></luxframe-image-input>`
          : nothing}
      </div>
      <p class="muted hint">
        ${storybook
          ? t('A picture here shows in place of the drawing.')
          : theirs
          ? t('Without one here, the room shows the picture set for its area in Home Assistant’s settings.')
          : t('Or give the area a picture in Home Assistant’s area settings, and every tile for the room shows it.')}
      </p>
      ${this._renderRules(tile.images, undefined, (images) => this._set({ images }))}
    `;
  }

  /** What holding it and tapping it twice do, in place of what it does on its own. */
  private _renderGestures(tile: TileActions, entity: string | undefined) {
    const rows = (key: keyof TileActions, label: string, usual: string, none: boolean) =>
      actionRows({
        hass: this.hass,
        label,
        action: tile[key],
        entity,
        pages: this.pages,
        usual,
        none,
        choosing: this._choosing[key],
        choose: (kind) => (this._choosing = { ...this._choosing, [key]: kind }),
        set: (action) => this._set({ [key]: action }),
      });
    return html`
      <h3>${t('Hold and double tap')}</h3>
      <div class="group">
        ${rows('hold_action', t('Hold'), this.holdEdits ? t('Starts editing') : t('Opens its controls'), true)}
        ${rows('double_tap_action', t('Double tap'), t('Nothing special'), false)}
      </div>
      ${(tile.hold_action && this.holdEdits) || tile.double_tap_action
        ? html`<p class="muted hint">
            ${tile.hold_action && this.holdEdits ? t('To start editing, hold the page’s title or the space around the tiles.') : nothing}
            ${tile.double_tap_action
              ? t('A single tap now waits a quarter of a second, in case there’s a second.')
              : nothing}
          </p>`
        : nothing}
    `;
  }

  private _fire(name: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }

  /** Sets the tile's size; on the phone, its phone size, cleared when it draws as the tablet's would. */
  private _setSize(size: ReturnType<typeof sizeFor>): void {
    if (!this.phone) return this._set({ size });
    const { phone: _, ...tablet } = normalizeTile(this.tile!);
    const [w, h] = spanOf(tablet, this.columns);
    const [nw, nh] = spanOf({ ...tablet, size }, this.columns);
    this._fire('change', { tile: withPhone(this.tile!, { size: w === nw && h === nh ? undefined : size }) });
  }

  /** Sets fields on the tile; a plain entity tile stays a bare id when it can. */
  private _set(changes: Partial<Record<string, unknown>>): void {
    const next: Record<string, unknown> = { ...normalizeTile(this.tile!), ...changes };
    for (const [key, value] of Object.entries(next)) if (value === undefined || value === '') delete next[key];
    const keys = Object.keys(next).filter((k) => k !== 'type');
    const plain = (next.type ?? 'entity') === 'entity' && keys.length === 1 && keys[0] === 'entity';
    this._fire('change', { tile: plain ? (next.entity as string) : (next as unknown as GridTileConfig) });
  }

  private _stepper(label: string, value: number, max: number, set: (v: number) => void) {
    return html`<div class="setting">
      <span>${label}</span>
      <div class="stepper" role="group" aria-label=${label}>
        <button aria-label=${t('Less {what}', { what: lower(label) })} ?disabled=${value <= 1} @click=${() => set(value - 1)}>−</button>
        <output>${value}</output>
        <button aria-label=${t('More {what}', { what: lower(label) })} ?disabled=${value >= max} @click=${() => set(value + 1)}>+</button>
      </div>
    </div>`;
  }

  /** Its size: a preset, or any width and height in grid cells. */
  private _renderSize(size: ReturnType<typeof sizeOf>, w: number, h: number) {
    return html`
      <h3>${this.phone ? t('Size on the phone') : t('Size')}</h3>
      <div class="row" role="group" aria-label=${this.phone ? t('Size on the phone') : t('Size')}>
        ${SIZES.map(
          (s) => html`<button
            class="chip size ${size === s.size ? 'on' : ''}"
            aria-pressed=${size === s.size}
            @click=${() => this._setSize(s.size)}
          >
            <span class="shape" style="--w: ${s.w}; --h: ${s.h}" aria-hidden="true"></span>
            ${t(s.label)}
          </button>`,
        )}
      </div>
      <div class="settings">
        ${this._stepper(t('Width'), w, Math.max(1, this.columns), (v) => this._setSize(sizeFor(v, h)))}
        ${this._stepper(t('Height'), h, MAX_ROWS, (v) => this._setSize(sizeFor(w, v)))}
      </div>
      ${this.phone
        ? html`<p class="muted hint">${t('Its size and place here are the phone’s; the tablet keeps its own.')}</p>`
        : nothing}
    `;
  }

  protected render() {
    if (!this.tile) return nothing;
    const tile = normalizeTile(this.tile);
    // On the phone, the size it has there.
    const placed = this.phone && tile.phone?.size ? { ...tile, size: tile.phone.size } : tile;
    const size = sizeOf(placed);
    const [w, h] = spanOf(placed, this.columns);
    const hidden = this.phone && !!tile.phone?.hidden;
    const kind = tile.type ?? 'entity';
    const named = NAMED.has(kind);
    const titled = hasTitle(tile, this._theme.theme, shapeOf(placed, w, h));
    const entity = 'entity' in tile ? tile.entity : undefined;
    const switchable = !this.listed && (kind === 'entity' || kind === 'switch') && !!entity && SWITCHABLE.has(domainOf(entity));
    // Ones with a choice of what a tap does have the rest beside it.
    const tapped = kind === 'entity' || kind === 'switch' || kind === 'button';
    // The live weather has no name unless it's given one.
    const fallbackName = kind === 'live-weather' ? t('None') : entity ? resolve(this.hass, entity).name : tileLabel(this.hass, { ...tile, name: undefined } as GridTileConfig);

    return html`
      ${this.listed ? nothing : this._renderSize(size, w, h)}

      ${named || titled ? html`<h3>${named ? t('Name') : t('Title')}</h3>` : nothing}
      ${named
        ? html`<input
              type="text"
              aria-label=${t('Name')}
              placeholder=${fallbackName}
              .value=${'name' in tile ? (tile.name ?? '') : ''}
              @change=${(e: Event) => this._set({ name: (e.target as HTMLInputElement).value.trim() })}
            />`
        : nothing}
      ${titled
        ? html`<div class="group">
            ${switchRow(t('Show it on the tile'), tile.show_name !== false, (on) => this._set({ show_name: on ? undefined : false }))}
          </div>`
        : nothing}

      ${this._theme.storybook && DRAWN.has(kind) ? this._renderDrawing(tile as DrawnTile) : nothing}

      ${kind === 'entity' || kind === 'switch' || kind === 'button' ? this._renderIcon(tile as EntityTileConfig | ButtonTileConfig, kind !== 'button') : nothing}

      ${switchable
        ? html`<h3>${t('A tap')}</h3>
            <div class="row" role="group" aria-label=${t('A tap')}>
              <button class="chip ${kind === 'entity' ? 'on' : ''}" aria-pressed=${kind === 'entity'}
                @click=${() => this._set({ type: undefined })}>${t('Opens its controls')}</button>
              <button class="chip ${kind === 'switch' ? 'on' : ''}" aria-pressed=${kind === 'switch'}
                @click=${() => this._set({ type: 'switch' })}>${t('Turns it on and off')}</button>
            </div>
            <p class="muted hint">
              ${kind === 'switch'
                ? t('Anywhere on the tile. Drag up or down to dim; a dimmed light shows its level.')
                : t('Tap the icon to turn it on and off. Drag up or down to dim.')}
            </p>`
        : nothing}

      ${kind === 'button' ? this._renderButton(tile as ButtonTileConfig) : nothing}

      ${tapped ? this._renderGestures(tile, entity) : nothing}

      ${kind === 'entity' && entity && (domainOf(entity) === 'scene' || domainOf(entity) === 'script')
        ? this._renderTracking(tile as EntityTileConfig)
        : nothing}

      ${kind === 'entity' || kind === 'switch' ? this._renderPictures(tile as EntityTileConfig | SwitchTileConfig) : nothing}

      ${kind === 'room' ? this._renderRoom(tile as RoomTileConfig) : nothing}

      ${kind === 'laundry' ? laundryRows(this.hass, tile as LaundryTileConfig, (changes) => this._set(changes)) : nothing}

      ${kind === 'lights' ? lightsRows(this.hass, tile as LightsTileConfig, (changes) => this._set(changes)) : nothing}

      ${kind === 'lock'
        ? lockRows(this.hass, tile as LockTileConfig, doorOf(this.hass, tile as LockTileConfig), this._theme.storybook, (changes) => this._set(changes))
        : nothing}

      ${kind === 'live-weather' ? liveWeatherRows(this.hass, tile as LiveWeatherTileConfig, (changes) => this._set(changes)) : nothing}

      ${kind === 'calendar' ? calendarRows(this.hass, tile as CalendarTileConfig, this._theme.theme, (changes) => this._set(changes)) : nothing}

      ${kind === 'now-playing'
        ? html`<h3>${t('Picture')}</h3>
            <div class="settings">
              <luxframe-image-input
                .hass=${this.hass}
                .value=${(tile as NowPlayingTileConfig).image}
                label=${t('When there’s no artwork')}
                placeholder=${t('The one under Customize → Look, or none')}
                @image-change=${(e: CustomEvent<string>) => this._set({ image: e.detail })}
              ></luxframe-image-input>
            </div>`
        : nothing}

      ${kind === 'card' ? this._renderCard(tile as CardTileConfig) : nothing}

      ${kind === 'energy' ? this._renderEnergy(tile as EnergyTileConfig) : nothing}

      ${kind === 'santa' ? html`<h3>${t('Santa')}</h3>${santaRows(tile as SantaTileConfig, (changes) => this._set({ ...changes }))}` : nothing}

      ${kind === 'camera'
        ? html`<h3>${t('Video')}</h3>
            <div class="group">
              ${switchRow(t('Live video'), !!(tile as CameraTileConfig).live, (on) => this._set({ live: on || undefined }), t(LIVE_NOTE))}
            </div>`
        : nothing}

      ${kind === 'photo'
        ? html`<luxframe-photo-settings
            .hass=${this.hass}
            .value=${tile as PhotoTileConfig}
            @change=${(e: CustomEvent<PhotoSettings>) => this._set({ ...e.detail })}
          ></luxframe-photo-settings>`
        : nothing}

      ${tapped || kind === 'card' ? nothing : this._renderGestures(tile, entity)}

      <h3>${t('Shows')}</h3>
      <div class="row">
        <span class="shows">${entity ? fallbackName : tileLabel(this.hass, tile)}</span>
        <button class="chip" @click=${() => this._fire('replace')}>${t('Change…')}</button>
      </div>

      ${this.asks !== undefined && entity && WORKED.includes(domainOf(entity))
        ? html`<h3>${t('PIN')}</h3>
            <div class="group">
              ${switchRow(t('Ask for the PIN'), this.asks, (on) => this._fire('asks', { entity, on }), t('Before using it, here or anywhere else'))}
            </div>`
        : nothing}

      <h3>${this.phone ? t('Position on the phone') : t('Position')}</h3>
      <div class="row">
        <button class="chip" ?disabled=${this.first} @click=${() => this._fire('move', -1)}>${t('Move earlier')}</button>
        <button class="chip" ?disabled=${this.last} @click=${() => this._fire('move', 1)}>${t('Move later')}</button>
      </div>

      <div class="row end">
        ${this.phone
          ? html`<button class="chip" @click=${() => this._fire('hide')}>
              ${hidden ? t('Show on the phone') : t('Hide on the phone')}
            </button>`
          : nothing}
        <button class="chip danger" @click=${() => this._fire('remove')}>${this.listed ? t('Remove') : t('Remove tile')}</button>
      </div>
    `;
  }

  static styles = [
    editorStyles,
    rowStyles,
    css`
      input + .group {
        margin-top: 8px;
      }

      /* A calendar's color, to tap for another; a ring where it has none. */
      .calendar-color {
        position: relative;
        flex: none;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: var(--swatch);
        box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--lf-text) 30%, transparent);
      }

      .calendar-color input {
        position: absolute;
        inset: -7px;
        width: 44px;
        height: 44px;
        padding: 0;
        opacity: 0;
        cursor: pointer;
      }

      .calendar-color:focus-within {
        outline: 3px solid var(--lf-text);
        outline-offset: 2px;
      }

      .size {
        display: inline-flex;
        align-items: center;
        gap: 10px;
      }

      .settings {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 12px;
      }

      .off-icon {
        margin-top: 12px;
      }

      .row.fit {
        margin-top: 12px;
      }

      .setting {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 17px;
      }

      .shape {
        width: calc(var(--w) * 7px);
        height: calc(var(--h) * 7px);
        border-radius: 3px;
        border: 2px solid currentColor;
      }

      .shows {
        flex: 1;
        min-width: 0;
        font-size: 17px;
      }

      .end {
        margin-top: 24px;
      }

      textarea {
        box-sizing: border-box;
        width: 100%;
        min-height: 180px;
        padding: 12px 14px;
        border: 0;
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
        color: inherit;
        font: 14px/1.5 ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
        resize: vertical;
        tab-size: 2;
      }

      .hint {
        margin: 8px 0 0;
        font-size: 15px;
      }

      .error {
        margin: 8px 0 0;
        color: var(--lf-danger);
        font-size: 15px;
      }
    `,
  ];
}

define('luxframe-tile-editor', LuxFrameTileEditor);
