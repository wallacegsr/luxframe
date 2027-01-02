import { css, html, nothing } from 'lit';
import { act } from '../act';
import { CardThemeWatch } from '../card-theme';
import { doorPicture, doorPictureStyles } from '../door-picture';
import { define } from '../define';
import { openDetail } from '../entity';
import { t } from '../i18n';
import { icon } from '../icons';
import { lockNow, type LockNow } from '../locks';
import { DotCard, dotStyles } from '../nothing/card';
import { dotDoor, dotDoorStyles } from '../nothing/doors';
import { Story, storyStyles, wallOf, work } from '../story/card';
import { drawn, ownWall, thingNow, type ThingKind } from '../story/things';
import { controls, glass, tileBase } from '../theme';
import { onMinute } from '../time';
import type { LockTileConfig } from '../types';
import { SizedTile } from './sized';
import { shownName } from './title';

/** How long Unlock waits for its second tap, and a lock has to say it's done. */
const ARMED_MS = 3000;
const SLOW_MS = 20_000;

/** What's out of doors, and so under the sky there is. */
const OUTSIDE = new Set<ThingKind>(['gate', 'car', 'shed']);

type Way = 'lock' | 'unlock';

/** That it's open, in words. */
const ajar = ({ kind }: LockNow): string => (kind === 'gate' ? t('Open|state') : t('The door is open'));

/**
 * A door's lock: whether it's locked and since when, over a picture of the
 * door, with a button for each way. The one that has nothing to do is dimmed,
 * and Unlock asks for a second tap. The picture opens when the door does.
 */
export class LuxFrameLockTile extends SizedTile {
  static properties = { ...SizedTile.properties, _armed: { state: true }, _asked: { state: true } };

  declare config?: LockTileConfig;
  /** Unlock has been tapped once. */
  declare _armed: boolean;
  /** What the lock was asked to do and hasn't said it has, and how it was then. */
  declare _asked?: { way: Way; from: string };

  private _theme = new CardThemeWatch(this);
  private _story = new Story(this, true);
  private _dots = new DotCard(this);
  private _timer?: number;
  private _slow?: number;
  private _offMinute?: () => void;

  constructor() {
    super();
    this._armed = false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // For how long ago it was.
    this._offMinute = onMinute(() => this.requestUpdate());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._offMinute?.();
    window.clearTimeout(this._timer);
    window.clearTimeout(this._slow);
    this._armed = false;
    this._asked = undefined;
  }

  private async _do(way: Way, now: LockNow): Promise<void> {
    window.clearTimeout(this._timer);
    if (way === 'unlock' && !this._armed) {
      this._armed = true;
      this._timer = window.setTimeout(() => (this._armed = false), ARMED_MS);
      return;
    }
    this._armed = false;
    const asked = { way, from: now.s.state };
    this._asked = asked;
    window.clearTimeout(this._slow);
    const forget = () => this._asked === asked && (this._asked = undefined);
    this._slow = window.setTimeout(forget, SLOW_MS);
    if (!(await act(this.hass, 'lock', way, { entity_id: now.s.entity_id }))) forget();
  }

  /** What it's on its way to, as it says or as it was just asked; never that it's there before it is. */
  private _going({ s, busy }: LockNow): Way | undefined {
    if (busy) return s.state === 'locking' ? 'lock' : 'unlock';
    return this._asked?.from === s.state ? this._asked.way : undefined;
  }

  /** What's the same about its buttons in every theme. */
  private _button(way: Way, now: LockNow) {
    const going = this._going(now);
    const asks = way === 'unlock' && this._armed;
    const words = asks ? t('Tap again') : way === 'lock' ? t('Lock') : t('Unlock');
    return {
      going: going === way,
      asks,
      words: going === way ? (way === 'lock' ? t('Locking…') : t('Unlocking…')) : words,
      label: asks ? t('Tap again to unlock') : way === 'lock' ? t('Lock {name}', { name: now.name }) : t('Unlock {name}', { name: now.name }),
      disabled: now.gone || !!going || (way === 'lock' ? now.locked : now.unlocked),
      press: (e: Event) => {
        e.stopPropagation();
        void this._do(way, now);
      },
    };
  }

