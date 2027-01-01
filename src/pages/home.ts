import { LitElement, css, html, nothing } from 'lit';
import { type BadgeItem } from '../badges';
import { CardThemeWatch } from '../card-theme';
import { define } from '../define';
import { pickable } from '../editor/layout';
import { domainOf, resolve, runScene, trackedOn } from '../entity';
import { decimal, t, tn } from '../i18n';
import { icon, type IconName } from '../icons';
import { pickPicture, pictureUrl } from '../picture';
import { controls, pageStyles, sectionLabel } from '../theme';
import { gestures } from '../tiles/gestures';
import '../tiles/room';
import type { EntityRef, HassEntity, HomePageConfig, HomeAssistant } from '../types';
import { titleBar } from './head';

/** Sensors that say something is open. */
const OPENINGS = new Set(['door', 'window', 'garage_door', 'opening']);

/** A group of things summed up in one chip, which opens the list of them. */
interface Summary {
  id: string;
  label: string;
  icon: IconName;
  /** "3 on", "All off": what the chip says under its name. */
  status: string;
  /** Lit when something in it is on, open or playing. */
  active: boolean;
  /** What the chip opens: the ones that count first, then the rest. */
  entities: HassEntity[];
}

/**
 * The whole home at a glance, as Apple's Home app opens: a row of chips that
 * sum up the lights, the climate, security and what's playing, each opening
 * the things it counts; then every room; then scenes. It builds itself from
 * Home Assistant's areas and devices, so it needs no setting up.
 */
export class LuxFrameHomePage extends LitElement {
  static properties = {
    hass: { attribute: false },
    config: { attribute: false },
    badges: { attribute: false },
    editing: { type: Boolean, reflect: true },
    _open: { state: true },
  };

  declare hass?: HomeAssistant;
  declare config?: HomePageConfig;
  /** The title bar's badges, worked out by the frame. */
  declare badges?: BadgeItem[];
  declare editing?: boolean;
  /** The chip whose list is showing. */
  declare _open?: string;

  private _theme = new CardThemeWatch(this);

  private _summaries(): Summary[] {
    const all = pickable(this.hass).filter((s) => s.state !== 'unavailable');
    const of = (...domains: string[]) => all.filter((s) => domains.includes(domainOf(s.entity_id)));
    const first = (list: HassEntity[], hit: (s: HassEntity) => boolean) => [...list.filter(hit), ...list.filter((s) => !hit(s))];
    const out: Summary[] = [];

    const lights = of('light');
    if (lights.length) {
      const on = lights.filter((s) => s.state === 'on');
      out.push({
        id: 'lights',
        label: t('Lights'),
        icon: 'bulb',
        status: on.length ? tn('{n} on', '{n} on', on.length) : t('All off'),
        active: on.length > 0,
        entities: first(lights, (s) => s.state === 'on'),
      });
    }

    const climate = of('climate');
    if (climate.length) {
      const temps = climate.map((s) => Number(s.attributes.current_temperature)).filter((n) => Number.isFinite(n));
      const average = temps.length ? decimal(temps.reduce((a, b) => a + b, 0) / temps.length) : undefined;
      const running = climate.filter((s) => s.state !== 'off');
      out.push({
        id: 'climate',
        label: t('Climate'),
        icon: 'flame',
        status: average !== undefined ? `${average}°` : running.length ? tn('{n} on', '{n} on', running.length) : t('Off'),
        active: running.length > 0,
        entities: climate,
      });
    }

    const locks = of('lock');
    const openings = all.filter(
      (s) => domainOf(s.entity_id) === 'binary_sensor' && OPENINGS.has(String(s.attributes.device_class)),
    );
    const garages = of('cover').filter((s) => ['garage', 'door', 'gate'].includes(String(s.attributes.device_class)));
    const alarms = of('alarm_control_panel');
    const secure = [...alarms, ...locks, ...garages, ...openings];
    if (secure.length) {
      const unlocked = locks.filter((s) => s.state !== 'locked');
      const open = [...openings.filter((s) => s.state === 'on'), ...garages.filter((s) => s.state !== 'closed')];
      const triggered = alarms.some((s) => s.state === 'triggered');
      const status = triggered
        ? t('Alarm going off')
        : [unlocked.length ? tn('{n} unlocked', '{n} unlocked', unlocked.length) : '', open.length ? tn('{n} open', '{n} open', open.length) : '']
            .filter(Boolean)
            .join(' · ') || t('All secure');
      const amiss = new Set([...unlocked, ...open].map((s) => s.entity_id));
      out.push({
        id: 'security',
        label: t('Security'),
        icon: triggered ? 'shield-alert' : amiss.size ? 'shield' : 'shield-check',
        status,
        active: triggered || amiss.size > 0,
        entities: first(secure, (s) => amiss.has(s.entity_id)),
      });
    }

    const players = of('media_player');
    if (players.length) {
      const playing = players.filter((s) => s.state === 'playing');
      out.push({
        id: 'media',
        label: t('Speakers'),
        icon: 'speaker',
        status: playing.length ? tn('{n} playing', '{n} playing', playing.length) : t('Nothing playing'),
        active: playing.length > 0,
        entities: first(players, (s) => s.state === 'playing'),
      });
    }
    return out;
  }

