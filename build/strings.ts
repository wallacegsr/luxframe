import { readFileSync, readdirSync } from 'node:fs';
import { parseAst } from 'vite';

// Finds LuxFrame's own words in its source: what a translation has to cover,
// and what's written where it can't be translated.

const SOURCE = `${import.meta.dirname}/../src/`;

/** Some English, and whether it's for a number of something (`tn`). */
export interface Text {
  key: string;
  plural: boolean;
  /** Where it's first said, as file:line. */
  at: string;
}

interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: any;
}

/** Attributes someone reads, or has read to them. */
const READ = 'aria-label|title|placeholder|heading|alt|label|confirm-label|note|caption';

/** Names, units and codes, which are the same in every language. */
const SAME = /^(?:YAML|PIN|LuxFrame|Home Assistant|xBloom|xBloom Studio|Bluetooth|Music Assistant|Immich|local|ml|kWh|mdi:\S*|[A-Z])$/;

/** Every source file in a folder and those under it. */
const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? files(`${folder}${f.name}/`) : f.name.endsWith('.ts') && !f.name.endsWith('.d.ts') ? [folder + f.name] : [],
  );

/** The strings an expression can come to: both sides of `a ?? 'b'` and `c ? 'a' : 'b'`. */
function literals(node: Node | null | undefined): Node[] {
  switch (node?.type) {
    case 'Literal':
      return typeof node.value === 'string' ? [node] : [];
    case 'LogicalExpression':
      return [...literals(node.left), ...literals(node.right)];
    case 'ConditionalExpression':
      return [...literals(node.consequent), ...literals(node.alternate)];
    case 'ParenthesizedExpression':
    case 'TSAsExpression':
      return literals(node.expression);
    default:
      return [];
  }
}

/** A template's words outside its tags, and in the attributes people read, with `\0` for each value put into it. */
function written(template: string): string[] {
  const plain = template.replace(/<style>[^]*?<\/style>|<!--[^]*?-->/g, '');
  const attributes = [...plain.matchAll(new RegExp(`\\s(?:${READ})="([^"]*)"`, 'g'))].map((m) => m[1]);
  // A tag's own values can hold a `>`, but `\0` stands for them here.
  return [...attributes, ...plain.replace(/<[^>]*>/g, '\n').split('\n')];
}

export interface Said {
  /** By the English. */
  texts: Map<string, Text>;
  /** English that no translation can reach, and where. */
  loose: string[];
}

/** Adds what one file of source says to `said`. */
export function readFile(name: string, code: string, { texts, loose }: Said): void {
  const at = (node: Node) => `${name}:${code.slice(0, node.start).split('\n').length}`;
  const say = (node: Node | undefined, plural = false) => {
    for (const { value: key } of literals(node)) {
      if (key && !texts.has(key)) texts.set(key, { key, plural, at: at(node!) });
      else if (key && texts.get(key)!.plural !== plural) loose.push(`${at(node!)} is said both of one thing and of a number: ${key}`);
    }
  };
  const visit = (node: Node, inside: boolean): void => {
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier') {
      const [first, second] = node.arguments as Node[];
      switch (node.callee.name) {
        case 't':
        case 'rich':
          if (!inside) loose.push(`${at(node)} is said once, before the language is known; mark it with msg`);
          say(first);
          // Words put into a sentence are out of a translation's reach.
          for (const p of second?.type === 'ObjectExpression' ? second.properties : []) {
            for (const word of literals(p.value)) if (/\p{L}{2,}/u.test(word.value)) loose.push(`${at(word)} is put into a sentence: ${word.value}`);
          }
          break;
        case 'msg':
          say(first);
          break;
        case 'tn':
        case 'msgs':
          if (node.callee.name === 'tn' && !inside) loose.push(`${at(node)} is said once, before the language is known; mark it with msgs`);
          say(second, true);
          break;
      }
    }
    if (node.type === 'TaggedTemplateExpression' && (node.tag.name === 'html' || node.tag.name === 'svg')) {
      const template = node.quasi.quasis.map((q: Node) => q.value.cooked ?? q.value.raw).join('\0');
      for (const text of written(template)) {
        for (const words of text.split(/\0|[·‹›()+]/).map((w: string) => w.trim())) {
          if (/\p{L}{2,}/u.test(words) && !SAME.test(words)) loose.push(`${at(node)} is written straight into the page: ${words}`);
        }
      }
    }
    const within = inside || /Function|Method|PropertyDefinition/.test(node.type);
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach((one) => one?.type && visit(one, within));
      else if (value?.type) visit(value, within);
    }
  };
  visit(parseAst(code, { lang: 'ts' }) as unknown as Node, false);
}

/** Everything the source says. */
export function readSource(): Said {
  const said: Said = { texts: new Map(), loose: [] };
  for (const file of files(SOURCE)) {
    const name = file.slice(SOURCE.length);
    if (name !== 'i18n.ts') readFile(name, readFileSync(file, 'utf8'), said);
  }
  return said;
}
