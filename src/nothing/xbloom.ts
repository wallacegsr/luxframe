import { css, html, nothing } from 'lit';
import { dragAlong } from '../gesture';
import { lower, t } from '../i18n';
import type { Choice, DrawnCards, Fact, GraphNow, PourStep, RecipeNow, RecipeTile, Setting, StartNow, TodayNow, XbNow } from '../pages/xbloom-studio/now';
import { roomFor, typeFor } from '../themed';
import type { DotCard } from './card';
import { figure, lettering, pictogram } from './dots';
import { bar, cells, dial, ring } from './gauges';
import type { DotGlyph } from './glyphs';

// The xBloom page as Nothing lays it out: the scale in a ring of dots, the
// recipe's pours and the brew itself as columns of them, and red for what the
// machine's doing. What's chosen is white, so that the one button to press
// stands out. What there is to say and to press comes from the page
// (pages/xbloom-studio/now.ts).

const between = (least: number, n: number, most: number): number => Math.min(most, Math.max(least, n));
const dot = (x: number, y: number): string => `M${x * 10 + 5} ${y * 10 + 5}h.01`;

// ---- What they're made of ---------------------------------------------------------------------------

const name = (c: DotCard, text: string, width: number, cell = 3.2, lines = 1) => lettering(text, { width, cell, dense: c.size.dense, lines, cls: 'nt-name' }).words;
const reading = (c: DotCard, text: string, width: number, high: number, unit = '') => figure(text, width, high, c.size.dense, { unit });
const says = (text: string, cls = '') => html`<div class="nt-says ${cls}">${text}</div>`;

/** The card, its parts spread over its height. */
const column = (c: DotCard, label: string, body: unknown, cls = '') => c.tile(html`<div class="xn-col">${body}</div>`, label, undefined, `xb ${cls}`);

/** A card's name in dots, and what it is at the other end; or the way back, on a screen of the machine's. */
const top = (c: DotCard, text: string, glyph: DotGlyph, m: XbNow) => {
  const inner = c.size.w - c.size.pad * 2;
  return html`<div class="nt-top">${name(c, text, inner - 70)}${m.home ? c.key('back', t('Home screen'), m.home, { size: 44 }) : pictogram(glyph, 21, c.size.dense)}</div>`;
};

/** The one thing to press: red, or gray while it can't be, and then it says why. */
const main = (c: DotCard, word: string, press: (() => void) | undefined, width: number, glyph?: DotGlyph) =>
  html`<button class="work xn-main ${press ? 'on' : ''}" aria-live="polite" ?disabled=${!press} @click=${() => press?.()}>${glyph ? pictogram(glyph, 21, c.size.dense) : nothing}${lettering(word, {
    width: width - 60,
    cell: 2.8,
    dense: c.size.dense,
    lines: press ? 1 : 2,
  }).words}</button>`;

/** A round key with its name under it, where there's the room. */
const keyed = (c: DotCard, glyph: DotGlyph, k: Choice, size: number, named = true) => html`<span class="xn-keyed">
  ${c.key(glyph, k.label, () => k.press?.(), { size, cls: k.on ? 'on' : '', disabled: !k.press })}${named ? html`<span aria-hidden="true">${k.label}</span>` : nothing}</span>`;

const pills = (all: Choice[], label: string, cls = '', size = 15) => html`<div class="xn-pills ${cls}" style="--words: ${size}px" role="radiogroup" aria-label=${label} data-no-swipe @pointerdown=${dragAlong}>
  ${all.map((o) => html`<button class="work" role="radio" aria-checked=${!!o.on} ?disabled=${!o.press} @click=${() => o.press?.()}>${o.label}</button>`)}</div>`;

/** For a finger on a bar or a dial, and a keyboard, and who can't see it. */
const over = (what: 'bar' | 'dial', n: Setting) => html`<luxframe-slider over=${what} ?vertical=${what === 'bar'} label=${n.label}
  .value=${n.value} .min=${n.min} .max=${n.max} .step=${n.step} .valueText=${n.text} ?disabled=${!n.known}
  @input=${(e: CustomEvent<number>) => n.hold(e.detail)} @change=${(e: CustomEvent<number>) => n.set(e.detail)}></luxframe-slider>`;

/** A number between a key down and a key up, over a light for each step there is, if they're few. */
const stepper = (c: DotCard, n: Setting, width: number) => {
  const steps = Math.round((n.max - n.min) / n.step);
  // A long name goes under the lights, where it has the width of them.
  const narrow = width - 232 < n.label.length * 8.6;
  return html`<div class="xn-step">
    ${c.key('minus', t('Less {what}', { what: lower(n.label) }), () => n.by(-1), { size: 48, disabled: !n.known || n.value <= n.min })}
    <div><div class="xn-ends">${narrow ? nothing : says(n.label)}<span aria-live="polite">${reading(c, n.figure, Math.min(100, width - (narrow ? 150 : 200)), 21, n.unit)}</span></div>${cells(n.at, steps <= 12 ? steps : 12)}${narrow ? says(n.label) : nothing}</div>
    ${c.key('plus', t('More {what}', { what: lower(n.label) }), () => n.by(1), { size: 48, disabled: !n.known || n.value >= n.max })}
  </div>`;
};

