import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import { checkConfig } from '../src/frame/check';
import { appearance, cardTheme } from '../src/frame/look';
import { clockTime, doing, isAsleep, roomDevices, roomKind, roomNow, type RoomNow } from '../src/rooms/devices';
import { ROOM_KINDS, guessRoom } from '../src/rooms/kinds';
import { renderScene } from '../src/story/rooms';
import { arrange, stageFor } from '../src/story/stage';
import '../src/tiles/room';
import type { LuxFrameRoomTile } from '../src/tiles/room';
import type { HassEntity, LuxFrameConfig, RoomKind, RoomTileConfig } from '../src/types';
import { entity, hassWith } from './helpers';

const configOf = (over: Partial<LuxFrameConfig>) =>
  ({ type: 'custom:luxframe-card', pages: [{ type: 'grid', tiles: [] }], ...over }) as LuxFrameConfig;

/** A house whose entities are all in one area, but for those marked `elsewhere`. */
function house(name: string, ...entities: HassEntity[]) {
  const { hass, callService } = hassWith(...entities);
  hass.areas = { here: { area_id: 'here', name } };
  hass.entities = Object.fromEntries(
    entities.filter((e) => !e.attributes.elsewhere).map((e) => [e.entity_id, { entity_id: e.entity_id, area_id: 'here' }]),
  ) as typeof hass.entities;
  return { hass, callService };
}

const room = (over: Partial<RoomTileConfig> = {}): RoomTileConfig => ({ type: 'room', area: 'here', ...over });

describe('the theme', () => {
  test('LuxFrame’s unless another is chosen', () => {
    expect(cardTheme(configOf({}))).toBe('luxframe');
    expect(cardTheme(configOf({ card_theme: 'storybook' }))).toBe('storybook');
    expect(cardTheme(configOf({ card_theme: 'nothing' }))).toBe('nothing');
  });

  test('`theme: ha` still means Home Assistant’s, unless a card_theme says otherwise', () => {
    expect(cardTheme(configOf({ theme: 'ha' }))).toBe('ha');
    expect(cardTheme(configOf({ theme: 'ha', card_theme: 'storybook' }))).toBe('storybook');
    expect(appearance(configOf({ theme: 'ha', card_theme: 'storybook' }))).toBe('auto');
  });

  test('light or dark is its own setting, except in a Home Assistant theme', () => {
    expect(appearance(configOf({ card_theme: 'storybook', theme: 'dark' }))).toBe('dark');
    expect(appearance(configOf({ card_theme: 'ha', theme: 'dark' }))).toBe('auto');
  });

  test('one there isn’t is refused', () => {
    expect(() => checkConfig(configOf({ card_theme: 'comic' as 'ha' }))).toThrow('Unknown card_theme "comic"');
    for (const card_theme of ['storybook', 'nothing'] as const) expect(() => checkConfig(configOf({ card_theme, theme: 'light' }))).not.toThrow();
  });
});

describe('which room it is', () => {
  test.each([
    ['Living Room', 'living'],
    ['Dining', 'dining'],
    ['Kitchen', 'kitchen'],
    ['Foyer', 'foyer'],
    ['Entry', 'foyer'],
    ['Back Deck', 'deck'],
    ['Outdoor', 'deck'],
    ['Back Yard', 'deck'],
    ['Garden', 'deck'],
    ['Garten', 'deck'],
    ['Jardin', 'deck'],
    ['Giardino', 'deck'],
    ['Achtertuin', 'deck'],
    ['Kids’ Bedroom', 'kids'],
    ['Study', 'study'],
    ['Guest', 'guest'],
    ['Master Bedroom', 'master'],
    ['Washroom', 'washroom'],
    ['Guest Bathroom', 'washroom'],
    ['Wohnzimmer', 'living'],
    ['Gästezimmer', 'guest'],
    ['Esszimmer', 'dining'],
    ['Terrasse', 'deck'],
    ['Chambre d’amis', 'guest'],
    ['Salle de bain', 'washroom'],
    ['Habitación de invitados', 'guest'],
    ['Balcón', 'deck'],
    ['Cocina', 'kitchen'],
    ['Camera da letto', 'master'],
    ['Cameretta', 'kids'],
    ['Woonkamer', 'living'],
    ['Badkamer', 'washroom'],
    ['Werkkamer', 'study'],
  ])('%s is the %s', (name, kind) => expect(guessRoom(name)).toBe(kind));

  test.each(['Garage', 'Upstairs', 'Laundry', 'Workshop', ''])('“%s” is a plain one', (name) => {
    expect(guessRoom(name)).toBeUndefined();
    expect(roomKind(house(name).hass, room())).toBe('plain');
  });

  test('one chosen wins, and needs no area', () => {
    expect(roomKind(house('Kitchen').hass, room({ room: 'study' }))).toBe('study');
    expect(roomKind(house('Kitchen').hass, { type: 'room', room: 'deck' })).toBe('deck');
  });
});

