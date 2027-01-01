import { LitElement, css, html, nothing, svg, type PropertyValues } from 'lit';
import { guard } from 'lit/directives/guard.js';
import { styleMap } from 'lit/directives/style-map.js';
import { define } from '../define';
import { formatDuration } from '../detail/timer';
import { numberFormat } from '../formats';
import { decimal, locale, rich, t, tn } from '../i18n';
import { icon } from '../icons';
import { OnScreen } from '../on-screen';
import type { HomeAssistant, SantaOptions } from '../types';
import { loadArt, type Art } from './art';
import { herdStyles, renderHerd } from './herd';
import {
  WORLD,
  clearOf,
  facing,
  followCamera,
  legPath,
  mixCameras,
  nearestTurn,
  placeLabels,
  project,
  roomFor,
  toScreen,
  turnedClear,
  worldCamera,
  type Camera,
  type Edges,
  type Point,
} from './map';
import { NORTH_POLE, distanceKm, nearestStop, santaAt, type LatLng, type Santa, type Stop } from './route';
import { hitched, reachOf, renderDeer, renderReins, teamStyles, type Team } from './team';
import { tracker, type Clock } from './tracker';

// The scene follows Google Santa Tracker's own, Copyright Google LLC, by way of
// Santa Tracker for Home Assistant, Copyright 2026 Shaun Lim, both Apache
// License 2.0; see art/santa/NOTICE.md.

/** The map is drawn this much past each edge of the screen, as a part of it, then slid along under Santa. */
const PAST = 0.25;
/** And drawn afresh once it has slid this far. */
const SLID = 0.22;
/** Between following him and the whole world. */
const ZOOM_MS = 1200;
/** How often the map moves on: he covers a pixel or two a second. */
const FLY_MS = 100;
/** Stops behind him with a marker, and legs of the line. */
const TRAIL = 20;
/** Home, the middle of his sleigh is this far from the top, in ems: enough for the North Pole beside him. */
const HOME_TOP = 9;
/** And there's this much more sea above the map, so they don't stand on Alaska. */
const HOME_SEA = 6;
/** Home's stop stops being promised this long before he's there: he only comes to those asleep. */
const HUSH_MS = 10 * 60_000;
/** The village is drawn on a stage this size, and this is the part to keep in sight. */
const STAGE = { w: 2040, h: 1050, x: 1020, y: 650 };

const VILLAGE = [
  '1', '2', '3', '4', 'elf-glitch-front', 'elfbike1', 'elfbike2', 'elfbike3', 'elfbike4', 'elfbike5', 'elfbike6',
  'elfboard1', 'elfboard2', 'elfchair', 'elfchair-wheel', 'elfski1', 'elfski2', 'snowman-build-bottom',
  'snowman-build-top', 'tree', 'tree-elf', 'waterspout-bottom', 'waterspout-top',
];
const RIDERS = ['elfbike4', 'elfbike6', 'elfbike2', 'elfbike3', 'elfbike5', 'elfbike1', 'elfchair', 'elfboard1', 'elfboard2'];
const PIN =
  'M7.1 3.6C7.1 1.8 5.6.3 3.8.3 2 .3.5 1.8.5 3.6c0 .9.3 1.6.9 2.2l2.5 3.1 2.5-3.1c.3-.5.7-1.3.7-2.2zM3.7 4.8c-.6 0-1.2-.5-1.2-1.2 0-.6.5-1.2 1.2-1.2.6 0 1.2.5 1.2 1.2 0 .7-.6 1.2-1.2 1.2z';

