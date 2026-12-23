import { parseAst } from 'vite';
import { expect, test } from 'vitest';
import { compactCss, compactMarkup, compactTemplates } from '../build/compact-templates';

test('styles lose their layout and comments, and keep the spaces that count', () => {
  expect(compactCss('\n  .a .b:hover {\n    /* why */\n    margin: 0 calc(1px + 2px);\n  }\n')).toBe(
    ' .a .b:hover{margin: 0 calc(1px + 2px)}',
  );
  expect(compactCss(' :host([on]) .a ')).toBe(' :host([on]) .a ');
});

test('markup keeps a space where a line broke', () => {
  expect(compactMarkup('<b>a</b>\n    <i>b  c</i>')).toBe('<b>a</b> <i>b  c</i>');
});

test('templates inside templates, and nothing else', () => {
  const code = 'const x = html`<p\n  a=${on ? html`<b>\n </b>` : { a: `}\n` }.a}>\n</p>`; const y = `a\n  b`;';
  expect(compactTemplates(code, parseAst(code))).toBe(
    'const x = html`<p a=${on ? html`<b> </b>` : { a: `}\n` }.a}> </p>`; const y = `a\n  b`;',
  );
});
