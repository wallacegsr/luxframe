import { html, type ReactiveElement } from 'lit';
import { pictureUrl } from './picture';
import { cssUrl } from './theme';
import type { HassEntity, HomeAssistant } from './types';

/**
 * Whether an icon is a file of your own (/local/…, a web address or a
 * picture in Home Assistant's media) rather than a name such as `mdi:sofa`.
 */
export function isIconFile(icon: string | undefined | null): icon is string {
  return !!icon && /^(\/|\.{1,2}\/|https?:\/\/|media-source:\/\/)/.test(icon.trim());
}

/** As big as Home Assistant's icons are where it's drawn. */
const BOX = 'display: inline-block; flex: none; width: var(--mdc-icon-size, 24px); height: var(--mdc-icon-size, 24px); vertical-align: middle;';

/**
 * An icon file. An SVG is drawn in the icon's color, as Home Assistant's
 * icons are, so it follows the theme and lights when its thing is on; any
 * other picture shows as it is.
 */
export function iconFile(hass: HomeAssistant | undefined, ref: string, host?: ReactiveElement) {
  const url = pictureUrl(hass, ref, host);
  if (!url) return html`<span aria-hidden="true" style=${BOX}></span>`;
  if (/\.svg($|[?#])/i.test(ref.trim())) {
    const mask = `${cssUrl(url)} center / contain no-repeat`;
    return html`<span
      class="icon-file"
      aria-hidden="true"
      style=${`${BOX} background-color: currentColor; -webkit-mask: ${mask}; mask: ${mask};`}
    ></span>`;
  }
  return html`<img class="icon-file" src=${url} alt="" draggable="false" style=${`${BOX} object-fit: contain;`} />`;
}

/**
 * An icon given by name or file: Home Assistant's <ha-icon> for a name, the
 * file for a file. Outside Home Assistant, as on the dev page, `fallback`.
 */
export function ownIcon(hass: HomeAssistant | undefined, icon: string | undefined, fallback: unknown = '', host?: ReactiveElement) {
  if (isIconFile(icon)) return iconFile(hass, icon, host);
  return customElements.get('ha-icon') && icon ? html`<ha-icon .icon=${icon}></ha-icon>` : fallback;
}

/**
 * An entity's icon via Home Assistant's own <ha-state-icon>, which follows
 * state (an open lock, a lit bulb), or an icon file of your own. Outside HA,
 * as on the dev page, a letter.
 */
export function stateIcon(
  hass: HomeAssistant | undefined,
  stateObj: HassEntity | undefined,
  icon?: string,
  fallback = '?',
  host?: ReactiveElement,
) {
  if (isIconFile(icon)) return iconFile(hass, icon, host);
  return customElements.get('ha-state-icon')
    ? html`<ha-state-icon .hass=${hass} .stateObj=${stateObj} .icon=${icon}></ha-state-icon>`
    : html`<span class="glyph">${fallback.charAt(0)}</span>`;
}
