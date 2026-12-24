import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { plurals, readLanguages, type Text } from '../build/languages';
import { readFile, readSource, type Said } from '../build/strings';
import { checkConfig } from '../src/frame/check';
import { NAMES, decimal, either, known, labeled, locale, lower, msg, rich, speakFor, speaking, t, tn, useLanguage } from '../src/i18n';
import { findPage, pageMdi, pageRef } from '../src/nav';
import { longTime, shortTime } from '../src/time';
import type { HomeAssistant, LuxFrameConfig, PageConfig } from '../src/types';
import { hassWith } from './helpers';

const hassIn = (language: string): HomeAssistant => ({ ...hassWith().hass, language, locale: { language } });

beforeEach(() => void useLanguage(hassIn('en-US')));

describe('the translations', () => {
  const { texts, loose } = readSource();
  const languages = readLanguages();
  const forms = (text: Text) => (typeof text === 'string' ? [text] : Object.values(text));
  const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  const code = (text: string) => (text.match(/`[^`]*`/g) ?? []).sort();

  test('nothing on the screen is out of their reach', () => {
    expect(loose).toEqual([]);
    expect(texts.size).toBeGreaterThan(1000);
  });

  // `npm run strings` puts these right, leaving the new ones to be written.
  test.each(Object.keys(languages))('%s has every text, and none that’s gone', (name) => {
    expect(Object.keys(languages[name].texts).sort()).toEqual([...texts.keys()].sort());
  });

  test.each(Object.keys(languages))('%s fills in the same blanks, with every plural', (name) => {
    const wrong: string[] = [];
    for (const [key, text] of Object.entries(languages[name].texts)) {
      const { plural } = texts.get(key) ?? {};
      if (plural !== (typeof text === 'object')) wrong.push(`${key}: ${plural ? 'needs its plurals' : 'has plurals'}`);
      if (typeof text === 'object') for (const which of plurals(name)) if (!(which in text)) wrong.push(`${key}: has no "${which}"`);
      for (const form of forms(text)) {
        if (!form) continue;
        // One of something can do without its number: "Turn off the light".
        const spared = typeof text === 'object' && form === text.one;
        if (String(blanks(form)) !== String(blanks(key)) && !(spared && !blanks(form).length)) wrong.push(`${key}: ${form}`);
        if (String(code(form)) !== String(code(key))) wrong.push(`${key}: ${form}`);
        if (/["<>\n\t]|\s$|^\s/.test(form)) wrong.push(`${key}: ${form}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  test('English that can’t be translated is found', () => {
    const said: Said = { texts: new Map(), loose: [] };
    readFile(
      'a.ts',
      [
        'const EARLY = t("Early");',
        'const f = () => html`<b title="Bare title">Bare words ${t("Fine")} 20 °C</b>`;',
        'const g = (on) => t("It is {how}", { how: on ? "open" : name });',
        'const h = () => tn("{n} one", "{n} many", 2);',
        'const i = () => [msg("Later"), a ?? t(b ? "This" : "That")];',
      ].join('\n'),
      said,
    );
    expect([...said.texts.keys()]).toEqual(['Early', 'Fine', 'It is {how}', '{n} many', 'Later', 'This', 'That']);
    expect(said.texts.get('{n} many')).toEqual({ key: '{n} many', plural: true, at: 'a.ts:4' });
    expect(said.loose).toEqual([
      'a.ts:1 is said once, before the language is known; mark it with msg',
      'a.ts:2 is written straight into the page: Bare title',
      'a.ts:2 is written straight into the page: Bare words',
      'a.ts:3 is put into a sentence: open',
    ]);
  });
});

describe('the language', () => {
  test('follows Home Assistant, whatever its region', () => {
    expect(useLanguage(hassIn('de-CH'))).toBe(true);
    expect(speaking()).toBe('de');
    expect(t('Turn off')).toBe('Ausschalten');
    expect(t('Run {name}?', { name: 'Kino' })).toBe('Kino ausführen?');
    // Dates and numbers keep the region.
    expect(locale(hassIn('de-CH'))).toBe('de-CH');
    expect(useLanguage(hassIn('de-CH'))).toBe(false);
  });

  test('is English where there’s no translation', () => {
    useLanguage(hassIn('de'));
    useLanguage(hassIn('ja'));
    expect(speaking()).toBe('en');
    expect(t('Turn off')).toBe('Turn off');
    useLanguage(undefined);
    expect(speaking()).toBe('en');
  });

  test('is the one set, over Home Assistant’s', () => {
    const german = hassIn('de');
    useLanguage(german, 'fr');
    expect(t('Turn off')).toBe('Éteindre');
    expect(locale(german)).toBe('fr');
    useLanguage(german, 'en');
    expect(t('Turn off')).toBe('Turn off');
    expect(locale(german)).toBe('en');
    useLanguage(german, 'auto');
    expect(t('Turn off')).toBe('Ausschalten');
    expect(locale(german)).toBe('de');
  });

  test('is known by any case and region, and named in itself', () => {
    expect([known('DE'), known('nl-BE'), known('en-GB'), known('xx'), known(undefined)]).toEqual(['de', 'nl', 'en', undefined, undefined]);
    expect(NAMES).toEqual({ en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français', it: 'Italiano', nl: 'Nederlands' });
  });

  test('is checked in the config', () => {
    const config = (language: unknown) => ({ type: 'custom:luxframe-card', pages: [{ type: 'clock' }], language }) as LuxFrameConfig;
    for (const fine of [undefined, null, 'auto', 'de', 'de-AT', 'en']) expect(() => checkConfig(config(fine))).not.toThrow();
    expect(() => checkConfig(config('xx'))).toThrow('Unknown language "xx". Use auto, or one of en, de, es, fr, it, nl.');
    expect(() => checkConfig(config(7))).toThrow('Unknown language "7"');
  });

  describe('with two cards on the page', () => {
    const cards = [document.createElement('div'), document.createElement('div')];
    beforeEach(() => document.body.append(...cards));
    afterEach(() => cards.forEach((card) => card.remove()));

    test('is the last one to change its own', () => {
      const [real, preview] = cards;
      const hass = hassIn('en');
      speakFor(real, hass, 'de');
      expect(speaking()).toBe('de');
      speakFor(preview, hass, 'fr');
      expect(speaking()).toBe('fr');
      // The one behind updates with every state, and doesn't take it back.
      speakFor(real, hass, 'de');
      expect(speaking()).toBe('fr');
      preview.remove();
      speakFor(real, hass, 'de');
      expect(speaking()).toBe('de');
    });
  });
});

describe('words', () => {
  test('keep what tells two meanings apart to themselves', () => {
    expect([t('Open|state'), t('Open')]).toEqual(['Open', 'Open']);
    useLanguage(hassIn('de'));
    expect([t('Open|state'), t('Open')]).toEqual(['Offen', 'Öffnen']);
  });

  test('are English where a translation lacks them, blanks and all', () => {
    useLanguage(hassIn('de'));
    expect(t('Not written yet|noun')).toBe('Not written yet');
    expect(t('{n} of {what}', { n: 3 })).toBe('3 of {what}');
    expect(tn('{n} cat', '{n} cats', 1)).toBe('1 cat');
    expect(tn('{n} cat', '{n} cats', 2)).toBe('2 cats');
  });

  test('count as each language does', () => {
    const lights = (n: number) => tn('{n} light on', '{n} lights on', n);
    expect([lights(0), lights(1), lights(2)]).toEqual(['0 lights on', '1 light on', '2 lights on']);
    useLanguage(hassIn('de'));
    expect([lights(0), lights(1), lights(2)]).toEqual(['0 Lichter an', '1 Licht an', '2 Lichter an']);
    // None is singular in French, and a million has a plural of its own.
    useLanguage(hassIn('fr'));
    expect([lights(0), lights(1), lights(2), lights(1e6)]).toEqual(['0 lumière allumée', '1 lumière allumée', '2 lumières allumées', '1000000 lumières allumées']);
  });

  test('from tables are put into words when shown', () => {
    const table = [{ value: 'a', label: msg('Small') }];
    useLanguage(hassIn('es'));
    expect(labeled(table)).toEqual([{ value: 'a', label: 'Pequeño' }]);
    expect(table[0].label).toBe('Small');
  });

  test('go in lowercase mid-sentence, except in German', () => {
    expect(lower('Home')).toBe('home');
    useLanguage(hassIn('de'));
    expect(lower('Zuhause')).toBe('Zuhause');
  });

  test('hold markup', () => {
    const into = document.createElement('p');
    render(rich('Add `visibility` to {what}', { what: rich('`tile`') }), into);
    expect(into.textContent).toBe('Add visibility to tile');
    expect([...into.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['visibility', 'tile']);
  });
});

test('numbers, lists and lengths of time are written as the language does', () => {
  expect([decimal(21.55), either(['a', 'b', 'c']), shortTime(150), longTime(60)]).toEqual(['21.6', 'a, b, or c', '2.5 min', '1 minute']);
  useLanguage(hassIn('de'));
  expect([decimal(21.55), either(['a', 'b', 'c']), shortTime(150), longTime(60)]).toEqual(['21,6', 'a, b oder c', '2,5 Min.', '1 Minute']);
});

describe('pages', () => {
  const places = (...pages: PageConfig[]) => pages.map((page, i) => ({ page, i }));

  test('are found by their usual name in either language, and referred to by neither', () => {
    const pages = places({ type: 'home' }, { type: 'scenes', scenes: [] }, { type: 'grid', title: 'Küche', tiles: [] }, { type: 'grid', tiles: [] });
    useLanguage(hassIn('de'));
    expect([findPage(pages, 'Szenen'), findPage(pages, 'Scenes'), findPage(pages, 'küche')]).toEqual([1, 1, 2]);
    expect(pages.map((_, at) => pageRef(pages, at))).toEqual(['home', 'scenes', 'Küche', 4]);
  });

  test.each([
    ['Kitchen', 'Küche', 'Cuisine', 'Cocina', 'Cucina', 'Keuken'],
    ['Bedroom', 'Schlafzimmer', 'Chambre', 'Dormitorio', 'Camera da letto', 'Slaapkamer'],
    ['Living room', 'Wohnzimmer', 'Salon', 'Salón', 'Soggiorno', 'Woonkamer'],
    ['Bathroom', 'Badezimmer', 'Salle de bain', 'Baño', 'Bagno', 'Badkamer'],
    ['Garden', 'Garten', 'Jardin', 'Jardín', 'Giardino', 'Tuin'],
  ])('%s gets its icon in every language', (...titles) => {
    const icons = titles.map((title) => pageMdi({ type: 'grid', title, tiles: [] }, undefined));
    expect(new Set(icons).size, `${titles.map((title, i) => `${title} ${icons[i]}`)}`).toBe(1);
  });
});
