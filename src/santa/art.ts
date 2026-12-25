import { VERSION } from '../version';
import type { Label } from './map';

// Santa's artwork and the map, which are in a file beside this one so that
// only a dashboard with Santa on it loads them; build/santa-art.ts makes it.

/** What's in the file. */
interface Packed {
  /** By path: an SVG as text, anything else in base64. */
  pictures: Record<string, string>;
  /** The village's styles. */
  village: string;
  /** All the land in the world, as one SVG path. */
  land: string;
  labels: Label[];
}

export interface Art extends Omit<Packed, 'pictures'> {
  /** A picture's address, by its path. */
  url(path: string): string;
}

const TYPES: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', gif: 'image/gif' };

function toBlob(path: string, data: string): Blob {
  const type = TYPES[path.slice(path.lastIndexOf('.') + 1)];
  if (type === TYPES.svg) return new Blob([data], { type });
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type });
}

/** Turns the file's contents into pictures with addresses. */
export function unpack({ pictures, ...rest }: Packed): Art {
  const urls = new Map(Object.entries(pictures).map(([path, data]) => [path, URL.createObjectURL(toBlob(path, data))]));
  return { ...rest, url: (path) => urls.get(path) ?? '' };
}

/** Kept, so the browser keeps the other sides of the sleigh and reindeer ready and they don't blink as they turn. */
const ready: HTMLImageElement[] = [];

async function load(): Promise<Art> {
  // Where LuxFrame came from, whatever that's called there. The version gets past an older copy the browser kept.
  const here = new URL(import.meta.url);
  const file = new URL(`luxframe-santa.js?v=${VERSION}`, here).href;
  const { default: packed } = (await import(/* @vite-ignore */ file)) as { default: Packed };
  const art = unpack(packed);
  for (const path of Object.keys(packed.pictures)) {
    if (!/^(sleigh|reindeer)\//.test(path)) continue;
    const img = new Image();
    img.src = art.url(path);
    ready.push(img);
  }
  return art;
}

let art: Promise<Art> | undefined;

/** The artwork, loaded once for every Santa on the dashboard. */
export function loadArt(): Promise<Art> {
  art ??= load().catch((e: unknown) => {
    // The next Santa to be shown tries again.
    art = undefined;
    throw e;
  });
  return art;
}
