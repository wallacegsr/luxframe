import { css, html, nothing, type ReactiveElement } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { conditionsMet } from './conditions';
import { photoUrl } from './data';
import { toBackground } from './theme';
import type { BackgroundRule, HomeAssistant, PictureRule, RoomPictures, TilePictures } from './types';

// Pictures of your own on tiles: a photo of the room, the lamp lit and
// unlit, the curtains open and closed. Every picture a tile may show is
// loaded up front, so going from one to the next fades rather than flashes.

const MEDIA = 'media-source://';
/** Home Assistant signs a media picture's address for an hour; ask again before then. */
const SIGNED_MS = 50 * 60_000;

interface Signed {
  url?: string;
  at: number;
  pending?: boolean;
}

const signed = new Map<string, Signed>();
/** Elements to redraw once a picture's address arrives. */
const waiting = new Map<string, Set<ReactiveElement>>();

/**
 * Where to load a picture from: the address as written (/local/…, a web
 * address), or for one in Home Assistant's media, a signed address, asked
 * for once and then kept. Until that arrives, undefined, and `host`, if
 * given, is redrawn when it does; without one, it shows at the next redraw.
 */
export function pictureUrl(
  hass: HomeAssistant | undefined,
  ref: string | undefined | null,
  host?: ReactiveElement,
): string | undefined {
  const src = ref?.trim();
  if (!src) return undefined;
  if (!src.startsWith(MEDIA)) return src;
  const known = signed.get(src);
  if ((!known || Date.now() - known.at > SIGNED_MS) && !known?.pending && hass?.callWS) {
    signed.set(src, { url: known?.url, at: known?.at ?? 0, pending: true });
    photoUrl(hass, src)
      .then(
        (url) => signed.set(src, { url, at: Date.now() }),
        // Not found, or not allowed: don't ask again for a while.
        () => signed.set(src, { url: known?.url, at: Date.now() }),
      )
      .finally(() => {
        const hosts = waiting.get(src);
        waiting.delete(src);
        hosts?.forEach((h) => h.requestUpdate());
      });
  }
  if (host && signed.get(src)?.pending) {
    const hosts = waiting.get(src) ?? new Set();
    hosts.add(host);
    waiting.set(src, hosts);
  }
  return signed.get(src)?.url;
}

/** A picture's address (/local/…, a web address, one in Home Assistant's media), rather than CSS. */
export function isAddress(value: string): boolean {
  return /^(\/|\.{1,2}\/|https?:|media-source:)\S*$/.test(value.trim()) && !/[()]/.test(value);
}

/** The wallpaper to show: the first of `backgrounds` whose conditions are met, else `background`. */
export function pickBackground(
  hass: HomeAssistant | undefined,
  background: string | undefined,
  backgrounds: BackgroundRule[] | undefined,
): string | undefined {
  if (!Array.isArray(backgrounds)) return background;
  const met = backgrounds.find(
    (r) => typeof r?.background === 'string' && !!r.background.trim() && conditionsMet(r.conditions, hass),
  );
  return met?.background ?? background;
}

const preloaded = new Set<string>();

/** Loads each picture a list of wallpapers may show, so the next is there when it's needed. */
export function preloadBackgrounds(hass: HomeAssistant | undefined, backgrounds: BackgroundRule[] | undefined, host?: ReactiveElement): void {
  if (!Array.isArray(backgrounds)) return;
  for (const rule of backgrounds) {
    const text = typeof rule?.background === 'string' ? rule.background.trim() : '';
    const url = text && isAddress(text) ? pictureUrl(hass, text, host) : undefined;
    if (url && !preloaded.has(url)) {
      preloaded.add(url);
      new Image().src = url;
    }
  }
}

/**
 * A wallpaper as CSS: a picture's address (/local/…, a web address, or one
 * in Home Assistant's media, asked for first) as a cover background, or CSS
 * as it is. Undefined until a picture in the media has an address.
 */
export function wallpaper(hass: HomeAssistant | undefined, value: string | undefined, host?: ReactiveElement): string | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  return toBackground(text.startsWith(MEDIA) ? pictureUrl(hass, text, host) : text);
}

/** The picture to show now, whether it's dimmed, and every picture the tile may show. */
export interface Picked {
  src?: string;
  dim: boolean;
  all: string[];
}

