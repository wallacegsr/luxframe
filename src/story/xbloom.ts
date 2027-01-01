import { css, html, nothing, svg } from 'lit';
import { dragAlong } from '../gesture';
import { lower, t } from '../i18n';
import { icon } from '../icons';
import type { Choice, DrawnCards, Fact, GraphNow, PourStep, RecipeNow, RecipeTile, Setting, StartNow, TodayNow, XbNow } from '../pages/xbloom-studio/now';
import { clock } from '../pages/xbloom-studio/shared';
import { roomFor, typeFor, type Room } from '../themed';
import { EMPTY, QUIET, type Story } from './card';
import { bar, coffeeStyles, grinding, larder, made, pouring, served, weighing } from './coffee';
import { isNight, isSky, paletteStyle, type Wall } from './palette';
import { FLOOR, box } from './parts';
import { drawScene, stageOf, wallFor, type Scene } from './stage';

// The xBloom page as Storybook draws it: a coffee bar with the machine on it,
// the recipe on paper, the brew's weight as a hill with a flag for every pour,
// and the bags of coffee on a shelf. What there is to say and to press comes
// from the page (pages/xbloom-studio/now.ts).

const between = (least: number, n: number, most: number): number => Math.min(most, Math.max(least, n));

// ---- A card ----------------------------------------------------------------------------------------

interface View {
  label: string;
  wall: Wall;
  room: Room;
  /** What's drawn, and how much of a wall it needs in the drawing's units. */
  scene?: Scene;
  tall?: number;
  /** How high the floor is, and what's on it. */
  ground: number;
  floor?: unknown;
  /** In place of that, a panel this wide down the right with it on. */
  beside?: number;
  /** On the wall at the top left, and how much of the card that takes from the drawing. */
  head?: unknown;
  from?: number;
  corner?: unknown;
  lit?: boolean;
  cls?: string;
}

const styleOf = (wall: Wall, { zoom }: Room, more = '') => `zoom: ${zoom}; --zoom: ${zoom}; ${paletteStyle(wall)}${more && `; ${more}`}`;

function card({ label, wall: colors, room, scene = EMPTY, tall = 222, ground, floor, beside = 0, head, from = 0, corner, lit = false, cls = '' }: View) {
  const { w, h, dense } = room;
  const wide = w - beside;
  const wall = wallFor(h, dense, ground);
  const scale = Math.max(0.12, wall / tall);
  return html`<div class="story xb ${lit ? 'lit' : ''} ${isSky(colors) ? 'sky' : ''} ${cls}" role="group" aria-label=${label}
    style=${styleOf(colors, room, `--ground: ${ground}px; --beside: ${beside}px`)}>
    <div class="xb-scene">${drawScene(scene, lit ? { ...QUIET, lamp: 1 } : QUIET, stageOf(wide, h, dense, wall, scale), { from: from / scale, start: from / scale })}</div>
    ${head ? html`<div class="xb-head" style=${from ? `width: ${from - 20}px` : nothing}>${head}</div>` : nothing}
    ${corner ? html`<div class="xb-corner">${corner}</div>` : nothing}
    ${floor ? html`<div class="xb-floor ${beside ? 'aside' : ''}">${floor}</div>` : nothing}
  </div>`;
}

const title = (text: string) => html`<div class="xb-title">${text}</div>`;
const says = (state: string, place = '') => html`<div class="xb-says" aria-live="polite"><div class="xb-state">${state}</div>${place ? html`<div class="xb-place">${place}</div>` : nothing}</div>`;
const weighed = (weight: string) => html`<div class="xb-big">${weight}<small>g</small></div>`;

/** A button with words on it: yellow for what matters, brown for the rest. */
const key = (c: Choice & { glyph?: unknown; cls?: string; pick?: boolean }) => html`<button class="work xb-key ${c.on ? 'on' : ''} ${c.cls ?? ''}"
  role=${c.pick ? 'radio' : nothing} aria-checked=${c.pick ? !!c.on : nothing} ?disabled=${!c.press} @click=${() => c.press?.()}>${c.glyph ?? nothing}<span>${c.label}</span></button>`;

/** Those in a row, or in two where their words wouldn't fit, and how high that is. */
function keys(all: Array<Parameters<typeof key>[0]>, width: number, label?: string) {
  const size = (columns: number) => typeFor(all.map((c) => `${c.label}${c.glyph ? '000' : ''}`), (width - (columns - 1) * 8) / columns - 14, 17);
  const columns = all.length > 2 && size(all.length) < 13 ? Math.ceil(all.length / 2) : all.length;
  const rows = Math.ceil(all.length / columns);
  const each = rows > 1 ? 48 : 56;
  return {
    high: rows * each + (rows - 1) * 8,
    body: html`<div class="xb-keys" role=${label ? 'radiogroup' : nothing} aria-label=${label ?? nothing}
      style="--columns: ${columns}; --each: ${each}px; --words: ${size(columns)}px">${all.map(key)}</div>`,
  };
}

const slide = (n: Setting | undefined) =>
  n
    ? html`<div class="xb-slide"><div><span>${n.label}</span><strong>${n.text}</strong></div>
        <luxframe-slider filled label=${n.label} .value=${n.value} .min=${n.min} .max=${n.max} .step=${n.step} .valueText=${n.text} ?disabled=${!n.known}
          @input=${(e: CustomEvent<number>) => n.hold(e.detail)} @change=${(e: CustomEvent<number>) => n.set(e.detail)}></luxframe-slider></div>`
    : nothing;

const back = (m: XbNow) =>
  m.home
    ? html`<button class="work xb-back" aria-label=${t('Home screen')} @click=${m.home}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></button>`
    : nothing;

// ---- What the machine's doing ------------------------------------------------------------------------

const GLYPHS: Partial<Record<XbNow['keys'][number]['glyph'], unknown>> = { play: icon('play', 24), pause: icon('pause', 24), cancel: icon('stop', 24) };

