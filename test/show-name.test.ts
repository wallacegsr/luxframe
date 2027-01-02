import { render } from 'lit';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import '../src/tile';
import '../src/tiles/calendar';
import '../src/tiles/home';
import '../src/tiles/laundry';
import '../src/tiles/lights';
import '../src/tiles/lock';
import '../src/tiles/media';
import { renderTile } from '../src/tiles/render';
import '../src/tiles/room';
import '../src/tiles/thermostat';
import { hasTitle } from '../src/tiles/title';
import '../src/tiles/widgets';
import type { GridTileConfig } from '../src/types';
import { entity, hassWith } from './helpers';

const named = (id: string, state: string, more: Record<string, unknown> = {}) => entity(id, state, { friendly_name: 'Juniper', ...more });
const STATES = [
  named('light.a', 'on', { supported_color_modes: ['brightness'], brightness: 120 }),
  named('climate.a', 'heat', { temperature: 21, current_temperature: 20, hvac_modes: ['off', 'heat'], min_temp: 7, max_temp: 30 }),
  named('scene.a', 'unknown'),
  named('sensor.a', '21.5', { unit_of_measurement: '°C', device_class: 'temperature' }),
  named('alarm_control_panel.a', 'disarmed'),
  named('timer.a', 'idle', { duration: '0:05:00' }),
  named('vacuum.a', 'docked'),
  named('input_number.a', '45', { min: 0, max: 100, step: 1 }),
  named('input_select.a', 'Home', { options: ['Home', 'Away'] }),
  named('lock.a', 'locked'),
  named('camera.a', 'idle'),
  named('todo.a', '2'),
  entity('sensor.power', '900', { unit_of_measurement: 'W', device_class: 'power' }),
  entity('sensor.washer', 'rinsing', { friendly_name: 'Washer' }),
  entity('calendar.a', 'off'),
];

/** One of every kind with a title in some theme, and what that is. */
const TILES: Array<[tile: GridTileConfig, title: string]> = [
  [{ entity: 'light.a' }, 'Juniper'],
  [{ type: 'switch', entity: 'light.a' }, 'Juniper'],
  [{ type: 'thermostat', entity: 'climate.a' }, 'Juniper'],
  [{ type: 'button', entity: 'scene.a' }, 'Juniper'],
  [{ type: 'sensor', entity: 'sensor.a' }, 'Juniper'],
  [{ type: 'alarm', entity: 'alarm_control_panel.a' }, 'Juniper'],
  [{ type: 'timer', entity: 'timer.a' }, 'Juniper'],
  [{ type: 'vacuum', entity: 'vacuum.a' }, 'Juniper'],
  [{ type: 'number', entity: 'input_number.a' }, 'Juniper'],
  [{ type: 'select', entity: 'input_select.a' }, 'Juniper'],
  [{ type: 'lock', entity: 'lock.a' }, 'Juniper'],
  [{ type: 'camera', entity: 'camera.a' }, 'Juniper'],
  [{ type: 'todo', entity: 'todo.a' }, 'Juniper'],
  [{ type: 'room', room: 'living', name: 'Den', lights: ['light.a'] }, 'Den'],
  [{ type: 'lights', lights: ['light.a'], name: 'Shelf' }, 'Shelf'],
  [{ type: 'laundry', washer: 'sensor.washer', dryer: false, name: 'Utility' }, 'Utility'],
  [{ type: 'energy', home: 'sensor.power', grid: 'sensor.power' }, 'Energy now'],
  [{ type: 'calendar', view: 'month' }, 'Calendar'],
  [{ type: 'calendar', view: 'week' }, 'Calendar'],
];

const hass = () => ({
  ...hassWith(...STATES).hass,
  callApi: vi.fn(async () => []),
  callWS: vi.fn(async () => ({ items: [] })),
});

/** A tile as a page draws it: what it says, and what it's called for a screen reader. */
async function drawn(tile: GridTileConfig) {
  const box = document.createElement('div');
  document.body.append(box);
  render(renderTile(hass() as never, tile, 'm'), box);
  const el = box.firstElementChild as any;
  await el.updateComplete;
  for (const card of [el._story, el._dots]) if (card) card.box = [585, 420, 1];
  el.requestUpdate();
  await el.updateComplete;
  return {
    says: el.renderRoot.textContent as string,
    called: [...el.renderRoot.querySelectorAll('[aria-label]')].map((e: Element) => e.getAttribute('aria-label')).join(' | '),
  };
}

afterEach(() => {
  useCardTheme('luxframe');
  document.body.replaceChildren();
});

describe.each(['luxframe', 'storybook', 'nothing', 'ha'] as const)('a title in %s', (theme) => {
  test.each(TILES.map(([tile, title]) => [`${tile.type ?? 'entity'}${'view' in tile ? `, ${tile.view}` : ''}`, tile, title] as const))('%s', async (_kind, tile, title) => {
    useCardTheme(theme);
    // The editor offers to turn off the ones there are.
    const shown = await drawn(tile);
    expect(shown.says.includes(title)).toBe(hasTitle(tile, theme, 'm'));
    const without = await drawn({ ...tile, show_name: false });
    expect(without.says).not.toContain(title);
    // It's read out as it was.
    expect(without.called).toBe(shown.called);
    if (hasTitle(tile, theme, 'm')) expect(without.called).toContain(title);
  });
});

test('a tile’s settings turn its title off and on again', async () => {
  const edit = async (tile: GridTileConfig | string) => {
    const editor = Object.assign(document.createElement('luxframe-tile-editor') as LuxFrameTileEditor, { hass: hass() as never, tile });
    document.body.append(editor);
    await editor.updateComplete;
    const changed = vi.fn();
    editor.addEventListener('change', (e) => changed((e as CustomEvent).detail?.tile));
    return { press: () => editor.renderRoot.querySelector<HTMLElement>('.switch[aria-label="Show it on the tile"]')?.click(), changed };
  };
  const on = await edit('light.a');
  on.press();
  expect(on.changed).toHaveBeenLastCalledWith({ type: 'entity', entity: 'light.a', show_name: false });
  const off = await edit({ entity: 'light.a', show_name: false });
  off.press();
  // And then it's as short as it was.
  expect(off.changed).toHaveBeenLastCalledWith('light.a');
  const none = await edit({ type: 'weather' });
  none.press();
  expect(none.changed).not.toHaveBeenCalled();
});
