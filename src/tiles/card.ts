import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { define } from '../define';
import { t } from '../i18n';
import '../skeleton';
import { DotCard, dotStyles } from '../nothing/card';
import { Story, storyStyles } from '../story/card';
import { paletteStyle } from '../story/palette';
import { glass, tileBase } from '../theme';
import type { CardTileConfig, HomeAssistant, TileSize } from '../types';

export interface CardElement extends HTMLElement {
  hass?: HomeAssistant;
  layout?: string;
  setConfig?(config: Record<string, unknown>): void;
}

/** Home Assistant's picture cards, which crop their picture to an `aspect_ratio`. */
const PICTURE_CARDS = new Set(['picture', 'picture-entity', 'picture-glance', 'picture-elements']);

interface CardHelpers {
  createCardElement(config: Record<string, unknown>): CardElement;
}

declare global {
  interface Window {
    /** Home Assistant's own card factory, there on every dashboard. */
    loadCardHelpers?: () => Promise<CardHelpers>;
  }
}

let helpers: Promise<CardHelpers> | undefined;

/**
 * Home Assistant's cards read these from their surroundings. Under
 * `.themed` the card goes clear so the glass shows through; menus that open
 * from a card get a solid surface in LuxFrame's colors so they stay readable.
 */
export const haThemed = css`
  .themed {
    --ha-card-background: transparent;
    --ha-card-border-width: 0;
    --ha-card-box-shadow: none;
    --ha-card-backdrop-filter: none;
    --ha-card-border-radius: var(--lf-radius);
    --primary-text-color: var(--lf-text);
    --secondary-text-color: var(--lf-muted);
    --card-background-color: var(--lf-sheet);
    --mdc-theme-surface: var(--lf-sheet);
    --divider-color: color-mix(in srgb, var(--lf-text) 14%, transparent);
  }
`;

/** Home Assistant's card factory, or undefined outside Home Assistant. */
export function cardHelpers(): Promise<CardHelpers> | undefined {
  if (!window.loadCardHelpers) return undefined;
  return (helpers ??= window.loadCardHelpers());
}

/** "custom:clock-weather-card" → "Clock weather card"; "thermostat" → "Thermostat card"; `short` leaves "card" off. */
export function cardName(card: Record<string, unknown> | undefined, short = false): string {
  const type = typeof card?.type === 'string' ? card.type.replace(/^custom:/, '') : '';
  if (!type) return t('Home Assistant card');
  const words = type.replace(/[-_]+/g, ' ').trim();
  const name = words.charAt(0).toUpperCase() + words.slice(1);
  if (short) return name.replace(/ card$/i, '');
  return /\bcard$/i.test(name) ? name : t('{name} card', { name });
}

/**
 * Any Home Assistant card in a tile, built by Home Assistant itself, so custom
 * cards from HACS work too. By default the card's own background gives way to
 * LuxFrame's glass and its text takes LuxFrame's colors; `glass: false`
 * leaves the card as it looks elsewhere.
 *
 * `fit` decides how the card meets the tile. Stretched, it fills the tile when
 * it can grow, and one taller than the tile shrinks to fit; `scroll` keeps it
 * full size and scrolls it instead. A card that keeps its own shape,
 * such as a picture with badges over it, can instead be laid out at the
 * tile's width and scaled as a whole: `cover` fills the tile and trims the
 * overflow, `contain` shows all of it, centered. Scaling everything together
 * keeps badges on the picture where they belong.
 *
 * Home Assistant's picture cards fill better another way: given the tile's
 * shape as their `aspect_ratio`, they crop the picture alone, and badges,
 * placed as a share of the card, stay inside it. So `cover` does that for
 * them, unless the card sets its own `aspect_ratio`.
 */
