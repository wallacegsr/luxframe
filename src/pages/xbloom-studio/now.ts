import { act } from '../../act';
import { formatNumber } from '../../history';
import { locale, msg, t } from '../../i18n';
import type { MachineColor, XBloomCardName } from '../../types';
import { brewNow, gapsOf, heardPours } from './brewlog';
import { MIN_SPAN_S, points, type Point } from './graph';
import { BUSY, StudioBase, UNUSABLE, clock, grindOf, hasBypass, humanize, isTea, patternOf, pourTotal, ratioOf, tempLabel, type Recipe } from './shared';

// What the machine is doing and what can be done about it, worked out once for
// every theme to draw: the glass in cards.ts, Storybook's scenes in
// story/xbloom.ts and Nothing's dots in nothing/xbloom.ts.

/** A number of the machine's, and how to change it. */
export interface Setting {
  label: string;
  /** With its unit: "200 ml". */
  text: string;
  /** Those two apart. */
  figure: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** How far between its least and its most, 0 to 1. */
  at: number;
  /** Whether it's known, and so can be changed. */
  known: boolean;
  /** Under a finger, then let go. */
  hold: (value: number) => void;
  set: (value: number) => void;
  /** Up or down by this many steps. */
  by: (steps: number) => void;
}

/** One of a few to choose from, or something to press. */
export interface Choice {
  label: string;
  on?: boolean;
  /** Left out, it can't be pressed now. */
  press?: () => void;
}

/** What every card has to go by. */
export interface XbNow {
  /** How large everything on the page is drawn. */
  scale: number;
  color: MachineColor;
  status: string;
  busy: boolean;
  paused: boolean;
  /** The screen the machine is on: `home`, `grinder`, `brewer` or `scale`. */
  module: string;
  /** What it's doing in a word, and more about it under that. */
  word: string;
  line: string;
  /** The recipe it's brewing, or brewed last. */
  about: string;
  /** On the scale, in grams. */
  weight: string;
  grams: number;
  /** The water it's to pour, and how far that's come, 0 to 1. */
  target: number;
  full: number;
  /** Beans, grind, pour, enjoy: which of them it's at, from 0, or -1 for none yet. */
  stage: number;
  stages: string[];
  pour: number;
  pattern: string;
  /** Whether there are beans in it, where that's tracked. */
  beans?: boolean;
  /** It's ready to brew. */
  ready: boolean;
  /** Coffee Lab asking how the last brew was, then what was off about it. */
  asks?: { title: string; choices: Choice[] };
  /** Pause or Resume, Cancel, and the machine's own screens, whichever it has; `glyph` is what each does. */
  keys: Array<Choice & { glyph: 'pause' | 'play' | 'cancel' | 'tare' | 'grinder' | 'brewer' | 'scale' }>;
  /** Back from a screen of the machine's to its own. */
  home?: () => void;
  setting: (key: string, label: string) => Setting | undefined;
  patterns: Array<Choice & { name: string }>;
  /** What a button does, if the machine has it and isn't brewing, or `always`. */
  press: (key: string, always?: boolean) => (() => void) | undefined;
}

export interface Fact {
  label: string;
  figure: string;
  unit: string;
  /** It can be changed, and is being. */
  tap?: () => void;
  open?: boolean;
}

/** One pour, or the bypass water after them. */
export interface PourStep {
  n: number;
  bypass?: boolean;
  ml: number;
  /** The water in the cup before it, and after. */
  was: number;
  now: number;
  temp: string;
  flow?: string;
  pattern?: string;
  /** How long it takes, and how long the machine waits after it, in seconds. */
  seconds: number;
  pause: number;
  /** Where a brew under way is with it. */
  state?: 'past' | 'now' | 'next';
}

export interface RecipeNow {
  name?: string;
  facts: Fact[];
  /** The fact being changed. */
  adjust?: Setting;
  steps: PourStep[];
  total: number;
  /** Opens and closes the list of recipes, unless it can't be changed now. */
  toggle?: () => void;
  /** The list, while it's open. */
  options?: Choice[];
  /** Under it. */
  clear?: () => void;
  all: () => void;
  /** Why there's nothing here. */
  missing?: string;
}

