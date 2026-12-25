import { html } from 'lit';
import { findArea } from './data';
import { iconFile, isIconFile } from './icon';
import { PAGE_KINDS, TITLE_DEFAULTS, kindLabel } from './editor/layout';
import { t } from './i18n';
import { icon, type IconName } from './icons';
import type { HomeAssistant, PageConfig } from './types';

// The page bar along the bottom, with `navigation: bar`: each page's icon and
// name, in place of the page dots; with `navigation: icons`, the icons alone.

/** Whether the frame shows the page bar rather than dots. */
export const hasPageBar = (config: { navigation?: string } | undefined): boolean =>
  config?.navigation === 'bar' || config?.navigation === 'icons';

/** Each kind of page's icon: Home Assistant's, and LuxFrame's own where that isn't there. */
const PAGE_ICONS: Record<PageConfig['type'], [string, IconName]> = {
  home: ['mdi:home', 'room'],
  clock: ['mdi:clock-outline', 'clock'],
  room: ['mdi:sofa', 'room'],
  scenes: ['mdi:palette', 'sun'],
  grid: ['mdi:view-dashboard', 'grid'],
  weather: ['mdi:weather-partly-cloudy', 'sun'],
  calendar: ['mdi:calendar', 'calendar'],
  cameras: ['mdi:cctv', 'camera'],
  photos: ['mdi:image-multiple', 'photo'],
  night: ['mdi:weather-night', 'moon'],
  xbloom: ['mdi:coffee', 'drop'],
  santa: ['mdi:pine-tree', 'tree'],
};

/**
 * Words in a page's title and the icon they suggest, so pages of one kind,
 * such as several pages of tiles, can be told apart by icon alone.
 */
const TITLE_ICONS: Array<[RegExp, string]> = ([
  // English, then German, French, Spanish, Italian and Dutch.
  ['kitchen|dining|cook|küche|ess(?:zimmer|platz)|cuisine|salle à manger|cocina|comedor|cucina|sala da pranzo|keuken|eetkamer', 'mdi:silverware-fork-knife'],
  ['bed|nursery|kids|guest|schlaf|kinder|gäste|chambre|dormitorio|habitaci|camera (?:da|dei|degli|matri)|camerett|slaap', 'mdi:bed'],
  ['living|lounge|family|den\\b|wohn|stube|salon|séjour|salón|sala de estar|salotto|soggiorno|woon', 'mdi:sofa'],
  ['bath|shower|toilet|bad\\b|badezimmer|badkamer|dusche|wc\\b|salle de bain|douche|baño|ducha|aseo|bagno|doccia', 'mdi:shower'],
  ['office|study|desk|work|büro|arbeit|bureau|oficina|despacho|estudio|ufficio|kantoor', 'mdi:desk'],
  ['garage|garaje|cochera', 'mdi:garage'],
  ['garden|yard|patio|porch|deck|outside|outdoor|garten|terrasse|balkon|draußen|jardin|balcon|extérieur|jardín|terraza|balcón|exterior|giardino|terrazz|estern|tuin|terras|buiten', 'mdi:flower'],
  ['laundry|utility|wasch|buanderie|lavand|lavadero|washok|wasruimte', 'mdi:washing-machine'],
  ['tv|media|cinema|theat|movie|fernseh|kino|télé|cinéma|televis|cine\\b|bioscoop', 'mdi:television'],
  ['music|speaker|audio|musi[kq]|música|lautsprecher|enceinte|altavo|altoparlant|muziek|luidspreker', 'mdi:music'],
  ['light|licht|lampe|lumière|éclairage|luces|luz\\b|iluminaci|luc[ei]\\b|illuminazione|verlichting', 'mdi:lightbulb-group'],
  ['climate|heat|cool|temperature|klima|heiz|chauffage|température|clima|calefacci|riscaldamento|verwarming', 'mdi:thermostat'],
  ['security|alarm|lock|sicherheit|schlösser|sécurité|serrure|seguridad|cerradura|sicurezza|allarme|serratur|beveiliging|sloten', 'mdi:shield-home'],
  ['energy|power|solar|energi|strom|énergie|energía|stroom', 'mdi:lightning-bolt'],
  ['camera|kamera|caméra|cámara|telecamer', 'mdi:cctv'],
  ['coffee|brew|kaffee|café|caffè|koffie', 'mdi:coffee'],
  ['glance|overview|home|everywhere|dashboard|übersicht|zuhause|accueil|aperçu|maison|inicio|resumen|casa\\b|panoramica|overzicht|thuis|huis\\b', 'mdi:home'],
  ['widget|card', 'mdi:view-grid-plus'],
] as const).map(([words, mdi]) => [new RegExp(`(?:^|[^\\p{L}\\p{N}_])(?:${words})`, 'u'), mdi]);

