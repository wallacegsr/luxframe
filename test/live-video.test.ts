import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { LuxFrameCameraView } from '../src/camera-view';
import { LINGER_MS, MAX_PLAYING, RETRY_MS, SETTLE_MS, VideoTurn, restVideo } from '../src/live-video';
import '../src/tiles/media';
import type { LuxFrameCameraTile } from '../src/tiles/media';
import type { HomeAssistant } from '../src/types';
import { entity, fakeHost, hassWith } from './helpers';

const MJPEG = { entity_picture: '/still.jpg?token=a', access_token: 'a' };
const VIDEO = { ...MJPEG, supported_features: 2 };

/** Cameras down the screen, the first at the top. */
const turns = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const place = { getBoundingClientRect: () => new DOMRect(0, i * 100, 100, 100) };
    return new VideoTurn({ ...fakeHost(), ...place } as unknown as ConstructorParameters<typeof VideoTurn>[0]);
  });
const playing = (all: VideoTurn[]) => all.map((turn) => turn.mine);
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

let made: VideoTurn[] = [];
const line = (n: number) => {
  made = turns(n);
  made.forEach((turn) => {
    turn.hostConnected();
    turn.want(true);
  });
  return made;
};

async function tile(attributes: Record<string, unknown>, config: Record<string, unknown> = { live: true }) {
  const el = document.createElement('luxframe-camera-tile') as LuxFrameCameraTile;
  el.config = { type: 'camera', entity: 'camera.door', ...config };
  const see = async (state = 'idle', more: Partial<HomeAssistant> = {}) => {
    el.hass = { ...hassWith(entity('camera.door', state, attributes)).hass, ...more };
    await settle();
  };
  const view = () => el.renderRoot.querySelector('luxframe-camera-view') as LuxFrameCameraView | null;
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      await el.updateComplete;
      await view()?.updateComplete;
    }
  };
  document.body.append(el);
  await see();
  return {
    el,
    see,
    view,
    settle,
    still: () => el.renderRoot.querySelector('.tile > img'),
    stream: () => view()?.renderRoot.querySelector('img.stream') ?? null,
    player: () => view()?.renderRoot.querySelector('ha-camera-stream') ?? null,
    dot: () => !!el.renderRoot.querySelector('.dot'),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(async () => {
  made.forEach((turn) => turn.hostDisconnected());
  made = [];
  document.body.replaceChildren();
  delete window.loadCardHelpers;
  await wait(SETTLE_MS);
  vi.useRealTimers();
});

test('a camera plays once it has stayed on screen', async () => {
  const [turn] = line(1);
  await wait(SETTLE_MS - 100);
  expect(turn.mine).toBe(false);
  // Swiped past.
  turn.want(false);
  await wait(SETTLE_MS);
  expect(turn.mine).toBe(false);

  turn.want(true);
  await wait(SETTLE_MS);
  expect(turn.mine).toBe(true);
});

test('it goes on playing for a swipe there and back, then stops', async () => {
  const [turn] = line(1);
  await wait(SETTLE_MS);
  turn.want(false);
  await wait(LINGER_MS - 100);
  expect(turn.mine).toBe(true);
  turn.want(true);
  await wait(LINGER_MS);
  expect(turn.mine).toBe(true);
  turn.want(false);
  await wait(LINGER_MS);
  expect(turn.mine).toBe(false);
});

test('a few play at once, from the top, and the next takes the place of one that leaves', async () => {
  made = turns(MAX_PLAYING + 2);
  // However they come on screen.
  for (const turn of [...made].reverse()) {
    turn.hostConnected();
    turn.want(true);
    await wait(50);
  }
  await wait(SETTLE_MS);
  expect(playing(made)).toEqual([true, true, true, true, false, false]);
  made[1].want(false);
  await wait(LINGER_MS + SETTLE_MS);
  expect(playing(made)).toEqual([true, false, true, true, true, false]);
  // Back, it waits rather than stopping another.
  made[1].want(true);
  await wait(SETTLE_MS);
  expect(playing(made)).toEqual([true, false, true, true, true, false]);
  made[0].hostDisconnected();
  await wait(SETTLE_MS);
  expect(playing(made)).toEqual([false, true, true, true, true, false]);
});

test('a page sliding away doesn’t hand its turns around', async () => {
  const all = line(MAX_PLAYING + 2);
  await wait(SETTLE_MS);
  for (const turn of all) {
    turn.want(false);
    await wait(150);
  }
  expect(playing(all)).toEqual([true, true, true, true, false, false]);
  await wait(LINGER_MS + SETTLE_MS);
  expect(playing(all)).toEqual(all.map(() => false));
});

test('they all stop at once for what covers them, and start again after it', async () => {
  const all = line(2);
  await wait(SETTLE_MS);
  restVideo('detail', true);
  restVideo('screen', true);
  expect(playing(all)).toEqual([false, false]);
  restVideo('detail', false);
  await wait(SETTLE_MS);
  expect(playing(all)).toEqual([false, false]);
  restVideo('screen', false);
  expect(playing(all)).toEqual([false, false]);
  await wait(SETTLE_MS);
  expect(playing(all)).toEqual([true, true]);
});

test('one that won’t play gives up its turn, and tries again later', async () => {
  const all = line(MAX_PLAYING + 1);
  await wait(SETTLE_MS);
  all[0].failed();
  await wait(SETTLE_MS);
  expect(playing(all)).toEqual([false, true, true, true, true]);
  // It's back in line, for when one of the others stops.
  await wait(RETRY_MS);
  expect(playing(all)).toEqual([false, true, true, true, true]);
  all[1].failed();
  await wait(SETTLE_MS);
  expect(playing(all)).toEqual([true, false, true, true, true]);
});

test('nothing plays on a page in the background', async () => {
  const [turn] = line(1);
  await wait(SETTLE_MS);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(turn.mine).toBe(false);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  await wait(SETTLE_MS);
  expect(turn.mine).toBe(true);
});

test('a tile shows stills unless it’s asked to play', async () => {
  const { view, still } = await tile(MJPEG, {});
  await wait(SETTLE_MS * 2);
  expect(view()).toBeNull();
  expect(still()).not.toBeNull();
});

test('a live tile keeps its still until the video has a picture', async () => {
  const { el, view, still, stream, dot, settle } = await tile(MJPEG);
  expect(view()).toBeNull();
  await wait(SETTLE_MS);
  await settle();
  expect(stream()?.getAttribute('src')).toBe('/api/camera_proxy_stream/camera.door?token=a');
  expect(still()).not.toBeNull();
  expect(dot()).toBe(false);

  stream()!.dispatchEvent(new Event('load'));
  await settle();
  expect(still()).toBeNull();
  expect(dot()).toBe(true);
  expect(el.renderRoot.querySelector('.tile')?.getAttribute('aria-label')).toBe('camera.door camera, live');
});

test('a stream that fails leaves the still, and is tried again', async () => {
  const { view, still, stream, dot, settle } = await tile(MJPEG);
  await wait(SETTLE_MS);
  await settle();
  stream()!.dispatchEvent(new Event('load'));
  await settle();
  stream()!.dispatchEvent(new Event('error'));
  await settle();
  expect(view()).toBeNull();
  expect(still()).not.toBeNull();
  expect(dot()).toBe(false);
  await wait(RETRY_MS + SETTLE_MS);
  await settle();
  expect(stream()).not.toBeNull();
});

test('a stream that never starts is given up on', async () => {
  const { view, still, stream, settle } = await tile(MJPEG);
  await wait(SETTLE_MS);
  await settle();
  expect(stream()).not.toBeNull();
  await wait(30_000);
  await settle();
  expect(view()).toBeNull();
  expect(still()).not.toBeNull();
});

test('a stream stops when its view goes, and stays stopped', async () => {
  const { el, stream, settle } = await tile(MJPEG);
  await wait(SETTLE_MS);
  await settle();
  const img = stream()!;
  img.dispatchEvent(new Event('load'));
  await settle();
  restVideo('detail', true);
  const view = (img.getRootNode() as ShadowRoot).host as LuxFrameCameraView;
  await settle();
  await view.updateComplete;
  expect(view.isConnected).toBe(false);
  expect(img.getAttribute('src')).toMatch(/^data:/);
  restVideo('detail', false);
  el.remove();
});

test('tiles taken off the page leave the line for good', async () => {
  for (let i = 0; i < MAX_PLAYING; i++) {
    const { el } = await tile(MJPEG);
    await wait(SETTLE_MS);
    el.remove();
    await wait(SETTLE_MS);
  }
  const { stream, settle } = await tile(MJPEG);
  await wait(SETTLE_MS);
  await settle();
  expect(stream()).not.toBeNull();
});

test('it stops while the camera or Home Assistant is away', async () => {
  const { see, view, stream, settle, dot } = await tile(MJPEG);
  await wait(SETTLE_MS);
  await settle();
  stream()!.dispatchEvent(new Event('load'));
  await settle();
  await see('unavailable');
  expect(view()).toBeNull();
  expect(dot()).toBe(false);
  await see('idle');
  expect(stream()).not.toBeNull();
  await see('idle', { connected: false });
  expect(view()).toBeNull();
  await wait(LINGER_MS);
  await see('idle', { connected: true });
  await wait(SETTLE_MS);
  await settle();
  expect(stream()).not.toBeNull();
});

test('without Home Assistant’s player, a video camera shows its motion JPEG stream', async () => {
  const { stream, settle } = await tile(VIDEO);
  await wait(SETTLE_MS);
  await settle();
  expect(stream()).not.toBeNull();
});

// Last: once the player's there, it's there for good.
test('it asks Home Assistant for its player, and falls back from it', async () => {
  const createCardElement = vi.fn(() => document.createElement('div'));
  window.loadCardHelpers = async () => ({ createCardElement });
  const { still, stream, player, dot, view, settle } = await tile(VIDEO);
  await wait(SETTLE_MS);
  await settle();
  expect(createCardElement).toHaveBeenCalledExactlyOnceWith({ type: 'picture-entity', entity: 'camera.door' });
  expect(still()).not.toBeNull();

  customElements.define('ha-camera-stream', class extends HTMLElement {});
  await wait(0);
  await settle();
  expect(player()).not.toBeNull();
  expect(player()).toMatchObject({ fitMode: 'cover' });
  expect(player()!.hasAttribute('allow-exoplayer')).toBe(false);
  player()!.dispatchEvent(new CustomEvent('load'));
  await settle();
  expect(dot()).toBe(true);

  player()!.dispatchEvent(new CustomEvent('camera-stream-status-changed', { detail: { disconnected: 'stream_failed' } }));
  await settle();
  expect(player()).toBeNull();
  expect(stream()).not.toBeNull();
  expect(dot()).toBe(false);
  expect(view()).not.toBeNull();
});
