import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { canToggle, questionFor, runAction, runOf, runs } from '../src/actions';
import { actionKind } from '../src/editor/action-rows';
import { editItems, replaceTile } from '../src/frame/draft';
import { ACT_MS, DOUBLE_MS, HOLD_MS } from '../src/gesture';
import { addGuard } from '../src/guard';
import { findPage, pageRef } from '../src/nav';
import type { LuxFrameGrid } from '../src/pages/grid';
import '../src/pages/grid';
import '../src/tile';
import { renderTile } from '../src/tiles/render';
import '../src/tiles/widgets';
import type { GridTileConfig, HassEntity, PageConfig, TileAction } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const RELAX = { action: 'perform-action', perform_action: 'scene.turn_on', target: { entity_id: 'scene.relax' } } as const;
const CLOSE = { action: 'more-info' } as const;

/** Everything a tile tells the frame, by name. */
function heard(el: EventTarget) {
  const told: Array<[string, any]> = [];
  for (const name of ['luxframe-open-detail', 'luxframe-toast', 'luxframe-goto', 'luxframe-assist', 'luxframe-hold', 'll-custom']) {
    el.addEventListener(name, (e) => {
      told.push([name.replace('luxframe-', ''), (e as CustomEvent).detail]);
      if (name !== 'luxframe-goto') e.preventDefault();
    });
  }
  return told;
}

/** A tile on the page, drawn as a grid page draws it. */
async function drawn(tile: GridTileConfig, ...entities: HassEntity[]) {
  const { hass, callService } = hassWith(...entities);
  const box = document.createElement('div');
  document.body.append(box);
  const told = heard(box);
  render(renderTile(hass, tile, 's'), box);
  const el = box.firstElementChild as HTMLElement & { updateComplete: Promise<unknown>; renderRoot: ShadowRoot };
  await el.updateComplete;
  const face = el.renderRoot.querySelector('.tile') as HTMLElement;
  face.setPointerCapture = () => {};
  /** A finger's tap, with the click the browser makes of it. */
  const tap = (on: Element = face) => {
    finger(on, 'down');
    finger(on, 'up');
    on.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true, composed: true, cancelable: true }));
  };
  const hold = (ms = ACT_MS, on: Element = face) => {
    finger(on, 'down');
    vi.advanceTimersByTime(ms);
    finger(on, 'up');
    on.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true, composed: true, cancelable: true }));
  };
  return { el, face, tap, hold, told, callService };
}

const names = (told: Array<[string, unknown]>) => told.map(([name]) => name);
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const lamp = entity('light.lamp', 'off', { supported_color_modes: ['brightness'] });
const timer = entity('timer.tea', 'idle', { duration: '0:05:00' });

