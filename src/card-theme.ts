import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { CardTheme } from './types';

// The theme cards are drawn in. Most follow it through the design tokens
// alone (see theme.ts), but a card Storybook draws a scene for, or Nothing lays
// out in dots, has something else to render, so it has to be told.

let now: CardTheme = 'luxframe';
const watching = new Set<ReactiveControllerHost>();

/** Sets the theme, as the frame does from its config, and redraws the cards that draw differently in it. */
export function useCardTheme(theme: CardTheme): void {
  if (theme === now) return;
  now = theme;
  for (const host of watching) host.requestUpdate();
}

/** Tells a card which theme to draw itself in, and redraws it when that changes. */
export class CardThemeWatch implements ReactiveController {
  constructor(private readonly _host: ReactiveControllerHost) {
    _host.addController(this);
  }

  get theme(): CardTheme {
    return now;
  }

  get storybook(): boolean {
    return now === 'storybook';
  }

  get nothing(): boolean {
    return now === 'nothing';
  }

  /** Whether tiles are laid out by their size, and so are in rows of a set height. */
  get drawn(): boolean {
    return now === 'storybook' || now === 'nothing';
  }

  hostConnected(): void {
    watching.add(this._host);
  }

  hostDisconnected(): void {
    watching.delete(this._host);
  }
}
