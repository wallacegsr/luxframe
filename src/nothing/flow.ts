import { css, html, nothing, svg } from 'lit';
import { SOURCES, formatPower, type Source } from '../energy';
import { t } from '../i18n';
import type { DotCard } from './card';
import { figure, pictogram } from './dots';
import { ring } from './gauges';
import type { DotGlyph } from './glyphs';

// Power now, as tiles for where it comes from and a ring for the home, with
// dots running between them the way it goes.

export const SOURCE_GLYPHS: Record<Source, DotGlyph> = { solar: 'sun', grid: 'pylon', battery: 'battery', home: 'house' };

type Watts = Partial<Record<Source, number>>;

/** "1.2 kW" as its number and its unit, for a figure. */
export function power(w: number | undefined): { big: string; unit?: string } {
  const [big, unit] = formatPower(w).split(' ');
  return { big, unit };
}

/** Faster for more, and not at all for none. */
const pace = (w: number): string => `${(2.4 - Math.min(1.9, Math.log10(1 + Math.abs(w)) * 0.5)).toFixed(2)}s`;

export function powerFlow(card: DotCard, flow: Watts, sensors: Partial<Record<Source, string>>, name: string) {
  const { w, h, pad, dense, small } = card.size;
  const title = card.name(name, w - pad * 2);
  const top = title.high && title.high + 14;
  const [across, down] = [w - pad * 2, h - pad * 2 - top];
  const from = (['solar', 'grid', 'battery'] as const).filter((k) => sensors[k]);
  const gap = 10;
  const high = Math.min(96, (down - gap * (from.length - 1)) / Math.max(1, from.length));
  const wide = Math.round(Math.min(180, across * (across < 300 ? 0.5 : 0.42)));
  const round = Math.round(Math.min(down, across - wide - 36, 190));
  const middle = top + down / 2;
  const ringAt = across - round;
  const start = middle - (high * from.length + gap * (from.length - 1)) / 2;
  // As much of it lit as the home does without the grid.
  const own = flow.home ? 1 - Math.max(0, flow.grid ?? 0) / flow.home : 0;

  return html`<div class="nt-flow">
    ${title.words}
    <svg class="wires" width=${across} height=${h - pad * 2} aria-hidden="true">${from.map((k, i) => {
      const y = start + i * (high + gap) + high / 2;
      const turn = wide + (ringAt - wide) / 2;
      // Into the ring side by side, so none of them runs over another.
      const into = middle + (i - (from.length - 1) / 2) * 14;
      const d = Math.abs(y - into) < 1 ? `M${wide + 8} ${into}H${ringAt - 8}` : `M${wide + 8} ${y}H${turn}V${into}H${ringAt - 8}`;
      const n = flow[k] ?? 0;
      const moving = Math.abs(n) >= 1;
      return svg`<path class="wire ${moving ? 'moving' : ''} ${n < 0 ? 'back' : ''}" style=${moving ? `--pace: ${pace(n)}` : nothing} d=${d} />`;
    })}</svg>
    ${from.map((k, i) => {
      const { big, unit } = power(flow[k]);
      const label = k === 'grid' && (flow.grid ?? 0) < 0 ? t('Export') : t(SOURCES.find((s) => s.key === k)!.label);
      const low = high < 62;
      return html`<div class="source ${low ? 'low' : ''}" style="top: ${start + i * (high + gap)}px; width: ${wide}px; height: ${high}px">
        <div class="what">${pictogram(SOURCE_GLYPHS[k], 14, dense)}<span>${label}</span></div>
        ${figure(big, wide - 28 - (low ? 0 : 20), low ? 14 : Math.min(28, high - small * 1.3 - 32), dense, { unit })}
      </div>`;
    })}
    <div class="home" style="top: ${middle - round / 2}px; width: ${round}px; height: ${round}px">
      ${ring(from.length ? own : 0, { count: 44 })}
      <div class="within">
        ${pictogram('house', 21, dense)}
        ${figure(power(flow.home).big, round * 0.58, round * 0.2, dense)}
        <span class="unit">${power(flow.home).unit ?? ''}</span>
      </div>
    </div>
  </div>`;
}

export const flowDotStyles = css`
  .nt-flow {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .nt-flow .wires {
    position: absolute;
    inset: 0;
    overflow: visible;
  }

  .nt-flow .wire {
    fill: none;
    stroke: var(--faint);
    stroke-width: 4;
    stroke-linecap: round;
    stroke-dasharray: 0 10;
  }

  .nt-flow .wire.moving {
    stroke: var(--red);
    animation: nt-run var(--pace, 1s) linear infinite;
    animation-play-state: var(--lf-play, running);
  }

  .nt-flow .wire.back {
    animation-direction: reverse;
  }

  @keyframes nt-run {
    to {
      stroke-dashoffset: -30;
    }
  }

  .nt-flow .source {
    position: absolute;
    left: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 12px 14px;
    border-radius: 18px;
    background: var(--plate);
  }

  .nt-flow .source.low {
    justify-content: center;
    gap: 6px;
    padding: 6px 12px;
  }

  .nt-flow .what {
    display: flex;
    align-items: center;
    gap: 8px;
    font: 500 var(--small) / 1.3 var(--lf-font);
    color: var(--dim);
  }

  .nt-flow .what span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .nt-flow .home {
    position: absolute;
    right: 0;
  }

  .nt-flow .home .within {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 9px;
  }

  @media (prefers-reduced-motion: reduce) {
    .nt-flow .wire.moving {
      animation: none;
    }
  }
`;
