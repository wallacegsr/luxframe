import { html } from 'lit';
import { TITLE_DEFAULTS, kindLabel } from './editor/layout';
import { icon, type IconName } from './icons';
import type { PageConfig } from './types';

// The dock along the bottom, with `navigation: dock`: each page's icon and
// name, in place of the page dots.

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

/** A page's name in the dock: its title, or its kind's. */
export function pageName(page: PageConfig): string {
  const title = (page as { title?: string }).title;
  return title || TITLE_DEFAULTS[page.type] || kindLabel(page);
}

/** A page's icon in the dock. */
export function pageIcon(page: PageConfig) {
  const [mdi, own] = PAGE_ICONS[page.type] ?? ['mdi:card-outline', 'grid'];
  return customElements.get('ha-icon')
    ? html`<ha-icon .icon=${page.icon ?? mdi}></ha-icon>`
    : icon(own, 24);
}