  /** Both as words, side by side. */
  private _both(now: LockNow, cls: string, pictured = false) {
    return (['lock', 'unlock'] as const).map((way) => {
      const { words, label, disabled, going, asks, press } = this._button(way, now);
      return html`<button class="${cls} ${way} ${asks ? 'asks' : ''} ${going ? 'going' : ''}" aria-label=${label} ?disabled=${disabled} @click=${press}>${pictured ? icon(way) : words}</button>`;
    });
  }

  private _title = ({ name }: LockNow): string => shownName(this.config, name);

  private _open = (now: LockNow) => (): void => void openDetail(this, now.s.entity_id);

  // ---- LuxFrame's glass, and Home Assistant's theme -------------------------------------------------

  private _renderGlass(now: LockNow, notes: string[]) {
    const [w, h] = this._story.box ?? [285, 202];
    const pad = h < 150 || w < 200 ? 12 : 14;
    const stacked = h >= 250;
    const beside = !stacked && w >= 430;
    const narrow = !stacked && w < 220;
    const size = Math.round(stacked ? Math.min(150, h - 250 + (notes.length ? 44 : 72), w * 0.4) : beside ? Math.min(h - pad * 2 - 20, 116) : 54);
    const { locked, unlocked, open, alarm, state, ago, name, gone } = now;
    const color = alarm ? 'var(--lf-danger)' : gone ? 'var(--lf-faint)' : locked ? 'var(--lf-success)' : unlocked ? 'var(--off)' : 'var(--lf-text)';
    const go = this._open(now);
    return html`<div class="tile glass guard ${this._theme.theme === 'ha' ? 'ha' : ''} ${stacked ? 'stacked' : beside ? 'beside' : ''} ${alarm ? 'alarm' : ''}" style="--pad: ${pad}px; --door-color: ${color}"
      role="button" tabindex="0" aria-label=${[name, state, ago, ...notes].filter(Boolean).join(', ')}
      @click=${go}
      @keydown=${(e: KeyboardEvent) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        go();
      }}>
      <div class="shown">
        ${narrow || size < 40 ? nothing : doorPicture(now.kind, { locked, open: !!open, size })}
        <div class="words">
          <div class="name">${this._title(now)}</div>
          ${narrow && alarm ? nothing : html`<div class="state">${narrow ? state : [state, ago].filter(Boolean).join(' · ')}</div>`}
          ${notes.slice(0, stacked || beside ? 2 : 1).map((note, i) => html`<div class="remark ${alarm && !i ? 'bad' : ''}">${note}</div>`)}
        </div>
      </div>
      <div class="both">${this._both(now, 'way', w < 220)}</div>
    </div>`;
  }

  // ---- Storybook ------------------------------------------------------------------------------------

  private _renderStory(now: LockNow, notes: string[]) {
    const [w, h] = this._story.box ?? [285, 202];
    const { s, name, drawing, locked, open, alarm, state, ago } = now;
    const night = this.hass?.states['sun.sun']?.state === 'below_horizon';
    const wall = OUTSIDE.has(drawing) ? (night ? 'dark' : 'day') : (wallOf(this.hass, s.entity_id) ?? ownWall(s.entity_id, drawing));
    const level = open ? 1 : 0;
    const view = { ...drawn(drawing, { ...thingNow(s, !locked, null), active: !locked, level, blinds: level, bolted: true }), wall, name: this._title(now), lit: !locked } as const;
    const small = h < 250;
    const words = alarm && w < 430 ? { state, place: open ? ajar(now) : ago } : { state: alarm ?? state, place: alarm ? ago : (notes[0] ?? ago) };
    const mark = (way: Way) => {
      const { label, disabled, going, asks, press } = this._button(way, now);
      return work(icon(way), label, press, { disabled, cls: `${way} ${asks ? 'asks' : ''} ${going ? 'going' : ''}` });
    };
    return this._story.tile(
      small
        ? { ...view, ...(w < 220 ? { state: undefined } : words), ...(this._armed && w >= 220 ? { state: t('Tap again'), place: undefined } : {}), works: html`${mark('lock')}${mark('unlock')}` }
        : { ...view, state: alarm ?? (w < 220 ? state : [state, ago].filter(Boolean).join(' · ')), place: alarm ? [ago, ...notes.slice(1)].filter(Boolean).join(' · ') || undefined : notes.join(' · ') || (w < 220 ? ago : undefined), under: html`<div class="both">${this._both(now, 'way', w < 220)}</div>` },
      [name, state, ago, ...notes].filter(Boolean).join(', '),
      this._open(now),
      `guard ${alarm ? 'alarm' : ''}`,
    );
  }