function machine(story: Story, m: XbNow) {
  const wide = (w: number, h: number) => w > h * 1.15;
  const room = roomFor(story.box, m.scale, (w, h) => (wide(w, h) ? [380, 270] : [330, 500]));
  const { w, h } = room;
  const beside = wide(w, h);
  const does = m.asks
    ? keys(m.asks.choices.map((c) => ({ ...c, pick: true })), w - 20, m.asks.title)
    : keys(m.keys.map((k) => ({ ...k, glyph: GLYPHS[k.glyph], on: k.glyph === 'play' || k.glyph === 'pause', cls: k.on ? 'sure' : '' })), w - 20);
  const words = says(m.word, m.line);
  const name = m.asks ? '' : m.about;
  return card({
    label: t('Machine'),
    wall: 'kitchen',
    room,
    scene: bar(m),
    ground: does.high + (beside ? 20 : 78),
    lit: m.busy || m.ready || m.status === 'done',
    from: beside ? between(190, w * 0.45, 320) : 0,
    head: html`${weighed(m.weight)}${name ? html`<div class="xb-note">${name}</div>` : nothing}${beside ? words : nothing}`,
    floor: html`${beside ? nothing : words}${does.body}`,
  });
}

// ---- The recipe, on paper ------------------------------------------------------------------------------

const PATTERNS: Record<string, unknown> = {
  centered: svg`<circle cx="8" cy="8" r="2.4" fill="currentColor" stroke="none" />`,
  circular: svg`<circle cx="8" cy="8" r="5" />`,
  spiral: svg`<path d="M8 8a1.3 1.3 0 0 1 2.6 0 2.6 2.6 0 0 1-5.2 0 3.9 3.9 0 0 1 7.8 0 5.2 5.2 0 0 1-10.4 0" />`,
};
const patternPicture = (name: string | undefined) =>
  name && name in PATTERNS
    ? html`<svg class="xb-pattern" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${PATTERNS[name]}</svg>`
    : nothing;

/** The cup after a pour: what was in it, and what that adds, or has so far. */
function glassful(p: PourStep, total: number, high: number, far: number) {
  const up = (ml: number) => 54 * (ml / (total || 1));
  const now = p.was + p.ml * (p.state === 'now' ? far : p.state === 'next' ? 0 : 1);
  return html`<svg class="xb-glass" viewBox="0 0 48 62" style="height: ${high}px" aria-hidden="true">
    <clipPath id="xb-glass-${p.n}"><path d="M4 2h40l-4 56a3 3 0 0 1-3 2.6H11A3 3 0 0 1 8 58z" /></clipPath>
    <path class="empty" d="M4 2h40l-4 56a3 3 0 0 1-3 2.6H11A3 3 0 0 1 8 58z" />
    <g clip-path="url(#xb-glass-${p.n})">
      ${p.state === 'now' || p.state === 'next' ? svg`<rect class="due" width="48" y=${60 - up(p.now)} height=${up(p.ml)} />` : nothing}
      <rect class="added" width="48" height="62" style="transform: translateY(${(60 - up(now)).toFixed(1)}px)" />
      <rect class="cf-brew" width="48" y=${60 - up(p.was)} height=${up(p.was) + 4} />
    </g>
  </svg>`;
}

/** What they come to when they're spread over these many columns. */
function pours(r: RecipeNow, m: XbNow, width: number, high: number) {
  const columns = r.steps.length > 6 ? Math.ceil(r.steps.length / 2) : r.steps.length;
  const rows = Math.ceil(r.steps.length / columns);
  const each = Math.min((width - 16) / columns, 150);
  const room = (high - 16 - (rows - 1) * 6) / rows;
  // As many lines under a glass as leave room for one worth drawing: how much, how hot, how fast, and the wait.
  const lines = [4, 2, 1].find((n) => room - 42 - n * 20 >= 34) ?? 0;
  const glass = Math.min(room - 42 - lines * 20, (each - 14) * 1.29, 140);
  const small = each < 74;
  const grams = m.grams;
  return html`<ol class="xb-pours ${small ? 'small' : ''}" style="--columns: ${columns}">
    ${r.steps.map((p) => html`<li class=${p.state ?? ''} aria-current=${p.state === 'now' ? 'step' : nothing}>
      ${glass >= 24 ? glassful(p, r.total, glass, between(0, (grams - p.was) / (p.ml || 1), 1)) : nothing}
      <strong>${p.was ? '+' : ''}${p.ml}${small ? nothing : html`<small>ml</small>`}</strong>
      ${lines > 1 ? html`<span>${p.temp}</span>` : nothing}
      ${lines > 2 ? html`<span>${p.bypass ? t('Bypass') : html`${patternPicture(p.pattern)}${small ? p.flow?.split(' ')[0] : p.flow}`}</span>` : nothing}
      ${lines > 3 ? html`<span class="wait">${p.pause ? html`${icon('timer', 15)}${p.pause} s` : nothing}</span>` : nothing}
    </li>`)}
  </ol>`;
}

const fact = ({ label, figure, unit, tap, open }: Fact) => {
  const body = html`<strong>${figure}${unit ? html`<small>${unit}</small>` : nothing}</strong><span>${label}</span>`;
  return tap
    ? html`<button class=${open ? 'open' : ''} aria-expanded=${!!open} aria-label="${t('Change {what}', { what: lower(label) })}: ${figure} ${unit}" @click=${tap}>${body}</button>`
    : html`<div>${body}</div>`;
};

const stepper = (n: Setting) => html`<div class="xb-adjust">
  <span>${n.label}</span>
  <button class="work" aria-label=${t('Less {what}', { what: lower(n.label) })} ?disabled=${!n.known || n.value <= n.min} @click=${() => n.by(-1)}>${icon('minus', 24)}</button>
  <strong aria-live="polite">${n.text}</strong>
  <button class="work" aria-label=${t('More {what}', { what: lower(n.label) })} ?disabled=${!n.known || n.value >= n.max} @click=${() => n.by(1)}>${icon('plus', 24)}</button>
</div>`;

const CHEVRON = html`<svg class="xb-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>`;