// ---- What the machine's doing ------------------------------------------------------------------------

const GLYPHS: Record<XbNow['keys'][number]['glyph'], DotGlyph> = { play: 'play', pause: 'pause', cancel: 'cross', tare: 'zero', grinder: 'grounds', brewer: 'drop', scale: 'weight' };
const STAGES: DotGlyph[] = ['bean', 'grounds', 'drop', 'cup'];

function machine(c: DotCard, m: XbNow) {
  const wide = (w: number, h: number) => w > h * 1.15;
  c.zoom = roomFor(c.box, m.scale, (w, h) => (wide(w, h) ? [400, 290] : [330, 520])).zoom;
  const { w, h, pad, dense } = c.size;
  const [inner, down] = [w - pad * 2, h - pad * 2];
  const beside = wide(w, h);
  const across = Math.round(beside ? Math.min(down, inner * 0.5) : Math.min(inner, h * 0.47, 420));
  const rest = beside ? inner - across - pad : inner;
  const going = m.busy && !m.paused;
  const face = html`<div class="nt-dial" style="width: ${across}px; height: ${across}px">
    ${ring(m.full, { count: across > 220 ? 60 : 48, size: across > 220 ? 3.3 : 4, going: m.status === 'grinding' && going })}
    <div class="within">${reading(c, m.weight, across * 0.66, across * 0.22)}${says(m.target ? t('{n} of {total}', { n: '', total: `${Math.round(m.target)} g` }).trim() : 'g')}</div>
  </div>`;
  const head = html`<div class="nt-top">${name(c, m.word, rest - 30, 3.2, beside ? 2 : 1)}${c.lamp(going)}</div>`;
  const line = says([m.line, m.asks ? '' : m.busy || m.status === 'done' ? '' : ''].filter(Boolean).join(' · '), beside ? 'wraps' : 'middle');
  const stages = html`<ol class="xn-stages">${m.stages.map((label, i) => html`<li class=${i === m.stage ? 'now' : i < m.stage ? 'past' : ''} aria-current=${i === m.stage ? 'step' : nothing}>${pictogram(STAGES[i], 28, dense)}<span>${label}</span></li>`)}</ol>`;
  const named = !beside || rest >= 210;
  const size = typeFor(m.keys.map((k) => k.label), rest / m.keys.length - 4, 15);
  const does = m.asks
    ? pills(m.asks.choices, m.asks.title, 'wrap')
    : html`<div class="xn-keys" style="--columns: ${named ? m.keys.length : 2}; font-size: ${size}px">${m.keys.map((k) => keyed(c, GLYPHS[k.glyph], k, beside ? 52 : 60, named))}</div>`;
  if (!beside) return column(c, t('Machine'), html`${head}${face}${stages}${line}${does}`);
  return c.tile(html`${face}<div class="xn-col">${head}${line}${rest >= 210 && down >= 245 ? stages : nothing}${does}</div>`, t('Machine'), undefined, 'xb');
}

// ---- The recipe, over time -----------------------------------------------------------------------------

/**
 * Its pours in columns of dots, the water up and the time across: solid while
 * it pours, faint while it waits, and red for the pour it's on.
 */
function plan(r: RecipeNow, width: number, rows: number, cell: number) {
  const columns = Math.floor(width / cell);
  const spans: Array<{ p: PourStep; from: number; to: number }> = [];
  let all = 0;
  for (const p of r.steps) {
    spans.push({ p, from: all, to: all + p.seconds });
    all += p.seconds + p.pause;
  }
  const [lit, wait, hot, unlit]: string[][] = [[], [], [], []];
  for (let x = 0; x < columns; x++) {
    const s = ((x + 0.5) / columns) * all;
    const { p, from, to } = spans.find((q) => s < q.to + q.p.pause) ?? spans[spans.length - 1];
    const pouring = s < to;
    const water = pouring ? p.was + ((s - from) / (to - from)) * p.ml : p.now;
    const high = Math.max(1, Math.round((water / (r.total || 1)) * rows));
    for (let y = 0; y < rows; y++) (y >= high ? unlit : !pouring ? wait : p.state === 'now' ? hot : lit).push(dot(x, rows - 1 - y));
  }
  return html`<svg class="matrix" viewBox="0 0 ${columns * 10} ${rows * 10}" width=${columns * cell} height=${rows * cell} aria-hidden="true">
    <path class="unlit" d=${unlit.join('')} /><path class="wait" d=${wait.join('')} /><path class="lit" d=${lit.join('')} /><path class="hot" d=${hot.join('')} /></svg>`;
}