  // ---- Nothing ----------------------------------------------------------------------------------------

  private _renderDots(now: LockNow, notes: string[]) {
    const { w, h, pad, dense, low, key, small } = this._dots.size;
    const { name, kind, locked, open, alarm, state, ago } = now;
    const [across, down] = [w - pad * 2, h - pad * 2];
    const door = (size: number) => dotDoor(kind, { unlocked: !locked, open: !!open, size, dense });
    const said = [name, state, ago, ...notes].filter(Boolean).join(', ');
    const when = [state, ago].filter(Boolean).join(' · ');
    const keys = (['lock', 'unlock'] as const).map((way) => {
      const { label, disabled, going, asks, press } = this._button(way, now);
      return this._dots.key(way, label, press, { disabled, cls: `${asks ? 'asks' : ''} ${going ? 'going' : ''}` });
    });
    const cls = `guard ${alarm ? 'red' : ''}`;
    if (h < 250) {
      const art = Math.min(down - Math.max(key, 52 + small) - 10, 116);
      const roomy = across - 2 * (key + 8) >= 110;
      return this._dots.tile(
        this._dots.front({
          badge: low ? undefined : this._dots.badge(icon(locked ? 'lock' : 'unlock'), !locked),
          corner: low || art < 50 ? undefined : door(art),
          topHigh: low || art < 50 ? undefined : art,
          split: !roomy && !low,
          name: roomy || !low ? this._title(now) : undefined,
          state: this._armed ? t('Tap again') : (notes[0] ?? (w >= 430 ? when : state)),
          place: w >= 430 && notes.length ? when : undefined,
          works: html`${keys}`,
          keys: 2,
        }),
        said,
        this._open(now),
        cls,
      );
    }
    const foot = 52;
    const beside = w >= 400;
    const room = down - foot - 14;
    const title = this._dots.name(this._title(now), beside ? across * 0.5 : across, 2);
    const words = html`<div class="nt-words">${title.words}<div class="nt-says">${when}</div>${notes.map((note) => html`<div class="nt-says">${note}</div>`)}</div>`;
    const size = beside ? Math.min(room, across * 0.42) : Math.min(across, room - title.high - (1 + notes.length) * (small * 1.3 + 2) - 20);
    return this._dots.tile(
      html`<div class="nt-main">
        <div class="nt-door ${beside ? 'beside' : ''}">${beside ? words : nothing}${size > 50 ? door(size) : nothing}${beside ? nothing : words}</div>
        <div class="both">${this._both(now, 'work way', w < 220)}</div>
      </div>`,
      said,
      this._open(now),
      cls,
    );
  }

  protected render() {
    const { config } = this;
    if (!config) return nothing;
    const now = lockNow(this.hass, config);
    if (!now) {
      const none = t('No lock');
      if (this._dots.on) return this._dots.message(none);
      return this._story.on ? this._story.message(none) : html`<div class="tile glass missing muted">${none}</div>`;
    }
    const notes = [now.alarm, now.open && !now.locked ? ajar(now) : undefined, now.low].filter((note): note is string => !!note);
    if (this._dots.on) return this._renderDots(now, notes);
    return this._story.on ? this._renderStory(now, notes) : this._renderGlass(now, notes);
  }

