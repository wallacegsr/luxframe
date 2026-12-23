import type { LuxFrameConfig } from '../types';

const PAGE_TYPES = ['home', 'clock', 'room', 'scenes', 'grid', 'weather', 'calendar', 'cameras', 'photos', 'night', 'xbloom'];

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
  if (config.style && !['auto', 'glass', 'flat'].includes(config.style)) {
    throw new Error(`Unknown style "${config.style}". Use auto, glass or flat.`);
  }
  if (config.tile_style && !['center', 'corner', 'state'].includes(config.tile_style)) {
    throw new Error(`Unknown tile_style "${config.tile_style}". Use center, corner or state.`);
  }
  if (config.media_style && !['standard', 'cassette'].includes(config.media_style)) {
    throw new Error(`Unknown media_style "${config.media_style}". Use standard or cassette.`);
  }
  if (config.corner_radius !== undefined && !(typeof config.corner_radius === 'number' && config.corner_radius >= 0)) {
    throw new Error('corner_radius is a number of pixels, 0 or more.');
  }
  if (config.home_after !== undefined && !(typeof config.home_after === 'number' && config.home_after >= 0)) {
    throw new Error('home_after is a number of seconds, or 0 to stay on the page.');
  }
}