describe.each([
  ['a light', { entity: 'light.lamp' }, lamp],
  ['a timer', { type: 'timer', entity: 'timer.tea' }, timer],
] as Array<[string, GridTileConfig, HassEntity]>)('%s', (_name, tile, stateObj) => {
  test('does its own thing when held, and the lift is no tap', async () => {
    const { hold, told, callService } = await drawn({ ...tile, hold_action: RELAX }, stateObj);
    hold();
    await wait(DOUBLE_MS);
    expect(callService).toHaveBeenCalledExactlyOnceWith('scene', 'turn_on', { entity_id: 'scene.relax' });
    expect(told).toEqual([]);
  });

  test('held for less, it was tapped', async () => {
    const { hold, told, callService } = await drawn({ ...tile, hold_action: RELAX }, stateObj);
    hold(ACT_MS - 50);
    await wait(DOUBLE_MS);
    expect(callService).not.toHaveBeenCalled();
    expect(names(told)).toEqual(['open-detail']);
  });

  test('two taps do the one thing', async () => {
    const { tap, told, callService } = await drawn({ ...tile, double_tap_action: RELAX }, stateObj);
    tap();
    await wait(100);
    tap();
    await wait(DOUBLE_MS * 2);
    expect(callService).toHaveBeenCalledExactlyOnceWith('scene', 'turn_on', { entity_id: 'scene.relax' });
    expect(told).toEqual([]);
  });

  test('one tap does what it always did, a moment later', async () => {
    const { tap, told } = await drawn({ ...tile, double_tap_action: RELAX }, stateObj);
    tap();
    expect(told).toEqual([]);
    await wait(DOUBLE_MS);
    expect(names(told)).toEqual(['open-detail']);
  });

  test('without one of its own there is no waiting', async () => {
    const { tap, told } = await drawn({ ...tile, hold_action: RELAX }, stateObj);
    tap();
    expect(names(told)).toEqual(['open-detail']);
  });

  test('"none" keeps a hold from doing anything', async () => {
    const { hold, told, callService } = await drawn({ ...tile, hold_action: { action: 'none' } }, stateObj);
    hold(HOLD_MS * 2);
    await wait(DOUBLE_MS);
    expect(told).toEqual([]);
    expect(callService).not.toHaveBeenCalled();
  });

  test('a finger that moves away holds nothing', async () => {
    const { face, callService } = await drawn({ ...tile, hold_action: RELAX }, stateObj);
    finger(face, 'down');
    finger(face, 'move', 40);
    await wait(HOLD_MS);
    expect(callService).not.toHaveBeenCalled();
  });

  test('a tile taken off the page does nothing late', async () => {
    const { el, tap, told, callService } = await drawn({ ...tile, double_tap_action: RELAX }, stateObj);
    tap();
    el.remove();
    await wait(DOUBLE_MS * 2);
    expect(told).toEqual([]);
    expect(callService).not.toHaveBeenCalled();
  });
});

test("a control on a tile isn't slowed by the tile's double tap, but can be held", async () => {
  const { el, tap, hold, callService } = await drawn({ type: 'timer', entity: 'timer.tea', hold_action: RELAX, double_tap_action: CLOSE } as GridTileConfig, timer);
  const start = el.renderRoot.querySelector('button')!;
  tap(start);
  expect(callService).toHaveBeenCalledExactlyOnceWith('timer', 'start', { entity_id: 'timer.tea' });
  callService.mockClear();
  hold(ACT_MS, start);
  expect(callService).toHaveBeenCalledExactlyOnceWith('scene', 'turn_on', { entity_id: 'scene.relax' });
});

test('the keyboard has no double tap to wait for', async () => {
  const { face, told } = await drawn({ type: 'timer', entity: 'timer.tea', double_tap_action: RELAX } as GridTileConfig, timer);
  face.click();
  expect(names(told)).toEqual(['open-detail']);
});

test('switching a light by a double tap shows at once, as its icon does', async () => {
  const { el, tap, face, callService } = await drawn({ entity: 'light.lamp', double_tap_action: { action: 'toggle' } }, lamp);
  tap();
  tap();
  await el.updateComplete;
  expect(callService).toHaveBeenCalledExactlyOnceWith('homeassistant', 'toggle', { entity_id: 'light.lamp' });
  expect(face.classList.contains('active')).toBe(true);
});

test('actions that come later, or go, are heeded', async () => {
  const { hass, callService } = hassWith(timer);
  const box = document.createElement('div');
  document.body.append(box);
  const draw = async (more: object) => {
    render(renderTile(hass, { type: 'timer', entity: 'timer.tea', ...more } as GridTileConfig, 's'), box);
    const el = box.firstElementChild as HTMLElement & { updateComplete: Promise<unknown>; renderRoot: ShadowRoot };
    await el.updateComplete;
    finger(el.renderRoot.querySelector('.tile')!, 'down');
    vi.advanceTimersByTime(ACT_MS);
    finger(el.renderRoot.querySelector('.tile')!, 'up');
  };
  await draw({});
  expect(callService).not.toHaveBeenCalled();
  await draw({ hold_action: RELAX });
  expect(callService).toHaveBeenCalledOnce();
  await draw({});
  expect(callService).toHaveBeenCalledOnce();
});

