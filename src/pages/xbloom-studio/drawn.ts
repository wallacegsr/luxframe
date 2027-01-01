import { LitElement, css, type ReactiveControllerHost } from 'lit';
import { CardThemeWatch } from '../../card-theme';
import { define } from '../../define';
import { dotStyles } from '../../nothing/card';
import { dotXBloomStyles } from '../../nothing/xbloom';
import { storyStyles } from '../../story/card';
import { storyXBloomStyles } from '../../story/xbloom';

// The page in Storybook and Nothing: a place for what a theme draws, and the
// plain forms (a recipe's details, the editor, Settings) in its colors.

/**
 * Holds what a theme draws, with the theme's own styles: they have names in
 * common with the page's, so the two are kept apart.
 */
export class LuxFrameXBloomDrawn extends LitElement {
  static properties = { content: { attribute: false } };

  declare content?: unknown;

  /** The bag in view on a shelf that scrolls. */
  private _bag?: string;

  protected render() {
    return this.content;
  }

  protected updated(): void {
    // The bag that's chosen may be off the end of the shelf.
    const bags = this.renderRoot.querySelector<HTMLElement>('[data-bags]');
    const chosen = bags?.querySelector<HTMLElement>('[aria-checked="true"]');
    const name = chosen?.textContent?.trim();
    if (!bags || !chosen || name === this._bag) return;
    this._bag = name;
    const over = chosen.offsetLeft + chosen.offsetWidth - bags.clientWidth + 20;
    bags.scrollLeft = Math.min(chosen.offsetLeft - 20, Math.max(0, over));
  }

  static styles = [
    css`
      :host {
        display: block;
        min-width: 0;
      }

      button {
        -webkit-tap-highlight-color: transparent;
      }
    `,
    storyStyles,
    dotStyles,
    storyXBloomStyles,
    dotXBloomStyles,
  ];
}

define('luxframe-xbloom-drawn', LuxFrameXBloomDrawn);

/** For a part of the page that stays a form in every theme, and only takes its colors: `look` on it says whose. */
export class FormLook extends CardThemeWatch {
  constructor(private readonly _form: ReactiveControllerHost & HTMLElement) {
    super(_form);
  }

  hostUpdated(): void {
    if (this.drawn) this._form.setAttribute('look', this.theme);
    else this._form.removeAttribute('look');
  }
}

/**
 * Those colors: paper in Storybook, and in Nothing a card of its own. The
 * page's gold gives way to the theme's accent, which the forms fall back on.
 * What's straight on the page, such as the search, stays as the page has it.
 */
export const formStyles = css`
  :host([look]) {
    --luxframe-xbloom-gold: initial;
  }

  :host([look='storybook']) .panel {
    --paper: #fffaf0;
    --lf-text: #3a2a1f;
    --lf-accent: #a8431f;
    --lf-surface-active: #ffdb80;
    --lf-text-active: #2b1a0e;
    --lf-success: #407257;
    --tea: #2f6a49;
    --key: #8a5a22;
    --on-key: #fff3dc;
    --slider-fill: #e0a24a;
    border-radius: var(--lf-page-radius, var(--luxframe-radius, 6px));
  }

  :host([look='nothing']) .panel {
    --paper: #f0efeb;
    --lf-text: #171717;
    --lf-accent: #b3141b;
    --lf-surface-active: #171717;
    --lf-text-active: #f0efeb;
    --lf-success: #171717;
    --tea: #3f5d2f;
    --key: #dedcd5;
    --on-key: #171717;
    --slider-fill: #e01f26;
    border-radius: var(--lf-page-radius, var(--luxframe-radius, 28px));
  }

  @container style(--lf-appearance: dark) {
    :host([look='storybook']) .panel {
      --paper: #4a4766;
      --lf-text: #fbeedd;
      --lf-accent: #ffdb80;
      --lf-success: #7fb593;
      --tea: #b9e0a0;
    }

    :host([look='nothing']) .panel {
      --paper: #171717;
      --lf-text: #f5f4f0;
      --lf-accent: #ff7378;
      --lf-surface-active: #f0efeb;
      --lf-text-active: #0d0d0d;
      --lf-success: #f0efeb;
      --tea: #b9e0a0;
      --key: #2e2e2e;
      --on-key: #f5f4f0;
    }

    /* On is white, as what's chosen is, so the knob's dark on it. */
    :host([look='nothing']) .panel .switch[aria-checked='true']::after {
      background: #171717;
    }
  }

  :host([look]) .panel {
    --lf-muted: color-mix(in srgb, var(--lf-text) 74%, transparent);
    --lf-faint: color-mix(in srgb, var(--lf-text) 40%, transparent);
    --lf-control: color-mix(in srgb, var(--lf-text) 11%, transparent);
    --lf-control-row: color-mix(in srgb, var(--lf-text) 6%, transparent);
    --lf-muted-active: color-mix(in srgb, var(--lf-text-active) 78%, transparent);
    color: var(--lf-text);
    background: var(--paper);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
  }

  :host([look]) .panel .pill.glass {
    color: var(--on-key);
    background: var(--key);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
  }

  :host([look]) .panel .pill.risky {
    color: #fff;
    background: #b3321f;
  }

  /* The one thing to press, on a form or under it. */
  :host([look='storybook']) .pill.on {
    color: #2b1a0e;
    background: #ffdb80;
  }

  :host([look='nothing']) .pill.on {
    color: #fff;
    background: #e01f26;
  }

  /* On paper there's nothing to darken behind them. */
  :host([look]) .panel :is(.badge, .step) {
    background: var(--lf-control);
  }

  :host([look]) .panel .badge.tea {
    color: var(--tea);
  }

  :host([look]) .panel .field::placeholder {
    color: var(--lf-muted);
  }
`;