  private _areas() {
    const chosen = this.config?.areas;
    const areas = Object.values(this.hass?.areas ?? {});
    if (chosen?.length) return chosen.map((id) => areas.find((a) => a.area_id === id || a.name === id)).filter((a) => !!a);
    return areas.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * The scenes to offer, each as given (an id, or one with a picture and a
   * tracker) with its id and its place in the list. While editing, ones Home
   * Assistant doesn't have show too, to be taken off.
   */
  private _scenes(): Array<{ id: string; ref: EntityRef; index: number }> {
    return homeScenes(this.hass, this.config)
      .map((ref, index) => ({ ref, index, id: typeof ref === 'string' ? ref : ref?.entity }))
      .filter((s): s is { ref: EntityRef; id: string; index: number } => !!s.id && (this.editing || !!this.hass?.states[s.id]));
  }

  private _fire(name: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  protected render() {
    if (!this.config) return nothing;
    const summaries = this._summaries();
    const open = summaries.find((s) => s.id === this._open);
    const areas = this._areas();
    const scenes = this._scenes();
    return html`
      ${titleBar(this)}
      ${summaries.length
        ? html`<div class="summaries" role="group" aria-label=${t('Summary')}>
            ${summaries.map(
              (s) => html`<button
                class="summary glass ${s.active ? 'active' : ''} ${open?.id === s.id ? 'open' : ''}"
                aria-expanded=${open?.id === s.id}
                @click=${() => (this._open = open?.id === s.id ? undefined : s.id)}
              >
                <span class="summary-icon">${icon(s.icon, 26)}</span>
                <span class="summary-text">
                  <span class="summary-name">${s.label}</span>
                  <span class="summary-status">${s.status}</span>
                </span>
              </button>`,
            )}
          </div>`
        : nothing}
      ${open
        ? html`<h3>${open.label}</h3>
            <div class="grid ${this._theme.storybook ? 'drawn' : ''}">
              ${open.entities.map(
                (s) => html`<luxframe-tile .hass=${this.hass} .entity=${s.entity_id}></luxframe-tile>`,
              )}
            </div>`
        : nothing}
      ${areas.length
        ? html`<h3>${t('Rooms')}</h3>
            <div class="grid rooms ${this._theme.storybook ? 'drawn' : ''}">
              ${areas.map(
                (a) => html`<luxframe-room-tile .hass=${this.hass} .config=${{ type: 'room', area: a!.area_id }}></luxframe-room-tile>`,
              )}
            </div>`
        : nothing}
      ${scenes.length || this.editing
        ? html`<h3>${t('Scenes')}</h3>
            <div class="row ${this.editing ? 'editing' : ''}">
              ${scenes.map(({ id, ref, index }) => {
                const own = typeof ref === 'object' ? ref : undefined;
                // A scene that stays on lights while what tracks it is on.
                const on = trackedOn(this.hass, own);
                // Its picture, as a tile's: the one whose conditions are met, the one for off.
                const picked = own ? pickPicture(own, this.hass?.states[id]?.state, on ?? true, this.hass) : undefined;
                const thumb = picked?.src ? pictureUrl(this.hass, picked.src, this) : undefined;
                const name = resolve(this.hass, ref).name;
                return html`<button class="chip glass ${on ? 'on' : ''} ${thumb ? 'with-thumb' : ''}"
                  style="--i: ${index}"
                  aria-label=${this.editing ? t('Edit {name}', { name }) : nothing}
                  aria-pressed=${on === undefined || this.editing ? nothing : on}
                  ${gestures(this.editing ? undefined : own, this.hass, {
                    entity: id,
                    toggle: () => this.hass && runScene(this.hass, id, own),
                  })}
                  @click=${() =>
                    this.editing
                      ? this._fire('luxframe-item-edit', { list: 'scenes', index })
                      : this.hass && runScene(this.hass, id, own)}>
                  ${thumb ? html`<img class="thumb" src=${thumb} alt="" draggable="false" />` : nothing}
                  ${name}
                </button>`;
              })}
              ${this.editing
                ? html`<button class="chip glass add-scene" @click=${() => this._fire('luxframe-item-add', { list: 'scenes' })}>
                    + ${t('Scene')}
                  </button>`
                : nothing}
            </div>`
        : nothing}
      ${!summaries.length && !areas.length
        ? html`<p class="muted">${t('Nothing to show yet. Add devices and areas in Home Assistant and they appear here.')}</p>`
        : nothing}
    `;
  }

  static styles = [
    pageStyles,
    controls,
    sectionLabel,
    css`
      :host {
        padding-bottom: max(var(--lf-pad), var(--lf-nav-room, 48px));
      }

      h3 {
        margin: 26px 0 12px;
      }

      .summaries {
        display: flex;
        flex-wrap: wrap;
        gap: var(--lf-gap);
      }

      /* A group summed up: its icon, its name, and how things stand. */
      .summary {
        flex: 1 1 200px;
        max-width: 320px;
        display: flex;
        align-items: center;
        gap: 14px;
        min-height: 72px;
        padding: 12px 18px;
        border-radius: var(--lf-radius);
        text-align: left;
        transition:
          transform var(--lf-fast),
          background-color var(--lf-move),
          color var(--lf-move);
      }

      .summary:active {
        transform: scale(0.98);
      }

      .summary.active .summary-icon {
        color: var(--lf-accent);
      }

      .summary.open {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      .summary-icon {
        flex: none;
        display: grid;
        place-items: center;
        color: var(--lf-muted);
      }

      .summary.open .summary-icon {
        color: inherit;
      }

      .summary-text {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .summary-name {
        font-size: 17px;
        font-weight: 600;
      }

      .summary-status {
        font-size: 15px;
        color: var(--lf-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .summary.open .summary-status {
        color: var(--lf-muted-active);
      }

      .grid:not(.drawn) {
        grid-auto-rows: 132px;
      }

      .grid.rooms {
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      }

      /* Storybook's have a drawing to make room for. */
      .grid.rooms.drawn {
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        grid-auto-rows: 210px;
      }

      .row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .row .chip {
        display: inline-flex;
        align-items: center;
        gap: 10px;
      }

      /* A scene that stays on, while it's on. */
      .row .chip.on {
        color: var(--lf-text-active);
        background: var(--lf-surface-active);
      }

      /* Its picture, round at the chip's start. */
      /* While editing, a tap opens a scene's settings. */
      .row.editing .chip:not(.add-scene) {
        animation: wiggle 260ms ease-in-out infinite alternate;
        animation-delay: calc(var(--i, 0) * -97ms);
      }

      .add-scene {
        border: 2px dashed var(--lf-faint);
        background: transparent;
      }

      @keyframes wiggle {
        from {
          transform: rotate(-1deg);
        }
        to {
          transform: rotate(1deg);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .row.editing .chip {
          animation: none;
        }
      }

      .row .chip.with-thumb {
        padding-left: 6px;
      }

      .thumb {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        object-fit: cover;
      }

      p {
        font-size: 17px;
      }
    `,
  ];
}

/**
 * The home page's scenes, as its config gives them, or when it gives none,
 * the first eight scenes by name; `scenes: []` shows none.
 */
export function homeScenes(hass: HomeAssistant | undefined, config: HomePageConfig | undefined): EntityRef[] {
  if (config?.scenes) return config.scenes;
  return pickable(hass)
    .filter((s) => domainOf(s.entity_id) === 'scene')
    .sort((a, b) => resolve(hass, a.entity_id).name.localeCompare(resolve(hass, b.entity_id).name))
    .slice(0, 8)
    .map((s) => s.entity_id);
}

define('luxframe-home-page', LuxFrameHomePage);