function recipe(story: Story, m: XbNow, r: RecipeNow) {
  const room = roomFor(story.box, m.scale, (w, h) => (h >= w * 1.05 ? [330, 500] : w > h * 1.9 ? [600, 270] : [350, 290]));
  const { w, h } = room;
  // Short and wide, its numbers stand beside the pours; otherwise over them, in one row where they fit.
  const across = h < 430 && w >= 600;
  const short = h < 430;
  const row = !across && (short || w >= 560) ? 5 : r.facts.length === 4 ? 2 : 3;
  const single = r.facts.length <= row;
  const [width, high] = [w - 32, h - 32];
  const head = short ? 48 : 60;
  const facts = across ? 250 : 0;
  const factsHigh = across ? 0 : single ? (short ? 66 : 96) : 150;
  const list = r.options;
  const name = r.name ?? t('Pick a recipe');
  return html`<div class="story xb pinned ${short ? 'short' : ''}" style=${styleOf('foyer', room, `--head: ${head}px`)} role="group" aria-label=${t('Recipe')}>
    <div class="paper xb-paper">
      ${r.toggle && r.name
        ? html`<button class="binding" aria-expanded=${!!list} @click=${r.toggle}><span>${name}</span>${CHEVRON}</button>`
        : html`<div class="binding"><span>${name}</span></div>`}
      ${r.missing ? html`<p class="xb-none">${r.missing}</p>` : nothing}
      ${list
        ? html`<div class="xb-list" role="radiogroup" aria-label=${t('Recipe')} data-no-swipe>
            ${list.map((o) => html`<button role="radio" aria-checked=${!!o.on} @click=${() => o.press?.()}><span>${o.label}</span>${o.on ? icon('check', 22) : nothing}</button>`)}
            <div class="xb-more"><button @click=${r.all}>${t('All recipes')}</button>${r.name && r.clear ? html`<button @click=${r.clear}>${t('Clear recipe')}</button>` : nothing}</div>
          </div>`
        : r.name
          ? html`<div class="xb-sheet ${across ? 'across' : ''}">
              <div class="xb-facts" style="--columns: ${single ? r.facts.length : row === 2 ? 2 : 6}; ${across ? `width: ${facts}px` : `height: ${factsHigh}px`}">${r.facts.map(fact)}</div>
              <div class="xb-rest">
                ${r.adjust ? stepper(r.adjust) : nothing}
                ${pours(r, m, width - facts, high - head - factsHigh - (r.adjust ? 64 : 0))}
              </div>
            </div>`
          : nothing}
    </div>
  </div>`;
}

// ---- The brew, as a landscape ------------------------------------------------------------------------------

/** The sky as it is now, as over Storybook's other places out of doors. */
export type Outside = 'day' | 'dawn' | 'dusk' | 'dark';

function graph(story: Story, m: XbNow, g: GraphNow, sky: Outside) {
  const room = roomFor(story.box, m.scale, () => [320, 190]);
  const { w, h } = room;
  const night = isNight(sky);
  const low = h < 250;
  const ground = 34;
  const [top, foot] = [low ? 62 : 104, h - ground];
  const most = Math.max(10, g.target, ...g.points.map((p) => p.w)) * 1.06;
  const gale = Math.max(4, ...g.points.map((p) => p.flow ?? 0)) * 1.15;
  const at = (s: number) => 20 + (s / g.span) * (w - 40);
  const up = (grams: number) => foot - (grams / most) * (foot - top);
  const blown = (flow: number) => foot - (flow / gale) * (foot - top) * 0.8;
  const last = g.points[g.points.length - 1];
  // Between two readings it weighs what it did, until now.
  const end = last ? (g.live ? g.elapsed : last.s) : 0;
  const near = (s: number) => g.points.reduce((best, p) => (Math.abs(p.s - s) < Math.abs(best.s - s) ? p : best), g.points[0]);
  let wind = '';
  let lift = true;
  for (const p of g.points) {
    if (p.back || p.flow === undefined) lift = true;
    if (p.flow === undefined) continue;
    wind += `${lift ? 'M' : 'L'}${at(p.s).toFixed(1)} ${blown(p.flow).toFixed(1)}`;
    lift = false;
  }
  const unheard = g.points.map((p, i) => (p.back && i ? `M${at(g.points[i - 1].s).toFixed(1)} ${up(g.points[i - 1].w).toFixed(1)}L${at(p.s).toFixed(1)} ${up(p.w).toFixed(1)}` : '')).join('');
  const reads = html`<div class="xb-reads">
    <span><i></i>${g.shown.w} g</span><span><i class="flow"></i>${g.shown.flow} g/s</span><span>${g.shown.time}</span>
  </div>`;
  return html`<div class="story xb sky xb-land ${night ? 'night' : ''}" style=${styleOf(sky, room, `--ground: ${ground}px`)} role="group" aria-label=${t('Brew graph')}>
    <svg class="scene" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      ${night
        ? svg`<path class="moon" transform="translate(${w - 46} 46) scale(1.05)" d="M4-19A20 20 0 1 0 19 8 16 16 0 0 1 4-19z" />`
        : svg`<circle class="sunny" cx=${w - 46} cy=${sky === 'day' ? 46 : foot - 70} r="24" />`}
      <path class="far" d="M0 ${foot - 34}C${w * 0.18} ${foot - 78} ${w * 0.34} ${foot - 62} ${w * 0.5} ${foot - 40}S${w * 0.84} ${foot - 84} ${w} ${foot - 44}V${h}H0z" />
      ${g.target && last ? svg`<path class="goal" d="M20 ${up(g.target).toFixed(1)}H${w - 20}" />` : nothing}
      ${last
        ? svg`<path class="hill" d="M0 ${foot}H${at(0)}${g.points.map((p) => `L${at(p.s).toFixed(1)} ${up(p.w).toFixed(1)}`).join('')}L${at(end).toFixed(1)} ${up(last.w).toFixed(1)}V${foot}z" />
            ${unheard ? svg`<path class="unheard" d=${unheard} />` : nothing}<path class="flow" d=${wind} />`
        : nothing}
      ${box('floor', -2, foot, w + 4, ground + 4)}
      ${g.pours.map((p) => {
        const [x, y] = [at(p.s), up(near(p.s)?.w ?? 0)];
        const tip = Math.max(top - 26, Math.min(y - 30, foot - 40));
        return svg`<path class="staff" d="M${x} ${y}V${tip}" /><path class="flag" d="M${x} ${tip}h22l-5 7.5 5 7.5h-22z" /><text x=${x + 8.5} y=${tip + 11.4}>${p.n}</text>`;
      })}
      ${g.at ? svg`<path class="cursor" d="M${at(g.at.s).toFixed(1)} ${top - 20}V${foot}" /><circle class="here" cx=${at(g.at.s)} cy=${up(g.at.w)} r="6" />` : nothing}
    </svg>
    ${last
      ? html`<div class="xb-scrub" data-no-swipe @pointerdown=${g.scrub} @pointermove=${g.scrub} @pointerleave=${g.scrub} @pointerup=${g.scrub}></div>
          ${g.target ? html`<span class="xb-goal" style="top: ${up(g.target) - 22}px">${Math.round(g.target)} g</span>` : nothing}
          <div class="xb-times"><span>0:00</span>${g.broken ? html`<span>${t('Dashed: connection lost')}</span>` : nothing}<span>${clock(g.span)}</span></div>`
      : nothing}
    <div class="xb-head">
      ${last
        ? html`${low ? nothing : title(g.live ? t('This brew') : t('Last brew'))}${reads}`
        : html`${title(t('Brew graph'))}<div class="xb-note" style="max-width: ${w - 130}px">${t('The next brew’s weight and flow show here as it pours.')}</div>`}
    </div>
  </div>`;
}

