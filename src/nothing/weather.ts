import { css, html, nothing, type ReactiveController, type ReactiveControllerHost } from 'lit';
import { conditionName, subscribeForecast, type Forecast } from '../data';
import { locale, t } from '../i18n';
import type { HassEntity, HomeAssistant } from '../types';
import type { DotCard } from './card';
import { figure, skyPicture } from './dots';

/** The hours and days ahead, followed for as long as a card that shows them is on the page. */
export class ForecastWatch implements ReactiveController {
  hourly: Forecast[] = [];
  daily: Forecast[] = [];

  private _of?: string;
  private _offs: Array<Promise<(() => void) | undefined>> = [];

  constructor(private readonly _host: ReactiveControllerHost & Element) {
    _host.addController(this);
  }

  /** Follows this weather, or nothing. */
  follow(hass: HomeAssistant | undefined, id: string | undefined): void {
    const of = this._host.isConnected && hass?.connection ? id : undefined;
    if (of === this._of) return;
    this._stop();
    this._of = of;
    if (!of) return;
    const take = (kind: 'hourly' | 'daily') => (forecast: Forecast[]) => {
      if (this._of !== of) return;
      this[kind] = forecast;
      this._host.requestUpdate();
    };
    this._offs = (['hourly', 'daily'] as const).map((kind) => subscribeForecast(hass, of, kind, take(kind)));
  }

  private _stop(): void {
    this._offs.forEach((off) => void off.then((stop) => stop?.()));
    this._offs = [];
    this._of = undefined;
    this.hourly = [];
    this.daily = [];
  }

  hostDisconnected(): void {
    this._stop();
  }
}

const degrees = (n: number | undefined): string => `${n === undefined ? '–' : Math.round(n)}°`;

/** The next hours side by side, as many as there's width for. */
function hours(card: DotCard, hass: HomeAssistant | undefined, hourly: Forecast[], width: number) {
  const { dense, cell } = card.size;
  const shown = hourly.slice(0, Math.floor(width / 54));
  return html`<div class="nt-hours">${shown.map(
    (f, i) => html`<div>
      <span>${i ? new Date(f.datetime).toLocaleTimeString(locale(hass), { hour: 'numeric' }) : t('Now')}</span>
      ${skyPicture(f.condition, 21, dense)}
      ${figure(degrees(f.temperature), 44, 7 * Math.min(2, cell), dense)}
    </div>`,
  )}</div>`;
}

/** The days, each with its range against all of theirs. */
function days(card: DotCard, hass: HomeAssistant | undefined, daily: Forecast[], height: number) {
  const { dense } = card.size;
  const shown = daily.slice(0, Math.max(0, Math.min(7, Math.floor((height + 6) / 30))));
  if (!shown.length) return nothing;
  const lows = shown.map((d) => d.templow ?? d.temperature ?? 0);
  const highs = shown.map((d) => d.temperature ?? 0);
  const least = Math.min(...lows);
  const span = Math.max(1, Math.max(...highs) - least);
  return html`<div class="nt-days ${card.size.w < 400 ? 'narrow' : ''}">${shown.map((d, i) => {
    const day = i ? new Date(d.datetime).toLocaleDateString(locale(hass), { weekday: 'short' }) : t('Today|short');
    return html`<div title=${conditionName(d.condition) ?? ''}>
      <span>${day}</span>${skyPicture(d.condition, 14, dense)}${figure(degrees(d.templow ?? d.temperature), 40, 14, dense)}
      <span class="range"><i class=${i ? '' : 'on'} style="left: ${((lows[i] - least) / span) * 100}%; right: ${100 - ((highs[i] - least) / span) * 100}%"></i></span>
      ${figure(degrees(d.temperature), 40, 14, dense)}
    </div>`;
  })}</div>`;
}

/** The weather now, and what's coming on a card with room for it. */
export function weatherCard(card: DotCard, hass: HomeAssistant | undefined, s: HassEntity, label: string, details: string[], ahead: ForecastWatch) {
  const { w, h, pad, dense, low, wide, roomy, badge } = card.size;
  const a = s.attributes;
  const now = degrees(typeof a.temperature === 'number' ? a.temperature : undefined);
  const view = { badge: skyPicture(s.state, badge, dense), big: now, name: label };
  const across = w - pad * 2;
  if (!roomy) {
    const hourly = wide && !low && ahead.hourly.length > 0;
    const side = Math.round(across * 0.58);
    return card.front({
      ...view,
      state: hourly || !wide ? details[0] : details.join(' · '),
      // A low one has the temperature large instead.
      place: (hourly || !wide) && h > 170 ? details[1] : undefined,
      side: hourly ? hours(card, hass, ahead.hourly, side) : undefined,
      sideWide: side,
    });
  }
  const tall = Math.min(77, h * 0.18, across * 0.21);
  const narrow = across < 400;
  const words = (width: number) => {
    const title = card.name(label, width, 2);
    return { high: title.high, face: html`<div class="nt-words">${title.words}<div class="nt-says">${details.join(' · ')}</div></div>` };
  };
  const beside = words(narrow ? across : across - tall * 3.2 - 36);
  const top = narrow ? tall + beside.high + 42 : Math.max(tall, beside.high + 24);
  const strip = ahead.hourly.length ? 80 : 0;
  return html`<div class="nt-main">
    <div class="nt-now ${narrow ? 'narrow' : ''}">
      <div>${skyPicture(s.state, tall, dense)}${figure(now, tall * 2, tall, dense)}</div>
      ${beside.face}
    </div>
    ${strip ? hours(card, hass, ahead.hourly, across) : nothing}
    ${days(card, hass, ahead.daily, h - pad * 2 - top - strip - 24)}
  </div>`;
}

export const weatherDotStyles = css`
  .nt-now {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
  }

  .nt-now > div:first-child {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .nt-now.narrow {
    flex-direction: column;
    align-items: flex-start;
  }

  .nt-now .nt-says {
    white-space: normal;
  }

  .nt-hours {
    display: flex;
    justify-content: space-between;
    min-width: 0;
  }

  .nt-side > .nt-hours {
    box-sizing: border-box;
    padding: 0 16px;
    border-radius: 18px;
    background: var(--plate);
  }

  .nt-hours > div {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 11px;
    min-width: 40px;
  }

  .nt-hours span:not([class]),
  .nt-days span:not([class]) {
    font-size: 13px;
    font-weight: 500;
    line-height: 1.2;
    color: var(--dim);
    white-space: nowrap;
  }

  .nt-days {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .nt-days > div {
    display: grid;
    grid-template-columns: 52px 22px 40px minmax(0, 1fr) 40px;
    align-items: center;
    gap: 12px;
    height: 24px;
  }

  .nt-days.narrow > div {
    grid-template-columns: 42px 22px 34px minmax(0, 1fr) 34px;
    gap: 7px;
  }

  .nt-days span:not([class]) {
    font-size: 15px;
  }

  .nt-days .figure {
    justify-content: flex-end;
  }

  .nt-days .figure:last-child {
    justify-content: flex-start;
  }

  .nt-days .range {
    position: relative;
    height: 8px;
    border-radius: 4px;
    background: var(--plate);
  }

  .nt-days .range i {
    position: absolute;
    top: 0;
    bottom: 0;
    min-width: 8px;
    border-radius: 4px;
    background: var(--fg);
  }

  .nt-days .range i.on {
    background: var(--red);
  }
`;
