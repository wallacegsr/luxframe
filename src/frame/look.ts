import type { BadgeLook, CardTheme, LuxFrameConfig, PageConfig } from '../types';

// The frame's own look, as styles worked out from the config.

type Themed = Pick<LuxFrameConfig, 'card_theme' | 'theme'> | undefined;

/** The theme everything is drawn in: `card_theme`, else what `theme: ha` has always meant. */
export const cardTheme = (config: Themed): CardTheme => config?.card_theme ?? (config?.theme === 'ha' ? 'ha' : 'luxframe');

/** Light or dark, where that's set. A Home Assistant theme has its own, which follows Home Assistant. */
export function appearance(config: Themed): 'auto' | 'light' | 'dark' {
  const theme = config?.theme;
  return cardTheme(config) === 'ha' || theme === 'ha' ? 'auto' : (theme ?? 'auto');
}

/** The radius tokens for a chosen corner radius; the small ones never get rounder than it. */
export function cornerStyle(px: number): string {
  return [
    `--lf-radius: ${px}px`,
    `--lf-page-radius: ${px}px`,
    `--lf-radius-s: var(--luxframe-radius-s, min(12px, ${px}px))`,
    `--lf-radius-icon: var(--luxframe-radius-icon, min(16px, ${px}px))`,
  ].join('; ');
}

/** The frame's size, kept to what still fits a screen. */
export function frameScale(scale: unknown): number {
  const n = Number(scale);
  return Number.isFinite(n) && n > 0 ? Math.min(1.5, Math.max(0.7, n)) : 1;
}

/**
 * Badge placement, as custom properties the badges read through the pages'
 * shadow roots. Centered is centered on the page, over the title bar; on an
 * upright tablet the badges have a line of their own and center on it.
 */
const BADGE_ALIGN: Record<string, string> = {
  left: '--lf-badges-margin: 0; --lf-badges-justify: flex-start',
  center:
    '--lf-badges-margin: 0; --lf-badges-justify: safe center; --lf-badges-upright: safe center; ' +
    '--lf-badges-position: absolute; --lf-badges-translate: -50% -50%',
  right: '',
};

/** Badges with no cell behind them: an icon and text on the page. */
const BADGE_PLAIN =
  '--lf-badge-bg: transparent; --lf-badge-press: transparent; --lf-badge-on-bg: transparent; ' +
  '--lf-badge-done-bg: transparent; --lf-badge-done-color: #30d158; --lf-badge-pad: 0 6px; ' +
  '--lf-badge-pad-bare: 0 6px; --lf-badge-pad-text: 0 6px; --lf-badge-on-color: var(--lf-accent)';

/** A page's badge placement and look: its own, or the frame's. */
function badgeLook(page: PageConfig, config: LuxFrameConfig): string {
  const own = page as BadgeLook;
  const align = own.badge_align ?? config.badge_align ?? 'right';
  const style = own.badge_style ?? config.badge_style ?? 'pill';
  return [BADGE_ALIGN[align] ?? '', style === 'plain' ? BADGE_PLAIN : ''].filter(Boolean).join('; ');
}

/**
 * A page's badge look and, with a wallpaper of its own, that behind it, moving
 * with it. Off screen, or behind a sheet, its looping animations wait.
 */
export function pageStyle(page: PageConfig, config: LuxFrameConfig, wall: string | undefined, showing: boolean): string {
  return [badgeLook(page, config), wall ? `background: ${wall}` : '', showing ? '' : '--lf-play: paused']
    .filter(Boolean)
    .join('; ');
}
