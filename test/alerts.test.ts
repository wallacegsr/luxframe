import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { activeAlerts, alertWhen, compactAlert } from '../src/alerts';
import { Calls } from '../src/frame/calls';
import { editAlerts, setAlerts } from '../src/frame/draft';
import type { AlertConfig, HassEntity, HomeAssistant, LuxFrameConfig } from '../src/types';
import { entity, fakeHost, hassWith } from './helpers';

const NOW = new Date('2026-12-23T18:00:00Z').getTime();
const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

/** An entity that changed this many seconds ago. */
const changed = (e: HassEntity, seconds = 0): HassEntity => ({ ...e, last_changed: ago(seconds), last_updated: ago(seconds) });
const person = (state: string, seconds = 0) => changed(entity('binary_sensor.person', state, { friendly_name: 'Person' }), seconds);
const bell = (seconds: number, event_type = 'ring') =>
  changed(entity('event.bell', ago(seconds), { friendly_name: 'Doorbell', event_type }), 0);
const house = (...entities: HassEntity[]): HomeAssistant => hassWith(...entities).hass;

const onPerson: AlertConfig = { entity: 'binary_sensor.person', camera: 'camera.door' };
const onBell: AlertConfig = { entity: 'event.bell', camera: 'camera.door' };

/** Hears each house in turn; returns the calls and how many times one was raised. */
function hearing(alert: AlertConfig, ...houses: HomeAssistant[]) {
  const raised = vi.fn();
  const host = fakeHost();
  const calls = new Calls(host, raised);
  const hear = (hass: HomeAssistant) => calls.watch(hass, [alert]);
  houses.forEach(hear);
  return { calls, raised, hear, host };
}

beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => void vi.useRealTimers());

describe('a camera is called for', () => {
  test('when its alert goes off, not while it stays on', () => {
    const { calls, raised, hear } = hearing(onPerson, house(person('off', 600)), house(person('on')));
    expect(calls.up).toMatchObject([{ camera: 'camera.door', text: 'Person · On', wake: true }]);
    hear(house({ ...person('on'), attributes: { confidence: 90 } }));
    expect(raised).toHaveBeenCalledOnce();
    hear(house(person('off')));
    hear(house(person('on')));
    expect(raised).toHaveBeenCalledTimes(2);
    expect(calls.up).toHaveLength(1);
  });

  test('each time a doorbell is pressed', () => {
    const { calls, raised, hear } = hearing(onBell, house(bell(3600)));
    expect(raised).not.toHaveBeenCalled();
    hear(house(bell(0)));
    expect(calls.up[0].text).toBe('Doorbell');
    vi.advanceTimersByTime(5000);
    hear(house(bell(0)));
    expect(raised).toHaveBeenCalledTimes(2);
  });

  test('by the first press there ever was', () => {
    const never = changed(entity('event.bell', 'unknown'), 86_400);
    expect(hearing(onBell, house(never), house(bell(0))).raised).toHaveBeenCalledOnce();
  });

  test('by the types of event it names, and no others', () => {
    const { raised, hear } = hearing({ ...onBell, state: 'ring' }, house(bell(3600)));
    hear(house(bell(1, 'motion')));
    expect(raised).not.toHaveBeenCalled();
    hear(house(bell(0, 'ring')));
    expect(raised).toHaveBeenCalledOnce();
  });

  test("whatever the tablet's own clock says", () => {
    const { raised, hear } = hearing(onBell, house(bell(3600)));
    const ring = house(bell(0), changed(entity('sensor.power', '40')));
    vi.setSystemTime(NOW + 20 * 60_000);
    hear(ring);
    expect(raised).toHaveBeenCalledOnce();
  });
});

