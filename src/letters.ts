import type { ReactiveController, ReactiveControllerHost } from 'lit';

// How large words come out, which what fits on a tile goes by. Every device has
// letters of its own, and Android draws them larger than a page asks for when
// its font size is set to: so they're measured, rather than worked out.

export interface Letters {
  /** How wide words come out at this size, in pixels. */
  width(text: string, size: number, weight?: number): number;
  /** How many times as high as it's set to be a line comes out. */
  scale: number;
}

/** About how wide words come out at a size: Chinese and Japanese letters are twice as wide. */
export const widthOf = (text: string, size: number): number => [...text].reduce((n, c) => n + (c > '\u2e7f' ? 1.9 : 1), 0) * size * 0.54;

/** Near enough, where there's nothing to measure with. */
export const ABOUT: Letters = { width: widthOf, scale: 1 };

const SAMPLE = 'Take out the bins 0123456789';
/** So many words are kept, and then it starts over. */
const KEPT = 2000;

let pen: CanvasRenderingContext2D | null | undefined;
const penNow = (): CanvasRenderingContext2D | null => (pen === undefined ? (pen = document.createElement('canvas').getContext?.('2d') ?? null) : pen);

/** Measures the letters a tile is written in, and has it drawn again when it gets others. */
export class Ruler implements ReactiveController, Letters {
  scale = 1;

  private _family = '';
  /** How many times as wide as on a canvas words come out on the page; 0 until that's known. */
  private _across = 0;
  private _known = false;
  private _widths = new Map<string, number>();

  constructor(private readonly _host: ReactiveControllerHost & HTMLElement & { renderRoot?: HTMLElement | DocumentFragment }) {
    _host.addController(this);
  }

  width(text: string, size: number, weight = 400): number {
    const on = this._across ? penNow() : null;
    if (!on) return widthOf(text, size) * this.scale;
    const key = `${weight} ${size}px ${text}`;
    let width = this._widths.get(key);
    if (width === undefined) {
      if (this._widths.size >= KEPT) this._widths.clear();
      // At the size it's drawn: small letters aren't quite large ones made smaller.
      on.font = `${weight} ${size * this._across}px ${this._family}`;
      width = on.measureText(text).width;
      this._widths.set(key, width);
    }
    return width;
  }

  hostConnected(): void {
    this._known = false;
    document.fonts?.addEventListener?.('loadingdone', this._again);
  }

  hostDisconnected(): void {
    document.fonts?.removeEventListener?.('loadingdone', this._again);
  }

  hostUpdate(): void {
    if (!this._known) this._look();
  }

  /** A font that's only now there. */
  private _again = (): void => {
    this._known = false;
    this._host.requestUpdate();
  };

  /** A line of words beside a box that no font size changes; there's nothing to see of either. */
  private _look(): void {
    const root = this._host.renderRoot;
    if (!root || !this._host.isConnected) return;
    const probe = document.createElement('div');
    probe.style.cssText = 'position: absolute; visibility: hidden; width: 4000px; font: 600 100px/200px var(--lf-font, sans-serif)';
    const words = document.createElement('span');
    words.style.cssText = 'display: inline-block; white-space: nowrap';
    words.textContent = SAMPLE;
    const box = document.createElement('div');
    box.style.cssText = 'width: 1000px; height: 200px';
    probe.append(words, box);
    root.append(probe);
    const unit = box.offsetHeight / 200;
    // On a page that isn't shown there's nothing to measure yet.
    if (unit) {
      this._known = true;
      this.scale = words.offsetHeight / unit / 200 || 1;
      this._family = getComputedStyle(probe).fontFamily;
      this._widths.clear();
      const on = penNow();
      if (on) {
        on.font = `600 100px ${this._family}`;
        this._across = words.offsetWidth / unit / on.measureText(SAMPLE).width || 0;
      }
    }
    probe.remove();
  }
}
