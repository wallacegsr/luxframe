import { describe, expect, test } from 'vitest';
import { entitiesInArea } from '../src/data';
import { siblings } from '../src/detail/vacuum';
import { allOf, entriesIn, entriesOn, houseSize, inOrder, isEmpty } from '../src/house';
import { formatDate } from '../src/time';
import type { HomeAssistant } from '../src/types';
import { entity, hassWith } from './helpers';

const ids = (list: readonly { entity_id: string }[]) => list.map((one) => one.entity_id);

describe('what is in the house', () => {
  test('is found by its kind, in the order Home Assistant has it', () => {
    const { hass } = hassWith(entity('light.b', 'on'), entity('sensor.a', '1'), entity('light.a', 'off'), entity('light_show.x', 'on'));
    expect(ids(allOf(hass, 'light'))).toEqual(['light.b', 'light.a']);
    expect(allOf(hass, 'fan')).toEqual([]);
    expect(allOf(undefined, 'light')).toEqual([]);
    expect(houseSize(hass)).toBe(4);
  });

  test('is looked through once for the same states, and again for new ones', () => {
    const { hass } = hassWith(entity('light.a', 'off'));
    expect(allOf({ ...hass }, 'light')).toBe(allOf(hass, 'light'));
    const later = { ...hass, states: { ...hass.states, 'light.a': entity('light.a', 'on') } };
    expect(allOf(later, 'light')[0].state).toBe('on');
    expect(allOf(hass, 'light')[0].state).toBe('off');
  });

  test('is empty until Home Assistant has sent something, whatever was there before', () => {
    expect(isEmpty(undefined)).toBe(true);
    expect(isEmpty({})).toBe(true);
    expect(isEmpty(hassWith(entity('light.a', 'on')).hass.states)).toBe(false);
    expect(isEmpty({})).toBe(true);
    // The one it remembers is gone from this house.
    expect(isEmpty(hassWith(entity('light.b', 'on')).hass.states)).toBe(false);
  });

  test('is in its own area, or else its device’s, and moves when that does', () => {
    const { hass } = hassWith(entity('light.a', 'on'), entity('light.b', 'on'), entity('vacuum.v', 'docked'), entity('sensor.v_battery', '80'));
    Object.assign(hass, {
      entities: {
        'light.a': { entity_id: 'light.a', area_id: 'hall' },
        'light.b': { entity_id: 'light.b', device_id: 'lamp' },
        'vacuum.v': { entity_id: 'vacuum.v', device_id: 'robot', area_id: 'hall' },
        'sensor.v_battery': { entity_id: 'sensor.v_battery', device_id: 'robot' },
      },
      devices: { lamp: { id: 'lamp', area_id: 'hall' }, robot: { id: 'robot', area_id: 'kitchen' } },
    } satisfies Partial<HomeAssistant>);
    expect(ids(entriesIn(hass, 'hall'))).toEqual(['light.a', 'light.b', 'vacuum.v']);
    expect(ids(entitiesInArea(hass, 'kitchen'))).toEqual(['sensor.v_battery']);
    expect(ids(entriesOn(hass, 'robot'))).toEqual(['vacuum.v', 'sensor.v_battery']);
    expect(entriesOn(hass, undefined)).toEqual([]);
    expect(ids(siblings(hass, 'vacuum.v'))).toEqual(['sensor.v_battery']);

    const moved = { ...hass, devices: { ...hass.devices, lamp: { id: 'lamp', area_id: 'kitchen' } } };
    expect(ids(entriesIn(moved, 'kitchen'))).toEqual(['light.b', 'sensor.v_battery']);
  });

  test('is put in order as a person would', () => {
    expect(['b', 'Éa', 'a', 'E'].sort(inOrder)).toEqual(['a', 'b', 'E', 'Éa']);
  });
});

test('a date that isn’t one says nothing, rather than stopping the tile', () => {
  expect(formatDate(undefined, new Date('nonsense'), { weekday: 'short' })).toBe('');
  expect(formatDate({ ...hassWith().hass, locale: { language: 'en' } }, new Date(2027, 0, 1), { weekday: 'short' })).toBe('Fri');
});
