import { dateFormat } from './formats';
import { decimal, locale, t, tn } from './i18n';
import type { HomeAssistant } from './types';

// One shared timer for every clock on screen, fired just after each minute
// turns over, instead of an interval per clock polling every second.
const listeners = new Set<() => void>();
let timer: number | undefined;

function schedule(): void {
  const now = new Date();
  const wait = 60_000 - now.getSeconds() * 1000 - now.getMilliseconds() + 50;
  timer = window.setTimeout(() => {
    listeners.forEach((fn) => fn());
    schedule();
  }, wait);
}

/** Calls `fn` at the start of every minute; returns the unsubscribe. */
export function onMinute(fn: () => void): () => void {
  listeners.add(fn);
  if (timer === undefined) schedule();
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };
}

function hour12(hass?: HomeAssistant): boolean | undefined {
  const format = hass?.locale?.time_format;
  if (format === '12') return true;
  if (format === '24') return false;
  return undefined;
}

/** "10:42", without AM/PM: a wall clock reads fine without it. */
export function formatTime(hass: HomeAssistant | undefined, date: Date): string {
  return dateFormat(locale(hass), {
    hour: 'numeric',
    minute: '2-digit',
    hour12: hour12(hass),
  })
    .formatToParts(date)
    .filter((part) => part.type !== 'dayPeriod')
    .map((part) => part.value)
    .join('')
    .trim();
}

export function formatDate(
  hass: HomeAssistant | undefined,
  date: Date,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' },
): string {
  // A forecast or a calendar can send a date that isn't one.
  return Number.isNaN(date.getTime()) ? '' : dateFormat(locale(hass), options).format(date);
}

/** "9:30 AM" or "09:30": event times keep AM/PM, unlike the wall clock. */
export function formatClock(hass: HomeAssistant | undefined, date: Date): string {
  return formatDate(hass, date, { hour: 'numeric', minute: '2-digit', hour12: hour12(hass) });
}

/** "5 PM" or "17:00": an hour on the hour. */
export function formatHour(hass: HomeAssistant | undefined, date: Date): string {
  const twelve = dateFormat(locale(hass), { hour: 'numeric', hour12: hour12(hass) }).resolvedOptions().hour12;
  return twelve ? formatDate(hass, date, { hour: 'numeric', hour12: true }) : formatClock(hass, date);
}

/** 30 → "30 sec", 150 → "2.5 min", 3600 → "1 hour". */
export function shortTime(seconds: number): string {
  if (seconds < 60) return t('{n} sec', { n: seconds });
  return seconds === 3600 ? t('1 hour') : t('{n} min', { n: decimal(seconds / 60) });
}

/** 30 → "30 seconds", 60 → "1 minute". */
export const longTime = (seconds: number): string =>
  seconds % 60 ? tn('{n} second', '{n} seconds', seconds) : tn('{n} minute', '{n} minutes', seconds / 60);
