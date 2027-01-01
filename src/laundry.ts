import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { act } from './act';
import { watts } from './energy';
import { domainOf, stateLabel } from './entity';
import { fetchChanges } from './history';
import { t } from './i18n';
import { Pending } from './pending';
import { onMinute } from './time';
import type { HassEntity, HomeAssistant, LaundryTileConfig } from './types';

// What a washer and a dryer are doing, from whatever Home Assistant has for
// them: LG's, Samsung's, Bosch's, Miele's or Whirlpool's own words for it, a
// plug that measures their power, or something that's on while they run.
//
// Few of them say for long that a load is done: most just go off again. So a
// load is done once its machine has stopped, until it's cleared or the next
// one starts. A helper in Home Assistant that says so wins over all that.

export type Machine = 'washer' | 'dryer';
export const MACHINES: Machine[] = ['washer', 'dryer'];
export const machineName = (machine: Machine): string => (machine === 'washer' ? t('Washer') : t('Dryer'));
export type Phase = 'off' | 'running' | 'paused' | 'done' | 'error';

/** One machine as its tile shows it. */
export interface Load {
  machine: Machine;
  /** The entity it's read from. */
  entity: string;
  phase: Phase;
  /** What it's doing, in words. */
  says: string;
  /** Minutes until it's done, and when that is, where something knows. */
  left?: number;
  ends?: number;
  /** The program it's on, if it says. */
  cycle?: string;
  /** What a tap opens. */
  opens: string;
}

// ---- Which entities they are --------------------------------------------------------------------

const before = '(?:^|[^\\p{L}\\p{N}])';
const NAMED: Record<Machine, RegExp> = {
  washer: new RegExp(`${before}(?:(?<!dish )washer|washing ?machine|waschmaschine|waschtrockner|lave.linge|machine à laver|lavadora|lavatrice|wasmachine|wasautomaat)`, 'u'),
  dryer: new RegExp(`${before}(?:(?<!hair ?)dryer|tumble ?dr[iy]er|trockner|wäschetrockner|sèche.linge|secadora|asciugatrice|(?:was)?droger)`, 'u'),
};
const wordsOf = (s: HassEntity): string => `${s.attributes.friendly_name ?? ''} ${s.entity_id.replace(/[._]/g, ' ')}`.toLowerCase();

const isPower = (s: HassEntity): boolean => domainOf(s.entity_id) === 'sensor' && /^(k|M)?W$/.test(String(s.attributes.unit_of_measurement ?? ''));
/** Settings, totals and the rest of what a washer has besides what it's doing. */
const ASIDE = /program|course|cycle|mode|error|message|alert|level|temp|speed|count|energy|water|deterg|soften|delay|start|time|remain|progress|door|lock|remote|version|signal|upper|sub /;

/** How well an entity says what a machine is doing; 0 for not at all. */
function tells(s: HassEntity): number {
  const words = wordsOf(s);
  switch (domainOf(s.entity_id)) {
    case 'sensor':
      if (isPower(s)) return 1;
      if (s.attributes.unit_of_measurement || s.attributes.state_class || ASIDE.test(words)) return 0;
      if (s.attributes.device_class && s.attributes.device_class !== 'enum') return 0;
      // Samsung's job is only there while it runs; its machine's state always is.
      return /job/.test(words) ? 4 : /stat(?:us|e)|operation|phase/.test(words) ? 6 : 5;
    case 'input_select':
      return 7;
    case 'binary_sensor':
      return s.attributes.device_class === 'running' || /running|active/.test(words) ? 3 : 0;
    case 'input_boolean':
      return /running|active/.test(words) ? 2 : 0;
    default:
      return 0;
  }
}

