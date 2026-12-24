// Keeps src/languages in step with the source: adds what's new, blank, and
// takes out what's no longer said. A blank shows in English until it's filled in.
//
//   npm run strings            every language there is
//   npm run strings -- pl      starts Polish

import { existsSync, writeFileSync } from 'node:fs';
import { FOLDER, plurals, readLanguages } from '../build/languages.ts';
import { readSource } from '../build/strings.ts';

const { texts, loose } = readSource();
const languages = readLanguages();

const [added] = process.argv.slice(2);
if (added && !existsSync(`${FOLDER}${added}.json`)) {
  const [code] = Intl.getCanonicalLocales(added);
  const name = new Intl.DisplayNames([code], { type: 'language' }).of(code);
  languages[code] = { name: name[0].toLocaleUpperCase(code) + name.slice(1), texts: {} };
}

for (const [code, { name, texts: before }] of Object.entries(languages)) {
  const blank = ({ plural }) => (plural ? Object.fromEntries(plurals(code).map((which) => [which, ''])) : '');
  const after = Object.fromEntries([...texts.values()].map((text) => [text.key, before[text.key] ?? blank(text)]).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(`${FOLDER}${code}.json`, `${JSON.stringify({ name, texts: after }, null, 2)}\n`);

  const dropped = Object.keys(before).filter((key) => !texts.has(key));
  const empty = Object.values(after).filter((text) => [text].flatMap((t) => (typeof t === 'string' ? t : Object.values(t))).includes('')).length;
  console.log(`${code}: ${empty ? `${empty} of ${texts.size} to translate` : 'complete'}`);
  for (const key of dropped) console.log(`  no longer said: ${key}`);
}

for (const line of loose) console.error(line);
if (loose.length) process.exitCode = 1;
