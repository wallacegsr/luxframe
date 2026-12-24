import { html } from 'lit';
import { findArea } from './data';
import { iconFile, isIconFile } from './icon';
import { TITLE_DEFAULTS, kindLabel } from './editor/layout';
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
};

/**
 * Words in a page's title and the icon they suggest, so pages of one kind,
 * such as several pages of tiles, can be told apart by icon alone.
 */
const TITLE_ICONS: Array<[RegExp, string]> = ([
  ['kitchen|dining|cook', 'mdi:silverware-fork-knife'],
  ['bed|nursery|kids|guest', 'mdi:bed'],
  ['living|lounge|family|den\\b', 'mdi:sofa'],
  ['bath|shower|toilet', 'mdi:shower'],
  ['office|study|desk|work', 'mdi:desk'],
  ['garage', 'mdi:garage'],
  ['garden|yard|patio|porch|deck|outside|outdoor', 'mdi:flower'],
  ['laundry|utility', 'mdi:washing-machine'],
  ['tv|media|cinema|theat|movie', 'mdi:television'],
  ['music|speaker|audio', 'mdi:music'],
  ['light', 'mdi:lightbulb-group'],
  ['climate|heat|cool|temperature', 'mdi:thermostat'],
  ['security|alarm|lock', 'mdi:shield-home'],
  ['energy|power|solar', 'mdi:lightning-bolt'],
  ['camera', 'mdi:cctv'],
  ['coffee|brew', 'mdi:coffee'],
  ['glance|overview|home|everywhere|dashboard', 'mdi:home'],
  ['widget|card', 'mdi:view-grid-plus'],
] as const).map(([words, mdi]) => [new RegExp(`\\b(?:${words})`), mdi]);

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

/**
 * The words under a page's icon in the page bar: its own name there, else
 * the heading it shows. Pages of tiles show no heading until given a
 * title, and any page can have its heading turned off, so those show their
 * icon alone; a full-screen page, which has no heading, its kind's name.
 */
export function pageBarText(page: PageConfig): string {
  const own = page.bar_name?.trim();
  if (own) return own;
  // An empty title is a page with its heading turned off, as on an xBloom page.
  const title = (page as { title?: string }).title;
  if (title !== undefined) return title.trim();
  return TITLE_DEFAULTS[page.type] ?? kindLabel(page);
}

/** A page's name, for its stop's label when the bar shows no words: as `pageBarText`, else its kind's. */
export function pageName(page: PageConfig): string {
  return pageBarText(page) || kindLabel(page);
}

/** A page of the frame, with its place in the config's `pages`. */
interface PagePlace {
  page: PageConfig;
  i: number;
}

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
    [pageBarText(page), (page as { title?: string }).title].some((text) => text?.trim().toLowerCase() === name),
  );
  return called >= 0 ? called : pages.findIndex(({ page }) => page.type === name);
}

/** What to call the page at `at` so `findPage` finds it: its name, else its kind, else its number. */
export function pageRef(pages: PagePlace[], at: number): string | number {
  const { page, i } = pages[at];
  return [pageBarText(page), page.type].find((name) => findPage(pages, name) === at) ?? i + 1;
}

/** A page's icon in the page bar. */
export function pageIcon(page: PageConfig, hass: HomeAssistant | undefined) {
  if (isIconFile(page.icon)) return iconFile(hass, page.icon);
  return customElements.get('ha-icon')
    ? html`<ha-icon .icon=${pageMdi(page, hass)}></ha-icon>`
    : icon((PAGE_ICONS[page.type] ?? ['', 'grid'])[1], 24);
}