/** Whether an entity could be chosen as a machine, going by what kind of thing it is. */
export const couldTell = (s: HassEntity): boolean =>
  ['input_select', 'select', 'input_boolean', 'binary_sensor'].includes(domainOf(s.entity_id)) ||
  (domainOf(s.entity_id) === 'sensor' && (isPower(s) || (!s.attributes.unit_of_measurement && !['timestamp', 'date'].includes(String(s.attributes.device_class)))));

/** Or as what says a load is done, and can be told it's been taken out. */
export const couldSayDone = (s: HassEntity): boolean => ['input_boolean', 'switch', 'binary_sensor'].includes(domainOf(s.entity_id));

/** A date and time, such as "2026-06-01T12:00:00+00:00", which a sensor made from a template can have without saying so. */
const isTime = (s: HassEntity): boolean => s.attributes.device_class === 'timestamp' || /^\d{4}-\d\d-\d\d[T ]\d/.test(s.state);

/** Or as when it will be. Between loads one may have nothing to go by but its name. */
export function couldSayWhen(s: HassEntity): boolean {
  if (domainOf(s.entity_id) !== 'sensor') return false;
  const { unit_of_measurement: unit, device_class: kind } = s.attributes;
  if (unit || kind) return ['timestamp', 'duration'].includes(String(kind)) || /^(?:s|min|h)$/.test(String(unit ?? ''));
  return isTime(s) || /remain|time left|(?:end|finish|completion) ?time/.test(wordsOf(s));
}

/** How well a sensor's name says it's the time left, rather than how long it takes or when it starts; 0 for not at all. */
function tellsWhen(s: HassEntity): number {
  const words = wordsOf(s);
  if (!couldSayWhen(s) || /delay|start|total|initial|last/.test(words)) return 0;
  return /remain|left|rest/.test(words) ? 3 : /complet|finish/.test(words) ? 2 : /\bend/.test(words) ? 1 : 0;
}

/** Whether an entity is called what a machine is. */
export const isCalled = (machine: Machine, s: HassEntity): boolean =>
  // One that does both is a washer.
  NAMED[machine].test(wordsOf(s)) && (machine === 'washer' || !NAMED.washer.test(wordsOf(s)));

/** The one that scores highest, and of those the one with the plainest name: the washer's status over its current status. */
function best(from: HassEntity[], score: (s: HassEntity) => number): HassEntity | undefined {
  let found: HassEntity | undefined;
  for (const s of from) {
    const more = score(s) - (found ? score(found) : 0);
    if (more > 0 || (found && !more && s.entity_id.length < found.entity_id.length)) found = s;
  }
  return found;
}

const SAYS_DONE = /done|finish|complete|empt|unload|fertig|ausr[äa]um|leer|termin|fini|vider|lista|vaciar|svuot|klaar|leeg/;

/** What a machine is read from: the entity that says what it's doing, one that says it's done, and one that says when. */
export interface Sources {
  entity?: string;
  done?: string;
  time?: string;
}

/** Each as the tile names it, else as found by its name; none where the machine is left out. */
export function sourcesOf(hass: HomeAssistant | undefined, config: LaundryTileConfig, machine: Machine): Sources {
  const chosen = config[machine];
  if (chosen === false) return {};
  const named = Object.values(hass?.states ?? {}).filter((s) => isCalled(machine, s));
  const entity = chosen || best(named, tells)?.entity_id;
  if (!entity) return {};
  // What's on the same device is the same machine's, whatever it's called.
  const device = hass?.entities?.[entity]?.device_id;
  const near = device ? Object.values(hass?.states ?? {}).filter((s) => hass!.entities?.[s.entity_id]?.device_id === device) : [];
  const done = best(named, (s) => (domainOf(s.entity_id) === 'input_boolean' && SAYS_DONE.test(wordsOf(s)) ? 1 : 0));
  const time = best(near, tellsWhen) ?? best(named, tellsWhen);
  return { entity, done: (config[`${machine}_done`] ?? done?.entity_id) || undefined, time: (config[`${machine}_time`] ?? time?.entity_id) || undefined };
}