/** `images` as a list of pictures with conditions, if it's one. */
function rulesOf(images: TilePictures['images']): PictureRule[] | undefined {
  return Array.isArray(images) ? images.filter((r): r is PictureRule => typeof r?.image === 'string' && !!r.image.trim()) : undefined;
}

/**
 * Which of a tile's pictures shows: the first in `images` whose conditions
 * are met, or the one there for its state; else the one for off while it's
 * off; else `image`, dimmed while it's off if there's no picture for off.
 */
export function pickPicture(
  pictures: TilePictures | RoomPictures | undefined,
  state: string | undefined,
  active: boolean,
  hass?: HomeAssistant,
): Picked {
  const { image, image_off, images } = pictures ?? {};
  const rules = rulesOf(images);
  const byState = rules || !images || Array.isArray(images) ? undefined : (images as Record<string, string>);
  const all = [
    ...new Set(
      [image, image_off, ...(rules ? rules.map((r) => r.image) : Object.values(byState ?? {}))].filter(
        (p): p is string => typeof p === 'string' && !!p.trim(),
      ),
    ),
  ];
  const own = rules ? rules.find((r) => conditionsMet(r.conditions, hass))?.image : state ? byState?.[state] : undefined;
  if (own) return { src: own, dim: false, all };
  if (!active && image_off) return { src: image_off, dim: false, all };
  return { src: image ?? undefined, dim: !active && !!image && !image_off, all };
}

/**
 * A room's picture: the first of its `images` whose conditions are met, its
 * own `image`, or the one in its area's settings; dimmed while its lights are
 * all off, unless it has one for off.
 */
export function pickRoomPicture(
  hass: HomeAssistant | undefined,
  pictures: RoomPictures | undefined,
  areaPicture: string | null | undefined,
  lit: boolean,
): Picked {
  const { image, image_off, images } = pictures ?? {};
  return pickPicture({ image: image ?? areaPicture ?? undefined, image_off, images }, undefined, lit, hass);
}

/**
 * Every picture a tile may show, one over another, the one shown now in
 * front. `fit` cover fills the box and shades it for the words over it;
 * contain shows each whole.
 */
export function renderPictures(
  hass: HomeAssistant | undefined,
  host: ReactiveElement,
  picked: Picked,
  fit: 'cover' | 'contain' = 'cover',
) {
  if (!picked.all.length) return nothing;
  return html`<div class="pictures ${fit}" aria-hidden="true">
    ${repeat(
      picked.all,
      (ref) => ref,
      (ref) => {
        const url = pictureUrl(hass, ref, host);
        const shown = ref === picked.src;
        return url
          ? html`<img src=${url} alt="" decoding="async" draggable="false" class="${shown ? 'shown' : ''} ${shown && picked.dim ? 'dim' : ''}" />`
          : nothing;
      },
    )}
  </div>`;
}

/**
 * Styles for `renderPictures`. A tile showing a photo behind its words takes
 * the class `pictured`: its words turn white, with a shade under them.
 */
export const pictureStyles = css`
  .pictures {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: inherit;
    pointer-events: none;
  }

  .pictures img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition:
      opacity var(--lf-move, 0.3s) ease,
      filter var(--lf-move, 0.3s) ease;
    -webkit-user-select: none;
    user-select: none;
  }

  .pictures.contain img {
    object-fit: contain;
  }

  .pictures img.shown {
    opacity: 1;
  }

  /* Off, when there's no picture for off. */
  .pictures img.dim {
    filter: brightness(0.5) saturate(0.6);
  }

  /* A shade from the top down, darkest where the words are. */
  .pictures.cover::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(rgb(0 0 0 / 14%), rgb(0 0 0 / 24%) 45%, rgb(0 0 0 / 64%));
  }

  .pictured {
    --lf-text: #fff;
    --lf-muted: rgb(255 255 255 / 80%);
    /* On, too: the picture shows it, not a lighter tile. */
    --lf-text-active: #fff;
    --lf-muted-active: rgb(255 255 255 / 80%);
    color: #fff;
    text-shadow: 0 1px 3px rgb(0 0 0 / 45%);
  }

  @media (prefers-reduced-motion: reduce) {
    .pictures img {
      transition: none;
    }
  }
`;