describe('what’s in it', () => {
  const things = [
    entity('light.lamp', 'on', { brightness: 128 }),
    entity('light.ceiling', 'off'),
    entity('fan.ceiling', 'on', { percentage: 50 }),
    entity('media_player.sonos', 'playing', { friendly_name: 'Sonos' }),
    entity('media_player.lg', 'on', { friendly_name: 'LG TV' }),
    entity('sensor.temp', '20.5', { device_class: 'temperature' }),
    entity('climate.radiator', 'heat', { hvac_action: 'heating', current_temperature: 19 }),
    entity('cover.garage', 'open', { device_class: 'garage' }),
    entity('cover.curtains', 'open', { device_class: 'curtain', current_position: 40 }),
    entity('binary_sensor.motion', 'off', { device_class: 'motion' }),
    entity('binary_sensor.presence', 'on', { device_class: 'occupancy' }),
    entity('vacuum.robot', 'cleaning'),
    entity('light.porch', 'on', { elsewhere: true }),
  ];

  test('each device is found in the area', () => {
    const { hass } = house('Living Room', ...things);
    expect(roomDevices(hass, room())).toEqual({
      lights: ['light.lamp', 'light.ceiling'],
      fan: 'fan.ceiling',
      temperature: 'sensor.temp',
      thermostat: 'climate.radiator',
      tv: 'media_player.lg',
      speaker: 'media_player.sonos',
      vacuum: 'vacuum.robot',
      blinds: 'cover.curtains',
      occupancy: 'binary_sensor.presence',
    });
  });

  test('or chosen, or left out', () => {
    const { hass } = house('Living Room', ...things);
    const found = roomDevices(hass, room({ lights: ['light.porch'], fan: false, occupancy: 'binary_sensor.motion' }));
    expect(found.lights).toEqual(['light.porch']);
    expect(found.fan).toBeUndefined();
    expect(found.occupancy).toBe('binary_sensor.motion');
  });

  test('without an area, it’s only what’s chosen', () => {
    const { hass } = house('Living Room', ...things);
    expect(roomDevices(hass, { type: 'room', room: 'deck', lights: ['light.porch'] })).toEqual({ lights: ['light.porch'] });
  });

  test('and does what they do', () => {
    const { hass } = house('Living Room', ...things);
    const devices = roomDevices(hass, room());
    const now = roomNow(hass, room(), devices);
    expect(now.lamp).toBeCloseTo(0.5, 1);
    expect(now.fan).toBeCloseTo(1.8);
    expect(now).toMatchObject({
      on: 1, temperature: 20.5, climate: 'heating', tv: true, speaker: true, vacuum: 'cleaning', blinds: 0.4, occupied: true, asleep: false,
    });
    expect(doing(now, devices, room())).toEqual(['Heating', 'Cleaning', 'Occupied', 'TV on', 'Music playing', '1 light on']);
  });

  test('a thermostat that’s only set to heat isn’t heating, and lends its temperature', () => {
    const { hass } = house('Study', entity('climate.a', 'heat', { hvac_action: 'idle', current_temperature: 19 }));
    const now = roomNow(hass, room(), roomDevices(hass, room()));
    expect(now.climate).toBeUndefined();
    expect(now.temperature).toBe(19);
    expect(roomNow(hass, room({ temperature: false }), roomDevices(hass, room({ temperature: false }))).temperature).toBeUndefined();
  });
});

