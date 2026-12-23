import type { Plugin } from 'vite';

// The indentation and comments inside css`…` and html`…` are about a quarter
// of the bundle, and minifiers leave them alone, being text. A tablet has to
// read all of it before the first page shows.

/** Styles: comments go, and so does the space that only lays them out. */
export function compactCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};]) ?/g, '$1')
    .replace(/;}/g, '}');
}

/** Markup: a line break and its indentation is a space, which is what a browser makes of it. */
export function compactMarkup(markup: string): string {
  return markup.replace(/\s*\n\s*/g, ' ');
}

const COMPACT: Record<string, (text: string) => string> = {
  css: compactCss,
  html: compactMarkup,
  svg: compactMarkup,
};

interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

/** Every tagged template under a node, in no particular order. */
function* templates(node: unknown): Generator<Node> {
  if (Array.isArray(node)) {
    for (const one of node) yield* templates(one);
  } else if (node && typeof node === 'object') {
    const at = node as Node;
    if (at.type === 'TaggedTemplateExpression') yield at;
    for (const value of Object.values(at)) if (value && typeof value === 'object') yield* templates(value);
  }
}

/** Compacts the css, html and svg templates in a module's source, given its syntax tree. */
export function compactTemplates(code: string, tree: unknown): string {
  const edits: Array<{ at: number; from: string; to: string }> = [];
  for (const { tag, quasi } of templates(tree) as Generator<Node & { tag: Node; quasi: Node }>) {
    const compact = tag.type === 'Identifier' ? COMPACT[tag.name as string] : undefined;
    if (!compact) continue;
    const values = quasi.expressions as Node[];
    // Each piece of text starts after the ` or the last value's }.
    let at = quasi.start + 1;
    (quasi.quasis as Array<Node & { value: { raw: string } }>).forEach(({ value: { raw } }, i) => {
      if (!code.startsWith(raw, at)) throw new Error(`Lost the way in a ${tag.name as string} template at ${at}`);
      edits.push({ at, from: raw, to: compact(raw) });
      if (values[i]) at = code.indexOf('}', values[i].end) + 1;
    });
  }
  // Last first, so the places before it stay right.
  edits.sort((a, b) => b.at - a.at);
  for (const { at, from, to } of edits) code = code.slice(0, at) + to + code.slice(at + from.length);
  return code;
}

/** Compacts LuxFrame's own templates as it's built; `vite dev` serves them as written. */
export function compact(): Plugin {
  return {
    name: 'luxframe-compact-templates',
    apply: 'build',
    enforce: 'pre',
    transform: {
      filter: { id: /\/src\/.*\.ts$/ },
      handler(code) {
        return { code: compactTemplates(code, this.parse(code, { lang: 'ts' })), map: null };
      },
    },
  };
}