// ---- The bags on their shelf, and Start brew -----------------------------------------------------------------

const BAGS = [
  ['#ec9650', '#fff6ea'],
  ['#407257', '#eef6ec'],
  ['#bc616a', '#feeae3'],
  ['#5a8cad', '#edf6fb'],
  ['#b192b4', '#f3e5f2'],
];

function brew(story: Story, m: XbNow, s: StartNow) {
  const room = roomFor(story.box, m.scale, () => [360, 280]);
  const { w, h } = room;
  const row = s.grind.length || s.loaded;
  const ground = row ? 132 : 78;
  // The two ways to grind have what's left beside whether the beans are in, which is a word to a line.
  const beside = s.loaded ? 75 + Math.max(...s.loaded.label.split(' ').map((word) => word.length)) * 8.6 : 0;
  const high = Math.round(between(96, h - ground - 12 - 26, 176));
  const under = html`<div class="xb-under">
    ${row
      ? html`<div class="xb-row">
          ${s.grind.length
            ? html`<div class="xb-two" role="radiogroup" aria-label=${t('Beans')} style="--words: ${typeFor([s.grind.map((c) => c.label).join('')], w - 20 - beside - 48, 15)}px">${s.grind.map((c) => key({ ...c, pick: true }))}</div>`
            : nothing}
          ${s.loaded
            ? html`<button class="xb-loaded ${s.loaded.needed ? 'needed' : ''}" role="switch" aria-checked=${s.loaded.on} ?disabled=${!s.loaded.toggle} @click=${() => s.loaded!.toggle?.()}>
                <span>${s.loaded.label}</span><i></i>
              </button>`
            : nothing}
        </div>`
      : nothing}
    <button class="work xb-go ${s.ready ? 'on' : ''}" ?disabled=${!s.ready} @click=${s.start} aria-live="polite">
      ${s.ready ? html`${icon('play', 24)}<span>${t('Start brew')}</span>` : html`<span>${s.note}</span>`}
    </button>
  </div>`;
  const cls = `xb-shelf ${s.ready ? 'lit' : ''} ${s.glow ? 'glows' : ''}`;
  if (!s.bags.length) {
    return card({ label: t('Start brew'), wall: 'living', room, scene: larder(), tall: 82, ground, cls, floor: under });
  }
  return html`<div class="story xb ${cls}" style=${styleOf('living', room, `--ground: ${ground}px; --bag-high: ${high}px`)} role="group" aria-label=${t('Start brew')}>
    <div class="xb-bags" data-bags role="radiogroup" aria-label=${t('Coffee')} data-no-swipe @pointerdown=${dragAlong}>
      ${s.bags.map((b, i) => {
        const [coffee, roaster] = b.label.split(' · ');
        const [color, tag] = BAGS[i % BAGS.length];
        return html`<button role="radio" aria-checked=${!!b.on} style="--bag: ${color}; --tag: ${tag}" ?disabled=${!b.press} @click=${() => b.press?.()}>
          <span class="tag"><b>${coffee}</b>${roaster ? html`<em>${roaster}</em>` : nothing}</span>${b.on && s.left ? html`<span class="left">${s.left}</span>` : nothing}
        </button>`;
      })}
    </div>
    <div class="xb-board"></div>
    <div class="xb-floor bare">${under}</div>
  </div>`;
}

/** Today's cup: what Coffee Lab suggests, and why. */
function today(story: Story, m: XbNow, c: TodayNow) {
  const room = roomFor(story.box, m.scale, () => [370, 290]);
  const { w, h } = room;
  const use = c.keys.filter((k) => k.does === 'use').map((k) => ({ ...k, on: true }));
  const rest = keys(c.keys.filter((k) => k.does !== 'use'), w - 20);
  const ground = c.note ? 54 : (use.length ? 56 : 0) + (rest.high > 0 ? rest.high + 8 : 0) + 20;
  // The words are beside the table, or on a card that's high enough, over it.
  const beside = h - ground < 260;
  const from = beside ? w * 0.6 : 0;
  const width = (from || w) - 40;
  const bag = typeFor([c.bag ?? ''], width * (beside ? 2 : 1), 22);
  // What the title, the bag and the recipe leave of the wall, in lines of why.
  const lines = Math.floor((h - ground - 16 - 31 - bag * (beside ? 2.4 : 1.2) - 24) / 20);
  return card({
    label: t('Today’s cup'),
    wall: 'kids',
    room,
    scene: served(),
    tall: beside ? 196 : Math.max(230, (186 * (h - ground)) / (h - ground - 142)),
    ground,
    from,
    lit: !c.note,
    head: html`${title(t('Today’s cup'))}
      ${c.note
        ? html`<div class="xb-note wraps">${c.note}</div>`
        : html`<div class="xb-suggests" style="font-size: ${bag}px">${c.bag}</div>
            ${c.recipe ? html`<div class="xb-note" title=${c.recipe} style="font-size: ${typeFor([c.recipe], width, 18)}px; white-space: nowrap">${c.recipe}</div>` : nothing}
            ${c.why && lines > 0 ? html`<div class="xb-tip" style="-webkit-line-clamp: ${Math.min(3, lines)}">${c.why}</div>` : nothing}`}`,
    floor: c.note ? undefined : html`${use.length ? keys(use, w - 20).body : nothing}${rest.high > 0 ? rest.body : nothing}`,
  });
}

