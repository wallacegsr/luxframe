import { css, html, nothing, svg } from 'lit';
import { act } from '../act';
import { fetchTodo, type TodoItem } from '../data';
import { define } from '../define';
import { openDetail } from '../entity';
import { t, tn } from '../i18n';
import { icon } from '../icons';
import { DotCard, dotStyles } from '../nothing/card';
import { arc } from '../nothing/gauges';
import { Story, storyStyles } from '../story/card';
import { bare, clipboard } from '../story/objects';
import { daylight } from '../story/outdoors';
import { controls, glass, tileBase } from '../theme';
import { formatClock } from '../time';
import type { SunTileConfig, TileSize, TodoTileConfig } from '../types';
import { SizedTile } from './sized';
import { shownName } from './title';

const shared = [
  controls,
  storyStyles,
  dotStyles,
  css`
    .tile {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 6px;
      padding: 14px 16px;
      outline: none;
    }

    .tile:focus-visible {
      box-shadow: 0 0 0 3px var(--lf-accent);
    }

    .message {
      align-items: center;
      text-align: center;
    }

    button {
      background: none;
      padding: 0;
    }

    button:focus-visible {
      border-radius: 8px;
    }
  `,
];

// ---- Sunrise and sunset ---------------------------------------------------------

/**
 * When the sun next rises or sets, the nearer one large. On bigger tiles an
 * arc shows where the sun is in today's sky.
 */
export class LuxFrameSunTile extends SizedTile {
  declare config?: SunTileConfig;

  private _story = new Story(this);
  private _dots = new DotCard(this);

  protected render() {
    const s = this.hass?.states[this.config?.entity ?? 'sun.sun'];
    if (!s?.attributes.next_rising || !s.attributes.next_setting) {
      if (this._story.on) return this._story.message(t('No sun entity'));
      if (this._dots.on) return this._dots.message(t('No sun entity'));
      return html`<div class="tile glass message muted">${t('No sun entity')}</div>`;
    }
    const rising = new Date(s.attributes.next_rising);
    const setting = new Date(s.attributes.next_setting);
    const up = s.state === 'above_horizon';
    const [first, second] = up
      ? [{ label: t('Sunset'), at: setting, icon: 'sunset' as const }, { label: t('Sunrise'), at: rising, icon: 'sunrise' as const }]
      : [{ label: t('Sunrise'), at: rising, icon: 'sunrise' as const }, { label: t('Sunset'), at: setting, icon: 'sunset' as const }];

    // Today's rise was about a day before the next one.
    const now = Date.now();
    const rose = rising.getTime() - 86_400_000;
    const progress = up ? Math.min(1, Math.max(0, (now - rose) / (setting.getTime() - rose))) : undefined;
    const roomy = this.size === 'm' || this.size === 'l';
    const label = up
      ? t('Sunset at {set}, sunrise at {rise}', { set: formatClock(this.hass, setting), rise: formatClock(this.hass, rising) })
      : t('Sunrise at {rise}, sunset at {set}', { set: formatClock(this.hass, setting), rise: formatClock(this.hass, rising) });

    if (this._story.on) {
      return this._story.tile(
        { ...daylight(progress), name: first.label, big: formatClock(this.hass, first.at), state: `${second.label} ${formatClock(this.hass, second.at)}` },
        label,
        () => openDetail(this, s.entity_id),
      );
    }

    if (this._dots.on) {
      // "6:42 PM" has its PM small, and the time the larger for it.
      const [, time, half] = /^(\S+)\s(\D+)$/.exec(formatClock(this.hass, first.at)) ?? [undefined, formatClock(this.hass, first.at), ''];
      return this._dots.tile(
        this._dots.front({
          big: time,
          unit: half,
          marks: ':',
          gauge: this._dots.size.low ? undefined : (w, h) => arc(progress, w, Math.min(h, w * 0.55)),
          name: first.label,
          state: `${second.label} ${formatClock(this.hass, second.at)}`,
        }),
        label,
        () => openDetail(this, s.entity_id),
        'deep',
      );
    }

    return html`
      <div class="tile glass" role="button" tabindex="0" aria-label=${label}
        @click=${() => openDetail(this, s.entity_id)}>
        ${roomy ? this._arc(progress) : nothing}
        <div class="next">
          ${icon(first.icon, roomy ? 34 : 26)}
          <span class="time">${formatClock(this.hass, first.at)}</span>
        </div>
        <div class="muted">${first.label} · ${second.label} ${formatClock(this.hass, second.at)}</div>
      </div>
    `;
  }