const fact = (c: DotCard, { label, figure: shown, unit, tap, open }: Fact, width: number, high: number) => {
  const body = html`${reading(c, shown, width, high, unit)}${says(label)}`;
  return tap
    ? html`<button class=${open ? 'open' : ''} aria-expanded=${!!open} aria-label="${t('Change {what}', { what: lower(label) })}: ${shown} ${unit}" @click=${tap}>${body}</button>`
    : html`<div>${body}</div>`;
};

function recipe(c: DotCard, m: XbNow, r: RecipeNow) {
  c.zoom = roomFor(c.box, m.scale, (w, h) => (h >= w * 1.05 ? [330, 540] : w > h * 1.9 ? [640, 280] : [350, 290])).zoom;
  const { w, h, pad, dense } = c.size;
  const [inner, down] = [w - pad * 2, h - pad * 2];
  const list = r.options;
  const titled = (width: number, lines = 1) =>
    r.toggle && r.name
      ? html`<button class="xn-pick" aria-expanded=${!!list} @click=${r.toggle}>${name(c, r.name, width - 30, 3.2, lines)}${pictogram('chevron', 14, dense)}</button>`
      : html`<div class="xn-pick">${name(c, r.name ?? t('Pick a recipe'), width, 3.2, lines)}</div>`;
  if (list) {
    return column(c, t('Recipe'), html`${titled(inner)}
      <div class="xn-list" role="radiogroup" aria-label=${t('Recipe')} data-no-swipe>
        ${list.map((o) => html`<button role="radio" aria-checked=${!!o.on} @click=${() => o.press?.()}>${name(c, o.label, inner - 30, 2, 2)}</button>`)}
        <div class="xn-more"><button @click=${r.all}>${t('All recipes')}</button>${r.name && r.clear ? html`<button @click=${r.clear}>${t('Clear recipe')}</button>` : nothing}</div>
      </div>`);
  }
  if (r.missing || !r.name) return column(c, t('Recipe'), html`${titled(inner)}${says(r.missing ?? '', 'wraps')}`);

  // Short and wide, its numbers and its pours stand side by side; short, there's only room for the one picture of them.
  const across = h < 430 && w >= 600;
  const short = h < 430 && !across;
  const row = short || (!across && inner >= 520) ? 5 : 3;
  const width = across ? Math.round(inner * 0.42) : inner;
  const facts = html`<div class="xn-figs" style="--columns: ${row}">${r.facts.map((f) => fact(c, f, (width - (row - 1) * 10) / row, short ? 16 : 24))}</div>`;
  const line = between(22, across ? (down - 10) / r.steps.length : 34, 34);
  const pours = html`<ol class="xn-pours" style="--line: ${line}px">${r.steps.map(
    (p) => html`<li class=${p.state ?? ''} aria-current=${p.state === 'now' ? 'step' : nothing}>
      ${reading(c, p.bypass ? '+' : String(p.n), 20, 15)}<strong>${p.ml} ml</strong><span>${p.temp}</span>${p.bypass
        ? html`<span class="rest">${t('Bypass')}</span>`
        : html`<span>${p.flow ?? ''}</span><span class="way">${p.pattern ? pictogram(p.pattern as DotGlyph, 14, dense) : nothing}</span><span class="wait">${p.pause ? `${p.pause} s` : ''}</span>`}</li>`,
  )}</ol>`;
  const adjust = r.adjust ? stepper(c, r.adjust, width) : nothing;
  const cell = 8;
  const used = 46 + (r.facts.length <= row ? (short ? 44 : 56) : 122) + (r.adjust ? 64 : 0);
  const left = down - used - 16 - (short || across ? 0 : r.steps.length * line + 16);
  const rows = Math.min(24, Math.floor(left / cell));
  const drawn = rows >= 5 && r.steps.length ? plan(r, width, rows, cell) : nothing;
  if (!across) return column(c, t('Recipe'), html`${titled(inner)}${facts}${adjust}${drawn}${short ? nothing : pours}`);
  return c.tile(html`<div class="xn-col" style="flex: none; width: ${width}px">${titled(width)}${facts}${adjust}${drawn}</div><div class="xn-col middle">${pours}</div>`, t('Recipe'), undefined, 'xb');
}

// ---- The brew ------------------------------------------------------------------------------------------------

/** How many rows of dots are for the flow, under the weight. */
const BREEZE = 4;

