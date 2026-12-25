import { readFileSync, readdirSync } from 'node:fs';
import type { Plugin } from 'vite';
import { compactCss } from './compact-templates.ts';

// Santa's artwork and the map under him are bigger than the rest of LuxFrame
// put together, and only wanted in December. So they're a file of their own
// beside luxframe.js, which src/santa/art.ts asks for when there's a Santa
// page or tile to draw. It holds no code, so there's never a second LuxFrame.

const FOLDER = `${import.meta.dirname}/../art/santa/`;
export const FILE = 'luxframe-santa.js';

const CREDITS = `/*!
 * Santa's artwork and map, for LuxFrame.
 * Artwork: Google Santa Tracker, Copyright Google LLC, CC BY 4.0
 *   (https://creativecommons.org/licenses/by/4.0/), not modified, but for the
 *   reindeer and their ice floe: drawn for LuxFrame after Google's, under the
 *   same license.
 *   https://github.com/google/santa-tracker-web
 * The village's styles: Google Santa Tracker, Copyright Google LLC, and
 *   tinyjettyapps/santa-tracker-home-assistant, Copyright 2026 Shaun Lim,
 *   Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0), modified.
 * Map: Natural Earth, public domain.
 * Not affiliated with or endorsed by Google.
 */
`;

const text = (name: string): string => readFileSync(FOLDER + name, 'utf8');

/** Every picture by its path in the folder: an SVG as it's written, anything else in base64. */
export function pictures(): Record<string, string> {
  const inFolder = (folder: string) => readdirSync(FOLDER + folder).map((file) => folder + file);
  const files = [...inFolder('sleigh/'), ...inFolder('reindeer/'), ...inFolder('village/'), 'marker.png', 'northpole.png', 'floe.svg'];
  return Object.fromEntries(
    files.sort().map((file) => [file, file.endsWith('.svg') ? text(file) : readFileSync(FOLDER + file, 'base64')]),
  );
}

/** The file `src/santa/art.ts` loads. */
export function pack(): string {
  const land = / d="([^"]+)"/.exec(text('world.svg'))?.[1];
  if (!land) throw new Error('art/santa/world.svg has no land in it');
  const art = { pictures: pictures(), village: compactCss(text('village.css')), land, labels: JSON.parse(text('labels.json')) };
  return `${CREDITS}export default ${JSON.stringify(art)};\n`;
}

export function santaArt(): Plugin {
  return {
    name: 'luxframe-santa-art',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: FILE, source: pack() });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?', 1)[0].endsWith(`/${FILE}`)) return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end(pack());
      });
    },
  };
}