describe('a grid page', () => {
  async function grid(tiles: GridTileConfig[]) {
    const el = document.createElement('luxframe-grid') as LuxFrameGrid;
    el.hass = hassWith(lamp, timer).hass;
    el.config = { type: 'grid', title: 'Home', tiles };
    const edits = vi.fn();
    el.addEventListener('luxframe-edit-start', edits);
    document.body.append(el);
    await el.updateComplete;
    return { el, edits };
  }

  test("starts editing on a hold, unless the tile's own comes first", async () => {
    const { el, edits } = await grid([{ type: 'timer', entity: 'timer.tea', hold_action: RELAX } as GridTileConfig, { type: 'timer', entity: 'timer.tea' }]);
    const tiles = el.renderRoot.querySelectorAll('luxframe-timer-tile');
    finger(tiles[0], 'down');
    vi.advanceTimersByTime(HOLD_MS * 2);
    finger(tiles[0], 'up');
    expect(edits).not.toHaveBeenCalled();
    finger(tiles[1], 'down');
    vi.advanceTimersByTime(HOLD_MS);
    expect(edits).toHaveBeenCalledOnce();
  });

  test('not from a slider on a tile, where a finger that rests is about to drag', async () => {
    const { el, edits } = await grid([{ type: 'timer', entity: 'timer.tea' }]);
    const slider = document.createElement('div');
    slider.setAttribute('role', 'slider');
    el.renderRoot.querySelector('luxframe-timer-tile')!.shadowRoot!.append(slider);
    finger(slider, 'down');
    vi.advanceTimersByTime(HOLD_MS * 2);
    expect(edits).not.toHaveBeenCalled();
  });

  test('and by its title, when every tile has a hold of its own', async () => {
    const { el, edits } = await grid([{ entity: 'light.lamp', hold_action: RELAX }]);
    finger(el.renderRoot.querySelector('h1')!, 'down');
    vi.advanceTimersByTime(HOLD_MS);
    expect(edits).toHaveBeenCalledOnce();
  });
});