function graph(c: DotCard, m: XbNow, g: GraphNow) {
  c.zoom = roomFor(c.box, m.scale, () => [340, 200]).zoom;
  const { w, h, pad } = c.size;
  const inner = w - pad * 2;
  const last = g.points[g.points.length - 1];
  if (!last) return column(c, t('Brew graph'), html`<div class="nt-top">${name(c, t('Brew graph'), inner)}</div>${blank(inner, h - pad * 2 - 90)}${says(t('The next brew’s weight and flow show here as it pours.'), 'wraps')}`);
  const cell = 7;
  const columns = Math.floor(inner / cell);
  const noted = g.broken ? 34 : 0;
  const rows = Math.max(BREEZE + 5, Math.floor((h - pad * 2 - 66 - noted) / cell));
  const up = rows - BREEZE - 1;
  const most = Math.max(10, g.target, ...g.points.map((p) => p.w));
  const gale = Math.max(4, ...g.points.map((p) => p.flow ?? 0));
  const column_ = (s: number) => Math.min(columns - 1, Math.floor((s / g.span) * columns));
  const end = column_(g.live ? g.elapsed : last.s);
  const marked = g.at ? column_(g.at.s) : g.live ? end : -1;
  const starts = new Set(g.pours.map((p) => column_(p.s)));
  const [lit, wait, hot, unlit, goal]: string[][] = [[], [], [], [], []];
  let i = 0;
  for (let x = 0; x < columns; x++) {
    const s = ((x + 1) / columns) * g.span;
    while (i < g.points.length - 1 && g.points[i + 1].s <= s) i++;
    const [p, next] = [g.points[i], g.points[i + 1]];
    const here = x <= end && p.s <= s;
    // Where nothing was heard, from the last reading to the next, and faint.
    const unheard = here && !!next?.back;
    const grams = unheard ? p.w + ((s - p.s) / (next.s - p.s)) * (next.w - p.w) : p.w;
    const high = here ? Math.round((grams / most) * up) : 0;
    const windy = here && !unheard ? Math.round(((p.flow ?? 0) / gale) * BREEZE) : 0;
    for (let y = 0; y < up; y++) (y < high ? (x === marked ? hot : unheard ? wait : lit) : y === up - 1 && g.target ? goal : unlit).push(dot(x, up - 1 - y));
    // The row between them has a dot for where each pour began.
    if (starts.has(x)) hot.push(dot(x, up));
    for (let y = 0; y < BREEZE; y++) (y < windy ? wait : unlit).push(dot(x, rows - 1 - y));
  }
  return column(c, t('Brew graph'), html`
    <div class="xn-reads">
      <div>${reading(c, g.shown.w, inner * 0.4, 28, 'g')}${says(g.live ? t('This brew') : t('Last brew'))}</div>
      <div>${reading(c, g.shown.flow, inner * 0.36, 28, 'g/s')}${says(t('Flow'))}</div>
      <div>${reading(c, g.shown.time, inner * 0.27, 28)}${says(t('Time'))}</div>
    </div>
    <div class="xn-plot" data-no-swipe @pointerdown=${g.scrub} @pointermove=${g.scrub} @pointerleave=${g.scrub} @pointerup=${g.scrub}>
      <svg class="matrix" viewBox="0 0 ${columns * 10} ${rows * 10}" width=${columns * cell} height=${rows * cell} aria-hidden="true">
        <path class="unlit" d=${unlit.join('')} /><path class="goal" d=${goal.join('')} /><path class="lit" d=${lit.join('')} /><path class="wait" d=${wait.join('')} /><path class="hot" d=${hot.join('')} /></svg>
    </div>
    ${g.broken ? says(t('Dashed: connection lost')) : nothing}`);
}

/** The same, before there's a brew to show. */
function blank(width: number, high: number) {
  const [columns, rows] = [Math.floor(width / 7), Math.floor(high / 7)];
  if (rows < 3) return nothing;
  return html`<svg class="matrix" viewBox="0 0 ${columns * 10} ${rows * 10}" width=${columns * 7} height=${rows * 7} aria-hidden="true">
    <path class="unlit" d=${Array.from({ length: columns * rows }, (_, i) => dot(i % columns, Math.floor(i / columns))).join('')} /></svg>`;
}