  private _arc(progress: number | undefined) {
    const angle = Math.PI * (1 - (progress ?? 0));
    const x = 50 + 40 * Math.cos(angle);
    const y = 46 - 40 * Math.sin(angle);
    return html`<svg class="arc" viewBox="0 0 100 50" aria-hidden="true">
      <path d="M10 46 A40 40 0 0 1 90 46" />
      <line x1="2" y1="46" x2="98" y2="46" />
      ${progress !== undefined ? svg`<circle cx=${x} cy=${y} r="5" />` : nothing}
    </svg>`;
  }

  static styles = [
    tileBase,
    glass,
    shared,
    css`
      .tile {
        align-items: center;
        text-align: center;
        cursor: pointer;
      }

      .next {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--lf-text);
      }

      .time {
        font-size: 32px;
        font-weight: 300;
        font-variant-numeric: tabular-nums;
      }

      :host([size='m']) .time,
      :host([size='l']) .time {
        font-size: 48px;
      }

      .muted {
        font-size: 15px;
      }

      .arc {
        width: min(80%, 220px);
        overflow: visible;
      }

      .arc path {
        fill: none;
        stroke: var(--lf-faint);
        stroke-width: 1.5;
        stroke-dasharray: 3 3;
      }

      .arc line {
        stroke: var(--lf-faint);
        stroke-width: 1;
      }

      .arc circle {
        fill: var(--lf-accent);
      }
    `,
  ];
}

// ---- To-do lists ---------------------------------------------------------------------

const TODO_SHOWN: Record<TileSize, number> = { s: 0, w: 2, m: 5, l: 6 };

/**
 * A to-do list's open items, ticked off with a tap on the circle. A small
 * tile shows how many are left.
 */
export class LuxFrameTodoTile extends SizedTile {
  static properties = { ...SizedTile.properties, _items: { state: true } };

  declare config?: TodoTileConfig;
  declare _items?: TodoItem[];

  private _seen = '';
  private _story = new Story(this);
  private _dots = new DotCard(this);

  protected willUpdate(): void {
    // The entity's state is the open count; it changes whenever the list does.
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    const key = s ? `${s.entity_id}|${s.state}|${s.last_changed ?? ''}` : '';
    if (key && key !== this._seen) {
      this._seen = key;
      this._load();
    }
  }

  private _load(): void {
    fetchTodo(this.hass, this.config!.entity)
      .then((items) => (this._items = items))
      .catch(() => (this._items = []));
  }

  private _complete(item: TodoItem, e: Event): void {
    e.stopPropagation();
    this._items = this._items?.filter((i) => i.uid !== item.uid);
    void act(this.hass, 'todo', 'update_item', {
      entity_id: this.config!.entity,
      item: item.uid,
      status: 'completed',
    }).then((done) => {
      // Still to do: ask for the list again, so the item comes back where it was.
      if (!done) this._load();
    });
  }