export interface GraphNow {
  live: boolean;
  recipe?: string;
  points: Point[];
  pours: Array<{ s: number; n: number }>;
  /** Seconds since it began, and across the graph. */
  elapsed: number;
  span: number;
  target: number;
  /** A reading was missed somewhere in it. */
  broken: boolean;
  /** What a finger's on. */
  at?: Point;
  /** What's read out: what a finger's on, or else the latest. */
  shown: { w: string; flow: string; time: string };
  scrub: (e: PointerEvent) => void;
}

export interface StartNow {
  /** The bags of coffee, by their names: "Ethiopia Guji · Onyx". */
  bags: Choice[];
  /** What's left in the one chosen, and how many cups that makes. */
  left?: string;
  cups: number;
  grind: Choice[];
  /** Whether beans, or grounds, are in. */
  loaded?: { label: string; on: boolean; needed: boolean; toggle?: () => void };
  /** Why it can't start, or that it can. */
  note: string;
  ready: boolean;
  glow: boolean;
  start: () => void;
}

export interface TodayNow {
  /** Why there's no suggestion. */
  note?: string;
  bag?: string;
  recipe?: string;
  why?: string;
  /** Use it, have another, or none today. */
  keys: Array<Choice & { does: 'use' | 'another' | 'hide' }>;
}

/** A recipe as its tile shows it. */
export interface RecipeTile {
  name: string;
  /** What it's for, by number: 1 a pod, 2 a dripper, 3 another cup, 4 tea. */
  cup: number;
  kind: string;
  figure: string;
  unit: string;
  specs: string;
  picked?: boolean;
  /** For one from the community: who it's by, and whether it's official. */
  by?: string;
  likes?: string;
  official?: boolean;
}

/** A theme's own way of drawing the cards. */
export interface DrawnCards {
  machine: (m: XbNow) => unknown;
  recipe: (m: XbNow, r: RecipeNow) => unknown;
  graph: (m: XbNow, g: GraphNow) => unknown;
  brew: (m: XbNow, s: StartNow) => unknown;
  today: (m: XbNow, c: TodayNow) => unknown;
  grinder: (m: XbNow) => unknown;
  pour: (m: XbNow) => unknown;
  scale: (m: XbNow) => unknown;
}

/** Why the recipe isn't ready, from Recipe Ready's `reason`. */
const NOT_READY: Record<string, string> = {
  no_recipe: msg('Pick a recipe to brew.'),
  no_bag: msg('Pick the bag of coffee you’re brewing.'),
  brewing: msg('The machine is busy.'),
  machine_not_found: msg('The machine is out of range.'),
};

/** Why Coffee Lab suggests a cup, from Today's cup's `reasons`. */
const REASONS: Record<string, string> = {
  liked: msg('you liked it'),
  not_yesterday: msg('not the coffee you had last'),
  use_soon: msg('best used soon'),
  past_best: msg('past its best'),
  open_next: msg('time to open it'),
  rated_again: msg('you said to keep this recipe with it'),
  brewed_with_bag: msg('you’ve brewed it this way before'),
  like_this_coffee: msg('it suits coffee like this'),
  community: msg('a community recipe'),
  last_cup: msg('the last cup of this bag'),
};

export const STAGES = ['beans', 'grind', 'pour', 'enjoy'] as const;
export const STAGE_NAMES = { beans: msg('Beans'), grind: msg('Grind|verb'), pour: msg('Pour|verb'), enjoy: msg('Enjoy') };

const COLORS: MachineColor[] = ['white', 'black', 'sage', 'sage-gold', 'twilight', 'blue'];
/** How long a first tap on Cancel waits for a second. */
const SURE_MS = 3000;

/** A card that knows the machine, for cards.ts to draw. */
export class StudioNow extends StudioBase {
  static properties = {
    ...StudioBase.properties,
    card: { reflect: true },
    scale: { type: Number },
    beansLoaded: { attribute: false },
    glow: { type: Boolean },
    machineColor: { attribute: false },
    _picking: { state: true },
    _adjusting: { state: true },
    _sure: { state: true },
    _at: { state: true },
  };

