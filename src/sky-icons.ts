import { css, html, svg } from 'lit';

// Small weather pictures in flat color, the same outside Home Assistant as in
// it: for the hours and days of a weather tile. A theme says what color each
// part is.

const CLOUD = 'M9.5 22.5a5.6 5.6 0 0 1-.7-11.1 7.6 7.6 0 0 1 14.5 1.4 4.9 4.9 0 0 1 .2 9.7z';
const RAYS = Array.from({ length: 8 }, (_, i) => {
  const [x, y] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
  return `M${(16 + x * 10.5).toFixed(1)} ${(16 + y * 10.5).toFixed(1)}L${(16 + x * 13.5).toFixed(1)} ${(16 + y * 13.5).toFixed(1)}`;
}).join('');
const SUN = svg`<circle class="i-sun" cx="16" cy="16" r="7.5" /><path class="i-ray" d=${RAYS} />`;
const MOON = svg`<path class="i-moon" d="M19 6.5a10 10 0 1 0 7.5 14.6A8.6 8.6 0 0 1 19 6.5z" />`;

const cloud = (dy = 0, cls = '') => svg`<path class="i-cloud ${cls}" transform="translate(0 ${dy})" d=${CLOUD} />`;
const drops = (xs: number[]) => svg`<path class="i-drop" d=${xs.map((x, i) => `M${x} ${23 + (i % 2) * 2}l-1.6 4.4`).join('')} />`;
const flakes = (xs: number[]) => svg`${xs.map((x, i) => svg`<circle class="i-flake" cx=${x} cy=${24.5 + (i % 2) * 3.4} r="1.7" />`)}`;
const lines = (d: string) => svg`<path class="i-line" d=${d} />`;

function picture(condition: string | undefined, night: boolean) {
  const behind = (x: number, y: number) => svg`<g transform="translate(${x} ${y}) scale(0.68)">${night ? MOON : SUN}</g>`;
  switch (condition) {
    case 'sunny':
    case 'clear-night':
      return night ? MOON : SUN;
    case 'partlycloudy':
      return svg`${behind(11, -1)}${svg`<g transform="translate(-2 3.5) scale(0.94)">${cloud()}</g>`}`;
    case 'cloudy':
      return svg`<g transform="translate(9 0) scale(0.7)">${cloud(0, 'far')}</g>${cloud(2)}`;
    case 'fog':
      return svg`${cloud(-4)}${lines('M6 22.5h20M9 27h14')}`;
    case 'rainy':
      return svg`${cloud(-4)}${drops([12, 17, 22])}`;
    case 'pouring':
      return svg`${cloud(-4, 'dark')}${drops([9, 13.5, 18, 22.5])}`;
    case 'snowy':
      return svg`${cloud(-4)}${flakes([10.5, 16, 21.5])}`;
    case 'snowy-rainy':
      return svg`${cloud(-4)}${drops([12, 22])}${flakes([16.5])}`;
    case 'hail':
      return svg`${cloud(-4, 'dark')}${flakes([10.5, 16, 21.5])}`;
    case 'lightning':
      return svg`${cloud(-4, 'dark')}<path class="i-bolt" d="M17.5 17l-5 7h3.4l-1.4 5.5 6-7.5h-3.4l2-5z" />`;
    case 'lightning-rainy':
      return svg`${cloud(-4, 'dark')}${drops([10, 23])}<path class="i-bolt" d="M17.5 17l-5 7h3.4l-1.4 5.5 6-7.5h-3.4l2-5z" />`;
    case 'windy':
    case 'windy-variant':
      return lines('M5 13h15a4 4 0 1 0-4-4M5 18h20a3.6 3.6 0 1 1-3.6 3.6M8 23h8');
    default:
      return svg`<circle class="i-cloud" cx="16" cy="16" r="10" /><path class="i-mark" d="M16 10.5v6.5M16 21.2v.1" />`;
  }
}

/** A condition of Home Assistant's, by day or by night. */
export const skyIcon = (condition: string | undefined, night: boolean, size = 24) =>
  html`<svg class="sky-icon" viewBox="0 0 32 32" width=${size} height=${size} aria-hidden="true">${picture(condition, night)}</svg>`;

export const skyIconStyles = css`
  .sky-icon {
    --i-sun: #ffcf3f;
    --i-moon: #f3ecc8;
    --i-cloud: #f4f7fa;
    --i-dark: #c3ccd6;
    --i-drop: #7cc6ff;
    flex: none;
    display: block;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .i-sun {
    fill: var(--i-sun);
  }

  .i-ray {
    stroke: var(--i-sun);
    stroke-width: 2.6;
  }

  .i-moon {
    fill: var(--i-moon);
  }

  .i-cloud {
    fill: var(--i-cloud);
  }

  .i-cloud:is(.far, .dark) {
    fill: var(--i-dark);
  }

  .i-drop {
    stroke: var(--i-drop);
    stroke-width: 2.4;
  }

  .i-flake {
    fill: var(--i-cloud);
  }

  .i-line {
    stroke: var(--i-line, var(--i-cloud));
    stroke-width: 2.4;
  }

  .i-mark {
    stroke: #5c6875;
    stroke-width: 2.6;
  }

  .i-bolt {
    fill: var(--i-sun);
  }
`;
