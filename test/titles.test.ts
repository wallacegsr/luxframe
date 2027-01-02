import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import '../src/editor/customize';
import type { LuxFrameCustomize } from '../src/editor/customize';
import { PAGE_KINDS } from '../src/editor/layout';
import { useLanguage } from '../src/i18n';
import { findPage, pageBarText, pageHeading, pageName } from '../src/nav';
import '../src/pages/calendar';
import '../src/pages/grid';
import '../src/pages/home';
import '../src/pages/room';
import '../src/pages/scenery';
import '../src/pages/scenes';
import type { LuxFrameConfig, PageConfig } from '../src/types';
import { entity, hassWith } from './helpers';

beforeEach(() => void useLanguage(undefined));
afterEach(() => document.body.replaceChildren());

/** Pages with a heading, the element each is drawn by, and what it says. */
const HEADED: Array<[page: PageConfig, title: string, tag: string]> = [
  [{ type: 'home' }, 'Home', 'luxframe-home-page'],
  [{ type: 'grid', title: 'Upstairs', tiles: [] }, 'Upstairs', 'luxframe-grid'],
  [{ type: 'room', title: 'Kitchen', entities: [] }, 'Kitchen', 'luxframe-room'],
  [{ type: 'scenes', scenes: [] }, 'Scenes', 'luxframe-scenes'],
  [{ type: 'calendar' }, 'Calendar', 'luxframe-calendar-page'],
  [{ type: 'cameras' }, 'Cameras', 'luxframe-cameras-page'],
];
/** One of every kind of page, and its title. xBloom Studio draws its own title bar; the rest are full-screen, titled only in the page bar. */
const PAGES: Array<[page: PageConfig, title: string]> = [
  ...HEADED.map(([page, title]): [PageConfig, string] => [page, title]),
  [{ type: 'xbloom' }, 'xBloom'],
  [{ type: 'clock' }, 'Clock'],
  [{ type: 'weather' }, 'Weather'],
  [{ type: 'photos' }, 'Photos'],
  [{ type: 'night' }, 'Night'],
  [{ type: 'santa' }, 'Santa'],
];

/** Customize → This page, for a page, in a frame with a page bar unless `over` says otherwise. */
async function settings(page: PageConfig, over: Partial<LuxFrameConfig> = {}) {
  const el = document.createElement('luxframe-customize') as LuxFrameCustomize;
  el.hass = hassWith().hass;
  el.config = { type: 'custom:luxframe-card', navigation: 'bar', pages: [page], ...over };
  el.addEventListener('change', (e) => (el.config = (e as CustomEvent<{ config: LuxFrameConfig }>).detail.config));
  document.body.append(el);
  await el.updateComplete;
  const find = () => el.renderRoot.querySelector<HTMLElement>('[role="switch"][aria-label="Title"]');
  return {
    el,
    /** The page as it stands. */
    now: () => el.config!.pages[0],
    /** Whether the switch is on; undefined when there isn't one. */
    on: () => (find() ? find()!.getAttribute('aria-checked') === 'true' : undefined),
    tap: async () => {
      find()!.click();
      await el.updateComplete;
    },
    /** Types a page's name, under Pages. */
    rename: async (name: string) => {
      el.section = 'pages';
      await el.updateComplete;
      const input = el.renderRoot.querySelector<HTMLInputElement>('input.title')!;
      input.value = name;
      input.dispatchEvent(new Event('change'));
      await el.updateComplete;
    },
  };
}