  protected render() {
    const s = this.config ? this.hass?.states[this.config.entity] : undefined;
    if (!s && this._dots.on) return this._dots.message(t('No to-do list'));
    if (!s) return this._story.on ? this._story.message(t('No to-do list')) : html`<div class="tile glass message muted">${t('No to-do list')}</div>`;
    const open = (this._items ?? []).filter((i) => i.status === 'needs_action');
    const count = this._items ? open.length : Number(s.state) || 0;
    const dots = this._dots.on ? this._dots.size : undefined;
    // In Nothing, as many as there's the height for, and one of those lines for the rest.
    const fits = dots ? Math.floor((dots.h - dots.pad * 2 - 36) / 40) : 0;
    const shown = open.slice(0, dots && this.size !== 's' ? (open.length > fits ? fits - 1 : fits) : (TODO_SHOWN[this.size] ?? 0));
    const name = s.attributes.friendly_name ?? s.entity_id;
    const title = shownName(this.config, name);
    const list = html`<ul>
      ${shown.map(
        (item) => html`<li>
          <button class="check" aria-label=${t('Mark {summary} done', { summary: item.summary })}
            @click=${(e: Event) => this._complete(item, e)}>${icon('circle', 24)}</button>
          <span class="summary">${item.summary}</span>
        </li>`,
      )}
      ${open.length > shown.length ? html`<li class="muted more">${tn('{n} more', '{n} more', open.length - shown.length)}</li>` : nothing}
    </ul>`;

    if (this._story.on) {
      const wide = this.size === 'w';
      const words = !count && this._items ? t('All done') : `${count} ${tn('item left', 'items left', count)}`;
      const page = this.size === 's' || !shown.length ? undefined : html`<div class="paper ${wide ? 'beside' : ''}">${list}</div>`;
      return this._story.tile(
        { wall: 'dining', ...(page && !wide ? bare() : clipboard(count, !!page)), name: title, state: words, page },
        `${name}, ${words}`,
        () => openDetail(this, s.entity_id),
        this.size,
      );
    }

    if (dots) {
      const words = !count && this._items ? t('All done') : tn('item left', 'items left', count);
      const total = this._dots.name(String(count), 80);
      return this._dots.tile(
        this.size === 's' || dots.low || !shown.length
          ? this._dots.front({ badge: this._dots.badge(icon('list')), corner: this._dots.lamp(count > 0), big: count ? String(count) : undefined, name: title, state: words })
          : html`<div class="nt-main"><div class="nt-top"><span>${this._dots.name(title, dots.w - dots.pad * 2 - 90).words}</span>${total.words}</div>${list}</div>`,
        `${name}, ${count} ${words}`,
        () => openDetail(this, s.entity_id),
      );
    }

    return html`
      <div class="tile glass ${this.size === 's' ? 'message' : ''}" role="button" tabindex="0"
        aria-label="${name}, ${count} ${tn('item left', 'items left', count)}"
        @click=${() => openDetail(this, s.entity_id)}>
        <div class="head">
          ${icon('list', 22)}
          <span class="name">${title}</span>
          ${this.size === 's' ? nothing : html`<span class="muted count">${count}</span>`}
        </div>
        ${this.size === 's'
          ? html`<div class="big">${count}</div><div class="muted">${tn('item left', 'items left', count)}</div>`
          : shown.length
            ? list
            : html`<div class="muted">${this._items ? t('All done') : ''}</div>`}
      </div>
    `;
  }

  static styles = [
    tileBase,
    glass,
    shared,
    css`
      .tile {
        justify-content: flex-start;
        cursor: pointer;
      }

      .tile.message {
        justify-content: center;
      }

      .head {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      .name {
        flex: 1;
        min-width: 0;
        font-size: 17px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .message .name {
        flex: none;
      }

      .count {
        margin-left: auto;
      }

      .big {
        font-size: 44px;
        font-weight: 300;
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }

      ul {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 4px 0 0;
        padding: 0;
        list-style: none;
      }

      :host([size='w']) ul {
        flex-direction: row;
        gap: 14px;
      }

      li {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: 44px;
      }

      .check {
        flex: none;
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        margin: -6px -6px -6px -10px;
        color: var(--lf-muted);
      }

      .summary {
        min-width: 0;
        font-size: 17px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Two above one another on a wide tile's paper. */
      :host([size='w']) .paper ul {
        flex-direction: column;
        justify-content: center;
        gap: 0;
        margin: 0;
        height: 100%;
      }

      :host([size='w']) .paper li {
        min-height: 0;
        flex: 0 1 44px;
      }

      .nt ul,
      :host([size='w']) .nt ul {
        flex: 1;
        flex-direction: column;
        gap: 0;
        margin: 0;
      }

      .nt li {
        min-height: 40px;
        border-top: 1px solid var(--faint);
      }

      .nt .check {
        color: var(--red);
      }

      .more {
        padding-left: 32px;
        font-size: 15px;
      }
    `,
  ];
}

define('luxframe-sun-tile', LuxFrameSunTile);
define('luxframe-todo-tile', LuxFrameTodoTile);