export class LuxFrameCardTile extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    size: { reflect: true },
    _element: { state: true },
    _problem: { state: true },
    _shrunk: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: CardTileConfig;
  declare size: TileSize;
  declare _element?: CardElement;
  declare _problem?: string;
  /** A stretched card taller than its tile, scaled down to fit it. */
  declare _shrunk: boolean;

  /** The card config the current element was built from, as JSON. */
  private _built?: string;
  private _story = new Story(this);
  private _dots = new DotCard(this);

  /** Watches the tile and the card, to keep a scaled card fitted. */
  private _observer?: ResizeObserver;
  private _observed?: CardElement;
  /** The tile size (width x height) a stretched card was shrunk in. */
  private _shrunkIn?: string;
  /**
   * The tile size a shrunk card was last let fill again in. Shrunk a second
   * time there, it stays shrunk: a card that fits one way and not the other
   * would otherwise switch back and forth without end, freezing the page.
   */
  private _refilledIn?: string;
  /** The tile's shape (height ÷ width) last given to a picture card. */
  private _shape?: number;

  constructor() {
    super();
    this.size = 'm';
    this._shrunk = false;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._observer?.disconnect();
    this._observer = undefined;
    this._observed = undefined;
  }

  private get _fit(): 'stretch' | 'scroll' | 'cover' | 'contain' {
    const fit = this.config?.fit;
    return fit === 'cover' || fit === 'contain' || fit === 'scroll' ? fit : 'stretch';
  }

  /** Laid out to fill the tile, as in a sections view, rather than at its own height. */
  private get _fills(): boolean {
    return this._fit === 'stretch' || this._fit === 'scroll';
  }

  /** Scaled as a whole: cover and contain always, stretch once it's too tall. */
  private get _scaled(): boolean {
    return !this._fills || (this._fit === 'stretch' && this._shrunk);
  }

  /** A picture card in `cover` crops its picture to the tile instead of being scaled. */
  private get _cropsPicture(): boolean {
    const card = this.config?.card;
    return (
      this._fit === 'cover' &&
      PICTURE_CARDS.has(String(card?.type)) &&
      (card?.aspect_ratio === undefined || card.aspect_ratio === null || card.aspect_ratio === '')
    );
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has('config')) void this._build();
    if (changed.has('hass') && this._element) this._element.hass = this.hass;
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has('config') && this._fit !== 'stretch') this._shrunk = false;
    const element = this._fit === 'scroll' ? undefined : this._element;
    if (element === this._observed) {
      // Between cover and contain the card stays; only its scale changes.
      if (element && (changed.has('config') || changed.has('_shrunk'))) this._place();
      return;
    }
    this._observer?.disconnect();
    this._unplace(this._observed);
    this._observed = element;
    if (!element) return;
    const box = this.renderRoot.querySelector('.card');
    this._observer ??= new ResizeObserver(() => this._place());
    if (box) this._observer.observe(box);
    this._observer.observe(element);
    // The observer reports on the next frame; place it now if it's drawn.
    this._place();
  }

  private _unplace(element: CardElement | undefined): void {
    if (!element) return;
    element.style.width = '';
    element.style.transform = '';
  }

  /**
   * Lays a scaled card out at the tile's width, then scales and centers it.
   * A stretched card is only watched: once it runs past the bottom of the
   * tile it's shrunk like `contain`, and it fills again when it would fit.
   */
  private _place(): void {
    const element = this._observed;
    const box = this.renderRoot.querySelector('.card') as HTMLElement | null;
    if (!element || !box) return;
    const width = box.clientWidth;
    const height = box.clientHeight;
    if (this._fit === 'stretch' && !this._shrunk) {
      // Held to the tile's height, a card that doesn't fit spills out of it.
      if (height && Math.max(element.offsetHeight, element.scrollHeight) > height + 1) {
        this._shrunkIn = `${width}x${height}`;
        this._shrunk = true;
      }
      return;
    }
    if (this._fit === 'stretch' && this._shrunkIn !== `${width}x${height}`) {
      // The tile changed size: try the card at full size again.
      this._unplace(element);
      this._shrunk = false;
      return;
    }
    if (element.style.width !== `${width}px`) element.style.width = `${width}px`;
    if (width && height) this._shapePicture(element, height / width);
    // The card's own height at that width, counting anything that spills past
    // its box, as when it was found too tall; a transform doesn't change it.
    const natural = Math.max(element.offsetHeight, element.scrollHeight);
    if (!width || !height || !natural) return;
    if (this._fit === 'stretch' && natural <= height && this._refilledIn !== this._shrunkIn) {
      this._refilledIn = this._shrunkIn;
      this._unplace(element);
      this._shrunk = false;
      return;
    }
    const ratio = height / natural;
    const scale = this._fit === 'cover' ? Math.max(1, ratio) : Math.min(1, ratio);
    const x = (width - width * scale) / 2;
    const y = (height - natural * scale) / 2;
    element.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  /**
   * Gives a picture card the tile's shape, or takes it back when it's no
   * longer cropping. Only a real change (half a percent) reconfigures it.
   */
  private _shapePicture(element: CardElement, shape: number): void {
    const card = this.config?.card;
    if (!card || !element.setConfig) return;
    if (!this._cropsPicture) {
      if (this._shape !== undefined) element.setConfig(card);
      this._shape = undefined;
      return;
    }
    if (this._shape !== undefined && Math.abs(shape - this._shape) < 0.005) return;
    this._shape = shape;
    element.setConfig({ ...card, aspect_ratio: `${(shape * 100).toFixed(2)}%` });
  }

  private async _build(): Promise<void> {
    const card = this.config?.card;
    const stretch = this._fills;
    // A scaled card is laid out as it is on other dashboards, at its own
    // height, so it's built afresh when that changes.
    const key = JSON.stringify([card ?? null, stretch]);
    if (key === this._built) return;
    this._built = key;

    if (!card || typeof card.type !== 'string') {
      this._element = undefined;
      this._problem = t('No card yet');
      return;
    }
    const loading = cardHelpers();
    if (!loading) {
      this._element = undefined;
      this._problem = t('Home Assistant cards show inside Home Assistant');
      return;
    }
    const element = (await loading).createCardElement(card);
    if (this._built !== key) return;
    this._shape = undefined;
    this._shrunk = false;
    element.hass = this.hass;
    // Cards that know Home Assistant's sections grid fill their cell in it.
    if (stretch) element.layout = 'grid';
    // A custom card whose code hasn't loaded yet comes back as a stand-in that
    // asks to be rebuilt once it has.
    element.addEventListener(
      'll-rebuild',
      (e) => {
        e.stopPropagation();
        this._built = undefined;
        void this._build();
      },
      { once: true },
    );
    this._problem = undefined;
    this._element = element;
  }

  protected render() {
    if (!this.config) return nothing;
    // On glass, or in Storybook on paper, or in Nothing on a card of its own.
    const story = this._story.on;
    const dots = this._dots.on;
    const under = story ? 'story flat' : dots ? 'nt flat' : 'glass';
    const colors = story ? paletteStyle('plain') : nothing;
    if (this._problem) return html`<div class="tile ${under} empty muted" style=${colors}>${this._problem}</div>`;
    // While Home Assistant builds the card, or loads a custom card's code.
    if (!this._element) return html`<luxframe-skeleton></luxframe-skeleton>`;
    const glassy = this.config.glass !== false;
    // A card in its own look draws its shadows and glows past the tile, as
    // on a dashboard. Scrolling and cover's trimming still need the edge.
    const free = !glassy && this._fit !== 'scroll' && this._fit !== 'cover';
    return html`<div class="tile ${glassy ? `${under} themed` : story ? 'square' : dots ? 'rounded' : ''} ${free ? 'free' : ''}" style=${glassy ? colors : nothing}>
      <div class="card ${this._scaled ? 'scaled' : this._fit === 'stretch' ? 'held' : 'scrolls'}">${this._element ?? nothing}</div>
    </div>`;
  }

  static styles = [
    tileBase,
    glass,
    storyStyles,
    dotStyles,
    haThemed,
    css`
      .empty {
        display: grid;
        place-items: center;
        padding: 12px;
        text-align: center;
      }

      /*
       * A card is no scroller of its own, so swiping up or down on it scrolls
       * the page, and sideways turns it, as on LuxFrame's tiles. Only with
       * "fit: scroll" does a card taller than its tile scroll up and down;
       * past its ends, the page scrolls on.
       */
      .card {
        display: flex;
        flex-direction: column;
        height: 100%;
        overflow: hidden;
      }

      .card.scrolls {
        overflow-x: hidden;
        overflow-y: auto;
        scrollbar-width: none;
      }

      .card > * {
        flex: 1 0 auto;
        display: block;
      }

      /*
       * A stretched card is given the tile's height, not left to grow to its
       * content: cards that size themselves by their height, such as Home
       * Assistant's button card, need that to fit.
       */
      .card.held > * {
        flex: none;
        height: 100%;
        min-height: 0;
      }

      .card.scaled {
        position: relative;
        overflow: hidden;
      }

      .card.scaled > * {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: 0 0;
      }

      .tile:not(.themed) {
        --ha-card-border-radius: var(--lf-radius);
      }

      .tile.square {
        --lf-radius: var(--lf-page-radius, var(--luxframe-radius, 6px));
      }

      .tile.rounded {
        --lf-radius: var(--lf-page-radius, var(--luxframe-radius, 28px));
      }

      .tile.nt.empty {
        display: grid;
        padding: 12px;
      }

      .tile.free,
      .tile.free .card {
        overflow: visible;
      }
    `,
  ];
}

define('luxframe-card-tile', LuxFrameCardTile);
