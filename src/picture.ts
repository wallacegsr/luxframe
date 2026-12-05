import { css, html, nothing, type ReactiveElement } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { photoUrl } from './data';
import type { HomeAssistant, TilePictures } from './types';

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
 * for once and then kept. Until that arrives, undefined, and `host` is
 * redrawn when it does.
 */
export function pictureUrl(
  hass: HomeAssistant | undefined,
  ref: string | undefined | null,
  host: ReactiveElement,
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
  if (signed.get(src)?.pending) {
    const hosts = waiting.get(src) ?? new Set();
    hosts.add(host);
    waiting.set(src, hosts);
  }
  return signed.get(src)?.url;
}

/** The picture to show now, whether it's dimmed, and every picture the tile may show. */
export interface Picked {
  src?: string;
  dim: boolean;
  all: string[];
}

/**
 * Which of a tile's pictures shows: the one for its state, else the one for
 * off while it's off, else `image`, dimmed while it's off if there's no
 * picture for off.
 */
export function pickPicture(pictures: TilePictures | undefined, state: string | undefined, active: boolean): Picked {
  const { image, image_off, images } = pictures ?? {};
  const all = [...new Set([image, image_off, ...Object.values(images ?? {})].filter((p): p is string => !!p?.trim()))];
  const own = state ? images?.[state] : undefined;
  if (own) return { src: own, dim: false, all };
  if (!active && image_off) return { src: image_off, dim: false, all };
  return { src: image ?? undefined, dim: !active && !!image && !image_off, all };
}

/** Whether a tile has any picture of its own. */
export function hasPictures(pictures: TilePictures | undefined): boolean {
  return !!(pictures?.image || pictures?.image_off || Object.keys(pictures?.images ?? {}).length);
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