// ---- By hand ----------------------------------------------------------------------------------------------------

/** What's drawn over its settings; or beside them, on a card that's wider than it's high. */
function byHand(story: Story, m: XbNow, { high, tall, ...view }: Pick<View, 'label' | 'wall' | 'scene'> & { high: number; tall: number }, floor: (width: number) => unknown) {
  const wide = (w: number, h: number) => w > h * 1.1;
  const room = roomFor(story.box, m.scale, (w, h) => (wide(w, h) ? [460, high + 4] : [320, high + 130]));
  const { w, h } = room;
  const beside = wide(w, h) ? Math.round(Math.max(270, w * 0.52)) : 0;
  return card({
    ...view,
    room,
    tall: beside ? 236 : tall,
    beside,
    ground: beside ? Math.round(h * 0.2) : high,
    head: title(view.label),
    corner: back(m),
    floor: floor((beside || w) - 20),
  });
}

function grinder(story: Story, m: XbNow) {
  const size = m.setting('number.grind_size', t('Grind size'));
  return byHand(story, m, { label: t('Grinder'), wall: 'study', scene: grinding(size?.at ?? 0.5), high: 296, tall: 196 }, (width) => html`
    ${slide(size)}${slide(m.setting('number.grind_speed', t('Speed')))}
    <p class="xb-tip">${t('Starts straight away. Put the grounds bin or a cup in place first.')}</p>
    ${keys([{ label: t('Grind|verb'), on: true, press: m.press('button.grind') }], width).body}`);
}

function pour(story: Story, m: XbNow) {
  const ways = m.patterns.length > 0;
  return byHand(story, m, { label: t('Pour'), wall: 'deck', scene: pouring(m.pattern), high: ways ? 384 : 320, tall: 158 }, (width) => html`
    ${slide(m.setting('number.brew_volume', t('Water')))}${slide(m.setting('number.brew_temperature', t('Temperature')))}${slide(m.setting('number.brew_flow_rate', t('Flow rate')))}
    ${ways ? keys(m.patterns.map((p) => ({ ...p, pick: true, glyph: patternPicture(p.name) })), width, t('Pattern')).body : nothing}
    ${keys([{ label: t('Pour|verb'), on: true, press: m.press('button.brew_standalone') }], width).body}`);
}

function scale(story: Story, m: XbNow) {
  const wide = (w: number, h: number) => w > h * 1.15;
  const room = roomFor(story.box, m.scale, (w, h) => (wide(w, h) ? [380, 230] : [300, 380]));
  const beside = wide(room.w, room.h);
  const does = keys(
    [
      { label: t('Tare'), on: true, press: m.press('button.tare_scale', true) },
      ...(m.module === 'scale'
        ? m.home ? [] : [{ label: t('Leave scale mode'), press: m.press('button.back_to_home') }]
        : [{ label: t('Scale mode'), press: m.press('button.go_to_scale') }]),
    ],
    room.w - 20,
  );
  return card({
    label: t('Scale'),
    wall: 'dining',
    room,
    scene: weighing(m.weight),
    ground: does.high + 20,
    from: beside ? room.w * 0.44 : 0,
    head: html`${title(t('Scale'))}${weighed(m.weight)}`,
    corner: back(m),
    floor: does.body,
  });
}

/** How Storybook draws the page's cards, under the sky as it is. */
export const storyCards = (story: Story, sky: Outside): DrawnCards => ({
  machine: (m) => machine(story, m),
  recipe: (m, r) => recipe(story, m, r),
  graph: (m, g) => graph(story, m, g, sky),
  brew: (m, s) => brew(story, m, s),
  today: (m, c) => today(story, m, c),
  grinder: (m) => grinder(story, m),
  pour: (m) => pour(story, m),
  scale: (m) => scale(story, m),
});

// ---- A recipe among others ------------------------------------------------------------------------------------------

const WALLS: Wall[] = ['living', 'foyer', 'dining', 'deck', 'kitchen', 'study', 'guest', 'master'];

/** What it makes, on a wall that's the `index`th one's own; on a tile, or large over its details. */
export function storyRecipe(r: RecipeTile, index: number, hero = false) {
  const tag = r.picked ? html`${icon('check', 18)}${t('Selected')}` : r.official ? t('Official') : undefined;
  return html`<span class="story xb xb-tile ${hero ? 'hero' : ''}" style=${paletteStyle(WALLS[(index * 3 + 1) % WALLS.length])}>
    <svg class="scene" viewBox="64 ${FLOOR - 102} 120 102" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${made(r.cup, 146, `xb-made-${index}`)}</svg>
    <span class="xb-head"><span class="xb-big">${r.figure}<small>${r.unit}</small></span><span class="xb-note">${r.by || r.kind}</span>${r.likes ? html`<span class="xb-note">${r.likes}</span>` : nothing}</span>
    ${tag && !hero ? html`<span class="xb-tag">${tag}</span>` : nothing}
    <span class="xb-floor bare">${hero ? nothing : html`<span class="xb-state">${r.name}</span><span class="xb-place">${r.specs}</span>`}</span>
  </span>`;
}

