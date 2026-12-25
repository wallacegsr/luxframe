import { html, nothing } from 'lit';
import type { BadgeItem } from '../badges';
import { pageHeading } from '../nav';
import type { HomeAssistant, PageConfig } from '../types';

/** A page with a title bar, as far as drawing that goes. */
interface Headed {
  hass?: HomeAssistant;
  config?: PageConfig;
  /** Worked out by the frame. */
  badges?: BadgeItem[];
  editing?: boolean;
}

/**
 * A page's title bar: its heading, its badges beside it, and a room's
 * `pictures` behind them. With none of those it takes up no room, unless the
 * page is being edited, when a badge can be added.
 */
export function titleBar({ hass, config, badges, editing }: Headed, pictures?: unknown) {
  const heading = config ? pageHeading(config) : '';
  const badged = !!editing || !!badges?.length;
  if (!heading && !badged && !pictures) return nothing;
  return html`<div class="head ${pictures ? 'banner' : ''}">
    ${pictures ?? nothing}
    ${heading ? html`<h1>${heading}</h1>` : nothing}
    ${badged ? html`<luxframe-badges .hass=${hass} .items=${badges ?? []} ?editing=${!!editing}></luxframe-badges>` : nothing}
  </div>`;
}
