import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { compact } from './build/compact-templates.ts';
import { languages } from './build/languages.ts';
import { santaArt } from './build/santa-art.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Stamped into the bundle so a stale install on a wall tablet is easy to spot.
function commit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

// Nothing's letters and pictograms are someone else's, whose license goes wherever they do; a minifier takes comments out.
const nothingCard = readFileSync(new URL('./src/nothing/font.ts', import.meta.url), 'utf8')
  .split('\n\n')[0]
  .replace(/^\/\/ ?/gm, '');

export default defineConfig({
  plugins: [compact(), languages(), santaArt()],
  define: {
    __LF_VERSION__: JSON.stringify(pkg.version),
    __LF_COMMIT__: JSON.stringify(commit()),
    // Found by a running LuxFrame in a newer file, to name its version.
    __LF_STAMP__: JSON.stringify(`luxframe-version:${pkg.version}`),
  },
  build: {
    lib: {
      entry: 'src/luxframe.ts',
      formats: ['es'],
      fileName: () => 'luxframe.js',
    },
    outDir: 'dist',
    target: 'es2021',
    // A library build is left spaced out unless asked, for whatever bundles it next. Nothing does.
    rolldownOptions: { output: { minify: true, postBanner: (chunk) => (chunk.isEntry ? `/*!\n${nothingCard}\n*/` : '') } },
  },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'happy-dom',
    restoreMocks: true,
  },
});
