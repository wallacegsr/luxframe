import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { badgeItems } from '../src/badges';
import { checkConfig } from '../src/frame/check';
import { PageFeed } from '../src/frame/feed';
import { LayerGuard } from '../src/frame/layers';
import { editingLocked } from '../src/frame/lock';
import { QuickPull, type PullFrame } from '../src/frame/pull';
import '../src/luxframe-card';
import type { LuxFrameCard } from '../src/luxframe-card';
import { tooSlow } from '../src/perf';
import { gapsOf } from '../src/pages/xbloom-studio/brewlog';
import type { HomeAssistant, LuxFrameConfig } from '../src/types';
import { fakeHost, finger, hassWith } from './helpers';

const grid = { type: 'grid', title: 'Home', tiles: [], badges: ['sensor.a'] };
const configOf = (over: Record<string, unknown> = {}) =>
  ({ type: 'custom:luxframe-card', pages: [grid], ...over }) as unknown as LuxFrameConfig;

beforeEach(() => {
  vi.useFakeTimers();
  // Not in every WebView either; the feed has a timer for those.
  vi.stubGlobal('requestIdleCallback', undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('badges', () => {
  test("the same list until they change, so pages aren't redrawn for a copy", () => {
    const config = configOf({ badges: ['sensor.b'] });
    const items = badgeItems(config.pages[0], config);
    expect(items.map((i) => i.scope)).toEqual(['page', 'frame']);
    expect(badgeItems(config.pages[0], { ...config, accent: 'red' })).toBe(items);
    expect(badgeItems(config.pages[0], { ...config, badges: [] })).toHaveLength(1);
    expect(badgeItems({ ...config.pages[0] }, config)).not.toBe(items);
  });
});

describe('page feed', () => {
  const hassNo = (n: number) => ({ n }) as unknown as HomeAssistant;
  /** Draws three pages, the first showing; returns what each was given. */
  const draw = (feed: PageFeed, hass: HomeAssistant, showing = 0) => {
    feed.begin();
    const given = [0, 1, 2].map((i) => feed.give(i, hass, Math.abs(i - showing))?.hass as unknown as { n: number } | undefined);
    feed.hostUpdated();
    return given.map((h) => h?.n);
  };

  test('draws the page showing first, then the nearest, one at a time', () => {
    const host = fakeHost();
    const feed = new PageFeed(host);
    feed.hostConnected();
    expect(draw(feed, hassNo(1))).toEqual([1, undefined, undefined]);
    vi.advanceTimersByTime(100);
    expect(host.requestUpdate).toHaveBeenCalledTimes(1);
    expect(draw(feed, hassNo(1))).toEqual([1, 1, undefined]);
    vi.advanceTimersByTime(100);
    expect(draw(feed, hassNo(1))).toEqual([1, 1, 1]);
    vi.advanceTimersByTime(1000);
    expect(host.requestUpdate).toHaveBeenCalledTimes(2);
    feed.hostDisconnected();
  });

  test('keeps pages off screen as they were, until they catch up or show', () => {
    const feed = new PageFeed(fakeHost());
    feed.hostConnected();
    for (let i = 0; i < 3; i++) {
      draw(feed, hassNo(1));
      vi.advanceTimersByTime(100);
    }
    expect(draw(feed, hassNo(2))).toEqual([2, 1, 1]);
    expect(draw(feed, hassNo(3), 2)).toEqual([2, 1, 3]);
    vi.advanceTimersByTime(30_100);
    expect(draw(feed, hassNo(4), 2)).toEqual([2, 4, 4]);
    vi.advanceTimersByTime(100);
    expect(draw(feed, hassNo(5), 2)).toEqual([5, 4, 5]);
    feed.hostDisconnected();
  });
});

describe('pulling the quick panel down', () => {
  function pulling(over: Partial<PullFrame> = {}) {
    const frame = {
      canPull: vi.fn(() => true),
      track: () => null,
      panelHeight: () => 300,
      show: vi.fn(),
      hide: vi.fn(),
      ask: vi.fn(),
      pulledPage: vi.fn(),
      ...over,
    };
    const pull = new QuickPull(frame);
    const strip = document.createElement('div');
    strip.setPointerCapture = () => {};
    strip.addEventListener('pointerdown', pull.edgeDown);
    strip.addEventListener('pointermove', pull.edgeMove);
    strip.addEventListener('pointerup', pull.edgeUp);
    return { frame, strip };
  }

  test('follows the finger, and opens when it lets go far enough down', () => {
    const { frame, strip } = pulling();
    finger(strip, 'down', 0, 0);
    finger(strip, 'move', 0, 10);
    finger(strip, 'move', 0, 100);
    expect(frame.show).toHaveBeenLastCalledWith(200);
    finger(strip, 'up', 0, 100);
    expect(frame.show).toHaveBeenLastCalledWith(0);
    expect(frame.hide).not.toHaveBeenCalled();
  });

  test('a tap on the edge opens it; a hold asks Assist instead', () => {
    const { frame, strip } = pulling();
    finger(strip, 'down');
    finger(strip, 'up');
    expect(frame.show).toHaveBeenCalledExactlyOnceWith(0);
    finger(strip, 'down');
    vi.advanceTimersByTime(1000);
    finger(strip, 'up');
    expect(frame.ask).toHaveBeenCalledOnce();
    expect(frame.show).toHaveBeenCalledOnce();
  });

  test("nothing happens where it can't be pulled", () => {
    const { frame, strip } = pulling({ canPull: () => false });
    finger(strip, 'down');
    finger(strip, 'move', 0, 200);
    finger(strip, 'up', 0, 200);
    expect(frame.show).not.toHaveBeenCalled();
  });
});

test("the click that ends a tap doesn't reach what the tap opened", () => {
  const host = document.createElement('div');
  host.innerHTML = '<div class="frame"><div class="pages"><b></b></div><div class="popover"></div></div>';
  document.body.append(host);
  new LayerGuard(host, () => host.querySelector('.frame'));
  const popover = host.querySelector('.popover') as HTMLElement;
  const closed = vi.fn();
  popover.addEventListener('click', closed);
  const click = (el: Element, detail = 1) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail }));

  finger(host.querySelector('b')!, 'down');
  finger(host.querySelector('b')!, 'up');
  click(popover);
  expect(closed).not.toHaveBeenCalled();
  // A tap of its own closes it, and so does the keyboard.
  finger(popover, 'down');
  click(popover);
  expect(closed).toHaveBeenCalledTimes(1);
  finger(host.querySelector('b')!, 'down');
  click(popover, 0);
  expect(closed).toHaveBeenCalledTimes(2);
  host.remove();
});