describe('someone asleep', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const at = (time: string) => vi.setSystemTime(new Date(`2026-03-03T${time}:00`));
  const { hass } = house('Guest Room', entity('binary_sensor.bed', 'on'));

  test('from 10 to 7, over midnight', () => {
    for (const [time, asleep] of [['21:59', false], ['22:00', true], ['03:00', true], ['07:01', false]] as const) {
      at(time);
      expect(isAsleep(hass, room(), undefined), time).toBe(asleep);
    }
  });

  test('or between the hours set', () => {
    at('20:30');
    expect(isAsleep(hass, room({ sleep_from: '20:00' }), undefined)).toBe(true);
  });

  test('not where it’s turned off, or there’s no bed', () => {
    at('03:00');
    expect(isAsleep(hass, room({ sleep: 'never' }), undefined)).toBe(false);
    expect(isAsleep(house('Kitchen').hass, room(), undefined)).toBe(false);
  });

  test('or while a sensor’s on, whatever the hours', () => {
    at('12:00');
    expect(isAsleep(hass, room({ sleep: 'sensor' }), 'binary_sensor.bed')).toBe(true);
    at('03:00');
    expect(isAsleep(hass, room({ sleep: 'sensor' }), undefined)).toBe(false);
  });

  test('a time YAML took for a number is still a time', () => {
    expect(clockTime(1320)).toBe('22:00');
    expect(clockTime(425)).toBe('07:05');
    expect(clockTime('22:00')).toBe('22:00');
    expect(clockTime('late')).toBeUndefined();
  });
});

describe('fitting a card', () => {
  const piece = (w: number, first: number) => ({ w, first, draw: () => [] });
  const pieces = [piece(60, 3), piece(200, 1), piece(40, 1), piece(80, 2)];
  const widths = (width: number) => arrange({ pieces, pad: 10, gap: 10 }, width).at.map(([p]) => p.w);

  test('takes the furniture there’s width for, in order', () => {
    expect(widths(300)).toEqual([200, 40]);
    expect(widths(370)).toEqual([200, 40, 80]);
    expect(widths(600)).toEqual([60, 200, 40, 80]);
  });

  test('draws it smaller when even the least doesn’t fit, and never past the edges', () => {
    expect(arrange({ pieces, pad: 10, gap: 10 }, 135).scale).toBeCloseTo(0.5);
    for (const width of [135, 300, 370, 600, 1200]) {
      const { at, scale } = arrange({ pieces, pad: 10, gap: 10 }, width);
      const [last, x] = at[at.length - 1];
      expect(at[0][1]).toBeGreaterThanOrEqual(9.9);
      expect((x + last.w) * scale).toBeLessThanOrEqual(width);
    }
  });

  test('leaves the floor high enough for the buttons', () => {
    for (const height of [130, 210, 400]) {
      const { bottom, scale } = stageFor(300, height);
      expect((bottom - 222) * scale).toBeGreaterThanOrEqual(50);
    }
  });
});

describe('drawing a room', () => {
  const now: RoomNow = { on: 1, lamp: 1, fan: 1.8, tv: true, speaker: true, vacuum: 'cleaning', asleep: true };

  function drawn(kind: RoomKind, width: number, height: number, dense: number) {
    const stage = stageFor(width, height, dense);
    const at = document.createElement('div');
    render(renderScene(kind, now, stage, [60, 160], 100), at);
    return { at, stage };
  }

  test('each kind has a drawing of its own', () => {
    const scenes = ROOM_KINDS.map(({ value: kind }) => drawn(kind, 300, 276, 1).at.innerHTML.replace(/<!--.*?-->/g, ''));
    expect(new Set(scenes).size).toBe(11);
  });

  // Whatever the size, so that no edge is a blur between two pixels.
  test.each([
    [428, 276, 1],
    [301.5, 197, 2],
    [187, 233, 1.5],
    [640, 411, 1.35],
  ])('has its straight edges on the screen’s pixels, at %d by %d and %d', (width, height, dense) => {
    const whole = (n: number) => Math.abs(n - Math.round(n)) < 1e-6;
    for (const { value: kind } of ROOM_KINDS) {
      const { at, stage } = drawn(kind, width, height, dense);
      const group = at.querySelector('.pieces')!;
      const grain = stage.grain * Number(/scale\(([\d.e-]+)\)/.exec(group.getAttribute('transform')!)![1]);
      const edges = [...group.querySelectorAll(':scope > rect')].flatMap((rect) => {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((name) => Number(rect.getAttribute(name)));
        return [x * grain, (x + w) * grain, (y - 222) * grain, (y + h - 222) * grain];
      });
      expect(edges.length).toBeGreaterThan(8);
      expect(edges.filter((n) => !whole(n))).toEqual([]);
    }
  });
});

