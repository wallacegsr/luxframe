import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { clearLocal, loadLocal, save, saveLocal, stableJson } from '../src/editor/store';
import type { HomeAssistant, LuxFrameConfig } from '../src/types';
import { hassWith } from './helpers';

const card = (title: string): LuxFrameConfig =>
  ({ type: 'custom:luxframe-card', pages: [{ type: 'grid', title, tiles: [] }] }) as unknown as LuxFrameConfig;
const base = card('Before');
const next = card('After');

/** A signed-in Home Assistant whose dashboard is this. */
function withDashboard(dashboard: unknown, { admin = true, refuse = '' } = {}) {
  const saved: unknown[] = [];
  const hass: HomeAssistant = {
    ...hassWith().hass,
    user: { is_admin: admin },
    callWS: async <T>(message: Record<string, unknown>) => {
      if (message.type === 'lovelace/config') return structuredClone(dashboard) as T;
      if (refuse) throw new Error(refuse);
      saved.push(message.config);
      return undefined as T;
    },
  };
  return { hass, saved };
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => localStorage.clear());

test('an admin saves to the dashboard, and only over its own card', async () => {
  const other = { type: 'markdown', content: 'Hello' };
  const { hass, saved } = withDashboard({ views: [{ cards: [other, base] }], title: 'Home' });
  expect(await save(hass, base, next)).toEqual({ where: 'dashboard' });
  expect(saved).toEqual([{ views: [{ cards: [other, next] }], title: 'Home' }]);
});

test('it finds itself in a section, inside a stack', async () => {
  const stack = (inner: unknown) => ({ views: [{ sections: [{ cards: [{ type: 'vertical-stack', cards: [inner] }] }] }] });
  const { hass, saved } = withDashboard(stack(base));
  await save(hass, base, next);
  expect(saved).toEqual([stack(next)]);
});

test("it saves over a copy that has changed since, when there's only one", async () => {
  const { hass, saved } = withDashboard({ views: [{ cards: [card('Edited elsewhere')] }] });
  expect(await save(hass, base, next)).toEqual({ where: 'dashboard' });
  expect(saved).toEqual([{ views: [{ cards: [next] }] }]);
});

test("it doesn't guess between two", async () => {
  const { hass, saved } = withDashboard({ views: [{ cards: [card('One'), card('Two')] }] });
  expect(await save(hass, base, next)).toMatchObject({ where: 'tablet', reason: 'not-found' });
  expect(saved).toEqual([]);
  expect(loadLocal(base)).toEqual(next);
});

test("anyone else's edit stays on the tablet", async () => {
  const { hass, saved } = withDashboard({ views: [{ cards: [base] }] }, { admin: false });
  expect(await save(hass, base, next)).toMatchObject({ where: 'tablet', reason: 'not-admin' });
  expect(saved).toEqual([]);
  expect(loadLocal(base)).toEqual(next);
});

test('a dashboard written in YAML keeps it on the tablet', async () => {
  const { hass } = withDashboard({ views: [{ cards: [base] }] }, { refuse: 'Not supported' });
  expect(await save(hass, base, next)).toMatchObject({ where: 'tablet', reason: 'yaml' });
});

test("the tablet's copy goes with the dashboard it was made from", async () => {
  saveLocal(base, next);
  expect(loadLocal(card('Changed'))).toBeUndefined();
  const { hass } = withDashboard({ views: [{ cards: [base] }] });
  await save(hass, base, next);
  expect(loadLocal(base)).toBeUndefined();
  saveLocal(base, next);
  clearLocal(base);
  expect(loadLocal(base)).toBeUndefined();
});

test('equal configs are equal however their keys are ordered', () => {
  expect(stableJson({ a: 1, b: { c: 2, d: 3 } })).toBe(stableJson({ b: { d: 3, c: 2 }, a: 1 }));
  expect(stableJson([1, 2])).not.toBe(stableJson([2, 1]));
});