/**
 * A page's Home Assistant icon: its own `icon`; the icon of the area its
 * title names; one its title suggests; else its kind's.
 */
export function pageMdi(page: PageConfig, hass: HomeAssistant | undefined): string {
  if (page.icon) return page.icon;
  // The frame draws the bar on every update; work it out again only when the
  // page or the areas change.
  const known = chosen.get(page);
  if (known && known.areas === hass?.areas) return known.mdi;
  const mdi = suggestedMdi(page, hass);
  chosen.set(page, { areas: hass?.areas, mdi });
  return mdi;
}

const chosen = new WeakMap<PageConfig, { areas: HomeAssistant['areas']; mdi: string }>();

function suggestedMdi(page: PageConfig, hass: HomeAssistant | undefined): string {
  const title = (page.bar_name ?? (page as { title?: string }).title ?? '').trim();
  if (title) {
    const area = findArea(hass, title);
    if (area?.icon) return area.icon;
    const lower = title.toLowerCase();
    const match = TITLE_ICONS.find(([words]) => words.test(lower));
    if (match) return match[1];
  }
  return (PAGE_ICONS[page.type] ?? ['mdi:card-outline'])[0];
}

/** Whether a page of this kind has a heading across its top. The others are full-screen. */
export const isHeaded = (page: PageConfig): boolean => TITLE_DEFAULTS[page.type] !== undefined;

/** A page's title, whether or not it shows: its own, else its kind's usual heading, else its kind's name. */
export function pageTitle(page: PageConfig): string {
  const own = (page as { title?: string | number | null }).title;
  // An empty one is another way to have none, and YAML reads one such as `2` as a number.
  if (own !== undefined && own !== null) return String(own).trim();
  return isHeaded(page) ? t(TITLE_DEFAULTS[page.type]!) : kindLabel(page);
}

/** The heading across a page's top. Pages of tiles have none until given a title, and any page's can be turned off. */
export function pageHeading(page: PageConfig): string {
  return isHeaded(page) && page.show_title !== false ? pageTitle(page) : '';
}

/**
 * The words under a page's icon in the page bar: its own name there, else
 * its title. A page with its title turned off, or with none, shows its icon
 * alone.
 */
export function pageBarText(page: PageConfig): string {
  return page.bar_name?.trim() || (page.show_title === false ? '' : pageTitle(page));
}

/** What a page is called: its own name in the page bar, else its title, even one that's turned off. */
const calledOf = (page: PageConfig): string => page.bar_name?.trim() || pageTitle(page);

/** A page's name, for its stop's label when the bar shows no words: what it's called, else its kind's. */
export function pageName(page: PageConfig): string {
  return calledOf(page) || kindLabel(page);
}

/** A page of the frame, with its place in the config's `pages`. */
interface PagePlace {
  page: PageConfig;
  i: number;
}

/** The names a page is given, over what it's called without them. */
const given = (page: PageConfig): Array<string | undefined> => [page.bar_name, (page as { title?: string }).title];

/** What a page without a name of its own is called in English, whichever language is in use. */
const usualName = (page: PageConfig): string | undefined =>
  given(page).some((name) => name !== undefined)
    ? undefined
    : (TITLE_DEFAULTS[page.type] ?? PAGE_KINDS.find((k) => k.type === page.type)?.label);

/**
 * Where a page is among `pages`, by what someone calls it: its title or its
 * name in the page bar, else its kind, or its number in the config, counting
 * from 1. -1 when none of them is it.
 */
export function findPage(pages: PagePlace[], wanted: string | number): number {
  if (typeof wanted === 'number') return pages.findIndex(({ i }) => i === wanted - 1);
  const name = wanted.trim().toLowerCase();
  if (!name) return -1;
  const called = pages.findIndex(({ page }) =>
    [calledOf(page), ...given(page), usualName(page)].some((text) => text?.trim().toLowerCase() === name),
  );
  return called >= 0 ? called : pages.findIndex(({ page }) => page.type === name);
}

/**
 * What to call the page at `at` so `findPage` finds it: the name it's given,
 * else its kind, else its number. Never a word of LuxFrame's own, which
 * another tablet may have in another language.
 */
export function pageRef(pages: PagePlace[], at: number): string | number {
  const { page, i } = pages[at];
  return [...given(page), page.type].find((name) => name && findPage(pages, name) === at) ?? i + 1;
}

/** A page's icon in the page bar. */
export function pageIcon(page: PageConfig, hass: HomeAssistant | undefined) {
  if (isIconFile(page.icon)) return iconFile(hass, page.icon);
  return customElements.get('ha-icon')
    ? html`<ha-icon .icon=${pageMdi(page, hass)}></ha-icon>`
    : icon((PAGE_ICONS[page.type] ?? ['', 'grid'])[1], 24);
}