// ---- What they say --------------------------------------------------------------------------------

const DONE = /^(?:done|completed?|finish(?:ed)?|end(?:ed)?|program_ended|running_end|.+_(?:done|complete|finished)|fertig|beendet|terminée?|finie?|terminad[oa]|list[oa]|finit[oa]|terminat[oa]|klaar)$/;
const PAUSED = /pause|^(?:rinse_hold|actionrequired|add_drain)$/;
const WRONG = /error|failure|^(?:exception|power_fail)$/;
/** On, or about to be, and not at it. */
const WAITING =
  /^(?:|off|idle|stop(?:ped)?|standby|ready|inactive|none|power_o(?:n|ff)|initial(?:izing)?|system_initialize|sleep|not_connected|unknown|unavailable|default|setting|setdate|preference|locked?|service|demo_mode|programmed|waiting_to_start|reserv(?:ed|ation)|delay(?:ed)?(?:_?(?:start|countdown|wash))?|scheduled|smart_delay|cancel|program_interrupted|aborting|.+_diagnostic_mode|customer_focus_mode|life_test|aus|bereit|arrêt|éteint|apagad[oa]|spent[oa]|uit)$/;
/** Of those, the ones with nothing more to say than that it's off. */
const JUST_OFF = /^(?:|off|stop(?:ped)?|none|on|unknown|power_off|default|not_connected)$/;
/** Running, and no more than that. */
const JUST_RUNNING = /^(?:on|run|running|in_use|working|running_maincycle)$/;

/** A plug's watts from which its machine is running; it can rest for a while between one part and the next. */
const RUNNING_W = 10;
const REST_MS = 5 * 60_000;
/** A load done longer ago than this has surely been seen to. */
const DAY_MS = 24 * 3600_000;
/** Each is looked at every minute, so after this long there may be something to catch up on. */
const GAP_MS = 5 * 60_000;

const plain = (state: string): string => state.trim().toLowerCase().replace(/[\s-]+/g, '_').replace(/^_+$/, '');

/** What a state of this entity's means. */
export function phaseOf(s: HassEntity, state = s.state): Phase {
  if (isPower(s)) return (watts({ states: { [s.entity_id]: { ...s, state } } } as unknown as HomeAssistant, s.entity_id) ?? 0) >= RUNNING_W ? 'running' : 'off';
  const word = plain(state);
  if (DONE.test(word)) return 'done';
  if (WRONG.test(word)) return 'error';
  if (PAUSED.test(word)) return 'paused';
  // Miele's are on before they're in use.
  const options = s.attributes.options;
  if (WAITING.test(word) || (word === 'on' && Array.isArray(options) && options.includes('in_use'))) return 'off';
  return 'running';
}

/** Minutes from a sensor of the time left, or the time it will be done. */
export function minutesLeft(s: HassEntity | undefined, now: number): number | undefined {
  if (!s) return undefined;
  const clock = /^(\d+):(\d\d)(?::\d\d)?$/.exec(s.state);
  const unit = s.attributes.unit_of_measurement;
  const value = Number(s.state);
  const minutes = clock
    ? Number(clock[1]) * 60 + Number(clock[2])
    : isTime(s)
      ? (Date.parse(s.state) - now) / 60_000
      : s.state.trim() === ''
        ? NaN
        : value * (unit === 'h' ? 60 : unit === 's' ? 1 / 60 : 1);
  const left = Math.ceil(minutes);
  return left > 0 && left < 24 * 60 ? left : undefined;
}

/** When it will be done, by the same sensor: a number of minutes counts from when it was said. */
function endOf(s: HassEntity, left: number, now: number): number | undefined {
  const end = isTime(s) ? Date.parse(s.state) : (Date.parse(s.last_updated ?? s.last_changed ?? '') || now) + left * 60_000;
  return end > now ? end : undefined;
}