function brew(c: DotCard, m: XbNow, s: StartNow) {
  c.zoom = roomFor(c.box, m.scale, () => [360, 280]).zoom;
  const { w, pad, dense } = c.size;
  const inner = w - pad * 2;
  // What's left for the two ways to grind, beside whether the beans are in, which is a word to a line.
  const beside = s.loaded ? 40 + Math.max(...s.loaded.label.split(' ').map((word) => word.length)) * 9 : 0;
  const each = typeFor([s.grind.map((g) => g.label).join('')], inner - beside - 18 - s.grind.length * 24, 15);
  return column(c, t('Start brew'), html`
    ${s.bags.length
      ? html`<div class="xn-pills" data-bags role="radiogroup" aria-label=${t('Coffee')} data-no-swipe @pointerdown=${dragAlong}>
          ${s.bags.map((b) => html`<button class="work" role="radio" aria-checked=${!!b.on} ?disabled=${!b.press} @click=${() => b.press?.()}>${b.label}</button>`)}</div>`
      : html`<div class="nt-top">${name(c, t('Brew'), inner - 40)}${pictogram('cup', 28, dense)}</div>`}
    ${s.left
      ? html`<div class="xn-left">${s.cups ? html`<div class="pips" aria-hidden="true">${Array.from({ length: Math.min(s.cups, Math.floor((inner - 110) / 20)) }, () => html`<i class="on"></i>`)}</div>` : nothing}${says(s.left)}</div>`
      : nothing}
    ${s.grind.length || s.loaded
      ? html`<div class="xn-ends">${s.grind.length ? pills(s.grind, t('Beans'), 'snug', each) : nothing}${s.loaded
          ? html`<button class="xn-loaded" style="width: ${beside}px" role="switch" aria-checked=${s.loaded.on} ?disabled=${!s.loaded.toggle} @click=${() => s.loaded!.toggle?.()}>${pictogram('bean', 28, dense)}<span>${s.loaded.label}</span></button>`
          : nothing}</div>`
      : nothing}
    ${main(c, s.ready ? t('Start brew') : s.note, s.ready ? s.start : undefined, inner, s.ready ? 'play' : undefined)}`, s.glow ? 'glows' : '');
}

/** Today's cup: what Coffee Lab suggests, and why. */
function today(c: DotCard, m: XbNow, d: TodayNow) {
  c.zoom = roomFor(c.box, m.scale, () => [360, 290]).zoom;
  const { w, pad, dense } = c.size;
  const inner = w - pad * 2;
  const head = html`<div class="nt-top">${name(c, t('Today’s cup'), inner - 50, 2.4)}${pictogram('cup', 28, dense)}</div>`;
  if (d.note) return column(c, t('Today’s cup'), html`${head}${says(d.note, 'wraps')}`);
  const use = d.keys.find((k) => k.does === 'use');
  const rest = d.keys.filter((k) => k.does !== 'use');
  return column(c, t('Today’s cup'), html`${head}
    <div class="nt-words">${name(c, d.bag ?? '', inner, 3, 2)}${d.recipe ? says(d.recipe, 'bright') : nothing}${d.why ? says(d.why, 'wraps') : nothing}</div>
    ${use ? main(c, use.label, use.press, inner) : nothing}
    ${rest.length ? html`<div class="xn-pills fill">${rest.map((k) => html`<button class="work" ?disabled=${!k.press} @click=${() => k.press?.()}>${k.label}</button>`)}</div>` : nothing}`);
}

// ---- By hand ---------------------------------------------------------------------------------------------------

function grinder(c: DotCard, m: XbNow) {
  const wide = (w: number, h: number) => w > h * 1.1;
  c.zoom = roomFor(c.box, m.scale, (w, h) => (wide(w, h) ? [430, 320] : [320, 480])).zoom;
  const { w, h, pad } = c.size;
  const [inner, down] = [w - pad * 2, h - pad * 2];
  const beside = wide(w, h);
  const across = Math.round(beside ? Math.min(down, inner * 0.48) : Math.min(inner, down - 260));
  const rest = beside ? inner - across - pad : inner;
  const size = m.setting('number.grind_size', t('Grind size'));
  const speed = m.setting('number.grind_speed', t('Speed'));
  const face = size
    ? html`<div class="nt-dial" style="width: ${across}px; height: ${across}px">${dial(size.known ? [0, size.at] : undefined, size.known ? size.at : undefined)}
        <div class="within">${reading(c, size.figure, across * 0.5, across * 0.27, size.unit)}${says(size.label)}</div>${over('dial', size)}</div>`
    : nothing;
  const tip = says(t('Starts straight away. Put the grounds bin or a cup in place first.'), 'wraps');
  const go = main(c, t('Grind|verb'), m.press('button.grind'), rest);
  const head = html`<div class="nt-top">${name(c, t('Grinder'), rest - 60)}${m.home ? c.key('back', t('Home screen'), m.home, { size: 44 }) : pictogram('grounds', 21, c.size.dense)}</div>`;
  const steps = speed ? stepper(c, speed, rest) : nothing;
  if (!beside) return column(c, t('Grinder'), html`${head}${face}${steps}${tip}${go}`);
  return c.tile(html`${face}<div class="xn-col">${head}${steps}${down > 260 ? tip : nothing}${go}</div>`, t('Grinder'), undefined, 'xb');
}

