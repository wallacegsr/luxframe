import type { LitElement } from 'lit';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import '../src/editor/dock-editor';
import { loadLocal } from '../src/editor/store';
import '../src/luxframe-card';
import type { LuxFrameCard } from '../src/luxframe-card';
import '../src/pages/grid';
import type { LuxFrameConfig, QuickDockConfig } from '../src/types';
import { entity, hassWith } from './helpers';

/** Home Assistant's `fireEvent`: it goes up through every shadow root, with `{}` in it when there's nothing to say. */
function fireEvent(from: EventTarget, type: string, detail: unknown = {}): void {
  from.dispatchEvent(Object.assign(new Event(type, { bubbles: true, composed: true }), { detail }));
}

/** A card's editor with one of Home Assistant's entity pickers in it, as the Advanced Camera Card's has. */
class CameraCardEditor extends HTMLElement {
  config: Record<string, unknown> = {};
  readonly picker = document.createElement('div');

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).append(this.picker);
  }

  setConfig(config: Record<string, unknown>): void {
    this.config = config;
  }

  /** The picker says what was picked, which the editor passes on, and then that it changed. */
  pick(camera_entity: string): void {
    this.config = { ...this.config, cameras: [{ camera_entity }] };
    fireEvent(this, 'config-changed', { config: this.config });
    fireEvent(this.picker, 'change');
  }
}
customElements.define('test-camera-card-editor', CameraCardEditor);
customElements.define(
  'test-camera-card',
  class extends HTMLElement {
    static getConfigElement = () => document.createElement('test-camera-card-editor');
  },
);

const blank = { type: 'custom:test-camera-card' };
const picked = { ...blank, cameras: [{ camera_entity: 'camera.porch' }] };
const configOf = (...tiles: unknown[]) =>
  ({ type: 'custom:luxframe-card', pages: [{ type: 'grid', tiles }] }) as unknown as LuxFrameConfig;

async function frame(config: LuxFrameConfig): Promise<LuxFrameCard> {
  const card = document.createElement('luxframe-card') as LuxFrameCard;
  card.setConfig(config);
  card.hass = hassWith(entity('lock.front', 'locked'), entity('light.hall', 'on'), entity('camera.porch', 'idle')).hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

/** The grid's tiles, once it's drawn what it was last given. */
async function cells(card: LuxFrameCard): Promise<Element[]> {
  await card.updateComplete;
  const grid = card.renderRoot.querySelector('luxframe-grid') as LitElement;
  await grid.updateComplete;
  return [...grid.renderRoot.querySelectorAll('.cell:not(.add)')];
}

/** The card's own editor, where LuxFrame shows it in one of its own. */
async function editorIn(host: Element): Promise<CameraCardEditor> {
  return vi.waitFor(() => {
    const found = host.shadowRoot?.querySelector('luxframe-card-visual')?.shadowRoot?.querySelector('test-camera-card-editor');
    expect(found).toBeTruthy();
    return found as CameraCardEditor;
  });
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

test('picking an entity in a card’s own editor keeps the tile, and saves what was picked', async () => {
  const config = configOf('lock.front', { type: 'card', size: 'l', card: blank });
  const card = await frame(config);
  card.dispatchEvent(new Event('luxframe-edit-start'));
  const [, tile] = await cells(card);
  tile.querySelector('.shield')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  await card.updateComplete;
  const sheet = () => card.renderRoot.querySelector('luxframe-tile-editor');

  (await editorIn(sheet()!)).pick('camera.porch');
  expect(await cells(card)).toHaveLength(2);
  expect(sheet(), 'the tile’s settings stay open').not.toBeNull();

  await card.finishEditing();
  const tiles = ['lock.front', { type: 'card', size: 'l', card: picked }];
  expect(loadLocal(config)?.pages[0]).toEqual({ type: 'grid', tiles });
  expect(await cells(card)).toHaveLength(2);
});

test('a card in the quick panel keeps what was picked too', async () => {
  const dock = document.createElement('luxframe-dock-editor') as HTMLElement & { item?: QuickDockConfig };
  const heard: unknown[] = [];
  dock.addEventListener('change', (e) => heard.push((e as CustomEvent).detail));
  dock.item = { name: 'Porch', card: blank };
  document.body.append(dock);
  (await editorIn(dock)).pick('camera.porch');
  expect(heard).toEqual([{ name: 'Porch', card: picked }]);
});

test('what a card’s editor says inside isn’t taken for LuxFrame’s own, and Home Assistant still hears it', async () => {
  const visual = Object.assign(document.createElement('luxframe-card-visual'), { card: blank });
  const host = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(visual);
  document.body.append(host);
  const editor = await editorIn(host);
  const heard: string[] = [];
  const ours = ['change', 'move', 'hide', 'remove', 'replace', 'asks', 'unavailable', 'close'];
  const theirs = ['show-dialog', 'hass-notification'];
  for (const name of [...ours, ...theirs]) document.body.addEventListener(name, () => heard.push(name), { once: true });
  for (const name of [...ours, ...theirs]) fireEvent(editor.picker, name);
  expect(heard).toEqual(theirs);
});

test('an empty entry among a page’s tiles is left out, and gone with the next edit', async () => {
  const config = configOf(null, 'lock.front', 'light.hall', null);
  const before = structuredClone(config);
  const card = await frame(config);
  expect(await cells(card)).toHaveLength(2);

  card.dispatchEvent(new Event('luxframe-edit-start'));
  const [lock] = await cells(card);
  (lock.querySelector('.remove') as HTMLElement).click();
  await card.finishEditing();
  expect(loadLocal(config)?.pages[0]).toEqual({ type: 'grid', tiles: ['light.hall'] });
  expect(config, 'Home Assistant’s own copy is left alone').toEqual(before);
});
