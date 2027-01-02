import { NAMES, known } from '../i18n';
import type { GridPageConfig, LuxFrameConfig, PageConfig } from '../types';
import { PIN_MAX, PIN_MIN, isPin, pinOf } from './pin';

const PAGE_TYPES = ['home', 'clock', 'room', 'scenes', 'grid', 'weather', 'calendar', 'cameras', 'photos', 'night', 'xbloom', 'santa'];

/**
 * The config without the empty entries among its pages' tiles, a `- null` in
 * YAML: one of them would keep the whole page from being drawn. The same
 * config when there are none.
 */
export function withoutEmptyTiles(config: LuxFrameConfig): LuxFrameConfig {
  const empty = (page: PageConfig) => page.type === 'grid' && Array.isArray(page.tiles) && page.tiles.some((tile) => !tile);
  if (!config.pages.some(empty)) return config;
  const pages = config.pages.map((page) =>
    empty(page) ? { ...page, tiles: (page as GridPageConfig).tiles.filter((tile) => !!tile) } : page,
  );
  return { ...config, pages: pages as PageConfig[] };
}

/** Throws, in words for whoever wrote it, when a config can't be shown. Home Assistant shows them in place of the card. */
export function checkConfig(config: LuxFrameConfig): void {
  if (!config || !Array.isArray(config.pages) || config.pages.length === 0) {
    throw new Error('LuxFrame needs at least one entry under `pages`.');
  }
  config.pages.forEach((page, i) => {
    if (!page || !PAGE_TYPES.includes(page.type)) {
      throw new Error(`Page ${i + 1} has an unknown type "${page?.type}".`);
    }
  });
  if (config.theme && !['auto', 'light', 'dark', 'ha'].includes(config.theme)) {
    throw new Error(`Unknown theme "${config.theme}". Use auto, light, dark or ha.`);
  }
  if (config.card_theme && !['luxframe', 'storybook', 'nothing', 'ha'].includes(config.card_theme)) {
    throw new Error(`Unknown card_theme "${config.card_theme}". Use luxframe, storybook, nothing or ha.`);
  }
  const { language } = config;
  if (language !== undefined && language !== null && language !== 'auto' && !(typeof language === 'string' && known(language))) {
    throw new Error(`Unknown language "${language}". Use auto, or one of ${Object.keys(NAMES).join(', ')}.`);
  }
  if (config.style && !['auto', 'glass', 'flat'].includes(config.style)) {
    throw new Error(`Unknown style "${config.style}". Use auto, glass or flat.`);
  }
  if (config.tile_style && !['center', 'corner', 'state'].includes(config.tile_style)) {
    throw new Error(`Unknown tile_style "${config.tile_style}". Use center, corner or state.`);
  }
  if (config.media_style && !['standard', 'cassette'].includes(config.media_style)) {
    throw new Error(`Unknown media_style "${config.media_style}". Use standard or cassette.`);
  }
  if (config.navigation && !['dots', 'bar', 'icons', 'none'].includes(config.navigation)) {
    throw new Error(`Unknown navigation "${config.navigation}". Use dots, bar, icons or none.`);
  }
  if (config.corner_radius !== undefined && !(typeof config.corner_radius === 'number' && config.corner_radius >= 0)) {
    throw new Error('corner_radius is a number of pixels, 0 or more.');
  }
  if (config.home_after !== undefined && !(typeof config.home_after === 'number' && config.home_after >= 0)) {
    throw new Error('home_after is a number of seconds, or 0 to stay on the page.');
  }
  const pin = pinOf(config);
  if (pin !== undefined && !isPin(pin)) {
    // Never the PIN itself: this shows on the screen. An unquoted one starting with 0 is a different number in YAML.
    throw new Error(`pin is ${PIN_MIN} to ${PIN_MAX} digits, in quotes: pin: "0000".`);
  }
  if (config.pin_entities !== undefined && config.pin_entities !== null) {
    const { pin_entities: ids } = config;
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
      throw new Error('pin_entities is a list of entities, such as lock.front_door.');
    }
    if (ids.length && pin === undefined) throw new Error('pin_entities needs a pin to ask for.');
  }
}