describe("it isn't news", () => {
  test('when it was so before the tablet loaded, unless just before', () => {
    expect(hearing(onPerson, house(person('on', 300))).raised).not.toHaveBeenCalled();
    expect(hearing(onPerson, house(person('on', 5))).raised).toHaveBeenCalledOnce();
    expect(hearing(onBell, house(bell(300))).raised).not.toHaveBeenCalled();
  });

  test('when Home Assistant only comes back', () => {
    const { raised, hear } = hearing(onPerson, house(person('on', 300)));
    hear(house(person('unavailable')));
    hear(house());
    hear(house(person('on')));
    expect(raised).not.toHaveBeenCalled();
    const press = bell(300);
    const rung = hearing(onBell, house(press), house({ ...press, state: 'unavailable' }), house(changed(press)));
    expect(rung.raised).not.toHaveBeenCalled();
  });

  test('when it happened while the tablet was offline', () => {
    const late = house(bell(600), changed(entity('sensor.power', '40')));
    expect(hearing(onBell, house(bell(3600)), late).raised).not.toHaveBeenCalled();
    const since = house(person('on', 600), changed(entity('sensor.power', '40')));
    expect(hearing(onPerson, house(person('off', 3600)), since).raised).not.toHaveBeenCalled();
  });

  test('without a camera, when it has a state to show on the banner', () => {
    expect(hearing({ entity: 'binary_sensor.person' }, house(person('off')), house(person('on'))).raised).not.toHaveBeenCalled();
    expect(hearing({ entity: 'event.bell' }, house(bell(3600)), house(bell(0))).raised).toHaveBeenCalledOnce();
  });
});

describe('it goes away', () => {
  test('by itself, after as long as its alert says', () => {
    const { calls, host } = hearing({ ...onPerson, seconds: 15 }, house(person('off')), house(person('on')));
    vi.advanceTimersByTime(14_000);
    expect(calls.up).toHaveLength(1);
    host.requestUpdate.mockClear();
    vi.advanceTimersByTime(1100);
    expect(calls.up).toHaveLength(0);
    expect(host.requestUpdate).toHaveBeenCalledOnce();
  });

  test('only when closed, with 0', () => {
    const { calls } = hearing({ ...onPerson, seconds: 0 }, house(person('off')), house(person('on')));
    vi.advanceTimersByTime(3600_000);
    expect(calls.up).toHaveLength(1);
    calls.dismiss(calls.up[0].key);
    expect(calls.up).toHaveLength(0);
  });

  test('with the alert it came from', () => {
    const { calls } = hearing(onPerson, house(person('off')), house(person('on')));
    calls.watch(house(person('on')), []);
    expect(calls.up).toHaveLength(0);
  });

  test('to the one before it, when two are up', () => {
    const calls = new Calls(fakeHost());
    const alerts = [onPerson, { ...onBell, camera: 'camera.gate' }];
    calls.watch(house(person('off'), bell(3600)), alerts);
    calls.watch(house(person('on'), bell(3600)), alerts);
    calls.watch(house(person('on'), bell(0)), alerts);
    expect(calls.up.map((c) => c.camera)).toEqual(['camera.gate', 'camera.door']);
    calls.dismiss(calls.up[0].key);
    expect(calls.up.map((c) => c.camera)).toEqual(['camera.door']);
  });
});

test('the banner stays while an alert is on, and opens its camera', () => {
  expect(activeAlerts(house(person('on')), [onPerson])).toMatchObject([{ entity: 'binary_sensor.person', camera: 'camera.door' }]);
  expect(activeAlerts(house(bell(0)), [onBell])).toEqual([]);
});

test('when an alert shows, in words', () => {
  const hass = house(bell(0), person('on'), entity('input_button.ring', 'unknown'));
  expect(alertWhen(hass, onBell)).toBe('Each time it happens');
  expect(alertWhen(hass, { ...onBell, state: ['ring', 'knock'] })).toBe('Each time: ring or knock');
  expect(alertWhen(hass, { entity: 'input_button.ring' })).toBe('Each time it’s pressed');
  expect(alertWhen(hass, onPerson)).toBe('While on');
});

test('alerts are written as short as they can be', () => {
  expect(compactAlert({ entity: 'lock.door', camera: undefined })).toBe('lock.door');
  const { list } = editAlerts(['lock.door', onBell], 0, { type: 'change', detail: { entity: 'lock.door', camera: 'camera.door' } });
  expect(list).toEqual([{ entity: 'lock.door', camera: 'camera.door' }, onBell]);
  const config = { type: 'x', pages: [], alerts: ['lock.door'] } as unknown as LuxFrameConfig;
  expect(setAlerts(config, editAlerts(['lock.door'], 0, { type: 'remove' }).list)).not.toHaveProperty('alerts');
});