export const storyXBloomStyles = [
  coffeeStyles,
  css`
    .story.xb {
      display: block;
      border-radius: calc(var(--lf-page-radius, var(--luxframe-radius, 6px)) / var(--zoom, 1));
      text-align: left;
      cursor: default;
    }

    .xb-scene {
      position: absolute;
      inset: 0 var(--beside, 0) 0 0;
      overflow: hidden;
    }

    /* ---- On the wall ---- */

    .xb-head {
      position: absolute;
      inset: 0 0 auto;
      display: flex;
      flex-direction: column;
      box-sizing: content-box;
      padding: 16px 0 0 20px;
      pointer-events: none;
    }

    .xb-corner {
      position: absolute;
      top: 12px;
      right: calc(var(--beside, 0px) + 12px);
    }

    .xb-title {
      font-size: 24px;
      font-weight: 600;
      line-height: 1.3;
      letter-spacing: -0.01em;
    }

    .xb-big {
      font-size: 58px;
      font-weight: 600;
      line-height: 1.02;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .xb-big small {
      margin-left: 4px;
      font-size: 24px;
      letter-spacing: 0;
    }

    .xb-note {
      font-size: 18px;
      font-weight: 500;
      line-height: 1.35;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .xb-note[style],
    .xb-note.wraps {
      white-space: normal;
    }

    .xb-says {
      flex: none;
      min-width: 0;
      line-height: 1.24;
    }

    .xb-head > .xb-says {
      margin-top: 10px;
    }

    .xb-floor > .xb-says {
      padding: 0 10px;
    }

    .xb-state,
    .xb-place {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .xb-state {
      font-size: 20px;
      font-weight: 600;
    }

    .xb-place {
      font-size: 17px;
    }

    .xb-head > .xb-says > .xb-place {
      white-space: normal;
    }

    .xb-tip {
      margin: 0;
      font-size: 15px;
      line-height: 1.3;
    }

    .xb-suggests {
      display: -webkit-box;
      overflow: hidden;
      font-weight: 600;
      line-height: 1.2;
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }

    .xb-head > .xb-tip {
      display: -webkit-box;
      padding-right: 20px;
      overflow: hidden;
      -webkit-box-orient: vertical;
    }

    /* ---- On the floor ---- */

    .xb-floor {
      position: absolute;
      inset: auto 0 0;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
      height: var(--ground);
      padding: 10px;
    }

    .xb-floor.aside {
      inset: 0 0 0 auto;
      width: var(--beside);
      height: auto;
      background: color-mix(in srgb, var(--floor), var(--night) var(--dim));
    }

    .xb-floor.bare {
      background: color-mix(in srgb, var(--floor), var(--night) var(--dim));
    }

    .xb-floor > .xb-tip {
      padding: 0 10px;
    }

    .xb-keys {
      flex: none;
      display: grid;
      grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
      gap: 8px;
    }

    .story .work.xb-key {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      width: auto;
      min-width: 0;
      height: var(--each);
      padding: 0 5px;
      border-radius: 18px;
      font: 600 var(--words) / 1.1 var(--lf-font);
    }

    .xb-key > span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .story .work.xb-key > svg {
      flex: none;
      width: 20px;
      height: 20px;
    }

    .story .work.xb-key.sure {
      color: #fff;
      background: #b3321f;
    }

    .story .work.xb-back {
      width: 48px;
      height: 48px;
      border-radius: 16px;
    }

    .xb-back > svg,
    .xb-chevron {
      width: 26px;
      height: 26px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .xb-slide {
      padding: 0 10px;
    }

    .xb-slide > div {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      font-size: 17px;
      line-height: 1.5;
    }

    .xb-slide strong {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .story .xb-slide luxframe-slider {
      height: 44px;
      --lf-radius-icon: 14px;
      --slider-track: color-mix(in srgb, var(--deep) 38%, transparent);
      --slider-fill: #ffdb80;
    }

    .xb-pattern {
      width: 17px;
      height: 17px;
    }

    /* ---- The recipe on paper ---- */

    .story.pinned {
      padding: 16px;
    }

    .story .xb-paper {
      gap: 0;
      padding: 0;
      box-shadow: 6px 6px 0 color-mix(in srgb, var(--deep) 34%, transparent);
    }

    .xb-paper > .binding {
      box-sizing: border-box;
      min-width: 0;
      height: var(--head);
      margin: 0;
      padding: 0 16px;
      border: 0;
      font: 600 22px var(--lf-font);
      text-align: left;
    }

    .xb-paper > button.binding {
      cursor: pointer;
    }

    .short .xb-paper > .binding {
      font-size: 19px;
    }

    .binding > span {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .xb-chevron {
      flex: none;
      transition: transform var(--lf-move) var(--lf-ease);
    }

    [aria-expanded='true'] > .xb-chevron {
      transform: rotate(180deg);
    }

    .story.pinned button:focus-visible {
      outline: 3px solid var(--lf-accent);
      outline-offset: -3px;
    }

    .xb-none {
      margin: auto;
      padding: 20px;
      font-size: 18px;
      text-align: center;
    }

    .xb-list {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior-y: contain;
      scrollbar-width: none;
    }

    .xb-list button {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      width: 100%;
      min-height: 56px;
      padding: 6px 18px;
      border: 0;
      border-bottom: 2px solid color-mix(in srgb, var(--on-paper) 10%, transparent);
      color: inherit;
      background: none;
      font: 500 18px / 1.25 var(--lf-font);
      text-align: left;
      cursor: pointer;
    }

    .xb-list button[aria-checked='true'] {
      color: #2b1a0e;
      background: #ffdb80;
      font-weight: 600;
    }

    .xb-list .xb-more {
      display: flex;
    }

    .xb-list .xb-more button {
      justify-content: center;
      border: 0;
      color: var(--lf-muted);
      font-size: 16px;
      text-align: center;
    }

    .xb-sheet {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    .xb-sheet.across {
      flex-direction: row;
    }

    .xb-facts {
      flex: none;
      box-sizing: border-box;
      display: grid;
      grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
      align-content: center;
      gap: 8px 0;
      padding: 4px 8px;
      border-bottom: 2px dashed color-mix(in srgb, var(--on-paper) 22%, transparent);
    }

    .across > .xb-facts {
      border-right: 2px dashed color-mix(in srgb, var(--on-paper) 22%, transparent);
      border-bottom: 0;
    }

    /* Three over two, unless there are five in a row. */
    .xb-facts[style*='--columns: 6'] > * {
      grid-column: span 2;
    }

    .xb-facts[style*='--columns: 6'] > :nth-child(n + 4) {
      grid-column: span 3;
    }

    .xb-facts > * {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
      min-width: 0;
      min-height: 56px;
      padding: 2px 0;
      border: 0;
      border-radius: 12px;
      color: inherit;
      background: none;
      font: inherit;
    }

    .xb-facts > button {
      cursor: pointer;
    }

    .xb-facts strong {
      font-size: 29px;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .short .xb-facts strong {
      font-size: 21px;
    }

    /* A dotted line under what can be changed. */
    .xb-facts > button strong {
      border-bottom: 3px dotted #e08a1e;
    }

    .xb-facts > .open {
      color: #2b1a0e;
      background: #ffdb80;
    }

    :is(.xb-facts, .xb-pours) small {
      margin-left: 2px;
      font-size: 0.56em;
      letter-spacing: 0;
    }

    .xb-facts span {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 15px;
      color: var(--lf-muted);
    }

    .short .xb-facts span {
      font-size: 13px;
    }

    .xb-facts > .open span {
      color: inherit;
    }

    .xb-rest {
      flex: 1;
      min-width: 0;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    .xb-adjust {
      flex: none;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 64px;
      padding: 8px 12px 4px 18px;
      font-size: 17px;
    }

    .xb-adjust > span {
      flex: 1;
      min-width: 0;
    }

    .xb-adjust strong {
      min-width: 74px;
      font-size: 20px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }

    .story .xb-adjust .work {
      width: 58px;
      height: 46px;
      border-radius: 15px;
    }

    .story .xb-adjust .work > svg {
      width: 24px;
      height: 24px;
    }

    .xb-pours {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: repeat(var(--columns), minmax(0, 150px));
      align-content: center;
      justify-content: center;
      gap: 6px 0;
      margin: 0;
      padding: 8px;
      list-style: none;
    }

    .xb-pours li {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 0;
      padding: 8px 0 6px;
      border-radius: 12px;
      font-size: 15px;
      line-height: 20px;
      font-variant-numeric: tabular-nums;
    }

    .xb-pours.small li {
      font-size: 13px;
    }

    .xb-pours strong {
      margin-top: 4px;
      font-size: 20px;
      font-weight: 600;
      line-height: 24px;
    }

    .xb-pours.small strong {
      font-size: 17px;
    }

    .xb-pours span {
      display: flex;
      align-items: center;
      gap: 4px;
      height: 20px;
      white-space: nowrap;
    }

    .xb-pours .wait {
      color: var(--lf-muted);
    }

    .xb-pours .now {
      color: #2b1a0e;
      background: #ffdb80;
    }

    .xb-pours .now .wait {
      color: inherit;
    }

    .xb-pours .next {
      opacity: 0.66;
    }

    .xb-glass {
      max-width: 100%;
      overflow: visible;
    }

    .xb-glass .empty {
      fill: color-mix(in srgb, var(--on-paper) 11%, transparent);
    }

    .xb-glass .added {
      fill: #c98a4f;
      transition: transform 0.6s ease;
    }

    .xb-glass .due {
      fill: color-mix(in srgb, #c98a4f 32%, transparent);
    }

    /* Done, it's all coffee. */
    .past .xb-glass .added {
      fill: #6f3f25;
    }

    /* ---- The brew as a landscape ---- */

    .xb-land .far {
      fill: color-mix(in srgb, color-mix(in srgb, var(--soft) 62%, var(--wall)), var(--night) var(--dim));
    }

    .xb-land :is(.sunny, .moon) {
      fill: #fdf1cc;
      opacity: 0.9;
    }

    .xb-land .hill {
      fill: #6f3f25;
    }

    .xb-land.night .hill {
      fill: #a8663d;
    }

    .xb-land :is(.goal, .flow, .unheard, .cursor) {
      fill: none;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .xb-land .goal {
      stroke: var(--ink);
      stroke-width: 2;
      stroke-dasharray: 2 7;
      opacity: 0.75;
    }

    .xb-land .flow {
      stroke: #fff;
      stroke-width: 3;
    }

    .xb-land .unheard {
      stroke: #ffdb80;
      stroke-width: 3;
      stroke-dasharray: 4 8;
    }

    .xb-land .cursor {
      stroke: var(--ink);
      stroke-width: 1.5;
    }

    .xb-land .here {
      fill: #ffdb80;
      stroke: #4f2329;
      stroke-width: 2.5;
    }

    .xb-land .staff {
      stroke: #4f2329;
      stroke-width: 2.5;
    }

    .xb-land.night .staff {
      stroke: #d9dcee;
    }

    .xb-land .flag {
      fill: #b8502c;
    }

    .xb-land text {
      fill: #fff;
      font: 700 11.5px var(--lf-font);
      text-anchor: middle;
    }

    .xb-scrub {
      position: absolute;
      inset: 56px 20px var(--ground);
      touch-action: pan-y;
    }

    .xb-goal {
      position: absolute;
      right: 20px;
      font-size: 15px;
      font-weight: 600;
      pointer-events: none;
    }

    .xb-times {
      position: absolute;
      inset: auto 20px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: var(--ground);
      font-size: 14px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      pointer-events: none;
    }

    .xb-reads {
      display: flex;
      gap: 18px;
      font-size: 19px;
      font-weight: 600;
      line-height: 1.5;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .xb-reads span {
      display: flex;
      align-items: center;
      gap: 7px;
    }

    .xb-reads i {
      width: 13px;
      height: 13px;
      border-radius: 4px;
      background: #6f3f25;
    }

    .xb-land.night .xb-reads i {
      background: #a8663d;
    }

    .xb-land .xb-reads i.flow {
      height: 4px;
      background: #fff;
    }

    /* ---- The bags on their shelf ---- */

    .xb-bags {
      position: absolute;
      inset: 14px 0 calc(var(--ground) + 12px);
      display: flex;
      align-items: flex-end;
      gap: 12px;
      padding: 0 20px;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }

    .xb-bags button {
      flex: none;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: clamp(112px, calc(var(--bag-high) * 0.94), 156px);
      height: calc(var(--bag-high) * 0.8);
      padding: 20px 9px 9px;
      border: 0;
      border-radius: 4px 4px 12px 12px;
      color: #3a2a1f;
      background:
        linear-gradient(rgb(0 0 0 / 16%), rgb(0 0 0 / 16%)) 0 0 / 100% 13px no-repeat,
        color-mix(in srgb, var(--bag), var(--night) var(--dim));
      font: inherit;
      text-align: center;
      cursor: pointer;
      transition: height var(--lf-move) var(--lf-ease);
    }

    .xb-bags button[aria-checked='true'] {
      height: var(--bag-high);
    }

    .xb-bags button:focus-visible {
      outline: 3px solid var(--lf-accent);
      outline-offset: -3px;
    }

    .xb-bags .tag {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      overflow: hidden;
      padding: 2px 6px;
      border-radius: 5px;
      background: color-mix(in srgb, var(--tag), var(--night) calc(var(--dim) * 0.3));
    }

    .xb-bags b {
      display: -webkit-box;
      overflow: hidden;
      font-size: 16px;
      font-weight: 600;
      line-height: 1.15;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }

    .xb-bags em {
      overflow: hidden;
      font-size: 14px;
      font-style: normal;
      line-height: 1.25;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .xb-bags .left {
      flex: none;
      padding: 2px 0;
      border-radius: 5px;
      font-size: 14px;
      font-weight: 600;
      color: #2b1a0e;
      background: #ffdb80;
    }

    .xb-board {
      position: absolute;
      inset: auto 0 var(--ground);
      height: 12px;
      background: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    }

    .xb-under {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    .xb-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .xb-two {
      --each: 44px;
      flex: none;
      display: flex;
      gap: 3px;
    }

    .story .xb-two .work {
      padding: 0 11px;
      border-radius: 14px 4px 4px 14px;
    }

    .story .xb-two .work:last-child {
      border-radius: 4px 14px 14px 4px;
    }

    .xb-loaded {
      min-width: 0;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 9px;
      min-height: 44px;
      margin-left: auto;
      padding: 0 2px;
      border: 0;
      color: inherit;
      background: none;
      font: 600 15px / 1.15 var(--lf-font);
      text-align: right;
      cursor: pointer;
    }

    .story .xb-loaded:disabled {
      opacity: 1;
      cursor: default;
    }

    .xb-loaded i {
      flex: none;
      width: 50px;
      height: 30px;
      box-sizing: border-box;
      padding: 4px;
      border-radius: 10px;
      background: #8a5a22;
    }

    .xb-loaded i::after {
      content: '';
      display: block;
      width: 22px;
      height: 22px;
      border-radius: 7px;
      background: #fff3dc;
      transition: transform var(--lf-move) var(--lf-ease);
    }

    .xb-loaded[aria-checked='true'] i {
      background: #ffdb80;
    }

    .xb-loaded[aria-checked='true'] i::after {
      background: #8a5a22;
      transform: translateX(20px);
    }

    /* The one thing still to do. */
    .xb-loaded.needed i {
      box-shadow: 0 0 0 3px #ffdb80;
    }

    .story .work.xb-go {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      height: 58px;
      padding: 0 12px;
      border-radius: 18px;
      font: 600 20px / 1.15 var(--lf-font);
    }

    .story .work.xb-go > svg {
      flex: none;
      width: 24px;
      height: 24px;
    }

    /* Not yet: it says why instead. */
    .story .work.xb-go:disabled {
      opacity: 1;
      color: inherit;
      background: color-mix(in srgb, var(--deep) 26%, transparent);
      font-size: 17px;
    }

    .story.glows {
      animation: xb-glow 2.4s ease-in-out infinite;
      animation-play-state: var(--lf-play, running);
    }

    @keyframes xb-glow {
      0%,
      100% {
        box-shadow: 0 0 0 2px rgb(255 219 128 / 55%);
      }
      50% {
        box-shadow:
          0 0 0 3px #ffdb80,
          0 0 22px 4px rgb(255 219 128 / 55%);
      }
    }

    /* ---- A recipe among others ---- */

    .story.xb-tile {
      --ground: 76px;
      height: 264px;
      cursor: inherit;
    }

    .story.xb-tile.hero {
      --ground: 36px;
      height: 190px;
      border-radius: 6px;
    }

    .xb-tile > .scene {
      height: calc(100% - var(--ground));
    }

    .xb-tile > .xb-head {
      padding: 14px 0 0 16px;
    }

    .xb-tile .xb-big {
      font-size: 40px;
    }

    .hero .xb-big {
      font-size: 52px;
    }

    .xb-tile .xb-big small {
      font-size: 18px;
    }

    .xb-tile .xb-note {
      max-width: 54%;
      font-size: 15px;
    }

    .xb-tile > .xb-floor {
      justify-content: center;
      gap: 2px;
      padding: 8px 16px;
    }

    .xb-tile .xb-state {
      font-size: 18px;
    }

    .xb-tile .xb-place {
      font-size: 15px;
    }

    .xb-tag {
      position: absolute;
      top: 14px;
      right: 0;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 5px 12px 5px 10px;
      border-radius: 8px 0 0 8px;
      font-size: 14px;
      font-weight: 600;
      color: #2b1a0e;
      background: #ffdb80;
    }

    @media (prefers-reduced-motion: reduce) {
      .story.glows {
        animation: none;
        box-shadow: 0 0 0 3px #ffdb80;
      }

      .xb-glass .added,
      .xb-bags button,
      .xb-chevron {
        transition: none;
      }
    }
  `,
];