  declare card: XBloomCardName;
  declare scale: number;
  /** An entity that's on once beans are in; Start brew waits for it. */
  declare beansLoaded?: string;
  /** The Start brew card glows while it's ready. */
  declare glow: boolean;
  declare machineColor?: MachineColor;

  /** The recipe list is open over the picked recipe. */
  declare _picking: boolean;
  /** The number whose stepper is open under the recipe's numbers. */
  declare _adjusting?: string;
  /** Cancel has been tapped once. */
  declare _sure: boolean;
  /** Seconds into the brew under a finger on the graph. */
  declare _at?: number;

  private _sureTimer?: number;

  constructor() {
    super();
    this.card = 'machine';
    this.scale = 1;
    this.glow = true;
    this._picking = false;
    this._sure = false;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this._sureTimer);
    this._sure = false;
  }

  protected get _status(): string {
    return this._state('sensor.brew_status')?.state ?? 'unknown';
  }

  /** The screen the machine is on. */
  protected get _module(): string {
    return this._usable('sensor.current_module')?.state ?? 'home';
  }

  protected _figure(v: number, like = '0'): string {
    return Number.isFinite(v) ? formatNumber(this.hass, v, like) : '–';
  }

  /** The water a recipe pours, bypass and all: what the scale fills toward. */
  protected _target(r: Recipe): number {
    return pourTotal(r) + (hasBypass(r) ? Number(r.bypass_volume_ml) : 0);
  }

  /** What the machine is doing, in a word. */
  protected _word(status: string): string {
    if (!BUSY.includes(status)) return status === 'done' ? t('Enjoy') : t('Ready');
    if (this._state('binary_sensor.brew_paused')?.state === 'on') return t('Paused');
    return status === 'grinding' ? t('Grinding') : t('Brewing');
  }

  /** Beans, grind, pour, enjoy: where a brew is, from 0; -1 before there's a recipe. */
  protected _stageAt(status: string): number {
    const ready = this._state('binary_sensor.recipe_ready');
    if (status === 'grinding') return 1;
    if (status === 'brewing') return 2;
    if (status === 'done') return 3;
    return ready?.state === 'on' || ready?.attributes.preparing ? 0 : -1;
  }

  /**
   * The beans entity, if one's set: on, off, or undefined when there's none
   * to wait for. One that's missing or unavailable doesn't hold up a brew.
   */
  protected _beansIn(): boolean | undefined {
    const state = this.beansLoaded ? this.hass?.states[this.beansLoaded]?.state : undefined;
    if (!state || UNUSABLE.includes(state)) return undefined;
    return state === 'on';
  }

  /** The recipe's ready, the beans are in (if that's tracked), and nothing's brewing. */
  protected _canStart(status: string): boolean {
    return this._state('binary_sensor.recipe_ready')?.state === 'on' && this._beansIn() !== false && !BUSY.includes(status);
  }

  /** The recipe's ready, and only the beans aren't. */
  protected _needsBeans(status: string): boolean {
    return this._state('binary_sensor.recipe_ready')?.state === 'on' && this._beansIn() === false && !BUSY.includes(status);
  }

  /** Why a brew can't start, or that it can; nothing when it's only for the beans, which have a row that says so. */
  protected _startNote(status: string): string {
    const ready = this._state('binary_sensor.recipe_ready');
    if (BUSY.includes(status)) return t('Brewing now.');
    if (this._needsBeans(status)) return '';
    if (ready?.state === 'on') return t('Ready to brew.');
    if (ready?.attributes.preparing) return t('Getting the recipe ready…');
    const reason = ready?.attributes.reason as string | null | undefined;
    if (!reason) return t('Pick a recipe to brew.');
    return NOT_READY[reason] ? t(NOT_READY[reason]) : t('The recipe isn’t ready ({reason}).', { reason: humanize(reason) });
  }

  /** What's loaded: beans to grind, or grounds when the grinder's left out. */
  protected get _loads(): string {
    return this._state('switch.use_grinder')?.state === 'off' ? t('Grounds loaded') : t('Beans loaded');
  }

  /** Says the beans are in, or aren't; undefined where that's only a sensor to read. */
  protected _toggleBeans(): (() => void) | undefined {
    // A helper can be switched from here; a sensor only shows.
    const [domain] = (this.beansLoaded ?? '').split('.');
    if (domain !== 'input_boolean' && domain !== 'switch') return undefined;
    return () => void act(this.hass, domain, this._beansIn() ? 'turn_off' : 'turn_on', { entity_id: this.beansLoaded });
  }

  protected _clearRecipe(): void {
    this._adjusting = undefined;
    this._picking = false;
    this._press('button.cancel_preparation');
  }

  protected _pick(name: string): void {
    const recipe = this._state('select.recipe');
    this._picking = false;
    this._adjusting = undefined;
    if (recipe && name !== this._chosen(recipe)) this._choose(recipe, name);
  }

  /**
   * Coffee Lab's suggestion: the bag, the recipe and dose, and why. It's
   * offered once a day, from the usual time until the day's first coffee.
   */
  protected _todayNow(status: string): TodayNow {
    const cup = this._state('sensor.coffee_lab_todays_cup');
    const none = (note: string): TodayNow => ({ note, keys: [] });
    if (!cup) return none(t('Coffee Lab suggests a cup a day here. Turn it on in xBloom Studio’s options.'));
    const { bag, recipe, dose_g, reasons, due, shows_from } = cup.attributes;
    if (cup.state === 'unavailable') return none(t('Today’s cup isn’t available right now.'));
    if (!bag) return none(t('Nothing to suggest yet. Add a bag of coffee in Coffee Lab.'));
    if (!due) {
      const from = shows_from ? new Date(shows_from) : undefined;
      return none(
        from && from.getTime() > Date.now()
          ? t('The next suggestion shows from {time}.', { time: from.toLocaleTimeString(locale(this.hass), { hour: 'numeric', minute: '2-digit' }) })
          : t('That’s it for today. The next suggestion shows tomorrow.'),
      );
    }
    const why = ((reasons ?? []) as string[]).flatMap((r) => (REASONS[r] ? [t(REASONS[r])] : [])).join(', ');
    const dose = Number(dose_g);
    const busy = BUSY.includes(status);
    // Before 5.7, Another cup moved to the next suggestion; since, it hides the card for the day.
    const hides = !!this.entities['button.coffee_lab_suggest_another'];
    const key = (does: TodayNow['keys'][number]['does'], id: string, label: string): TodayNow['keys'] =>
      this.entities[id] ? [{ does, label, press: busy || this._state(id)?.state === 'unavailable' ? undefined : () => this._press(id) }] : [];
    return {
      bag,
      recipe: recipe ? `${recipe}${Number.isFinite(dose) && dose > 0 ? ` · ${formatNumber(this.hass, dose, '0.1')} g` : ''}` : undefined,
      why: why ? `${why.charAt(0).toUpperCase() + why.slice(1)}.` : undefined,
      keys: [
        ...key('use', 'button.coffee_lab_use_todays_cup', t('Use today’s cup')),
        ...key('another', hides ? 'button.coffee_lab_suggest_another' : 'button.coffee_lab_another_cup', t('Suggest another')),
        ...(hides ? key('hide', 'button.coffee_lab_another_cup', t('Hide for today')) : []),
      ],
    };
  }

  // ── For the themes that draw the cards themselves ──────────────────────

  private _setting(key: string, label: string): Setting | undefined {
    const ratio = key === 'number.brew_ratio';
    const n = this._numberParts(key, key === 'number.brew_temperature' ? this._temp : ratio ? (v) => `1:${formatNumber(this.hass, v, '0.5')}` : undefined);
    if (!n) return undefined;
    const text = n.unavailable ? '–' : n.text(n.value);
    const [figure, unit = ''] = text.split(' ');
    // A temperature's degree goes with the figure: 93°.
    const degree = unit.startsWith('°');
    return {
      label,
      text,
      figure: degree ? `${figure}°` : figure,
      unit: degree ? '' : unit,
      value: n.value,
      min: n.min,
      max: n.max,
      step: n.step,
      at: n.unavailable ? 0 : Math.max(0, Math.min(1, (n.value - n.min) / (n.max - n.min || 1))),
      known: !n.unavailable,
      hold: (value) => this._pending(n.s.entity_id).hold(value),
      set: (value) => this._setNumber(n.s, value),
      by: (steps) => this._setNumber(n.s, n.by(steps)),
    };
  }

  private _choicesOf(key: string): Choice[] {
    const s = this._state(key);
    if (!s) return [];
    const chosen = this._chosen(s);
    return ((s.attributes.options ?? []) as string[]).map((o) => ({
      label: this._label(s, o),
      on: o === chosen,
      press: s.state === 'unavailable' ? undefined : () => this._choose(s, o),
    }));
  }

  /** Coffee Lab's question about the last brew; once it's answered with anything but the best, what was off. */
  private _asks(): XbNow['asks'] {
    if (!this._usable('sensor.coffee_lab_rating_question') || !this._state('select.coffee_lab_rate_brew')) return undefined;
    return this._usable('select.coffee_lab_cup_issue')
      ? { title: t('Anything off?'), choices: this._choicesOf('select.coffee_lab_cup_issue') }
      : { title: t('How was it?'), choices: this._choicesOf('select.coffee_lab_rate_brew') };
  }

  private _cancel(): void {
    window.clearTimeout(this._sureTimer);
    if (this._sure) this._press('button.cancel_brew');
    this._sure = !this._sure;
    if (this._sure) this._sureTimer = window.setTimeout(() => (this._sure = false), SURE_MS);
  }

  /** What can be done about a brew, or on the machine while there's none. */
  private _keys(busy: boolean, paused: boolean): XbNow['keys'] {
    const key = (id: string, glyph: XbNow['keys'][number]['glyph'], label: string): XbNow['keys'] =>
      this.entities[id] ? [{ glyph, label, press: () => this._press(id) }] : [];
    if (!busy) {
      return [
        ...key('button.tare_scale', 'tare', t('Tare')),
        ...key('button.go_to_grinder', 'grinder', t('Grinder')),
        ...key('button.go_to_brewer', 'brewer', t('Brewer')),
        ...key('button.go_to_scale', 'scale', t('Scale')),
      ];
    }
    return [
      ...(paused ? key('button.resume_brew', 'play', t('Resume')) : key('button.pause_brew', 'pause', t('Pause'))),
      { glyph: 'cancel', label: this._sure ? t('Tap again') : t('Cancel'), on: this._sure, press: () => this._cancel() },
    ];
  }

  protected _now(status: string): XbNow {
    const busy = BUSY.includes(status);
    const done = status === 'done';
    const paused = busy && this._state('binary_sensor.brew_paused')?.state === 'on';
    const grams = Number(this._usable('sensor.scale_weight')?.state);
    const select = this._usable('select.recipe');
    const recipe = select?.attributes as Recipe | undefined;
    const target = recipe && (busy || done) ? this._target(recipe) : 0;
    const reported = this._usable('sensor.current_pour');
    const pour = Number(reported?.state) || 0;
    const pours = Number(reported?.attributes.total_pours ?? this._usable('sensor.current_recipe')?.attributes.total_pours ?? 0);
    const time = this._usable('sensor.brew_time');
    const pattern = this._state('select.brew_pattern');
    const asks = busy ? undefined : this._asks();
    const away = this._state('binary_sensor.in_range')?.state === 'off' && this._state('switch.connect')?.state !== 'on';
    const question = this._usable('sensor.coffee_lab_rating_question');
    const about = busy ? this._usable('sensor.current_recipe')?.state : asks ? question?.state : done ? this._usable('sensor.last_recipe_card')?.state : undefined;
    const word = asks ? asks.title : status === 'brewing' && pour > 0 && !paused ? `${t('Pour')} ${pours ? t('{n} of {total}', { n: pour, total: pours }) : pour}` : away && !busy && !done ? t('Out of range') : this._word(status);
    const line = busy
      ? [time ? clock(Number(time.state)) : '', target ? t('Target {n} ml', { n: this._figure(target) }) : ''].filter(Boolean).join(' · ')
      : asks
        ? [about, question?.attributes.bag].filter(Boolean).join(' · ')
        : done
          ? (about ?? '')
          : away
            ? ''
            : this._startNote(status) || t('Load the beans');
    const entity = (key: string, always = false) => (this.entities[key] && (always || !busy) ? () => this._press(key) : undefined);
    const chosen = pattern ? this._chosen(pattern) : undefined;
    return {
      scale: this.scale,
      color: COLORS.includes(this.machineColor!) ? this.machineColor! : 'white',
      status,
      busy,
      paused,
      module: this._module,
      word,
      line,
      about: about ?? '',
      weight: this._figure(grams, '0.1'),
      grams: Number.isFinite(grams) ? grams : 0,
      target,
      full: target && Number.isFinite(grams) ? Math.max(0, Math.min(1, grams / target)) : 0,
      stage: this._stageAt(status),
      stages: STAGES.map((s) => t(STAGE_NAMES[s])),
      pour,
      // The one it's pouring in, or the one it's set to.
      pattern: (busy ? patternOf(recipe?.pours?.[Math.max(0, pour - 1)]?.pattern) : chosen) ?? 'spiral',
      beans: this._beansIn(),
      ready: this._canStart(status),
      asks,
      keys: this._keys(busy, paused),
      home: entity('button.back_to_home'),
      setting: (key, label) => this._setting(key, label),
      patterns: pattern ? this._choicesOf('select.brew_pattern').map((c, i) => ({ ...c, name: String(pattern.attributes.options[i]) })) : [],
      press: entity,
    };
  }

  protected _recipeNow(status: string): RecipeNow {
    const all = () => this._go('recipes');
    const select = this._state('select.recipe');
    if (!select) return { facts: [], steps: [], total: 0, all, missing: t('No Recipe select.') };
    const busy = BUSY.includes(status);
    const chosen = this._chosen(select);
    const picked = !UNUSABLE.includes(select.state) && chosen === select.state;
    const locked = select.state === 'unavailable' || busy;
    const open = !locked && (this._picking || !picked);
    const options = open ? ((select.attributes.options ?? []) as string[]).map((o) => ({ label: o, on: o === chosen, press: () => this._pick(o) })) : undefined;
    if (!picked) return { facts: [], steps: [], total: 0, options, all, missing: options ? undefined : this._startNote(status) };

    const r = { ...(select.attributes as Recipe), name: chosen };
    const tea = isTea(r);
    const dose = this._value('number.brew_dose', r.dose_g);
    const ratio = this._value('number.brew_ratio', ratioOf(r));
    const grind = this._value('number.brew_grind_size', grindOf(r));
    const fact = (label: string, figure: string, unit: string, key?: string): Fact => ({
      label,
      figure,
      unit,
      ...(key && !locked && this._usable(key)
        ? { open: this._adjusting === key, tap: () => (this._adjusting = this._adjusting === key ? undefined : key) }
        : {}),
    });
    let was = 0;
    const steps = (r.pours ?? []).map((p, i): PourStep => {
      const ml = Number(p.volume_ml ?? 0);
      const step: PourStep = {
        n: i + 1,
        ml,
        was,
        now: was + ml,
        temp: tempLabel(this.hass, p.temperature_c),
        flow: p.flow_rate == null ? undefined : `${this._figure(Number(p.flow_rate), '0.1')} ml/s`,
        pattern: patternOf(p.pattern),
        seconds: ml / (Number(p.flow_rate) || 3.5),
        pause: Number(p.pause_s) || 0,
      };
      was += ml;
      return step;
    });
    if (hasBypass(r)) {
      const ml = Number(r.bypass_volume_ml);
      steps.push({ n: steps.length + 1, bypass: true, ml, was, now: was + ml, temp: tempLabel(this.hass, r.bypass_temp_c), seconds: ml / 3.5, pause: 0 });
    }
    if (status === 'brewing') {
      const pour = Number(this._usable('sensor.current_pour')?.state) || 0;
      for (const step of steps) step.state = step.n < pour ? 'past' : step.n === pour ? 'now' : 'next';
    }
    const names: Record<string, string> = { 'number.brew_dose': t('Dose'), 'number.brew_ratio': t('Ratio'), 'number.brew_grind_size': t('Grind') };
    return {
      name: chosen,
      facts: [
        fact(t('Dose'), this._figure(dose, '0.5'), 'g', 'number.brew_dose'),
        // Tea isn't ground, and is steeped in as much water as it says.
        ...(tea ? [] : [fact(t('Ratio'), `1:${this._figure(ratio, '0.5')}`, '', 'number.brew_ratio')]),
        ...(tea || !Number.isFinite(grind) ? [] : [fact(t('Grind'), this._figure(grind), '', 'number.brew_grind_size')]),
        fact(t('Water'), this._figure(tea ? pourTotal(r) : Math.round(dose * ratio)), 'ml'),
        fact(t('Temp'), tempLabel(this.hass, r.pours?.[0]?.temperature_c), ''),
      ],
      adjust: this._adjusting && !locked ? this._setting(this._adjusting, names[this._adjusting] ?? '') : undefined,
      steps,
      total: steps[steps.length - 1]?.now ?? 0,
      toggle: locked ? undefined : () => (this._picking = !this._picking),
      options,
      clear: this.entities['button.cancel_preparation'] ? () => this._clearRecipe() : undefined,
      all,
    };
  }

  protected _graphNow(): GraphNow {
    const brew = brewNow();
    const gaps = brew ? gapsOf(brew.samples) : [];
    const all = brew ? points(brew, gaps) : [];
    const live = !!brew && brew.end === undefined;
    const elapsed = brew ? ((brew.end ?? Date.now()) - brew.start) / 1000 : 0;
    const span = Math.max(MIN_SPAN_S, elapsed);
    const at = this._at === undefined || !all.length ? undefined : all.reduce((best, p) => (Math.abs(p.s - this._at!) < Math.abs(best.s - this._at!) ? p : best), all[0]);
    const last = at ?? all[all.length - 1];
    return {
      live,
      recipe: brew?.recipe && !UNUSABLE.includes(brew.recipe) ? brew.recipe : undefined,
      points: all,
      pours: brew ? heardPours(brew, gaps).map((p) => ({ s: (p.t - brew.start) / 1000, n: p.n })) : [],
      elapsed,
      span,
      target: brew?.target ?? 0,
      broken: gaps.length > 0,
      at,
      shown: { w: this._figure(last?.w ?? 0, '0.1'), flow: this._figure(last?.flow ?? 0, '0.1'), time: clock(at ? at.s : elapsed) },
      scrub: (e) => {
        if (e.type === 'pointerleave' || (e.type === 'pointerup' && e.pointerType !== 'mouse')) {
          this._at = undefined;
          return;
        }
        if (e.type === 'pointermove' && !e.buttons && e.pointerType !== 'mouse') return;
        const { left, width } = (e.currentTarget as HTMLElement).getBoundingClientRect();
        this._at = Math.max(0, Math.min(1, (e.clientX - left) / width)) * span;
      },
    };
  }

  protected _startNow(status: string): StartNow {
    const bag = this._state('select.coffee_lab_active_bag');
    const left = Number(bag?.attributes.remaining_g ?? this._usable('sensor.coffee_lab_remaining')?.state);
    const known = !!bag && !UNUSABLE.includes(bag.state) && Number.isFinite(left);
    const dose = this._value('number.brew_dose', this._usable('select.recipe')?.attributes.dose_g);
    const grinder = this._state('switch.use_grinder');
    const grinds = grinder?.state === 'on';
    const beans = this._beansIn();
    const busy = BUSY.includes(status);
    const needed = this._needsBeans(status);
    const toggle = this._toggleBeans();
    const grind = (label: string, on: boolean): Choice => ({
      label,
      on: grinds === on,
      press: grinder?.state === 'unavailable' ? undefined : () => void (grinds !== on && this._toggle('switch.use_grinder')),
    });
    return {
      bags: this._choicesOf('select.coffee_lab_active_bag'),
      left: known ? t('{n} g left', { n: this._figure(left) }) : undefined,
      cups: known && dose > 0 ? Math.floor(left / dose) : 0,
      grind: grinder ? [grind(t('Grind them'), true), grind(t('Already ground'), false)] : [],
      loaded: beans === undefined ? undefined : { label: this._loads, on: beans, needed, toggle: busy ? undefined : toggle },
      note: needed ? t('Load the beans') : this._startNote(status),
      ready: this._canStart(status),
      glow: this.glow && this._canStart(status),
      start: () => this._press('button.start_brew'),
    };
  }
}
