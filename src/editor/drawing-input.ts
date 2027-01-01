import { LitElement, css, html, nothing } from 'lit';
import { guard } from 'lit/directives/guard.js';
import { repeat } from 'lit/directives/repeat.js';
import { define } from '../define';
import { t } from '../i18n';
import { DRAWINGS, drawingNamed, inAnother, likely, type Drawing, type DrawingName } from '../story/drawings';
import { doorStyles } from '../story/doors';
import { paletteStyle, sceneStyles, type Wall } from '../story/palette';
import { drawScene, stageOf } from '../story/stage';
import { THINGS, ownWall, type ThingKind } from '../story/things';
import { zoomOf } from '../zoom';
import { editorStyles } from './sheet';

// Storybook's drawings to choose from, each a small one of itself: the one it
// has anyway, the ones a device like it most likely wants, and, when asked
// for, all the others.

const GAP = 10;
/** The least a picture is across, and how high it and its wall are. */
const LEAST = 100;
const HIGH = 72;
const WALL = 58;

/** On, half open, and keeping still. */
const SHOWN = inAnother({ on: 1, lamp: 1, asleep: false, active: true, level: 0.6, fan: 0.01, vacuum: 'docked' });

/**
 * Which of Storybook's drawings a tile has. `automatic` is the one it gets by
 * itself. Fires `drawing-change` with the name of another, or nothing ('') for
 * that one.
 */
export class LuxFrameDrawingInput extends LitElement {
  static properties = {
    entity: {},
    value: {},
    automatic: {},
    room: {},
    _all: { state: true },
    _across: { state: true },
  };

  declare entity?: string;
  declare value?: string;
  declare automatic: ThingKind;
  /** The wall of the room it's in, when there's one for it. */
  declare room?: Wall;
  declare _all: boolean;
  /** How much width there is for them. */
  declare _across: number;

  private _sizer?: ResizeObserver;

  constructor() {
    super();
    this.automatic = 'other';
    this._all = false;
    this._across = 472;
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this._sizer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) this._across = entry.contentRect.width;
    });
    this._sizer.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._sizer?.disconnect();
  }

  private _choose(name: DrawingName | ''): void {
    this.dispatchEvent(new CustomEvent('drawing-change', { detail: name }));
  }

  /** Shows the rest, and moves on to the first of them, as the button that was pressed goes. */
  private async _showAll(): Promise<void> {
    const options = () => [...this.renderRoot.querySelectorAll<HTMLElement>('.option')];
    const before = new Set(options());
    this._all = true;
    await this.updateComplete;
    options().find((option) => !before.has(option))?.focus({ preventScroll: true });
  }

  private _option(kind: ThingKind, label: string, name: DrawingName | '', on: boolean, wide: number) {
    const wall = this.room ?? ownWall(this.entity, kind);
    const dense = window.devicePixelRatio * zoomOf(this) || 1;
    const thing = THINGS[kind];
    return html`<button class="option" aria-pressed=${on} @click=${() => this._choose(name)}>
      <span class="story lit" style=${paletteStyle(wall)}>
        ${guard([kind, wall, wide, dense], () => drawScene(thing.scene(SHOWN), SHOWN, stageOf(wide, HIGH, dense, WALL, (WALL - 6) / thing.tall)))}
      </span>
      <span class="label">${label}</span>
    </button>`;
  }

  protected render() {
    const chosen = drawingNamed(this.value);
    const first = likely(this.entity);
    const shown = (d: Drawing) => this._all || d === chosen || first.includes(d.name);
    const columns = Math.max(2, Math.floor((this._across + GAP) / (LEAST + GAP)));
    const wide = Math.floor((this._across - GAP * (columns - 1)) / columns);
    return html`
      <div class="options" role="group" aria-label=${t('Drawing')} style="grid-template-columns: repeat(${columns}, ${wide}px)">
        ${this._option(this.automatic, t('Automatic'), '', !chosen, wide)}
        ${repeat(DRAWINGS.filter(shown), (d) => d.name, (d) => this._option(d.kind, t(d.label), d.name, d === chosen, wide))}
      </div>
      ${this._all ? nothing : html`<button class="chip" @click=${this._showAll}>${t('All drawings')}</button>`}
    `;
  }

  static styles = [
    editorStyles,
    sceneStyles,
    doorStyles,
    css`
      :host {
        display: block;
        --lf-play: paused;
      }

      .options {
        display: grid;
        gap: ${GAP}px;
        margin-bottom: 12px;
      }

      .option {
        min-width: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: center;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }

      .option .story {
        position: relative;
        display: block;
        height: ${HIGH}px;
        overflow: hidden;
        border-radius: 6px;
      }

      .option:focus-visible {
        outline: none;
      }

      .option:focus-visible .story {
        box-shadow: 0 0 0 3px var(--lf-text);
      }

      .option[aria-pressed='true'] .story {
        box-shadow:
          0 0 0 2px var(--lf-sheet),
          0 0 0 5px var(--lf-accent);
      }

      .label {
        display: block;
        margin-top: 6px;
        font-size: 14px;
        line-height: 1.25;
      }

      .option[aria-pressed='true'] .label {
        font-weight: 600;
      }
    `,
  ];
}

define('luxframe-drawing-input', LuxFrameDrawingInput);
