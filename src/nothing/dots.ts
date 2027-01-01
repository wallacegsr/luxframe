import { html, nothing, svg } from 'lit';
import { across, dotted, lettered, spell, spells } from './font';
import { GLYPHS, skyOf, type DotGlyph } from './glyphs';

// Lettering and pictograms in dots, sized to the screen's own pixels where
// there are enough of them, so every dot comes out like the next.

/** The smallest a dot and its share of the space can be and still be read, in pixels. */
const LEAST = 1.5;

/** As many whole screen pixels as fit in `most`. */
const whole = (most: number, dense: number): number => Math.max(1, Math.floor(most * dense + 1e-6)) / dense;

/** Breaks words into lines no more than this many dots across; undefined if one of them is wider. */
function broken(spelled: string, most: number): string[] | undefined {
  const lines: string[] = [];
  let line = '';
  for (const word of spelled.split(' ')) {
    if (across(word) > most) return undefined;
    const longer = line ? `${line} ${word}` : word;
    if (across(longer) <= most) line = longer;
    else {
      lines.push(line);
      line = word;
    }
  }
  return [...lines, line];
}

/** One line of dots, each `cell` pixels; letters in `marks` are the accent's. */
function row(spelled: string, cell: number, marks = '') {
  const [plain, marked] = lettered(spelled, marks);
  const w = across(spelled);
  return html`<svg class="dots ${cell < 2.6 ? 'fine' : ''}" viewBox="0 0 ${w * 10} 70" width=${w * cell} height=${7 * cell} aria-hidden="true"><path d=${plain} />${marked
    ? svg`<path class="hot" d=${marked} />`
    : nothing}</svg>`;
}

export interface Lettering {
  /** The most room there is across, in pixels. */
  width: number;
  /** As large as a dot is to be: its seven rows make the height. */
  cell: number;
  dense: number;
  lines?: number;
  /** Letters in the accent's color, such as a clock's colon. */
  marks?: string;
  cls?: string;
}

/** How words come out in dots: on which lines, and how large a dot; undefined for plain type. */
function fitted(text: string, { width, cell, dense, lines = 1 }: Lettering): { on: string[]; size: number } | undefined {
  const spelled = spell(text);
  if (!spelled || !spells(text)) return undefined;
  const sizes: number[] = [];
  for (let size = whole(cell, dense); size >= LEAST - 1e-6; size -= 1 / dense) sizes.push(size);
  // Between the screen's pixels, rather than not in dots at all.
  if (!sizes.length || sizes[sizes.length - 1] > LEAST + 1e-6) sizes.push(LEAST);
  for (const size of sizes) {
    const on = broken(spelled, Math.floor(width / size));
    if (on && on.length <= lines) return { on, size };
  }
  return undefined;
}

/**
 * Words in dots, smaller or on more lines if that's what it takes to fit, and
 * how high they come out. What the type has no letters for, or there isn't
 * room for, is in plain type.
 */
export function lettering(text: string, how: Lettering): { high: number; words: unknown } {
  const { cell, lines = 1, marks, cls = '' } = how;
  const fits = fitted(text, how);
  if (fits) {
    const { on, size } = fits;
    return {
      high: (on.length * 10 - 3) * size,
      words: html`<span class="lettering ${cls}" style="gap: ${3 * size}px"><span class="said">${text}</span>${on.map((line) => row(line, size, marks))}</span>`,
    };
  }
  const size = Math.round(Math.max(15, cell * 8.4));
  return {
    high: size * 1.2 * lines,
    words: html`<span class="lettering plain ${cls}" style="font-size: ${size}px; -webkit-line-clamp: ${lines}">${text}</span>`,
  };
}

/** A reading as large as there's room for, with a unit the type hasn't got in small letters after it. */
export function figure(text: string, width: number, height: number, dense: number, { unit = '', marks = '', cls = '' } = {}) {
  const spelled = spell(text);
  const beside = unit ? Math.min(width * 0.4, unit.length * 9 + 8) : 0;
  const cell = Math.min(height / 7, (width - beside) / Math.max(1, across(spelled)));
  const size = cell >= 2 ? whole(cell, dense) : cell;
  if (!spells(text) || size < LEAST) {
    return html`<span class="figure plain ${cls}" style="font-size: ${Math.round(Math.max(15, Math.min(height, (width / Math.max(1, text.length)) * 1.7)))}px">${text}${unit ? ` ${unit}` : ''}</span>`;
  }
  return html`<span class="figure ${cls}"><span class="said">${text}${unit ? ` ${unit}` : ''}</span>${row(spelled, size, marks)}${unit
    ? html`<span class="unit" aria-hidden="true">${unit}</span>`
    : nothing}</span>`;
}

/** A pictogram `size` pixels high, from its rows. */
function picture(rows: string, size: number, cls = '') {
  const lines = rows.split(' ');
  const w = lines[0].length;
  return html`<svg class="dots ${size / lines.length < 2.6 ? 'fine' : ''} ${cls}" viewBox="0 0 ${w * 10} ${lines.length * 10}" width=${(size * w) / lines.length} height=${size} aria-hidden="true"><path d=${dotted(lines)} /></svg>`;
}

/** To whole screen pixels a dot, seven of them high. */
const even = (size: number, dense: number): number => (size / 7 < LEAST ? size : whole(size / 7, dense) * 7);

export const pictogram = (name: DotGlyph, size: number, dense = 1, cls = '') => picture(GLYPHS[name], even(size, dense), cls);
export const skyPicture = (condition: string | undefined, size: number, dense = 1, cls = '') => picture(skyOf(condition), even(size, dense), cls);
