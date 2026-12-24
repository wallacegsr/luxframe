/** Made from src/languages/*.json by build/languages.ts. */
declare module 'virtual:luxframe-languages' {
  /** Every piece of English there is, one a line. */
  export const KEYS: string;
  /** Each language's name for itself, and its words for each of `KEYS`, one a line; empty for none. */
  export const LANGUAGES: Record<string, { name: string; texts: string }>;
}
