// The browser's formatters for dates and numbers take far longer to make than
// to use, and tiles say the time and a reading on every update, so each one is
// made once.

const made = new Map<string, unknown>();

function once<T>(key: string, make: () => T): T {
  let one = made.get(key) as T | undefined;
  if (!one) made.set(key, (one = make()));
  return one;
}

/** One for dates and times. It's in the time zone it was made in, so a phone that's moved to another gets a new one. */
export const dateFormat = (language: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat =>
  once(`date ${new Date().getTimezoneOffset()} ${language} ${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(language, options));

export const numberFormat = (language: string | undefined, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat =>
  once(`number ${language} ${JSON.stringify(options)}`, () => new Intl.NumberFormat(language, options));

/** For "5 minutes ago" and "tomorrow". */
export const agoFormat = (language: string | undefined): Intl.RelativeTimeFormat =>
  once(`ago ${language}`, () => new Intl.RelativeTimeFormat(language, { numeric: 'auto' }));