/** "32 min left", "1:20 left"; or, where there isn't the width, "32 min" and "1:20". */
export function leftLabel(left: number, brief = false): string {
  if (left < 60) return brief ? t('{n} min', { n: left }) : t('{n} min left', { n: left });
  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return brief ? time : t('{time} left', { time });
}

// ---- What's been seen ---------------------------------------------------------------------------------

/** When each entity was last running, whether it was when it was last in reach, and when it was last looked at; for every tile that asks. */
const runs = new Map<string, { last?: number; going?: boolean; seen: number }>();
/** The tiles that ask, which clear and learn for each other. */
const watching = new Set<ReactiveControllerHost>();

const KEY = 'luxframe:laundry';
/** When each was last cleared on this device. */
function clearedAt(entity: string): number {
  try {
    return Number(JSON.parse(localStorage.getItem(KEY) ?? '{}')[entity]) || 0;
  } catch {
    return 0;
  }
}

function keepCleared(entity: string, at: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(KEY) ?? '{}'), [entity]: at }));
  } catch {
    // Nowhere to keep it, so it's cleared until the page is loaded again.
  }
}

/** Forgets what's been seen, as loading the page again does. */
export const forgetRuns = (): void => runs.clear();

/** Follows a washer and a dryer for a tile, and clears them when they've been emptied. */
export class LaundryWatch implements ReactiveController {
  private _stop?: () => void;
  private _found: Partial<Record<Machine, { count: number; config: LaundryTileConfig; entities: unknown; sources: Sources }>> = {};
  /** Just cleared, until Home Assistant says so too. */
  private _clearing: Record<Machine, Pending<boolean>>;

  constructor(private readonly _host: ReactiveControllerHost) {
    _host.addController(this);
    this._clearing = { washer: new Pending<boolean>(_host), dryer: new Pending<boolean>(_host) };
  }

  hostConnected(): void {
    watching.add(this._host);
    // For the minutes left.
    this._stop = onMinute(() => this._host.requestUpdate());
  }

  hostDisconnected(): void {
    watching.delete(this._host);
    this._stop?.();
  }

  /** Where a machine is read from, looked for again only when there's something new to find. */
  private _sources(hass: HomeAssistant | undefined, config: LaundryTileConfig, machine: Machine): Sources {
    const count = Object.keys(hass?.states ?? {}).length;
    const known = this._found[machine];
    if (known && known.count === count && known.config === config && known.entities === hass?.entities) return known.sources;
    const sources = sourcesOf(hass, config, machine);
    this._found[machine] = { count, config, entities: hass?.entities, sources };
    return sources;
  }

  /**
   * When it last ran, as seen since the page was loaded or in the last day's
   * history; undefined when it hasn't, or was running when it went out of
   * reach, which doesn't say it's done.
   */
  private _ran(hass: HomeAssistant | undefined, s: HassEntity, now: number): number | undefined {
    let run = runs.get(s.entity_id);
    if (!run) runs.set(s.entity_id, (run = { seen: 0 }));
    const fresh = run;
    // The first time, and when this screen has been asleep.
    if (now - fresh.seen > GAP_MS) {
      void fetchChanges(hass, s.entity_id, DAY_MS / 3600_000).then((found) => {
        const changes = found.filter((c) => c.state !== 'unavailable');
        const last = changes.map((c) => phaseOf(s, c.state)).lastIndexOf('running');
        if (last < 0) return;
        const next = changes[last + 1];
        if (next) fresh.last = Math.max(fresh.last ?? 0, next.t);
        else if (s.state === 'unavailable') fresh.going = true;
        for (const host of watching) host.requestUpdate();
      });
    }
    fresh.seen = now;
    if (s.state === 'unavailable') return fresh.going ? undefined : fresh.last;
    const going = phaseOf(s) === 'running';
    if (going) fresh.last = now;
    else if (fresh.going) fresh.last = Math.max(fresh.last ?? 0, Date.parse(s.last_changed ?? '') || now);
    fresh.going = going;
    return fresh.last;
  }