const place = ({ x, y }: Point) => styleMap({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` });
const ease = (n: number) => (n < 0.5 ? 4 * n ** 3 : 1 - (2 - 2 * n) ** 3 / 2);
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where home is, as Home Assistant has it. */
export function homeOf(hass: HomeAssistant | undefined): LatLng | undefined {
  const { latitude, longitude } = hass?.states['zone.home']?.attributes ?? {};
  return typeof latitude === 'number' && typeof longitude === 'number' ? [latitude, longitude] : undefined;
}

/** "8,214 km", or miles where Home Assistant is in those. */
export function distanceText(hass: HomeAssistant | undefined, km: number): string {
  const miles = hass?.config?.unit_system?.length === 'mi';
  return numberFormat(locale(hass), { style: 'unit', unit: miles ? 'mile' : 'kilometer', maximumFractionDigits: 0 }).format(
    miles ? km / 1.609344 : km,
  );
}

/** "4:05", "3:12:40", or with days to go "12d 3h 5m". */
export function countdown(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 24 * 60) return formatDuration(ms / 1000);
  return t('{d}d {h}h {m}m', { d: Math.floor(minutes / 1440), h: Math.floor(minutes / 60) % 24, m: minutes % 60 });
}

/** "in about 3.5 hours". */
export function inAbout(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return tn('in about {n} minute', 'in about {n} minutes', minutes);
  const hours = Math.round(minutes / 30) / 2;
  return tn('in about {n} hour', 'in about {n} hours', hours, { n: decimal(hours) });
}

const cityOf = ({ city, region }: Stop) => [city, region].filter(Boolean).join(', ');

/** Something the panel says. */
interface Fact {
  label: string;
  value: string;
}

export interface Facts {
  /** One above another. */
  main: Fact[];
  /** Side by side under those: where he's going, and how long till then. */
  next?: [Fact, Fact];
  note?: string;
}

/** What there is to say about Santa now. */
export function factsOf(hass: HomeAssistant | undefined, stops: Stop[], santa: Santa, { t: now, speed }: Clock): Facts {
  const home = homeOf(hass);
  const left = (time: number) => (time - now) / speed;
  const gifts = { label: t('Gifts delivered'), value: numberFormat(locale(hass)).format(santa.presents) };
  const distance = home && { label: t('Distance from home'), value: distanceText(hass, distanceKm(home, santa.at)) };
  if (santa.status === 'before') {
    return { main: [{ label: t('Takeoff in'), value: countdown(left(stops[0].departure)) }, ...(distance ? [distance] : [])] };
  }
  if (santa.status === 'landed') return { main: [gifts], note: t('See you next year!') };
  const near = home ? left(nearestStop(stops, home).arrival) : 0;
  const stop = stops[santa.to];
  const there = santa.status === 'stopped';
  return {
    main: [...(near > HUSH_MS ? [{ label: t('Near you'), value: inAbout(near) }] : []), gifts, ...(distance ? [distance] : [])],
    next: [
      { label: there ? t('Current stop') : t('Next stop'), value: cityOf(stop) },
      {
        label: there ? t('Leaving in') : t('Arriving in'),
        value: countdown(left(there ? stop.departure : stop.arrival)),
      },
    ],
  };
}

interface Zoom {
  from: Camera;
  start: number;
}

/**
 * Santa: his village with a countdown until he takes off on Christmas Eve,
 * then his sleigh over the map, wherever it is, with the stops he has made
 * behind him, until he's back at the North Pole.
 *
 * As a `page`, a tap goes between following him and the whole world, or while
 * he's home between the North Pole and his village. With
 * `small`, for a small tile, a line along the bottom says where he's going.
 */
export class LuxFrameSanta extends LitElement {
  static properties = {
    hass: {
      attribute: false,
      // Home Assistant sends one for every change in the house; only these are read here.
      hasChanged: (now?: HomeAssistant, was?: HomeAssistant) =>
        !now || !was || now.states['zone.home'] !== was.states['zone.home'] || now.config !== was.config || now.locale !== was.locale,
    },
    config: { attribute: false },
    page: { type: Boolean, reflect: true },
    small: { type: Boolean, reflect: true },
    _art: { state: true },
    _missing: { state: true },
    _turned: { state: true },
    _size: { state: true },
    _panel: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: SantaOptions;
  declare page: boolean;
  declare small: boolean;
  declare _art?: Art;
  /** luxframe-santa.js isn't there. */
  declare _missing: boolean;
  /** Tapped to the other view: the whole world or following him, and while he's home the North Pole or his village. */
  declare _turned: boolean;
  declare _size?: { w: number; h: number };
  /** The panel's edges, which the sleigh keeps clear of. */
  declare _panel?: Edges;

  private _screen = new OnScreen(this, () => this._wait());
  private _sizer = new ResizeObserver(() => this._measure());
  private _watched?: Element;
  private _off?: () => void;
  private _timer?: number;
  private _frame?: number;

  private _clock: Clock = { t: 0, speed: 1 };
  private _santa?: Santa;
  /** What was last drawn, to tell when a move isn't enough. */
  private _drawn = '';
  /** What the screen shows now, and what the map's layer was drawn for. */
  private _camera?: Camera;
  private _anchor?: Camera;
  private _following?: boolean;
  private _zoom?: Zoom;

  constructor() {
    super();
    this.page = false;
    this.small = false;
    this._missing = false;
    this._turned = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._off = tracker.follow(() => this.requestUpdate());
    this._sizer.observe(this);
    if (!this._art) {
      loadArt().then(
        (art) => ((this._art = art), (this._missing = false)),
        (e) => {
          console.warn('LuxFrame: couldn’t load luxframe-santa.js.', e);
          this._missing = true;
        },
      );
    }
    this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._off?.();
    this._sizer.disconnect();
    this._watched = undefined;
    this._rest();
  }

  private _measure(): void {
    const { clientWidth: w, clientHeight: h } = this;
    if (w && h && (w !== this._size?.w || h !== this._size.h)) this._size = { w, h };
    const panel = this.renderRoot.querySelector<HTMLElement>('.panel');
    const edges = panel ? { right: panel.offsetLeft + panel.offsetWidth, top: panel.offsetTop } : undefined;
    if (edges?.right !== this._panel?.right || edges?.top !== this._panel?.top) this._panel = edges;
  }

  // ---- Time -------------------------------------------------------------------

  private _look(): void {
    const was = this._chapter;
    this._clock = tracker.clock(!!this.config?.preview);
    const { stops } = tracker;
    this._santa = stops && santaAt(stops, this._clock.t);
    // What was tapped for doesn't outlast it: he takes off with the map following him, and tomorrow is the village.
    if (this._chapter !== was) this._turned = false;
  }

  /** Before his flight, on it, or after. */
  private get _chapter(): string | undefined {
    return this._out ? 'out' : this._santa?.status;
  }

  /** On his way round, rather than at the North Pole. */
  private get _out(): boolean {
    return this._santa?.status === 'flying' || this._santa?.status === 'stopped';
  }

  private get _village(): boolean {
    if (!this._santa) return true;
    const usual = this._santa.status === 'before' || this.config?.view === 'village';
    return this._out ? usual : usual !== this._turned;
  }

  /** Whether there's another view to tap to: always, but for a flight that's only to be his village. */
  private get _turns(): boolean {
    return this.page && !!this._santa && !(this._out && this._village);
  }

  private get _follows(): boolean {
    return this._out && (this.config?.view === 'world') === this._turned;
  }

  /** Changes when there's more to do than move the map: each second, for the countdown, and at each stop. */
  private _key(): string {
    return `${this._santa?.status} ${this._santa?.to} ${Math.floor(Date.now() / 1000)}`;
  }

  private _beat = (): void => {
    this._look();
    if (this._key() === this._drawn && this._move()) this._wait();
    else this.requestUpdate();
  };

  private _rest(): void {
    window.clearTimeout(this._timer);
    if (this._frame !== undefined) cancelAnimationFrame(this._frame);
    this._timer = this._frame = undefined;
  }

  /** Waits for the next move: a frame, a tenth of a second or the next second, as much as there is to see. */
  private _wait(): void {
    this._rest();
    if (!this.isConnected || !this._screen.shown || !this._art) return;
    const flying = !this._village && this._santa?.status === 'flying';
    if (this._zoom || (flying && this._clock.speed > 1)) this._frame = requestAnimationFrame(this._beat);
    else this._timer = window.setTimeout(this._beat, flying && this._follows ? FLY_MS : 1005 - (Date.now() % 1000));
  }

  // ---- The camera -------------------------------------------------------------

  private get _middle(): number {
    return homeOf(this.hass)?.[1] ?? 0;
  }

  /** How big he's drawn, as the font size his ems go by. */
  private get _em(): number {
    return this._size!.w >= 768 ? 12 : 8;
  }

  /** Half of what the sleigh takes up. */
  private get _half(): Point {
    return { x: 6 * this._em, y: 5.25 * this._em };
  }

  /** The way he's flying, as drawn, and his reindeer ahead of him: two pairs and Rudolph, or one where there's no room. */
  private get _team(): Team & { way: string } {
    const { w, h } = this._size!;
    const way = facing(this._santa!.heading);
    const upright = way === 'n' || way === 's';
    return { way, ...hitched(way, w < 260 || (upright && h < 200) ? 1 : 2) };
  }

  /** The whole world, with Santa in sight. */
  private _world(): Camera {
    const { w, h } = this._size!;
    if (!this._out) {
      // Home, the North Pole is in the middle, wherever that leaves us.
      const cam = worldCamera(w, h, NORTH_POLE[1]);
      const above = HOME_TOP * this._em - toScreen(project(NORTH_POLE), cam, w, h).y;
      return { ...cam, y: cam.y - Math.min(Math.max(0, above), HOME_SEA * this._em) / cam.scale };
    }
    const { at } = this._santa!;
    if (this.small) return worldCamera(w, h, this._middle, at, this._panel?.top);
    return turnedClear(worldCamera(w, h, this._middle, at), at, this._panel, w, h, this._half);
  }

  /** How far from the middle to keep him: clear of the panel, and with his reindeer in sight. */
  private _offset(): Point {
    const { w, h } = this._size!;
    const offset = clearOf(this._panel, w, h, this._half);
    if (this._santa!.status !== 'flying') return offset;
    return roomFor(offset, reachOf(this._team.deer, this._em), this._panel, w, h);
  }

  /** Points the camera, part of the way through a zoom when there is one. */
  private _aim(): void {
    const { w } = this._size!;
    const follows = this._follows;
    const goal = follows ? followCamera(w, this._santa!.at, this._offset()) : this._world();
    if (this._camera && this._following !== undefined && this._following !== follows && !still()) {
      this._zoom = { from: this._camera, start: performance.now() };
    }
    this._following = follows;
    const done = this._zoom ? (performance.now() - this._zoom.start) / ZOOM_MS : 1;
    if (done >= 1) this._zoom = undefined;
    this._camera = this._zoom ? mixCameras(this._zoom.from, goal, ease(done)) : goal;
  }

  /** How far the map's layer is from where the camera is now, in pixels, and how much bigger it has to be. */
  private _slide(anchor: Camera): Point & { scale: number } {
    const cam = this._camera!;
    return {
      x: (anchor.x - nearestTurn(cam.x, anchor.x)) * cam.scale,
      y: (anchor.y - cam.y) * cam.scale,
      scale: cam.scale / anchor.scale,
    };
  }

  /** Whether the layer as it's drawn will do. While zooming, it's the whole world's, enlarged. */
  private _covers(anchor: Camera): boolean {
    const { w, h } = this._size!;
    if (this._zoom) return Math.abs(anchor.scale - w / WORLD) < 1e-6;
    const { x, y, scale } = this._slide(anchor);
    return Math.abs(scale - 1) < 1e-6 && Math.abs(x) < w * SLID && Math.abs(y) < h * SLID;
  }

  /** Moves everything to where it is now, without drawing it again. False when it has to be. */
  private _move(): boolean {
    if (this._village || !this._size || !this._art) return true;
    this._aim();
    if (!this._anchor || !this._covers(this._anchor)) return false;
    const { w, h } = this._size;
    const root = this.renderRoot;
    const layer = root.querySelector<HTMLElement>('.world');
    const sleigh = root.querySelector<HTMLElement>('.santa');
    if (!layer || !sleigh) return false;
    const { x, y, scale } = this._slide(this._anchor);
    layer.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale})`;
    root.querySelector('.root')?.classList.toggle('zooming', !!this._zoom);
    const santa = this._santa!;
    const at = this._out ? toScreen(project(santa.at), this._camera!, w, h) : this._pole(this._camera!, w, h);
    sleigh.style.transform = `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px)`;
    if (this._out) {
      const behind = tracker.stops![santa.status === 'stopped' ? santa.to : santa.from].at;
      root.querySelector('.leg path')?.setAttribute('d', legPath(santa.at, behind, this._camera!, w, h));
      // The next stop's name goes once he or a reindeer is over it, rather than showing either side of them.
      const name = root.querySelector<HTMLElement>('.next');
      if (name) {
        const stop = toScreen(project(tracker.stops![santa.to].at), this._camera!, w, h);
        const em = this._em;
        const covers = (x: number, y: number, half: number) =>
          Math.abs(stop.x - at.x - x * em) < half * em + 45 && Math.abs(stop.y - 22 - at.y - y * em) < 2.6 * em + 10;
        name.classList.toggle('under', covers(0, 0, 3.6) || this._team.deer.some(({ x, y }) => covers(x, y, 2)));
      }
    }
    return true;
  }

  /** The North Pole: off the top of the whole world, so kept in sight while he's home. */
  private _pole(cam: Camera, w: number, h: number): Point {
    const { x, y } = toScreen(project(NORTH_POLE), cam, w, h);
    return { x, y: this._out ? y : Math.max(y, HOME_TOP * this._em) };
  }

  protected willUpdate(): void {
    this._look();
    this._drawn = this._key();
    if (!this._size || this._village) {
      this._camera = this._anchor = this._zoom = this._following = undefined;
      return;
    }
    this._aim();
    if (this._anchor && this._covers(this._anchor)) return;
    this._anchor = this._zoom ? this._world() : this._camera;
  }

  protected updated(changed: PropertyValues): void {
    const panel = this.renderRoot.querySelector('.panel') ?? undefined;
    if (panel !== this._watched) {
      if (this._watched) this._sizer.unobserve(this._watched);
      if (panel) this._sizer.observe(panel);
      this._watched = panel;
    }
    if (changed.has('_size')) this._measure();
    this._move();
    this._wait();
  }

  private _turn = (): void => {
    if (this._turns) this._turned = !this._turned;
  };

  // ---- Drawing ------------------------------------------------------------------

  private _renderVillage(art: Art, { w, h }: { w: number; h: number }) {
    const scale = Math.max(w / STAGE.w, h / STAGE.h);
    const at = (size: number, stage: number, focus: number) => Math.min(0, Math.max(size - stage * scale, size / 2 - focus * scale));
    const stage = {
      ...Object.fromEntries(VILLAGE.map((name) => [`--img-${name}`, `url("${art.url(`village/${name}.svg`)}")`])),
      transform: `translate(${at(w, STAGE.w, STAGE.x)}px, ${at(h, STAGE.h, STAGE.y)}px) scale(${scale})`,
    };
    return html`<style>${art.village}</style>
      <div class="stage" style=${styleMap(stage)}>
        <div class="layer layer1"></div>
        <div class="layer layer2"><div class="elfski1"></div><div class="elfski2"></div></div>
        <div class="layer layer3">
          <div class="elf-glitch-front"></div>
          ${RIDERS.map((name) => html`<div class=${name}></div>`)}
        </div>
        <div class="layer layer4">
          <div class="peekaboo"><div class="peekaboo-elf"></div><div class="peekaboo-tree"></div></div>
          <div class="waterspout"><div class="waterspout-bottom"></div><div class="waterspout-top"></div></div>
          <div class="snowman-build"><div class="snowman-build-bottom"></div><div class="snowman-build-top"></div></div>
        </div>
      </div>`;
  }

  /** The map and all that stays put on it, for the camera at `cam`. */
  private _renderWorld(art: Art, cam: Camera, size: { w: number; h: number }) {
    const [w, h] = [size.w * (1 + 2 * PAST), size.h * (1 + 2 * PAST)];
    const at = (p: LatLng) => toScreen(project(p), cam, w, h);
    // As many worlds side by side as can be seen.
    const reach = w / 2 / cam.scale;
    const worlds = [-WORLD, 0, WORLD].filter((x) => x < cam.x + reach && x + WORLD > cam.x - reach);
    const home = homeOf(this.hass);
    const pole = this._cloud(cam, w, h);
    const em = this._em;
    const taken = this._out ? undefined : { left: pole.x - 15 * em, right: pole.x + 15 * em, top: pole.y - 8 * em, bottom: pole.y + 9 * em };
    return html`<svg width=${w} height=${h} viewBox="0 0 ${w} ${h}" aria-hidden="true">
        <defs><path id="land" d=${art.land}></path></defs>
        <g class="land" transform="translate(${w / 2} ${h / 2}) scale(${cam.scale}) translate(${-cam.x} ${-cam.y})">
          ${worlds.map((x) => svg`<use href="#land" x=${x}></use>`)}
          <rect x=${-WORLD} y=${WORLD - 4} width=${3 * WORLD} height=${WORLD}></rect>
        </g>
        ${this._out ? this._renderRoute(cam, w, h) : nothing}
      </svg>
      ${placeLabels(art.labels, cam, w, h, taken).map((l) => html`<span class="label ${l.kind}" style=${place(l)}>${l.name}</span>`)}
      ${this._out ? this._renderStops(art, at) : nothing}
      ${home
        ? html`<svg class="pin" width="20" height="26" viewBox="0 0 8 9" style=${place(at(home))} aria-hidden="true">
            <path d=${PIN}></path>
          </svg>`
        : nothing}
      <img class=${this._out ? 'cloud' : 'floe'} src=${art.url(this._out ? 'northpole.png' : 'floe.svg')} style=${place(pole)} alt="" />`;
  }

  /** The North Pole's cloud on the layer, whose edges are past the screen's. */
  private _cloud(cam: Camera, w: number, h: number): Point {
    const { w: sw, h: sh } = this._size!;
    const { x, y } = this._pole(cam, sw, sh);
    return { x: x + (w - sw) / 2, y: y + (h - sh) / 2 };
  }

  /** How many stops he has finished with or is at, his own left out. */
  private get _visited(): number {
    return this._santa!.status === 'stopped' ? this._santa!.to : this._santa!.from;
  }

  /** The line behind him, and with the whole world in sight, every stop: done, or still to come. */
  private _renderRoute(cam: Camera, w: number, h: number) {
    const stops = tracker.stops!;
    const done = this._visited;
    const legs = Array.from({ length: Math.min(TRAIL - 1, done) }, (_, i) => {
      const d = legPath(stops[done - i].at, stops[done - i - 1].at, cam, w, h);
      return svg`<path class="trail" d=${d} opacity=${1 - (i + 1) / TRAIL}></path>`;
    });
    if (this._follows) return legs;
    const dots = stops.slice(1, -1).map(({ at }, i) => {
      const { x, y } = toScreen(project(at), cam, w, h);
      return svg`<circle class=${i < done ? 'stop done' : 'stop'} cx=${x.toFixed(1)} cy=${y.toFixed(1)} r="2.4"></circle>`;
    });
    return [...dots, ...legs];
  }

  /** Close up, a marker on each stop he has just made, and the next one's name. */
  private _renderStops(art: Art, at: (p: LatLng) => Point) {
    if (!this._follows) return nothing;
    const stops = tracker.stops!;
    const { status, to } = this._santa!;
    const done = this._visited;
    const made = stops.slice(Math.max(1, done - TRAIL + 1), done + (status === 'stopped' ? 0 : 1));
    return html`${made.map((s) => html`<img class="marker" src=${art.url('marker.png')} style=${place(at(s.at))} alt="" />`)}
      ${status === 'flying' ? html`<span class="next" style=${place(at(stops[to].at))}>${stops[to].city}</span>` : nothing}`;
  }

  private _renderSanta(art: Art) {
    const { status, to } = this._santa!;
    const image = (path: string) => styleMap({ backgroundImage: `url("${art.url(`sleigh/${path}`)}")` });
    if (status === 'stopped') return html`<div class="santa"><div class="chimney" style=${image(`chimney${to % 2}.gif`)}></div></div>`;
    const team = this._out ? this._team : undefined;
    const way = team?.way ?? 's';
    const sleigh = html`<div class="sleigh ${status}" style=${styleMap({ '--effects': `url("${art.url('sleigh/effects.svg')}")` })}>
      <div class="back" style=${image(`sleigh-${way}-back.svg`)}></div>
      <div class="rider" style=${image(`sleigh-${way}-santa.svg`)}></div>
      <div class="front" style=${image(`sleigh-${way}-front.svg`)}></div>
    </div>`;
    if (!team) {
      const herd = (near: boolean) => renderHerd(art, near, this._size!.w < 260);
      return html`<div class="santa"><div class="ride home">${herd(false)}${sleigh}${herd(true)}</div></div>`;
    }
    const pulling = html`${renderReins(team.reins)}${renderDeer(art, team.deer)}`;
    return html`<div class="santa"><div class="ride">${team.over ? nothing : pulling}${sleigh}${team.over ? pulling : nothing}</div></div>`;
  }

  private _renderMap(art: Art, size: { w: number; h: number }) {
    const anchor = this._anchor!;
    const drawnFor = [art, anchor, tracker.stops, this._santa!.status, this._santa!.to, this._follows, String(homeOf(this.hass)), size];
    return html`<div class="world" style="inset: ${-PAST * 100}%">${guard(drawnFor, () => this._renderWorld(art, anchor, size))}</div>
      <svg class="leg" aria-hidden="true">${this._out ? svg`<path class="trail"></path>` : nothing}</svg>
      ${this._renderSanta(art)}`;
  }

  private _renderPanel() {
    if (!this._santa) return tracker.lost ? html`<div class="panel"><p>${t('Santa’s signal is lost')}</p></div>` : nothing;
    const { main, next, note } = factsOf(this.hass, tracker.stops!, this._santa, this._clock);
    const fact = ({ label, value }: Fact) => html`<div class="fact"><h4>${label}</h4><p>${value}</p></div>`;
    if (this.small) return html`<div class="panel">${(next ?? main.slice(0, 1)).map(fact)}</div>`;
    return html`<div class="panel ${next ? '' : 'fit'}">
      ${main.map(fact)}
      ${next || note ? html`<hr />` : nothing}
      ${next ? html`<div class="next-stop">${next.map(fact)}</div>` : nothing}
      ${note ? html`<p>${note}</p>` : nothing}
    </div>`;
  }

  /** Where a tap goes. */
  private _renderTurn() {
    const [picture, name] = this._out
      ? this._follows ? ['globe', t('Whole world')] as const : ['target', t('Follow Santa')] as const
      : this._village ? ['snow', t('North Pole')] as const : ['tree', t('Santa’s Village')] as const;
    return html`<button class="turn" aria-label=${name}>${icon(picture, 22)}<span>${name}</span></button>`;
  }

  protected render() {
    const { _art: art, _size: size } = this;
    if (this._missing) {
      return html`<div class="root missing">
        <p>${rich('Santa’s pictures aren’t here. Put `luxframe-santa.js`, from the same release, beside `luxframe.js`.')}</p>
      </div>`;
    }
    if (!art || !size) return html`<div class="root"></div>`;
    const map = !this._village;
    return html`<div class="root ${map ? 'map' : ''} ${map && !this._follows ? 'far' : ''}" @click=${this._turn}>
      ${map ? this._renderMap(art, size) : this._renderVillage(art, size)}
      ${this._renderPanel()}
      ${this._turns ? this._renderTurn() : nothing}
    </div>`;
  }

  static styles = [teamStyles, herdStyles, css`
    :host {
      display: block;
      position: relative;
      height: 100%;
      overflow: hidden;
      container-type: size;
      font-family: var(--lf-font);
      --santa-edge: 12px;
      --santa-bottom: 12px;
    }

    :host([page]) {
      --santa-edge: clamp(12px, 2.4cqi, 28px);
      --santa-bottom: max(var(--santa-edge), var(--lf-nav-room, 48px));
    }

    .root {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #fff8bd;
      -webkit-tap-highlight-color: transparent;
    }

    .root.map {
      background: #8ddfdc;
    }

    .missing {
      display: grid;
      place-items: center;
      padding: 20px;
      color: #333;
      font-size: 17px;
      text-align: center;
    }

    /* From the village to the map and back, not all at once. */
    .stage,
    .world,
    .santa {
      animation: appear 350ms ease-out;
    }

    /* ---- The map ---- */

    .world {
      position: absolute;
      transform-origin: 50% 50%;
      will-change: transform;
    }

    .world > * {
      position: absolute;
      left: 0;
      top: 0;
      pointer-events: none;
      white-space: nowrap;
    }

    .land {
      fill: #ede7dc;
    }

    #land {
      stroke: #cecdc9;
      stroke-width: 0.8px;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
    }

    .leg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }

    .trail {
      fill: none;
      stroke: #22a528;
      stroke-width: 2.5px;
      stroke-linecap: round;
    }

    .stop {
      fill: #fff;
      stroke: #b9b3a6;
      stroke-width: 0.8px;
    }

    .stop.done {
      fill: #22a528;
      stroke: #fff;
    }

    .label {
      translate: -50% -50%;
      font-size: 12px;
      line-height: 14px;
      color: #666;
    }

    .label.ocean {
      color: #4f8f8c;
      letter-spacing: 2px;
    }

    .marker {
      width: 15px;
      height: 18px;
      translate: -50% -100%;
    }

    .cloud {
      width: 110px;
      translate: -50% -50%;
    }

    /* Room on it for all of them, with the middle of the sleigh 78 down its 168. */
    .floe {
      width: 30em;
      translate: -50% -46.4%;
      font-size: 8px;
    }

    .pin {
      translate: -50% -100%;
      fill: #db4437;
    }

    .next {
      translate: -50% calc(-100% - 10px);
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      color: #333;
      background: #fff;
      box-shadow: 0 1px 2px rgb(0 0 0 / 20%);
    }

    /* Enlarged with the map as it zooms, these would only be a blur. */
    .label,
    .marker,
    .next,
    .stop,
    .cloud,
    .pin {
      transition: opacity 200ms;
    }

    .zooming :is(.label, .marker, .next, .stop, .cloud, .pin) {
      opacity: 0;
      transition: none;
    }

    .next.under {
      opacity: 0;
    }

    /* ---- The sleigh ---- */

    .santa {
      position: absolute;
      left: 0;
      top: 0;
      translate: -50% -50%;
      display: grid;
      place-items: center;
      width: 8.5em;
      height: 10.5em;
      font-size: 8px;
      pointer-events: none;
    }

    /* Over the whole world he'd cover half a continent. Not on .santa itself, whose place it would scale too. */
    .far .santa > div:not(.home) {
      scale: 0.75;
    }

    .chimney {
      width: 95px;
      height: 83px;
      background: center / contain no-repeat;
      filter: drop-shadow(0 1px 1px rgb(0 0 0 / 25%));
    }

    .ride,
    .sleigh {
      position: absolute;
      inset: 0;
    }

    .sleigh {
      filter: drop-shadow(2px 4px 1px rgb(0 0 0 / 25%));
    }

    .sleigh div {
      position: absolute;
      inset: 0;
      background: center / 85% no-repeat;
      will-change: transform;
      animation: santa-bob 6s infinite ease-in-out;
      animation-play-state: var(--lf-play, running);
    }

    .sleigh .rider {
      animation-name: sleigh-bob;
    }

    .sleigh.flying .rider::after {
      content: '';
      position: absolute;
      left: 0;
      top: 66%;
      width: 100%;
      height: 52%;
      background: var(--effects) 50% 0 no-repeat;
    }

    @container (min-width: 768px) {
      .santa,
      .floe {
        font-size: 12px;
      }

      .chimney {
        width: 142px;
        height: 124px;
      }

      .sleigh {
        filter: drop-shadow(3px 6px 1px rgb(0 0 0 / 25%));
      }
    }

    @keyframes appear {
      from { opacity: 0; }
    }

    @keyframes sleigh-bob {
      0%, 100% { transform: translateY(0); }
      10% { transform: translateY(-3px); }
      20% { transform: translateY(3px); }
      30% { transform: translateY(-2px); }
      40% { transform: translateY(2px); }
      55% { transform: translateY(-6px); }
      65% { transform: translateY(7px); }
      80% { transform: translateY(-3px); }
      90% { transform: translateY(3px); }
    }

    @keyframes santa-bob {
      0%, 100% { transform: translateY(0); }
      10% { transform: translateY(-4px); }
      20% { transform: translateY(4px); }
      30% { transform: translateY(-3px); }
      40% { transform: translateY(3px); }
      55% { transform: translateY(-7px); }
      65% { transform: translateY(8px); }
      80% { transform: translateY(-4px); }
      90% { transform: translateY(4px); }
    }

    /* ---- What's said about him ---- */

    .panel {
      position: absolute;
      left: var(--santa-edge);
      bottom: var(--santa-bottom);
      box-sizing: border-box;
      width: 17.5em;
      max-width: calc(100% - 2 * var(--santa-edge));
      padding: 0.6em 0.95em 0.7em;
      border-radius: min(var(--lf-radius), 0.9em);
      font-size: clamp(13px, 1.5cqi, 20px);
      line-height: 1.2;
      color: #eefda5;
      text-shadow: 0 1px 2px rgb(0 45 28 / 70%), 0 0 1px rgb(0 45 28 / 70%);
      /* Green glass, clear enough to see who's behind it. It isn't blurred: that would hide them, and there's always something moving there to blur again. */
      --glass: 62%;
      background: linear-gradient(165deg, rgb(255 255 255 / 14%), transparent 45%), rgb(0 134 82 / var(--glass));
      box-shadow:
        inset 0 0 0 1px rgb(255 255 255 / 28%),
        inset 0 1px 0 rgb(255 255 255 / 40%),
        0 6px 18px rgb(0 50 30 / 22%);
    }

    /* Only names on the map are behind it there, which he's kept clear of. */
    .map .panel,
    :host([small]) .panel {
      --glass: 76%;
    }

    /* No more of the village behind it than it needs. */
    .panel.fit {
      width: auto;
      max-width: min(17.5em, 100% - 2 * var(--santa-edge));
    }

    .panel h4,
    .panel p {
      margin: 0;
      font-size: 1em;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .panel h4 {
      font-size: 0.8em;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: #fff;
    }

    .fact + .fact {
      margin-top: 0.5em;
    }

    .panel hr {
      height: 1px;
      margin: 0.6em -0.3em;
      border: 0;
      background: rgb(0 0 0 / 14%);
    }

    .next-stop {
      display: flex;
      justify-content: space-between;
      gap: 0.8em;
    }

    .next-stop .fact,
    :host([small]) .fact {
      margin: 0;
      min-width: 0;
    }

    .next-stop .fact:last-child,
    :host([small]) .fact:last-child:not(:first-child) {
      flex: none;
      text-align: right;
    }

    /* A small tile has a line along the bottom instead. */
    :host([small]) .panel {
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      justify-content: space-between;
      gap: 10px;
      width: auto;
      max-width: none;
      padding: 7px 14px 9px;
      border-radius: 0;
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 35%);
    }

    :host([small]) .panel h4 {
      font-size: 10px;
    }

    :host([small]) .panel :is(h4, p) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* The other view: a tap anywhere does the same. */
    .turn {
      position: absolute;
      right: var(--santa-edge);
      bottom: var(--santa-bottom);
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 48px;
      padding: 0 20px 0 16px;
      border: 0;
      border-radius: 999px;
      font: 600 16px var(--lf-font);
      color: #14532d;
      background: rgb(255 255 255 / 92%);
      box-shadow: 0 2px 6px rgb(0 0 0 / 18%);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }

    /* Its name would be over the panel on a phone. */
    @container (max-width: 560px) {
      .turn {
        padding: 0 13px;
      }

      .turn span {
        display: none;
      }
    }

    .turn:active {
      transform: scale(0.96);
    }

    .turn:focus-visible {
      outline: 3px solid var(--lf-accent);
      outline-offset: 2px;
    }

    @media (prefers-reduced-motion: reduce) {
      .sleigh div,
      .stage,
      .world,
      .santa {
        animation: none;
      }
    }
  `];
}

define('luxframe-santa', LuxFrameSanta);