describe('config', () => {
  test('what can be shown passes', () => expect(() => checkConfig(configOf({ theme: 'dark' }))).not.toThrow());
  test.each([
    [{ pages: [] }, /at least one/],
    [{ pages: [{ type: 'attic' }] }, /Page 1 has an unknown type "attic"/],
    [{ theme: 'neon' }, /Unknown theme/],
    [{ corner_radius: -1 }, /corner_radius/],
  ])('%j says what is wrong', (over, message) => expect(() => checkConfig(configOf(over))).toThrow(message));

  test('a locked dashboard opens for whoever asks in its address', () => {
    expect(editingLocked(configOf(), false)).toBe(false);
    expect(editingLocked(configOf({ lock_editing: true }), false)).toBe(true);
    expect(editingLocked(configOf({ lock_editing: true }), true)).toBe(false);
  });
});

describe('the page behind Nothing’s cards', () => {
  afterEach(() => document.body.replaceChildren());

  async function frame(over: Record<string, unknown> = {}) {
    const card = document.createElement('luxframe-card') as LuxFrameCard;
    card.setConfig(configOf({ card_theme: 'nothing', theme: 'light', ...over }));
    card.hass = hassWith().hass;
    document.body.append(card);
    await card.updateComplete;
    const has = (what: string) => [...card.renderRoot.querySelectorAll(what)].map((el) => el.classList.contains('paper'));
    return { card, backdrop: getComputedStyle(card).getPropertyValue('--lf-backdrop'), frame: has('.frame')[0], pages: has('.page') };
  }

  test('is white in the light and black in the dark, with no gradient', async () => {
    const light = await frame();
    expect(light.backdrop).toContain('#fff');
    expect([light.frame, light.pages]).toEqual([true, [true]]);
    const dark = await frame({ theme: 'dark' });
    expect(dark.backdrop).toContain('#000');
    expect([dark.frame, dark.pages]).toEqual([false, [false]]);
    for (const { backdrop } of [light, dark]) expect(backdrop).not.toContain('gradient');
  });

  test('is as it was in the other themes', async () => {
    for (const card_theme of ['luxframe', 'storybook']) {
      const { card, backdrop, frame: paper } = await frame({ card_theme });
      expect(card.hasAttribute('nothing-theme'), card_theme).toBe(false);
      expect(backdrop, card_theme).toContain('gradient');
      expect(paper, card_theme).toBe(false);
    }
  });

  test('has white type again over a wallpaper, and on pages that are a picture', async () => {
    expect((await frame({ background: '/local/wall.jpg' })).pages).toEqual([false]);
    const { frame: first, pages } = await frame({ pages: [grid, { ...grid, background: '#123' }, { type: 'night' }] });
    expect([first, pages]).toEqual([true, [true, false, false]]);
  });
});

test('slow frames are told by the middle one, not one long pause', () => {
  const every = (ms: number, n = 20) => Array.from({ length: n }, (_, i) => i * ms);
  expect(tooSlow(every(16))).toBe(false);
  expect(tooSlow([...every(16), 5000])).toBe(false);
  expect(tooSlow(every(50))).toBe(true);
});

test('a dropped connection is told from a wait between pours', () => {
  const samples = [
    { t: 0, w: 0 },
    { t: 1000, w: 40 },
    { t: 9000, w: 42 }, // a wait: water comes back slowly
    { t: 20_000, w: 90 }, // a leap: nothing was heard for eleven seconds
  ];
  expect(gapsOf(samples)).toEqual([{ from: 9000, to: 20_000 }]);
});
