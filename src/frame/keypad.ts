import { LitElement, css, html, nothing } from 'lit';
import { define } from '../define';
import { t, tn } from '../i18n';
import { icon } from '../icons';
import { controls } from '../theme';
import { PIN_MAX, PIN_MIN, type PinLock } from './pin';

/** Left alone this long, it goes away. */
const IDLE_MS = 30_000;

/**
 * A keypad over everything. It asks for the frame's PIN, and tries it as the
 * last digit goes in; or with `choosing`, takes a new one twice over.
 *
 * Fires `close`, and `chosen` with a new PIN.
 */
export class LuxFrameKeypad extends LitElement {
  static properties = {
    lock: { attribute: false },
    note: {},
    choosing: { type: Boolean },
    _code: { state: true },
    _first: { state: true },
    _message: { state: true },
  };

  /** What tries the PIN. */
  declare lock?: PinLock;
  /** What it's for. */
  declare note: string;
  declare choosing: boolean;
  declare _code: string;
  /** The new PIN as first typed, while it's typed again. */
  declare _first?: string;
  declare _message: string;

  private _idle?: number;
  private _tick?: number;
  private _returnFocus?: Element | null;

  constructor() {
    super();
    this.note = '';
    this.choosing = false;
    this._code = '';
    this._message = '';
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._returnFocus = document.activeElement;
    window.addEventListener('keydown', this._onKey, true);
    this._stay();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onKey, true);
    window.clearTimeout(this._idle);
    window.clearTimeout(this._tick);
    (this._returnFocus as HTMLElement | null)?.focus?.();
  }

  protected firstUpdated(): void {
    (this.renderRoot.querySelector('.card') as HTMLElement | null)?.focus();
  }

  protected updated(): void {
    // Counts down while there's a wait.
    window.clearTimeout(this._tick);
    if (this._wait) this._tick = window.setTimeout(() => this.requestUpdate(), 1000);
  }

  private get _wait(): number {
    return this.choosing ? 0 : Math.ceil((this.lock?.wait ?? 0) / 1000);
  }

  private _stay(): void {
    window.clearTimeout(this._idle);
    this._idle = window.setTimeout(this._close, IDLE_MS);
  }

  private _close = (): void => {
    this.dispatchEvent(new CustomEvent('close'));
  };

  private _onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) this._digit(e.key);
    else if (e.key === 'Backspace') this._back();
    else if (e.key === 'Escape') this._close();
    // Enter on a button presses it.
    else if (e.key === 'Enter' && this.choosing && !(e.composedPath()[0] instanceof HTMLButtonElement)) this._next();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  private _digit(digit: string): void {
    this._stay();
    if (this._wait || this._code.length >= (this.choosing ? PIN_MAX : this.lock!.length)) return;
    this._message = '';
    this._code += digit;
    if (this.choosing || this._code.length < this.lock!.length) return;
    if (this.lock!.check(this._code)) return;
    this._again(t('Wrong PIN'));
  }

  private _back(): void {
    this._stay();
    this._code = this._code.slice(0, -1);
  }

  private _next(): void {
    this._stay();
    if (this._code.length < PIN_MIN) return;
    if (this._first === undefined) {
      this._first = this._code;
      this._code = '';
    } else if (this._first === this._code) {
      this.dispatchEvent(new CustomEvent('chosen', { detail: this._code }));
    } else {
      this._first = undefined;
      this._again(t('They didn’t match. Choose it again.'));
    }
  }

  private _again(message: string): void {
    this._code = '';
    this._message = message;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const shake = [0, -10, 9, -7, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px)` }));
    this.renderRoot.querySelector('.dots')?.animate?.(shake, 380);
  }

  private get _heading(): string {
    if (!this.choosing) return t('Enter the PIN');
    return this._first === undefined ? t('Choose a PIN') : t('Enter it again');
  }

  protected render() {
    const wait = this._wait;
    const key = (k: string) =>
      html`<button class="round big key" ?disabled=${!!wait} @click=${() => this._digit(k)}>${k}</button>`;
    const typed = this._code.length;
    const places = this.choosing ? Math.max(PIN_MIN, typed) : (this.lock?.length ?? 0);
    const message = wait ? tn('Too many tries. Wait {n} second.', 'Too many tries. Wait {n} seconds.', wait) : this._message;
    return html`
      <div class="scrim" @click=${this._close}></div>
      <section class="card" role="dialog" aria-modal="true" aria-label=${this._heading} tabindex="-1">
        <header>
          <h2>${this._heading}</h2>
          <p class=${message ? 'message' : 'muted'} role=${message ? 'alert' : nothing}>
            ${message || (this.choosing ? t('{min} to {max} digits', { min: PIN_MIN, max: PIN_MAX }) : this.note)}
          </p>
        </header>
        <div class="dots" role="img" aria-label=${tn('{n} digit entered', '{n} digits entered', typed)}>
          ${Array.from({ length: places }, (_, i) => html`<span class=${i < typed ? 'in' : ''}></span>`)}
        </div>
        <div class="keys" role="group" aria-label=${t('Keypad')}>
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key)}
          <button class="round big plain word" @click=${this._close}>${t('Cancel')}</button>
          ${key('0')}
          <button class="round big plain" aria-label=${t('Delete')} ?disabled=${!typed} @click=${this._back}>
            ${icon('backspace', 28)}
          </button>
        </div>
        ${this.choosing
          ? html`<button class="pill on" ?disabled=${typed < PIN_MIN} @click=${this._next}>
              ${this._first === undefined ? t('Next|step') : t('Save')}
            </button>`
          : nothing}
      </section>
    `;
  }

  static styles = [
    controls,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 40;
        display: grid;
        place-items: center;
        container-type: size;
        color: var(--lf-text);
        font-family: var(--lf-font);
      }

      .scrim {
        position: absolute;
        inset: 0;
        background: rgb(0 0 0 / 45%);
        -webkit-backdrop-filter: var(--lf-blur);
        backdrop-filter: var(--lf-blur);
        animation: fade var(--lf-fast) ease-out;
      }

      .card {
        --key: 72px;
        --gap: 14px;
        position: relative;
        box-sizing: border-box;
        width: min(340px, calc(100% - 24px));
        max-height: calc(100% - 16px);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 20px;
        padding: 24px 20px;
        border-radius: calc(var(--lf-radius) + 6px);
        background: var(--lf-sheet, var(--lf-surface));
        -webkit-backdrop-filter: var(--lf-blur-strong);
        backdrop-filter: var(--lf-blur-strong);
        box-shadow: 0 18px 50px rgb(0 0 0 / 40%);
        outline: none;
        animation: rise var(--lf-move) var(--lf-ease);
      }

      header {
        text-align: center;
      }

      h2,
      p {
        margin: 0;
      }

      h2 {
        font-size: 22px;
        font-weight: 600;
      }

      p {
        margin-top: 4px;
        min-height: 20px;
        font-size: 15px;
        line-height: 20px;
        overflow-wrap: anywhere;
      }

      .message {
        font-weight: 600;
      }

      .dots {
        display: flex;
        gap: 14px;
        height: 14px;
      }

      .dots span {
        box-sizing: border-box;
        width: 14px;
        height: 14px;
        border: 2px solid var(--lf-muted);
        border-radius: 50%;
      }

      .dots .in {
        border-color: var(--lf-text);
        background: var(--lf-text);
      }

      .keys {
        display: grid;
        grid-template-columns: repeat(3, var(--key));
        gap: var(--gap) 22px;
        touch-action: manipulation;
      }

      .keys .round {
        width: var(--key);
        height: var(--key);
        font-size: 28px;
        font-weight: 400;
      }

      .keys .word {
        font-size: 15px;
        font-weight: 500;
      }

      button:disabled {
        opacity: 0.4;
      }

      /* A phone on its side. */
      @container (max-height: 560px) {
        .card {
          --key: 52px;
          --gap: 6px;
          gap: 10px;
          padding: 12px 20px;
        }

        .pill {
          min-height: 44px;
        }
      }

      @keyframes fade {
        from {
          opacity: 0;
        }
      }

      @keyframes rise {
        from {
          opacity: 0;
          transform: translateY(16px) scale(0.97);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .scrim,
        .card {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-keypad', LuxFrameKeypad);
