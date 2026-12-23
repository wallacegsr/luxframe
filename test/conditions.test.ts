import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { conditionsMet, tileShows } from '../src/conditions';
import { entity, hassWith } from './helpers';

const { hass } = hassWith(
  entity('light.lamp', 'on', { brightness: 200 }),
  entity('sensor.temp', '21.5'),
  entity('sensor.limit', '20'),
  entity('sensor.broken', 'unavailable'),
);
const met = (...conditions: unknown[]) => conditionsMet(conditions, hass);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('no conditions are met', () => {
  expect(conditionsMet(undefined, hass)).toBe(true);
  expect(conditionsMet([], hass)).toBe(true);
  expect(conditionsMet([{ condition: 'state', entity: 'light.lamp', state: 'off' }], undefined)).toBe(true);
});

describe('state', () => {
  test('is one of', () => {
    expect(met({ condition: 'state', entity: 'light.lamp', state: 'on' })).toBe(true);
    expect(met({ condition: 'state', entity: 'light.lamp', state: ['off', 'on'] })).toBe(true);
    expect(met({ condition: 'state', entity: 'light.lamp', state: 'off' })).toBe(false);
  });
  test('is not', () => expect(met({ condition: 'state', entity: 'light.lamp', state_not: 'on' })).toBe(false));
  test('in the older shape', () => expect(met({ entity: 'light.lamp', state: 'on' })).toBe(true));
  test("of something that isn't there is unknown", () =>
    expect(met({ condition: 'state', entity: 'light.gone', state: 'unknown' })).toBe(true));
  test('of an attribute', () =>
    expect(met({ condition: 'state', entity: 'light.lamp', attribute: 'brightness', state: '200' })).toBe(true));
});

describe('numeric_state', () => {
  const temp = { condition: 'numeric_state', entity: 'sensor.temp' };
  test('above and below', () => {
    expect(met({ ...temp, above: 21, below: 22 })).toBe(true);
    expect(met({ ...temp, above: 21.5 })).toBe(false);
  });
  test('against another entity', () => expect(met({ ...temp, above: 'sensor.limit' })).toBe(true));
  test('of what has no number', () => expect(met({ ...temp, entity: 'sensor.broken', above: 0 })).toBe(false));
});

describe('time and date', () => {
  test('over midnight', () => {
    const night = { condition: 'time', after: '22:00', before: '06:30' };
    vi.setSystemTime(new Date(2026, 0, 5, 23, 0));
    expect(met(night)).toBe(true);
    vi.setSystemTime(new Date(2026, 0, 5, 6, 30));
    expect(met(night)).toBe(false);
  });
  test('on some weekdays', () => {
    vi.setSystemTime(new Date(2026, 0, 5, 12)); // a Monday
    expect(met({ condition: 'time', weekdays: ['mon'] })).toBe(true);
    expect(met({ condition: 'time', weekdays: ['sat', 'sun'] })).toBe(false);
  });
  test('over the new year', () => {
    const holidays = { condition: 'date', from: '12-01', to: '01-06' };
    vi.setSystemTime(new Date(2026, 11, 24));
    expect(met(holidays)).toBe(true);
    vi.setSystemTime(new Date(2026, 0, 6));
    expect(met(holidays)).toBe(true);
    vi.setSystemTime(new Date(2026, 0, 7));
    expect(met(holidays)).toBe(false);
  });
});

test('and, or, not', () => {
  const on = { condition: 'state', entity: 'light.lamp', state: 'on' };
  const off = { condition: 'state', entity: 'light.lamp', state: 'off' };
  expect(met({ condition: 'and', conditions: [on, off] })).toBe(false);
  expect(met({ condition: 'or', conditions: [on, off] })).toBe(true);
  expect(met({ condition: 'not', conditions: [off] })).toBe(true);
});

test("a condition LuxFrame doesn't know never hides a tile", () => {
  expect(met({ condition: 'phase_of_moon', full: true })).toBe(true);
  expect(tileShows({ entity: 'light.lamp', visibility: [{ condition: 'location' }] } as never, hass)).toBe(true);
});
