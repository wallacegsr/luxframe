import { KEYS, LANGUAGES } from 'virtual:luxframe-languages';
import { html, type TemplateResult } from 'lit';
import { numberFormat } from './formats';
import type { HomeAssistant } from './types';

// LuxFrame's own words in Home Assistant's language. The English is written
// where it's shown, and is what a translation is looked up by, in
// src/languages/*.json; anything a language lacks shows in English. What
// Home Assistant words itself, such as a device's state, comes from it.
//
// `|` and a word after some English tells apart two meanings that other
// languages have two words for, as "Open|adjective" and "Open"; it's never shown.

/** The languages there are, by code, each by its own name. */
export const NAMES: Record<string, string> = {
  en: 'English',
  ...Object.fromEntries(Object.entries(LANGUAGES).map(([code, { name }]) => [code, name])),
};

/** Set by the `language` option, over Home Assistant's. */
let chosen: string | undefined;
let current = 'en';
/** Home Assistant's language with its region, for whatever has no `hass` to ask. */
let region: string | undefined;
/** The English, and what it is in the language in use; undefined for English itself. */
let words: Map<string, string> | undefined;
let plurals: Intl.PluralRules | undefined;

/** The language of `code` there's a translation for: "de" for "de-CH". */
export function known(code: string | undefined): string | undefined {
  if (!code) return undefined;
  const wanted = code.toLowerCase();
  const all = Object.keys(NAMES);
  return all.find((c) => c.toLowerCase() === wanted) ?? all.find((c) => c.toLowerCase() === wanted.split('-', 1)[0]);
}

const spoken = (hass: HomeAssistant | undefined): string | undefined => hass?.locale?.language ?? hass?.language;

/** Speaks the language set, or else Home Assistant's. Returns whether that's a change. */
export function useLanguage(hass: HomeAssistant | undefined, option?: string): boolean {
  const set = option === 'auto' ? undefined : known(option);
  region = spoken(hass);
  // Home Assistant's own where it's the same one, for its region's dates.
  chosen = set && set !== known(spoken(hass)) ? set : undefined;
  const next = set ?? known(spoken(hass)) ?? 'en';
  if (next === current) return false;
  current = next;
  const texts = LANGUAGES[next]?.texts.split('\n');
  words = texts && new Map(KEYS.split('\n').flatMap((key, i) => (texts[i] ? [[key, texts[i]] as const] : [])));
  plurals = texts && new Intl.PluralRules(next);
  return true;
}

/** The card whose language is in use: the last whose own changed. */
let speaker: Element | undefined;
const asked = new WeakMap<Element, string>();

/**
 * Speaks a card's language when what it asks for changes, or when the card
 * last spoken for has gone. There can be two at once: Home Assistant's own
 * editor shows a preview of the card over the dashboard it's on.
 */
export function speakFor(card: Element, hass: HomeAssistant | undefined, option?: string): void {
  const wanted = `${spoken(hass)} ${option}`;
  if (asked.get(card) === wanted && speaker?.isConnected) return;
  asked.set(card, wanted);
  speaker = card;
  useLanguage(hass, option);
}

/** The language LuxFrame is speaking. */
export const speaking = (): string => current;

/** What dates, times and numbers are written in. */
export const locale = (hass?: HomeAssistant): string | undefined => chosen ?? hass?.locale?.language ?? region;

/** A number with at most `digits` decimals, after a comma where that's how it's written. */
export const decimal = (n: number, digits = 1): string =>
  numberFormat(locale(), { maximumFractionDigits: digits, useGrouping: false }).format(n);

/** "a, b or c". */
export function either(list: string[]): string {
  return new Intl.ListFormat(locale(), { type: 'disjunction' }).format(list);
}

/** Words that open a line, for the middle of one. German keeps its capitals. */
export const lower = (text: string): string => (current === 'de' ? text : text.toLocaleLowerCase(locale()));

type Values = Record<string, string | number>;

const english = (key: string): string => {
  const at = key.lastIndexOf('|');
  return at < 0 ? key : key.slice(0, at);
};

const fill = (text: string, values: Values | undefined): string =>
  values ? text.replace(/\{(\w+)\}/g, (as, name: string) => String(values[name] ?? as)) : text;

/** Some English in the language in use, with its `{blanks}` filled in. */
export function t(key: string, values?: Values): string {
  return fill(words?.get(key) ?? english(key), values);
}

/** As `t`, for a number of something: `{n}` is the number. Languages with more than one plural have them all. */
export function tn(one: string, many: string, n: number, values?: Values): string {
  const forms = words?.get(many);
  const all = { n, ...values };
  if (!forms) return fill(english(n === 1 ? one : many), all);
  const form = (which: string) => forms.split('\t').find((f) => f.startsWith(`${which}=`))?.slice(which.length + 1);
  return fill(form(plurals!.select(n)) ?? form('other') ?? english(many), all);
}

/** Marks English that's written in one place and put through `t` in another. */
export const msg = (key: string): string => key;

/** The same for `tn`: one of something, and more. */
export const msgs = (one: string, many: string): [string, string] => [one, many];

/** A table of choices with their `msg` labels put into words. */
export const labeled = <T extends { label: string }>(list: readonly T[]): T[] => list.map((one) => ({ ...one, label: t(one.label) }));

/** As `t`, for markup: a blank can hold any of it, and `code` in backquotes is shown as code. */
export function rich(key: string, values: Record<string, unknown> = {}): Array<string | TemplateResult | unknown> {
  return t(key)
    .split(/(`[^`]+`|\{\w+\})/)
    .map((part) => {
      if (part.startsWith('`')) return html`<code>${part.slice(1, -1)}</code>`;
      return part.startsWith('{') ? (values[part.slice(1, -1)] ?? part) : part;
    });
}
