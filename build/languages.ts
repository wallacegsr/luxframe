import { readFileSync, readdirSync } from 'node:fs';
import type { Plugin } from 'vite';

// The translations in src/languages, as the card carries them. A tablet reads
// the whole bundle before the first page shows, so each language is one long
// string, left alone unless it's the one in use, and the English they're
// looked up by is there once for them all.

/** A translation: one text, or one for each of a language's plurals. */
export type Text = string | Record<string, string>;

export interface Language {
  /** Its name for itself. */
  name: string;
  /** By the English. An empty one shows in English. */
  texts: Record<string, Text>;
}

export const FOLDER = `${import.meta.dirname}/../src/languages/`;

/** Every translation there is, by its language's code. */
export function readLanguages(): Record<string, Language> {
  const files = readdirSync(FOLDER).filter((file) => file.endsWith('.json')).sort();
  return Object.fromEntries(files.map((file) => [file.slice(0, -5), JSON.parse(readFileSync(FOLDER + file, 'utf8')) as Language]));
}

const PLURALS = ['zero', 'one', 'two', 'few', 'many', 'other'];

/** The plurals a language has for the numbers a house has. French has one more, but only from a million. */
export function plurals(code: string): string[] {
  const rules = new Intl.PluralRules(code);
  const used = new Set<string>([1.5, ...Array(201).keys()].map((n) => rules.select(n)));
  return PLURALS.filter((which) => used.has(which));
}

/** A text as one line: plurals as `one=…`, with tabs between. */
const line = (text: Text | undefined): string =>
  typeof text === 'object'
    ? Object.entries(text).filter(([, form]) => form).map(([which, form]) => `${which}=${form}`).join('\t')
    : (text ?? '');

/** The module `src/i18n.ts` reads them from. */
export function pack(languages: Record<string, Language>): string {
  const keys = [...new Set(Object.values(languages).flatMap(({ texts }) => Object.keys(texts)))];
  const packed = Object.entries(languages).map(([code, { name, texts }]) => [
    code,
    { name, texts: keys.map((key) => line(texts[key])).join('\n') },
  ]);
  return `export const KEYS = ${JSON.stringify(keys.join('\n'))};
export const LANGUAGES = ${JSON.stringify(Object.fromEntries(packed))};`;
}

const NAME = 'virtual:luxframe-languages';

export function languages(): Plugin {
  return {
    name: 'luxframe-languages',
    resolveId: (id) => (id === NAME ? `\0${NAME}` : undefined),
    load(id) {
      if (id !== `\0${NAME}`) return undefined;
      for (const file of readdirSync(FOLDER)) this.addWatchFile(FOLDER + file);
      return pack(readLanguages());
    },
  };
}