describe.each(['luxframe', 'storybook', 'nothing'] as const)('its card, in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));
  afterEach(() => {
    document.body.replaceChildren();
    useCardTheme('luxframe');
  });

  async function tileOf(config: RoomTileConfig, ...entities: HassEntity[]) {
    const { hass, callService } = house('Guest Room', ...entities);
    const tile = document.createElement('luxframe-room-tile') as LuxFrameRoomTile;
    tile.hass = hass;
    tile.config = config;
    document.body.append(tile);
    await tile.updateComplete;
    const name = () => tile.renderRoot.querySelector('.name, .nt-name')?.textContent?.trim();
    const button = (which: string) => tile.renderRoot.querySelector(`.work.${which}`) as HTMLButtonElement | null;
    return { tile, callService, button, name };
  }

  test('is drawn only in Storybook', async () => {
    const { tile, name } = await tileOf(room(), entity('light.a', 'off'));
    expect(!!tile.renderRoot.querySelector('.scene')).toBe(theme === 'storybook');
    expect(name()).toBe('Guest Room');
  });

  test('a picture of its own wins', async () => {
    const { tile } = await tileOf(room({ image: '/local/guest.jpg' }), entity('light.a', 'off'));
    expect(tile.renderRoot.querySelector('.scene')).toBeNull();
    expect(tile.renderRoot.querySelector('.pictures img')).not.toBeNull();
  });

  test('one button turns every light on, and shows it at once', async () => {
    const { tile, callService, button } = await tileOf(room(), entity('light.a', 'off'), entity('light.b', 'off'));
    expect(button('fan')).toBeNull();
    button('light')!.click();
    await tile.updateComplete;
    expect(callService).toHaveBeenCalledExactlyOnceWith('light', 'turn_on', { entity_id: ['light.a', 'light.b'] });
    expect(button('light')!.getAttribute('aria-pressed')).toBe('true');
  });

  test('and those that are on, off', async () => {
    const { callService, button } = await tileOf(room(), entity('light.a', 'on'), entity('light.b', 'off'));
    button('light')!.click();
    expect(callService).toHaveBeenCalledExactlyOnceWith('light', 'turn_off', { entity_id: ['light.a'] });
  });

  test('a lamp on a smart plug goes with them', async () => {
    const { callService, button } = await tileOf(
      room({ lights: ['light.a', 'switch.plug'] }), entity('light.a', 'off'), entity('switch.plug', 'off'),
    );
    button('light')!.click();
    expect(callService).toHaveBeenCalledExactlyOnceWith('homeassistant', 'turn_on', { entity_id: ['light.a', 'switch.plug'] });
  });

  test('the other works the fan', async () => {
    const { tile, callService, button } = await tileOf(room(), entity('fan.a', 'off'));
    expect(button('light')).toBeNull();
    button('fan')!.click();
    await tile.updateComplete;
    expect(callService).toHaveBeenCalledExactlyOnceWith('fan', 'turn_on', { entity_id: ['fan.a'] });
    expect(button('fan')!.getAttribute('aria-pressed')).toBe('true');
    if (theme === 'storybook') expect(tile.renderRoot.querySelector('.turning .blades')).not.toBeNull();
  });

  test('an area there isn’t says so; one with none is named for its kind', async () => {
    expect((await tileOf(room({ area: 'attic' }))).tile.renderRoot.textContent).toContain('No room “attic”');
    expect((await tileOf({ type: 'room', room: 'deck' })).name()).toBe('Deck');
  });
});
