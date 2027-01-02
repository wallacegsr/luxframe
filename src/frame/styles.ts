import { css } from 'lit';

/** The frame: its row of pages, dots or page bar, bars and notices. */
export const frameStyles = css`
  :host {
    display: block;
  }

  .frame {
    position: relative;
    overflow: hidden;
    /* A pull down a page that's at its top is LuxFrame's, not the browser's refresh. */
    overscroll-behavior: contain;
    background: var(--lf-backdrop);
    color: var(--lf-text);
    font-family: var(--lf-font);
    outline: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none;
    user-select: none;
  }

  .track {
    display: flex;
    height: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .track::-webkit-scrollbar {
    display: none;
  }

  .page {
    flex: 0 0 100%;
    /* A page is one screen wide, whatever's in it: a long row of badges
       on a phone scrolls in its row rather than widening the page. */
    min-width: 0;
    height: 100%;
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }

  .dots {
    position: absolute;
    left: 50%;
    bottom: 14px;
    transform: translateX(-50%);
    display: flex;
    gap: 0;
    padding: 0 6px;
    border-radius: 999px;
    /* The tiles' own glass, so it follows the theme as they do. */
    background: var(--lf-surface);
    -webkit-backdrop-filter: var(--lf-blur);
    backdrop-filter: var(--lf-blur);
    box-shadow: var(--lf-shadow);
  }

  /* The page bar: each page's icon and name, in place of the dots. */
  :host([page-bar]) {
    --lf-nav-room: 96px;
  }

  .page-bar {
    position: absolute;
    left: 50%;
    bottom: 12px;
    transform: translateX(-50%);
    z-index: 2;
    display: flex;
    gap: 2px;
    max-width: calc(100% - 24px);
    padding: 6px;
    box-sizing: border-box;
    border-radius: 24px;
    overflow-x: auto;
    scrollbar-width: none;
    /* The tiles' own glass, so it follows the theme as they do. */
    background: var(--lf-surface);
    -webkit-backdrop-filter: var(--lf-blur);
    backdrop-filter: var(--lf-blur);
    box-shadow: var(--lf-shadow);
  }

  .page-bar::-webkit-scrollbar {
    display: none;
  }

  .stop {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-width: 68px;
    height: 60px;
    padding: 0 10px;
    border: 0;
    border-radius: 18px;
    background: none;
    color: var(--lf-muted);
    font: 500 12px var(--lf-font);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    --mdc-icon-size: 24px;
    transition:
      background var(--lf-move),
      color var(--lf-move),
      transform var(--lf-fast);
  }

  .stop svg {
    width: 24px;
    height: 24px;
  }

  .stop:active {
    transform: scale(0.94);
  }

  .stop.on {
    background: color-mix(in srgb, var(--lf-text) 12%, transparent);
    color: var(--lf-text);
  }

  .stop-name {
    max-width: 88px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* With navigation: icons, the bar is icons alone everywhere. */
  :host([page-bar='icons']) {
    --lf-nav-room: 80px;
  }

  .icons .stop {
    min-width: 56px;
    height: 52px;
  }

  .icons .stop-name {
    display: none;
  }

  /* On a phone the page bar is icons alone, so more pages fit. */
  @media (max-width: 599px), (max-height: 599px) {
    :host([page-bar]) {
      --lf-nav-room: 72px;
    }

    .page-bar .stop {
      min-width: 48px;
      height: 46px;
      padding: 0 8px;
    }

    .stop-name {
      display: none;
    }
  }

  /* With navigation: none, pages run down to an edge as narrow as a phone's,
     clear of the line a phone draws along the bottom of its screen. */
  :host([no-nav]) {
    --lf-nav-room: 14px;
    --lf-foot: max(20px, var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  }

  .dot {
    width: 22px;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .dot::after {
    content: '';
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--lf-faint);
    transition:
      background var(--lf-move),
      transform var(--lf-move);
  }

  .dot.on::after {
    background: var(--lf-text);
    transform: scale(1.15);
  }

  .edge {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 4;
    /* The band above the page titles, which nothing else uses. */
    height: max(36px, var(--lf-pad));
    display: flex;
    justify-content: center;
    touch-action: none;
    outline: none;
    cursor: grab;
  }

  .handle {
    width: 44px;
    height: 5px;
    margin-top: 8px;
    border-radius: 3px;
    background: var(--lf-faint);
    opacity: 0.7;
  }

  .edge:focus-visible .handle {
    outline: 3px solid var(--lf-accent);
    outline-offset: 3px;
  }

  .veil {
    position: absolute;
    inset: 0;
    z-index: 50;
    background: #000;
    pointer-events: none;
    transition: opacity var(--lf-fast);
  }

  .editbar {
    position: absolute;
    top: max(16px, calc(var(--lf-pad) / 2));
    left: var(--lf-pad);
    right: var(--lf-pad);
    z-index: 5;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    pointer-events: none;
  }

  .group {
    display: flex;
    gap: 10px;
    pointer-events: auto;
  }

  /* Which screen's layout is being edited: two halves of one pill. */
  .screens {
    display: flex;
    padding: 4px;
    border-radius: 999px;
  }

  .screen {
    min-height: 40px;
    padding: 0 18px;
    border: 0;
    border-radius: 999px;
    font: inherit;
    font-weight: 600;
    color: var(--lf-text);
    background: none;
    cursor: pointer;
  }

  .screen.on {
    color: var(--lf-text-active);
    background: var(--lf-surface-active);
  }

  /* Chips on glass, over the page. */
  .bar-btn {
    min-height: 48px;
    padding: 0 22px;
    font-weight: 600;
    white-space: nowrap;
  }

  .screen {
    white-space: nowrap;
  }

  /* On a phone the buttons wrap onto a second row rather than off the screen. */
  @media (max-width: 599px) {
    .editbar,
    .group {
      flex-wrap: wrap;
      gap: 8px;
    }

    .group:last-child {
      margin-left: auto;
    }

    .bar-btn {
      min-height: 44px;
      padding: 0 16px;
    }

    .screen {
      padding: 0 12px;
    }
  }

  /* Something needs attention: over every page, until it clears or is dismissed. */
  .alert {
    position: absolute;
    top: max(14px, calc(var(--lf-pad) / 3));
    left: 50%;
    z-index: 6;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    max-width: min(640px, calc(100% - 32px));
    border-radius: 999px;
    color: #fff;
    background: var(--lf-danger);
    box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
    animation: alert var(--lf-move) var(--lf-ease);
  }

  .alert-open {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    padding: 0 6px 0 18px;
    border-radius: 999px 0 0 999px;
    font-size: 17px;
    font-weight: 600;
    background: none;
  }

  .alert-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .alert-more {
    flex: none;
    font-weight: 500;
    opacity: 0.85;
  }

  .alert-close {
    flex: none;
    width: 48px;
    height: 48px;
    padding: 0;
    border-radius: 50%;
    font-size: 17px;
    background: none;
  }

  @keyframes alert {
    from {
      opacity: 0;
      transform: translate(-50%, -12px);
    }
  }

  /* Before an action goes ahead: what it is, and yes or no. */
  .question {
    margin: 0 0 24px;
    font-size: 19px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .answers {
    display: flex;
    gap: 12px;
  }

  .answers .pill {
    flex: 1;
    min-width: 0;
  }

  .toast {
    position: absolute;
    left: 50%;
    bottom: 52px;
    z-index: 30;
    transform: translateX(-50%);
    max-width: min(560px, calc(100% - 32px));
    padding: 12px 22px;
    border-radius: 999px;
    font-size: 17px;
    text-align: center;
    color: var(--lf-text-active);
    background: var(--lf-surface-active);
    box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
    animation: toast var(--lf-move) var(--lf-ease);
  }

  .update {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 8px 8px 22px;
    white-space: nowrap;
  }

  .update-btn {
    min-width: 44px;
    height: 44px;
    padding: 0 14px;
    border-radius: 999px;
    font-weight: 600;
    background: color-mix(in srgb, currentColor 14%, transparent);
  }

  .update-btn.primary {
    color: #fff;
    background: var(--lf-accent);
  }

  @keyframes toast {
    from {
      opacity: 0;
      transform: translate(-50%, 12px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .track {
      scroll-behavior: auto;
    }

    .toast,
    .alert {
      animation: none;
    }
  }
`;