function pour(c: DotCard, m: XbNow) {
  const wide = (w: number, h: number) => w > h * 1.15;
  c.zoom = roomFor(c.box, m.scale, (w, h) => (wide(w, h) ? [540, 290] : [330, 460])).zoom;
  const { w, h, pad } = c.size;
  const inner = w - pad * 2;
  const beside = wide(w, h);
  const width = beside ? Math.round(inner * 0.52) : inner;
  const rest = beside ? inner - width - pad : inner;
  const all = [m.setting('number.brew_volume', t('Water')), m.setting('number.brew_temperature', t('Temp')), m.setting('number.brew_flow_rate', t('Flow'))].filter((n) => !!n);
  const each = (width - (all.length - 1) * 14) / (all.length || 1);
  const bars = html`<div class="xn-bars" style="--side: ${Math.min(each, 92)}px">${all.map(
    (n, i) => html`<div>${reading(c, n.figure, each, 24, n.unit)}<div class="xn-bar">${bar(n.at * 100, i === 0)}${over('bar', n)}</div>${says(n.label)}</div>`,
  )}</div>`;
  const size = typeFor(m.patterns.map((p) => p.label), rest / 3 - 4, 15);
  const ways = m.patterns.length
    ? html`<div class="xn-keys ways" role="group" aria-label=${t('Pattern')} style="--columns: ${m.patterns.length}; font-size: ${size}px">${m.patterns.map((p) =>
        html`<span class="xn-keyed ${p.on ? 'chosen' : ''}">${c.key(p.name in PATTERNS ? (p.name as DotGlyph) : 'dot', p.label, () => p.press?.(), { size: 56, on: !!p.on, disabled: !p.press })}<span aria-hidden="true">${p.label}</span></span>`,
      )}</div>`
    : nothing;
  const go = main(c, t('Pour|verb'), m.press('button.brew_standalone'), rest);
  if (!beside) return column(c, t('Pour'), html`${top(c, t('Pour'), 'drop', m)}${bars}${ways}${go}`);
  const head = html`<div class="nt-top">${name(c, t('Pour'), rest - 60)}${m.home ? c.key('back', t('Home screen'), m.home, { size: 44 }) : pictogram('drop', 21, c.size.dense)}</div>`;
  return c.tile(html`<div class="xn-col" style="flex: none; width: ${width}px">${bars}</div><div class="xn-col">${head}${ways}${go}</div>`, t('Pour'), undefined, 'xb');
}
const PATTERNS = { centered: 1, circular: 1, spiral: 1 };

/** Each dot in the pile is this many grams. */
const DOT_G = 5;

function scale(c: DotCard, m: XbNow) {
  c.zoom = roomFor(c.box, m.scale, () => [300, 240]).zoom;
  const { w, h, pad } = c.size;
  const inner = w - pad * 2;
  const cell = 10;
  const columns = Math.floor(inner / cell);
  const rows = between(0, Math.floor((h - pad * 2 - 250) / cell), 12);
  const count = Math.min(columns * rows, Math.ceil(m.grams / DOT_G));
  const at = (i: number) => dot(i % columns, rows - 1 - Math.floor(i / columns));
  const pile = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => at(from + i)).join('');
  const keys: Array<Choice & { glyph: DotGlyph }> = [
    { glyph: 'zero', label: t('Tare'), press: m.press('button.tare_scale', true) },
    ...(m.module === 'scale'
      ? m.home ? [] : [{ glyph: 'back' as const, label: t('Leave scale mode'), press: m.press('button.back_to_home') }]
      : [{ glyph: 'weight' as const, label: t('Scale mode'), press: m.press('button.go_to_scale') }]),
  ];
  return column(c, t('Scale'), html`${top(c, t('Scale'), 'weight', m)}
    <div class="xn-weight">${reading(c, m.weight, inner - 24, Math.min(110, h * 0.26), 'g')}</div>
    ${rows >= 3
      ? html`<svg class="matrix" viewBox="0 0 ${columns * 10} ${rows * 10}" width=${columns * cell} height=${rows * cell} aria-hidden="true"><path class="unlit" d=${pile(count, columns * rows)} /><path class="lit" d=${pile(0, count)} /></svg>`
      : nothing}
    <div class="xn-keys" style="--columns: ${keys.length}; font-size: 15px">${keys.map((k) => keyed(c, k.glyph, k, 60))}</div>`);
}

/** How Nothing lays out the page's cards. */
export const dotCards = (c: DotCard): DrawnCards => ({
  machine: (m) => machine(c, m),
  recipe: (m, r) => recipe(c, m, r),
  graph: (m, g) => graph(c, m, g),
  brew: (m, s) => brew(c, m, s),
  today: (m, d) => today(c, m, d),
  grinder: (m) => grinder(c, m),
  pour: (m) => pour(c, m),
  scale: (m) => scale(c, m),
});

