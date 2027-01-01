import { css, html, svg } from 'lit';
import type { DoorKind } from './locks';

// The door a lock is on, in lines, for LuxFrame's glass and Home Assistant's
// theme: shut or open as it is, with a padlock at its corner.

const line = (d: string, cls = '') => svg`<path class=${cls} d=${d} />`;
const pane = (d: string) => line(d, 'glazed');

const PICTURES: Record<DoorKind, { still: unknown; moves: unknown; how: 'swings' | 'slides' | 'lifts' | 'beams' | 'unhooks' }> = {
  frontDoor: {
    how: 'swings',
    still: svg`${line('M15 58V14a17 9 0 0 1 34 0v44M9 58h46')}${pane('M19 13.500a13 6.5 0 0 1 26 0z')}`,
    moves: svg`${line('M19 58V18h26v40', 'filled')}${line('M24 24h6.500v11h-6.500zM33.5 24h6.500v11h-6.500zM24 42h16v9h-16z')}${line('M41.5 39v.1', 'dot')}`,
  },
  backDoor: {
    how: 'swings',
    still: line('M14 58V6h36v52M8 58h48'),
    moves: svg`${line('M18 58V10h28v48', 'filled')}${pane('M23 15h18v17h-18zM32 15v17M23 23.500h18')}${line('M25 58v-13h12v13')}${line('M42.5 38v.1', 'dot')}`,
  },
  patioDoor: {
    how: 'slides',
    still: svg`${line('M5 56V9h54v47M3 56h58')}${pane('M9 13h21v39H9z')}${line('M13 27l8-9M13 34l13-14')}`,
    moves: svg`${line('M33 12h22v41H33z', 'filled')}${line('M37.5 29v7')}`,
  },
  garage: {
    how: 'lifts',
    still: svg`${line('M6 58V25L32 7l26 18v33M3 58h58')}${line('M18 58v-9l3-7h22l3 7v9M18 49.500h28M23 54v.1M41 54v.1', 'inside')}`,
    moves: line('M13 58V30h38v28M13 37h38M13 44h38M13 51h38', 'filled'),
  },
  gate: {
    how: 'swings',
    still: line('M5 58V20h7v38M52 58V20h7v38M5 20l3.5-5 3.5 5M52 20l3.5-5 3.5 5M3 58h58'),
    moves: line('M17 54V28l3-4 3 4v26M26 54V26l3-4 3 4v28M35 54V26l3-4 3 4v28M44 54V28l3-4 3 4v26M14 34h38M14 47h38'),
  },
  car: {
    how: 'beams',
    still: svg`${line('M8 47V36l6-3 5-12q1-3 4-3h18q3 0 4 3l5 12 6 3v11z', 'filled')}${pane('M19 32l4-9h18l4 9z')}${line('M12 47v6h7v-6M45 47v6h7v-6M26 41h12')}${line('M14.5 40.500v.1M49.5 40.500v.1', 'dot')}`,
    moves: line('M10 41L1 44M9.5 37L1 35M54 41l9 3M54.5 37l8.5-2'),
  },
  shed: {
    how: 'swings',
    still: line('M10 58V27M54 58V27M4 30L32 8l28 22M4 58h56'),
    moves: svg`${line('M21 58V30h22v28', 'filled')}${line('M21 37h22M21 51h22M22 50l19-12')}${line('M39.5 44v.1', 'dot')}`,
  },
  safe: {
    how: 'swings',
    still: svg`${line('M7 9h50v44H7zM13 53v5M51 53v5')}`,
    moves: svg`${line('M13 15h38v32H13z', 'filled')}${line('M28 23.500a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zM28 20v4M28 38v4M17 31h4M35 31h4')}${line('M45 26v10')}`,
  },
  lock: {
    how: 'unhooks',
    still: svg`${line('M14 29h36v27H14z', 'filled')}${line('M32 40v.1', 'dot')}${line('M32 41v6')}`,
    moves: line('M21 29V20a11 11 0 0 1 22 0v9'),
  },
};

const PADLOCK = {
  shut: 'M6.5 10.500h11v8h-11zM8.5 10.500V8a3.5 3.5 0 0 1 7 0v2.5',
  off: 'M6.5 10.500h11v8h-11zM8.5 10.500V7.500a3.5 3.5 0 0 1 6.8-1.2',
};

/** A door of this kind, `size` pixels across. */
export const doorPicture = (kind: DoorKind, { locked, open, size }: { locked: boolean; open: boolean; size: number }) => {
  const { still, moves, how } = PICTURES[kind];
  // What has nothing to open says so by being unlocked.
  const moved = how === 'beams' || how === 'unhooks' ? !locked : open;
  return html`<span class="door ${moved ? 'moved' : ''}" style="--door: ${size}px" aria-hidden="true">
    <svg viewBox="0 0 64 64"><clipPath id="way"><rect x="13" y="30" width="38" height="28" /></clipPath>${svg`${still}${how === 'lifts' ? svg`<g clip-path="url(#way)"><g class=${how}>${moves}</g></g>` : svg`<g class=${how}>${moves}</g>`}`}</svg>
    ${kind === 'lock' ? '' : html`<svg class="padlock" viewBox="0 0 24 24"><path d=${locked ? PADLOCK.shut : PADLOCK.off} /></svg>`}
  </span>`;
};

export const doorPictureStyles = css`
  .door {
    position: relative;
    flex: none;
    display: block;
    width: var(--door);
    height: var(--door);
    color: var(--door-color, currentColor);
    transition: color var(--lf-move);
  }

  .door > svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .door .filled {
    fill: color-mix(in srgb, currentColor 16%, transparent);
  }

  .door .glazed {
    opacity: 0.7;
  }

  .door .inside {
    opacity: 0.55;
  }

  .door .dot {
    stroke-width: 4.5;
  }

  .door g {
    transform-box: fill-box;
    transition:
      transform 0.7s var(--lf-ease),
      opacity 0.4s;
  }

  .swings {
    transform-origin: 0 0;
  }

  .moved .swings {
    transform: skewY(9deg) scaleX(0.52);
  }

  .moved .slides {
    transform: translateX(-76%);
  }

  .moved .lifts {
    transform: translateY(-78%);
  }

  .beams {
    opacity: 0;
  }

  .moved .beams {
    opacity: 1;
  }

  .unhooks {
    transform-origin: 100% 100%;
  }

  .moved .unhooks {
    transform: translateY(-4px) rotate(16deg);
  }

  .door .padlock {
    position: absolute;
    right: -6%;
    bottom: -4%;
    width: max(22px, 38%);
    height: max(22px, 38%);
    border-radius: 50%;
    color: var(--on-door, #fff);
    background: var(--door-color, currentColor);
    stroke: var(--on-door, #fff);
    stroke-width: 2.2;
  }

  @media (prefers-reduced-motion: reduce) {
    .door g {
      transition: none;
    }
  }
`;