describe('what an action does', () => {
  const door = entity('cover.garage', 'closed', { device_class: 'garage', friendly_name: 'Garage' });
  const tv = entity('media_player.tv', 'off');
  const lock = entity('lock.front', 'locked');
  async function done(action: TileAction, id?: string, answer?: boolean) {
    const { hass, callService } = hassWith(lamp, door, tv, lock, entity('script.night', 'off', { friendly_name: 'Good night' }));
    const el = document.createElement('div');
    document.body.append(el);
    const told = heard(el);
    const asked: string[] = [];
    if (answer !== undefined) {
      el.addEventListener('luxframe-confirm', (e) => {
        e.preventDefault();
        const { detail } = e as CustomEvent<{ text: string; answer(yes: boolean): void }>;
        asked.push(detail.text);
        detail.answer(answer);
      });
    }
    await runAction(el, hass, action, { entity: id });
    return { told, asked, callService };
  }

  test('opens its own details, or another entity’s, in full', async () => {
    expect((await done({ action: 'more-info' }, 'light.lamp')).told).toEqual([['open-detail', { entityId: 'light.lamp', anchor: undefined }]]);
    expect((await done({ action: 'more-info', entity: 'lock.front' }, 'light.lamp')).told[0][1].entityId).toBe('lock.front');
  });

  test('switches what switches; a lock or a garage door opens its details', async () => {
    expect((await done({ action: 'toggle' }, 'media_player.tv')).callService).toHaveBeenCalledWith('homeassistant', 'toggle', { entity_id: 'media_player.tv' });
    for (const id of ['lock.front', 'cover.garage']) {
      const { told, callService } = await done({ action: 'toggle' }, id);
      expect(names(told)).toEqual(['open-detail']);
      expect(callService).not.toHaveBeenCalled();
    }
  });

  test('calls a service with its target and data, by its new name or its old one', async () => {
    const target = { area_id: 'kitchen' };
    const now = await done({ action: 'perform-action', perform_action: 'light.turn_on', target, data: { brightness_pct: 20 } });
    const before = await done({ action: 'call-service', service: 'light.turn_on', target, service_data: { brightness_pct: 20 } });
    for (const { callService } of [now, before]) {
      expect(callService).toHaveBeenCalledExactlyOnceWith('light', 'turn_on', { brightness_pct: 20, area_id: 'kitchen' });
    }
  });

  test('waits for the PIN when what it reaches is behind one', async () => {
    const ask = vi.fn(async () => false);
    const remove = addGuard({ entities: ['lock.front'], shut: true, ask, used() {} });
    const { callService } = await done({ action: 'perform-action', perform_action: 'lock.unlock', target: { entity_id: 'lock.front' } });
    remove();
    expect(ask).toHaveBeenCalledWith('lock.front');
    expect(callService).not.toHaveBeenCalled();
  });

  test('asks first when told to, and heeds the answer', async () => {
    const no = await done({ ...runs('script.night'), confirmation: true }, undefined, false);
    expect(no.asked).toEqual(['Run Good night?']);
    expect(no.callService).not.toHaveBeenCalled();
    const yes = await done({ ...runs('script.night'), confirmation: { text: 'Everyone in bed?' } }, undefined, true);
    expect(yes.asked).toEqual(['Everyone in bed?']);
    expect(yes.callService).toHaveBeenCalledExactlyOnceWith('script', 'turn_on', { entity_id: 'script.night' });
    // With nothing there to ask, it isn't done.
    expect((await done({ ...runs('script.night'), confirmation: true })).callService).not.toHaveBeenCalled();
  });

  test('says what a toggle is about to do', () => {
    const { hass } = hassWith({ ...lamp, state: 'on' }, entity('cover.blind', 'closed'));
    expect(questionFor(hass, { action: 'toggle' }, 'light.lamp')).toBe('Turn off light.lamp?');
    expect(questionFor(hass, { action: 'toggle' }, 'cover.blind')).toBe('Open cover.blind?');
    expect(questionFor(hass, { action: 'perform-action', perform_action: 'light.turn_off' })).toBe('Run light.turn_off?');
    expect(questionFor(hassWith(entity('script.night', 'off', { friendly_name: 'Good night' })).hass, { action: 'perform-action', perform_action: 'script.night' })).toBe('Run Good night?');
  });

  test('goes elsewhere in Home Assistant, but runs no script for an address', async () => {
    const moved = vi.fn();
    window.addEventListener('location-changed', moved, { once: true });
    const push = vi.spyOn(history, 'pushState').mockImplementation(() => {});
    await done({ action: 'navigate', navigation_path: '/lovelace/cameras' });
    expect(push).toHaveBeenCalledWith(null, '', '/lovelace/cameras');
    expect(moved).toHaveBeenCalledOnce();

    // What's opened can't reach back into the dashboard.
    const site = { opener: window } as unknown as Window;
    const open = vi.spyOn(window, 'open').mockReturnValue(site);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await done({ action: 'url', url_path: 'https://example.com/' });
    expect(open).toHaveBeenCalledExactlyOnceWith('https://example.com/');
    expect(site.opener).toBeNull();
    const { told } = await done({ action: 'url', url_path: 'javascript:alert(1)' });
    expect(open).toHaveBeenCalledOnce();
    expect(names(told)).toEqual(['toast']);
  });

  test('hands on what other add-ons listen for', async () => {
    const action = { action: 'fire-dom-event', browser_mod: { service: 'browser_mod.popup' } } as unknown as TileAction;
    expect((await done(action)).told).toEqual([['ll-custom', action]]);
  });

  test('says so when it can’t', async () => {
    const wrong: TileAction[] = [
      { action: 'toogle' as 'toggle' },
      { action: 'toggle' },
      { action: 'more-info' },
      { action: 'perform-action', perform_action: 'light' },
      { action: 'navigate' },
      { action: 'url' },
      { action: 'page' },
      {} as TileAction,
    ];
    for (const action of wrong) expect((await done(action)).told.map(([name]) => name)).toEqual(['toast']);
    expect((await done({ action: 'page', page: 'Attic' })).told).toEqual([['goto', { page: 'Attic' }], ['toast', 'There’s no page “Attic”']]);
  });
});