// ---- A recipe among others ------------------------------------------------------------------------------------------

const CUPS: Record<number, DotGlyph> = { 1: 'dot', 3: 'flake', 4: 'leaf' };

/** What it takes, in dots, and what for; red while it's the one selected. Large, over its details. */
export function dotRecipe(r: RecipeTile, hero = false) {
  const dense = window.devicePixelRatio || 1;
  const words = (text: string) => html`<span class="nt-says">${text}</span>`;
  return html`<span class="nt xb xn-tile ${hero ? 'hero' : ''} ${r.picked ? 'red' : ''}">
    <span class="xn-col">
      <span class="nt-top">${figure(r.figure, hero ? 200 : 120, hero ? 70 : 42, dense, { unit: r.unit })}${pictogram(CUPS[r.cup] ?? 'drop', hero ? 84 : 49, dense)}</span>
      ${hero
        ? nothing
        : html`<span class="nt-words">${lettering(r.name, { width: 186, cell: 2.4, dense, lines: 2, cls: 'nt-name' }).words}
            ${words(r.picked ? t('Selected') : [r.by || r.kind, r.likes].filter(Boolean).join(' · '))}${words(r.specs)}</span>`}
    </span>
  </span>`;
}

export const dotXBloomStyles = css`
  .nt.xb {
    border-radius: calc(var(--lf-page-radius, var(--luxframe-radius, 28px)) / var(--zoom, 1));
    cursor: default;
  }

  .nt.xb .nt-says {
    font-size: 16px;
  }

  .nt.xb .nt-says.wraps {
    -webkit-line-clamp: 3;
  }

  .nt-says.middle {
    text-align: center;
  }

  .nt-says:is(.middle, .bright) {
    color: var(--fg);
  }

  .xn-col {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 12px;
  }

  .xn-col.middle {
    justify-content: center;
  }

  .nt.xb .nt-dial {
    align-self: center;
  }

  /* Nothing of its own shows, so the dial or the bar under it does. */
  .nt.xb luxframe-slider[over] {
    position: absolute;
    inset: 0;
    height: 100%;
    border-radius: 18px;
  }

  .xn-ends {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
  }

  /* ---- Keys ---- */

  .xn-keys {
    flex: none;
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 10px 0;
    font-weight: 500;
  }

  .xn-keyed {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 7px;
    color: var(--dim);
  }

  .xn-keyed > span {
    max-width: 100%;
    overflow: hidden;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* What's chosen is white, and red is for what it does. */
  .nt .xn-keys.ways .work[aria-pressed='true'],
  .nt .xn-pills .work[aria-checked='true'] {
    color: var(--on-face);
    background: var(--face);
  }

  .xn-keyed.chosen {
    color: var(--fg);
  }

  .nt .work.xn-main {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    width: 100%;
    height: 60px;
    padding: 0 16px;
    border-radius: 999px;
    text-align: center;
  }

  .nt .work.xn-main:disabled {
    opacity: 1;
    color: var(--dim);
    background: var(--plate);
  }

  .nt .xn-main .lettering {
    align-items: center;
  }

  .xn-pills {
    flex: none;
    display: flex;
    gap: 8px;
    min-width: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .xn-pills.wrap {
    flex-wrap: wrap;
    justify-content: center;
  }

  .nt .xn-pills .work {
    width: auto;
    min-width: 56px;
    height: 44px;
    padding: 0 15px;
    border-radius: 999px;
    font-size: var(--words, 15px);
    white-space: nowrap;
  }

  .nt .xn-pills.snug .work {
    padding: 0 12px;
  }

  .nt .xn-pills.fill .work {
    flex: 1 1 auto;
    padding: 0 8px;
  }

  .xn-ends > .xn-pills {
    flex: 0 1 auto;
  }

  /* ---- The machine ---- */

  .xn-stages {
    display: flex;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .xn-stages li {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 500;
    color: color-mix(in srgb, var(--dim) 75%, transparent);
  }

  .xn-stages :is(.past, .now) {
    color: var(--fg);
  }

  .xn-stages .now > svg {
    color: var(--red);
  }

  /* ---- The recipe ---- */

  .xn-pick {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    /* As high up as the other cards' names. */
    margin: -11px 0;
    padding: 0;
    border: 0;
    color: inherit;
    background: none;
    font: inherit;
    text-align: left;
  }

  button.xn-pick {
    cursor: pointer;
  }

  .xn-pick > .dots {
    transition: transform var(--lf-move) var(--lf-ease);
  }

  .xn-pick[aria-expanded='true'] > .dots {
    transform: rotate(180deg);
  }

  .nt .xn-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    scrollbar-width: none;
  }

  .nt .xn-list button {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 56px;
    padding: 6px 14px;
    border: 0;
    border-radius: 16px;
    color: inherit;
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .nt .xn-list button[aria-checked='true'] {
    color: var(--on-face);
    background: var(--face);
  }

  .nt .xn-list button:focus-visible {
    outline-offset: -3px;
  }

  .nt .xn-list .xn-more {
    display: flex;
  }

  .nt .xn-list .xn-more button {
    justify-content: center;
    color: var(--dim);
    font-weight: 500;
  }

  .xn-figs {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 18px 10px;
  }

  .xn-figs > * {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    gap: 7px;
    min-width: 0;
    padding: 0;
    border: 0;
    color: inherit;
    background: none;
    font: inherit;
    text-align: left;
  }

  .xn-figs > button {
    cursor: pointer;
  }

  /* A dotted line under what can be changed. */
  .xn-figs .nt-says {
    border-bottom: 2px dotted transparent;
  }

  .xn-figs > button > .nt-says {
    border-color: var(--red);
  }

  .xn-figs > .open > .nt-says {
    color: var(--fg);
    border-bottom-style: solid;
  }

  .nt .matrix path.wait {
    stroke: color-mix(in srgb, var(--fg) 46%, transparent);
  }

  .nt .matrix path.goal {
    stroke: color-mix(in srgb, var(--red) 62%, transparent);
  }

  .nt .xn-pours {
    display: block;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .nt .xn-pours li {
    display: grid;
    grid-template-columns: 22px 1.1fr 0.7fr 1.3fr 22px 0.8fr;
    align-items: center;
    gap: 6px;
    height: var(--line);
    padding: 0;
    font-size: 16px;
    font-weight: 500;
    color: var(--dim);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .nt .xn-pours strong {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--fg);
  }

  .nt .xn-pours .wait {
    text-align: right;
  }

  .nt .xn-pours .rest {
    grid-column: span 3;
  }

  .nt .xn-pours .now {
    color: var(--fg);
    background: none;
  }

  .nt .xn-pours .now > :is(.figure, .way) {
    color: var(--red);
  }

  .nt .xn-pours .next {
    opacity: 1;
  }

  /* ---- The brew ---- */

  .nt .xn-reads {
    display: flex;
    justify-content: space-between;
    gap: 10px;
  }

  .nt .xn-reads > div {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .xn-plot {
    width: fit-content;
    touch-action: pan-y;
  }

  .xn-left {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }

  .nt .xn-left .nt-says {
    flex: none;
  }

  .nt .xn-left .pips i.on {
    background: var(--fg);
  }

  .nt .xn-loaded {
    flex: none;
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: 44px;
    margin: 0;
    padding: 0;
    border: 0;
    color: var(--dim);
    background: none;
    font: 600 15px / 1.15 var(--lf-font);
    text-align: left;
    cursor: pointer;
  }

  .nt .xn-loaded:disabled {
    opacity: 1;
    cursor: default;
  }

  .nt .xn-loaded[aria-checked='true'] {
    color: var(--fg);
  }

  .nt .xn-loaded[aria-checked='true'] > .dots {
    color: var(--red);
  }

  .nt.glows {
    animation: xn-ready 2.4s ease-in-out infinite;
    animation-play-state: var(--lf-play, running);
  }

  @keyframes xn-ready {
    0%,
    100% {
      box-shadow: inset 0 0 0 2px rgb(224 31 38 / 40%);
    }
    50% {
      box-shadow:
        inset 0 0 0 2px #e01f26,
        0 0 20px 2px rgb(224 31 38 / 45%);
    }
  }

  /* ---- By hand ---- */

  .xn-step {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .xn-step > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .nt .xn-step .cells i.on {
    background: var(--fg);
  }

  .xn-bars {
    flex: 1;
    padding-top: 8px;
    min-height: 0;
    display: flex;
    justify-content: space-between;
    gap: 14px;
  }

  .xn-bars > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .xn-bar {
    position: relative;
    flex: 1;
    width: var(--side);
  }

  .nt .xn-bar > .bar {
    height: 100%;
  }

  .xn-weight {
    margin: auto 0;
  }

  /* ---- A recipe among others ---- */

  .nt.xn-tile {
    --pad: 18px;
    height: 250px;
    text-align: left;
    cursor: inherit;
  }

  .nt.xn-tile.hero {
    height: 170px;
    padding: 4px 2px;
    border-radius: 0;
    background: none;
  }

  .nt.xn-tile .nt-says {
    display: block;
    font-size: 15px;
  }

  .nt.xn-tile:not(.red) .nt-top > .dots {
    color: color-mix(in srgb, var(--fg) 55%, transparent);
  }

  @media (prefers-reduced-motion: reduce) {
    .nt.glows {
      animation: none;
      box-shadow: inset 0 0 0 2px #e01f26;
    }

    .xn-pick > .dots {
      transition: none;
    }
  }
`;