  /** What a machine is doing; undefined when there's none. */
  read(hass: HomeAssistant | undefined, config: LaundryTileConfig, machine: Machine, now = Date.now()): Load | undefined {
    const { entity, done, time } = this._sources(hass, config, machine);
    if (!entity) return undefined;
    const s = hass?.states[entity];
    const opens = config[`${machine}_details`] || entity;
    if (!s) return { machine, entity, opens, phase: 'off', says: t('Not found') };
    let phase = phaseOf(s);
    const ran = this._ran(hass, s, now);
    const resting = isPower(s) && ran !== undefined && now - ran < REST_MS;
    if (phase === 'off' && resting) phase = 'running';
    const helper = done ? hass?.states[done] : undefined;
    if (phase === 'off' || phase === 'done') {
      const cleared = clearedAt(entity);
      // One that says it's done seems to have only just said so when Home Assistant starts again, so when it ran counts first.
      const since = phase === 'done' ? Date.parse(s.last_changed ?? '') || 1 : 0;
      const finished = ran !== undefined && now - ran < DAY_MS ? ran : since;
      const waits = helper ? helper.state === 'on' : finished > cleared;
      phase = waits && this._clearing[machine].get(!waits) !== true ? 'done' : 'off';
    }
    const word = plain(s.state);
    const busy = machine === 'washer' ? t('Washing') : t('Drying|laundry');
    const says =
      phase === 'done'
        ? t('Done')
        : phase === 'running'
          ? isPower(s) || JUST_RUNNING.test(word) ? busy : stateLabel(hass, s)
          : phase === 'off' && (isPower(s) || JUST_OFF.test(word) || phaseOf(s) === 'done') ? t('Off') : stateLabel(hass, s);
    if (phase !== 'running' && phase !== 'paused') return { machine, entity, opens, phase, says };
    const { cycle, remain_time: remains } = s.attributes;
    // Some have the time left on the machine itself.
    const timers = [time ? hass?.states[time] : undefined, typeof remains === 'string' && remains.includes(':') ? { ...s, state: remains } : undefined];
    const timer = timers.find((one) => minutesLeft(one, now) !== undefined);
    const left = minutesLeft(timer, now);
    const ends = left === undefined || phase === 'paused' ? undefined : endOf(timer!, left, now);
    return { machine, entity, opens, phase, says, left, ends, cycle: typeof cycle === 'string' ? cycle : undefined };
  }

  /** The load has been taken out: tells the helper, or a choice that says it's done, and else remembers it here. */
  clear(hass: HomeAssistant | undefined, config: LaundryTileConfig, machine: Machine): void {
    const { entity, done } = this._sources(hass, config, machine);
    const s = entity ? hass?.states[entity] : undefined;
    if (!entity || !s) return;
    const now = Date.now();
    // Home Assistant's clock may be ahead of this one.
    keepCleared(entity, Math.max(now, runs.get(entity)?.last ?? 0, Date.parse(s.last_changed ?? '') || 0) + 1);
    const helper = done ? hass?.states[done] : undefined;
    let sent: Promise<boolean> | undefined;
    if (helper && ['input_boolean', 'switch'].includes(domainOf(helper.entity_id))) {
      sent = act(hass, domainOf(helper.entity_id), 'turn_off', { entity_id: helper.entity_id });
    } else if (['input_select', 'select'].includes(domainOf(entity)) && phaseOf(s) === 'done') {
      const off = ((s.attributes.options ?? []) as string[]).find((option) => phaseOf(s, option) === 'off');
      if (off) sent = act(hass, domainOf(entity), 'select_option', { entity_id: entity, option: off });
    }
    if (sent) this._clearing[machine].release(true, sent);
    for (const host of watching) host.requestUpdate();
  }
}