  static styles = [
    tileBase,
    glass,
    controls,
    storyStyles,
    dotStyles,
    dotDoorStyles,
    doorPictureStyles,
    css`
      .missing {
        display: grid;
        place-items: center;
        padding: 14px;
        text-align: center;
      }

      .both {
        flex: none;
        display: flex;
        gap: 8px;
        min-width: 0;
      }

      .way {
        flex: 1 1 0;
        min-width: 0;
        height: 46px;
        padding: 0 4px;
        overflow: hidden;
        font-family: var(--lf-font);
        font-size: 17px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
        transition:
          transform var(--lf-fast),
          background-color var(--lf-move),
          color var(--lf-move);
      }

      /* It's longer than either in some languages. */
      .way.asks {
        font-size: 16px;
      }

      .way:active:not(:disabled) {
        transform: scale(0.97);
      }

      .going {
        animation: going 1.2s ease-in-out infinite alternate;
        animation-play-state: var(--lf-play, running);
      }

      @keyframes going {
        from {
          opacity: 1;
        }
        to {
          opacity: 0.45;
        }
      }

      /* ---- LuxFrame's glass ---- */

      .guard.glass {
        --off: var(--lf-accent);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        padding: var(--pad);
        cursor: pointer;
        outline: none;
        -webkit-user-select: none;
        user-select: none;
      }

      .guard.ha {
        --off: var(--state-lock-unlocked-color, #e8710a);
      }

      .guard.glass:focus-visible {
        box-shadow: 0 0 0 3px var(--lf-accent);
      }

      .guard.glass.alarm {
        background: color-mix(in srgb, var(--lf-danger) 26%, var(--lf-surface));
      }

      .shown {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .words {
        min-width: 0;
      }

      .name,
      .state,
      .remark {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .name {
        font-size: 18px;
        font-weight: 600;
        line-height: 1.3;
      }

      .state,
      .remark {
        font-size: 15px;
        line-height: 1.4;
        color: var(--lf-muted);
      }

      .remark.bad {
        color: var(--lf-text);
        font-weight: 600;
      }

      .glass .way {
        border-radius: var(--lf-radius-s);
        background: var(--lf-control);
      }

      .glass .way.asks {
        color: #fff;
        background: var(--lf-danger);
      }

      .stacked .shown {
        flex-direction: column;
        justify-content: center;
        gap: 16px;
        text-align: center;
      }

      .stacked .words {
        max-width: 100%;
      }

      .stacked .name {
        font-size: 21px;
      }

      .stacked .state,
      .stacked .remark {
        font-size: 16px;
      }

      .stacked .way {
        height: 54px;
      }

      .guard.beside {
        flex-direction: row;
        align-items: center;
        padding: var(--pad) 18px;
      }

      .beside .shown {
        gap: 22px;
      }

      .beside .name {
        font-size: 21px;
      }

      .beside .both {
        flex: 0 1 38%;
        flex-direction: column;
      }

      .beside .way {
        flex: none;
        height: 54px;
      }

      /* ---- Storybook ---- */

      .story .both {
        flex: 1;
      }

      .story .way {
        height: 44px;
        border-radius: 14px;
        color: #fff3dc;
        background: #8a5a22;
      }

      .story :is(.way, .work).asks {
        color: #fff;
        background: #c8402a;
      }

      .story.alarm {
        --floor: #b8452a !important;
      }

      .story.alarm .way:not(.asks) {
        color: #7e2413;
        background: #fff0dd;
      }

      .story.alarm .story-floor {
        color: #fff4e4;
      }

      /* ---- Nothing ---- */

      .nt .work.asks {
        color: #fff;
        background: var(--red);
      }

      .nt .both {
        gap: 10px;
      }

      .nt .work.way {
        flex: 1 1 0;
        width: auto;
        height: 52px;
        border-radius: 999px;
        font-size: 17px;
      }

      .nt .work:disabled {
        opacity: 0.45;
      }

      .nt.red .work.asks {
        color: var(--red);
        background: #fff;
      }

      .nt-door {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 16px;
      }

      .nt-door.beside {
        flex-direction: row;
        align-items: flex-end;
      }

      .nt-door.beside .dot-door {
        align-self: flex-start;
      }

      @media (prefers-reduced-motion: reduce) {
        .going {
          animation: none;
        }
      }
    `,
  ];
}

define('luxframe-lock-tile', LuxFrameLockTile);