test('pages are found by title, name in the bar, kind or number', () => {
  const pages = [
    { type: 'home' },
    { type: 'grid', title: 'Kitchen', tiles: [] },
    { type: 'grid', tiles: [], bar_name: 'Den' },
    { type: 'grid', tiles: [] },
    { type: 'weather' },
    // A page called what another is.
    { type: 'grid', title: 'Cameras', tiles: [] },
    { type: 'cameras', title: 'Outside' },
  ].map((page, i) => ({ page: page as PageConfig, i: i + 1 }));
  expect(['home', ' kitchen ', 'DEN', 'weather', 'cameras', 'Attic', ''].map((name) => findPage(pages, name))).toEqual([0, 1, 2, 4, 5, -1, -1]);
  // Its number is its place in the config, where the first here is the second.
  expect([1, 2, 8, 9].map((n) => findPage(pages, n))).toEqual([-1, 0, 6, -1]);
  // However each is called, it's found by it.
  pages.forEach((_, at) => expect(findPage(pages, pageRef(pages, at))).toBe(at));
  expect(pageRef(pages, 3)).toBe(5);
});

describe('in the editor', () => {
  test('knows the actions it can offer from the ones set in YAML', () => {
    const kinds: Array<[TileAction | undefined, string]> = [
      [undefined, ''],
      [{ action: 'toggle' }, 'toggle'],
      [{ action: 'toggle', confirmation: true }, 'toggle'],
      [{ action: 'none' }, 'none'],
      [{ action: 'page', page: 'Kitchen' }, 'page'],
      [runs('script.night'), 'run'],
      [runs('automation.lights'), 'run'],
      [runs('input_button.bell'), 'run'],
      [{ ...RELAX, data: { transition: 2 } }, 'yaml'],
      [{ action: 'more-info', entity: 'light.b' }, 'yaml'],
      [{ action: 'navigate', navigation_path: '/x' }, 'yaml'],
      [{ action: 'perform-action', perform_action: 'light.turn_on', target: { entity_id: 'light.a' } }, 'yaml'],
    ];
    for (const [action, kind] of kinds) expect(actionKind(action)).toBe(kind);
    expect(runOf(runs('script.night'))).toBe('script.night');
    expect(runOf({ action: 'perform-action', perform_action: 'script.turn_on', target: { entity_id: ['script.a', 'script.b'] } })).toBeUndefined();
  });

  test('offers switching only for what switches', () => {
    expect([lamp, entity('cover.blind', 'open'), entity('media_player.tv', 'off')].every(canToggle)).toBe(true);
    expect([timer, entity('lock.front', 'locked'), entity('cover.g', 'open', { device_class: 'garage' }), undefined].some(canToggle)).toBe(false);
  });

  test("keeps a room's tile's actions, and drops them with what they were for", () => {
    const tile = { type: 'entity', entity: 'light.lamp', hold_action: RELAX } as GridTileConfig;
    expect(editItems(['light.lamp'], 0, { type: 'change', detail: { tile } }).list).toEqual([{ entity: 'light.lamp', hold_action: RELAX }]);
    expect(replaceTile([tile], 0, 'light.other')).toEqual(['light.other']);
  });
});