describe('the Title switch', () => {
  test('is tried on every kind of page', () => {
    expect(new Set(PAGES.map(([page]) => page.type))).toEqual(new Set(PAGE_KINDS.map((kind) => kind.type)));
  });

  test.each(PAGES)('hides the title of %j, and brings it back', async (page, title) => {
    const { now, on, tap } = await settings(page);
    expect([on(), pageBarText(now())]).toEqual([true, title]);
    await tap();
    expect([on(), pageHeading(now()), pageBarText(now())]).toEqual([false, '', '']);
    // It's still what the page is called, read out in the bar and gone to.
    expect(pageName(now())).toBe(title);
    expect(findPage([{ page: now(), i: 0 }], title)).toBe(0);
    await tap();
    expect(now()).toEqual(page);
  });

  test('is there for a full-screen page only while the bar names it', async () => {
    expect((await settings({ type: 'clock', in_bar: false })).on()).toBeUndefined();
    for (const navigation of ['icons', 'dots', 'none', undefined] as const) {
      expect((await settings({ type: 'clock' }, { navigation })).on()).toBeUndefined();
      expect((await settings({ type: 'home' }, { navigation })).on()).toBe(true);
    }
  });

  test('takes a full-screen page’s own name in the bar with it, but not that of a page with a heading', async () => {
    const clock = await settings({ type: 'clock', bar_name: 'Time' });
    await clock.tap();
    expect(clock.now()).toEqual({ type: 'clock', show_title: false });
    const home = await settings({ type: 'home', bar_name: 'Downstairs' });
    await home.tap();
    expect([pageHeading(home.now()), pageBarText(home.now())]).toEqual(['', 'Downstairs']);
  });

  test('brings back a title that was turned off by emptying it', async () => {
    const { now, on, tap } = await settings({ type: 'xbloom', title: '' });
    expect(on()).toBe(false);
    await tap();
    expect(now()).toEqual({ type: 'xbloom' });
  });

  test('gives way to adding a title, on a page of tiles without one', async () => {
    // Its last title was hidden, then removed.
    const { el, now, on, rename } = await settings({ type: 'grid', tiles: [], show_title: false });
    expect(on()).toBeUndefined();
    [...el.renderRoot.querySelectorAll('button')].find((b) => b.textContent === 'Add a title')!.click();
    await el.updateComplete;
    expect(el.section).toBe('pages');
    await rename('Upstairs');
    expect(now()).toEqual({ type: 'grid', tiles: [], title: 'Upstairs' });
  });

  test('stays off when the page is renamed', async () => {
    const { now, rename } = await settings({ type: 'room', title: 'Kitchen', entities: [], show_title: false });
    await rename('Pantry');
    expect(now()).toEqual({ type: 'room', title: 'Pantry', entities: [], show_title: false });
  });
});

test('a title YAML reads as a number is one all the same', async () => {
  const page = { type: 'grid', title: 2, tiles: [] } as unknown as PageConfig;
  expect([pageHeading(page), pageBarText(page), (await settings(page)).on()]).toEqual(['2', '2', true]);
});

describe('a page’s title bar', () => {
  /** A page as the frame draws it: its heading, and whether it has a title bar at all. */
  async function drawn(tag: string, config: PageConfig, over: Record<string, unknown> = {}) {
    const { hass } = hassWith(entity('calendar.home', 'off'));
    const el = Object.assign(document.createElement(tag), {
      hass: { ...hass, callApi: vi.fn(async () => []), callWS: vi.fn(async () => ({})) },
      config,
      ...over,
    }) as unknown as HTMLElement & { updateComplete: Promise<unknown>; renderRoot: ShadowRoot };
    document.body.append(el);
    await el.updateComplete;
    return { heading: el.renderRoot.querySelector('h1')?.textContent, bar: !!el.renderRoot.querySelector('.head') };
  }
  const badges = [{ badge: { entity: 'calendar.home' }, scope: 'page', index: 0 }];

  test.each(HEADED)('%j has its heading, and with it off no room is left for one', async (page, title, tag) => {
    const off = { ...page, show_title: false };
    expect(await drawn(tag, page)).toEqual({ heading: title, bar: true });
    expect(await drawn(tag, off)).toEqual({ heading: undefined, bar: false });
    // Its badges stay, and so does the place to add one.
    expect(await drawn(tag, off, { badges })).toEqual({ heading: undefined, bar: true });
    expect(await drawn(tag, off, { editing: true })).toEqual({ heading: undefined, bar: true });
  });
});

test('nothing along the bottom is a choice under Pages, and dots are no setting at all', async () => {
  const { el } = await settings({ type: 'clock' }, { navigation: undefined });
  el.section = 'pages';
  await el.updateComplete;
  const row = () => [...el.renderRoot.querySelectorAll('select')].find((one) => one.querySelector('option[value="icons"]'))!;
  expect([...row().options].map((option) => option.value)).toEqual(['dots', 'bar', 'icons', 'none']);
  const choose = async (value: string) => {
    row().value = value;
    row().dispatchEvent(new Event('change', { bubbles: true }));
    await el.updateComplete;
  };
  await choose('none');
  expect(el.config!.navigation).toBe('none');
  // There's no bar for a page to have an icon or a name in.
  el.section = 'page';
  await el.updateComplete;
  expect(el.renderRoot.querySelector('[aria-label="Show it in the page bar"]')).toBeNull();
  el.section = 'pages';
  await el.updateComplete;
  await choose('dots');
  expect(el.config!.navigation).toBeUndefined();
});
