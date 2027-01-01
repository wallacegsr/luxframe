import { render } from 'lit';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import '../src/detail/views';
import type { LuxFrameLightsView } from '../src/detail/views';
import '../src/editor/tile-editor';
import type { LuxFrameTileEditor } from '../src/editor/tile-editor';
import { groupLight, groupName, lightsOf, saidOnce } from '../src/lights';
import { bulb } from '../src/nothing/gauges';
import { lampsFor, type LampKind } from '../src/story/lights';
import '../src/tile';
import '../src/tiles/lights';
import { planFor, type LuxFrameLightsTile } from '../src/tiles/lights';
import type { HassEntity, HomeAssistant, LightsTileConfig } from '../src/types';
import { entity, hassWith } from './helpers';

const group = (over: Partial<LightsTileConfig> = {}): LightsTileConfig => ({ type: 'lights', ...over });
const light = (id: string, state: string, name: string, more: Record<string, unknown> = {}): HassEntity => entity(`light.${id}`, state, { friendly_name: name, ...more });

const LIGHTS = [
  light('couch', 'on', 'Couch Light', { brightness: 128 }),
  light('tv', 'off', 'TV Light'),
  light('buffet', 'off', 'Buffet Light'),
  light('motion', 'on', 'TV Room Motion Lights', { brightness: 255 }),
];
const IDS = LIGHTS.map((s) => s.entity_id);

/** A house with these in its TV room, and nothing in its attic. */
function house(...states: HassEntity[]) {
  const { hass, callService } = hassWith(...states);
  hass.areas = { tv_room: { area_id: 'tv_room', name: 'TV Room' }, attic: { area_id: 'attic', name: 'Attic' } };
  hass.entities = Object.fromEntries(states.map((s) => [s.entity_id, { entity_id: s.entity_id, area_id: 'tv_room' }])) as HomeAssistant['entities'];
  return { hass, callService };
}

afterEach(() => {
  document.body.replaceChildren();
  useCardTheme('luxframe');
});

describe('which lights they are', () => {
  const all = light('tv_room', 'on', 'TV Room', { entity_id: IDS });

  test('every one in the area, whatever else is', () => {
    const { hass } = house(...LIGHTS, entity('switch.fan', 'on'), entity('sensor.lux', '40'));
    expect([...lightsOf(hass, group({ area: 'tv_room' }))].sort()).toEqual([...IDS].sort());
    expect(lightsOf(hass, group({ area: 'attic' }))).toEqual([]);
    expect(lightsOf(hass, group())).toEqual([]);
  });

  test('those it names, in their order, over the area’s', () => {
    const { hass } = house(...LIGHTS);
    const lights = ['light.tv', { entity: 'light.couch', name: 'Sofa' }];
    expect(lightsOf(hass, group({ area: 'tv_room', lights }))).toEqual(lights);
    expect(lightsOf(hass, group({ lights: 'light.tv' }))).toEqual(['light.tv']);
  });

  test('a group on its own is what’s in it, and beside its lights it’s left out', () => {
    const { hass } = house(...LIGHTS, all);
    expect(lightsOf(hass, group({ lights: 'light.tv_room' }))).toEqual(IDS);
    expect(lightsOf(hass, group({ lights: ['light.tv_room', 'light.tv'] }))).toEqual(['light.tv_room', 'light.tv']);
    expect(lightsOf(hass, group({ area: 'tv_room' }))).not.toContain('light.tv_room');
    expect(lightsOf(house(all).hass, group({ area: 'tv_room' }))).toEqual(IDS);
  });

  test('called what it’s told, else its area, its group or the room they’re all in', () => {
    const { hass } = house(...LIGHTS, all);
    const names = [{ name: 'Film', area: 'tv_room' }, { area: 'tv_room' }, { lights: 'light.tv_room' }, { lights: IDS }, { lights: ['light.tv', 'light.elsewhere'] }, {}];
    expect(names.map((over) => groupName(hass, group(over)))).toEqual(['Film', 'TV Room', 'TV Room', 'TV Room', 'Lights', 'Lights']);
  });
});

test('a light goes without the tile’s name before its own, unless that’s what it’s called there', () => {
  // In no area, whose name would go too.
  const { hass } = hassWith(...LIGHTS);
  expect(groupLight(hass, 'light.motion').name).toBe('TV Room Motion Lights');
  expect(groupLight(hass, 'light.motion', ['TV Room']).name).toBe('Motion Lights');
  expect(groupLight(hass, 'light.motion', ['TV Roo']).name).toBe('TV Room Motion Lights');
  expect(groupLight(hass, 'light.tv', ['TV Room']).name).toBe('TV Light');
  expect(groupLight(hass, { entity: 'light.motion', name: 'TV Room Motion' }, ['TV Room']).name).toBe('TV Room Motion');
});

describe('lights that each have an area of their own, called what they are', () => {
  /** "Ladder Light" in Ladder, "Couch Light" in Couch. */
  const apart = () => {
    const { hass } = house(light('couch', 'on', 'Couch Light'), light('ladder', 'on', 'Ladder Light'));
    hass.areas = { couch: { area_id: 'couch', name: 'Couch' }, ladder: { area_id: 'ladder', name: 'Ladder' } };
    hass.entities = { 'light.couch': { entity_id: 'light.couch', area_id: 'couch' }, 'light.ladder': { entity_id: 'light.ladder', area_id: 'ladder' } };
    return hass;
  };
  const namesIn = (hass: HomeAssistant, config: LightsTileConfig) =>
    lightsOf(hass, config).map((ref) => groupLight(hass, ref, saidOnce(hass, config)).name);

  test('keep their whole names, which say which lamp each is', () => {
    const names = namesIn(apart(), group({ lights: ['light.couch', 'light.ladder'] }));
    expect(names).toEqual(['Couch Light', 'Ladder Light']);
    expect(lampsFor(names)).toEqual(['couch', 'ladder']);
    // Not "Light", even where the tile says the rest.
    expect(namesIn(apart(), group({ area: 'ladder' }))).toEqual(['Ladder Light']);
  });

  test('and go without the room’s when they’re all in one, whatever the tile is called', () => {
    const { hass } = house(...LIGHTS);
    expect(namesIn(hass, group({ name: 'Film', lights: ['light.motion', 'light.tv'] }))).toEqual(['Motion Lights', 'TV Light']);
    expect(namesIn(hass, group({ name: 'TV', lights: ['light.motion'] }))).toEqual(['Motion Lights']);
  });

  test('have them in the sheet the tile opens', async () => {
    const view = Object.assign(document.createElement('luxframe-lights-view') as LuxFrameLightsView, { hass: apart(), config: group({ lights: ['light.couch', 'light.ladder'] }) });
    document.body.append(view);
    await view.updateComplete;
    const tiles = [...view.renderRoot.querySelectorAll('luxframe-tile')] as Array<Element & { entity: unknown }>;
    expect(tiles.map((tile) => tile.entity)).toEqual([{ entity: 'light.couch', name: 'Couch Light' }, { entity: 'light.ladder', name: 'Ladder Light' }]);
  });

  test('are under them in the settings', async () => {
    const editor = Object.assign(document.createElement('luxframe-tile-editor') as LuxFrameTileEditor, { hass: apart(), tile: group({ lights: ['light.couch'] }) });
    document.body.append(editor);
    await editor.updateComplete;
    const said = [...editor.renderRoot.querySelectorAll('.line-text')].map((el) => el.textContent);
    expect(said).toContain('Couch Light');
    expect([...editor.renderRoot.querySelectorAll('option')].find((o) => o.value === 'light.ladder')?.textContent).toBe('Ladder Light');
  });
});

test('a light is as bright as it’s up, in its own color, and gone when it can’t be reached', () => {
  const { hass } = house(light('a', 'on', 'A', { brightness: 128, rgb_color: [255, 0, 80], color_mode: 'rgb' }), light('b', 'off', 'B'), light('c', 'unavailable', 'C'));
  const [a, b, c, d] = ['light.a', 'light.b', 'light.c', 'light.d'].map((id) => groupLight(hass, id));
  expect([a.on, a.glow, b.on, b.level, b.glow]).toEqual([true, 'rgb(255 0 80)', false, 0, undefined]);
  expect(a.level).toBeCloseTo(0.5, 1);
  expect([a, b, c, d].map((l) => l.gone)).toEqual([false, false, true, true]);
});

describe('how they’re laid out', () => {
  test('as rows while they fit, then as buttons, then not at all', () => {
    expect(planFor(4, 260, 340)).toEqual({ kind: 'rows', columns: 1, shown: 4 });
    expect(planFor(4, 560, 110)).toEqual({ kind: 'rows', columns: 2, shown: 4 });
    expect(planFor(4, 260, 110)).toEqual({ kind: 'packed', columns: 2, shown: 4 });
    expect(planFor(4, 260, 30).kind).toBe('none');
    expect(planFor(0, 260, 340).kind).toBe('none');
  });

  test('with the last one’s place for how many more there are', () => {
    const plan = planFor(12, 260, 110);
    expect(plan.kind).toBe('packed');
    expect(plan.shown).toBe(3);
  });

  test('never in more room than there is', () => {
    for (let count = 1; count <= 14; count++)
      for (let width = 100; width <= 1200; width += 50)
        for (let height = 20; height <= 800; height += 60) {
          const { kind, columns, shown } = planFor(count, width, height);
          if (kind === 'none') continue;
          const rows = Math.ceil((shown + (shown < count ? 1 : 0)) / columns);
          const at = `${count} in ${width} × ${height}`;
          expect(rows * 44 + (rows - 1) * 6, at).toBeLessThanOrEqual(height);
          expect(shown, at).toBeGreaterThan(0);
          expect(shown, at).toBeLessThanOrEqual(count);
          if (kind === 'rows') expect((width - (columns - 1) * 6) / columns, at).toBeGreaterThanOrEqual(190);
        }
  });
});

describe('which lamp each is in Storybook', () => {
  test.each<[string, LampKind]>([
    ['Couch Light', 'couch'],
    ['TV Light', 'telly'],
    ['Buffet Light', 'buffet'],
    ['Motion Lights', 'spots'],
    ['TV Room Motion Lights', 'spots'],
    ['Ladder Light', 'ladder'],
    ['Queen Light', 'bedside'],
    ['Floor lamp', 'floor'],
    ['Christmas tree', 'tree'],
    ['Sofalampe', 'couch'],
    ['Lampe du canapé', 'couch'],
  ])('%s is a %s', (name, kind) => {
    expect(lampsFor([name])).toEqual([kind]);
  });

  test('a different one for each that doesn’t say, and none that’s there already', () => {
    const kinds = lampsFor(['Iceland', 'Couch Light', 'North', 'South', 'East']);
    expect(kinds[1]).toBe('couch');
    expect(new Set(kinds).size).toBe(5);
    expect(lampsFor(Array.from({ length: 20 }, (_, i) => `No. ${i}`))).toHaveLength(20);
  });
});

test('a bulb in dots is as full as they’re up, with its rays out when they’re off', () => {
  const dots = (level: number) => {
    const at = document.createElement('div');
    render(bulb(level), at);
    return ['.hot', '.unlit'].map((path) => at.querySelector(path)!.getAttribute('d')!.split('M').length - 1);
  };
  const [off, low, half, full] = [0, 0.01, 0.5, 1].map(dots);
  expect(off[0]).toBe(0);
  expect(full[1]).toBe(0);
  expect(low[0]).toBeGreaterThan(0);
  expect(half[0]).toBeGreaterThan(low[0]);
  expect(full[0]).toBeGreaterThan(half[0]);
  for (const [hot, unlit] of [low, half, full]) expect(hot + unlit).toBe(off[1]);
});

type Box = [width: number, height: number, dense: number];
const LARGE: Box = [285, 419, 1];

/** The tile, as large as it's said to be. */
async function tileOf(hass: HomeAssistant, config: Partial<LightsTileConfig> = { area: 'tv_room' }, box: Box = LARGE) {
  const tile = Object.assign(document.createElement('luxframe-lights-tile') as LuxFrameLightsTile, { hass, config: group(config) });
  document.body.append(tile);
  await tile.updateComplete;
  const { _story, _dots } = tile as unknown as Record<'_story' | '_dots', { box: Box }>;
  _story.box = _dots.box = box;
  tile.requestUpdate();
  await tile.updateComplete;
  const all = (what: string) => [...tile.renderRoot.querySelectorAll<HTMLElement>(what)];
  const opened = vi.fn();
  tile.addEventListener('luxframe-open-detail', (e) => {
    e.preventDefault();
    opened((e as CustomEvent).detail);
  });
  return { tile, all, opened, text: () => tile.renderRoot.textContent!.replace(/\s+/g, ' ') };
}

describe.each(['luxframe', 'storybook', 'nothing', 'ha'] as const)('the tile in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));

  const checked = (els: HTMLElement[]) => els.map((el) => el.getAttribute('aria-checked') === 'true');

  test('has a switch for each and one for all, which do it at once', async () => {
    const { hass, callService } = house(...LIGHTS);
    const { tile, all, opened } = await tileOf(hass, { lights: IDS });
    const each = () => all('.light .switch');
    expect(checked(each())).toEqual([true, false, false, true]);
    expect(each().map((el) => el.getAttribute('aria-label'))).toEqual(['Couch Light', 'TV Light', 'Buffet Light', 'Motion Lights']);

    each()[1].click();
    await tile.updateComplete;
    expect(callService).toHaveBeenLastCalledWith('light', 'turn_on', { entity_id: ['light.tv'] });
    expect(checked(each())).toEqual([true, true, false, true]);

    const [master] = all('.switch.all');
    expect(checked([master])).toEqual([true]);
    master.click();
    await tile.updateComplete;
    expect(callService).toHaveBeenLastCalledWith('light', 'turn_off', { entity_id: ['light.couch', 'light.tv', 'light.motion'] });
    expect(checked([...each(), ...all('.switch.all')])).toEqual([false, false, false, false, false]);

    all('.switch.all')[0].click();
    expect(callService).toHaveBeenLastCalledWith('light', 'turn_on', { entity_id: IDS });
    expect(opened).not.toHaveBeenCalled();
  });

  test('goes back to how it was when Home Assistant won’t', async () => {
    const { hass, callService } = house(...LIGHTS);
    callService.mockRejectedValue(new Error('no'));
    const { tile, all } = await tileOf(hass, { lights: IDS });
    all('.light .switch')[1].click();
    await new Promise((done) => setTimeout(done));
    await tile.updateComplete;
    expect(checked(all('.light .switch'))).toEqual([true, false, false, true]);
  });

  test('leaves alone what it can’t reach', async () => {
    const { hass, callService } = house(light('a', 'unavailable', 'A'), light('b', 'off', 'B'));
    const { all } = await tileOf(hass, { lights: ['light.a', 'light.b', 'light.none'] });
    expect(all('.light .switch').map((el) => (el as HTMLButtonElement).disabled)).toEqual([true, false, true]);
    all('.switch.all')[0].click();
    expect(callService).toHaveBeenCalledExactlyOnceWith('light', 'turn_on', { entity_id: ['light.b'] });
  });

  test('lamps on smart plugs go with the lights', async () => {
    const { hass, callService } = house(light('a', 'off', 'A'), entity('switch.b', 'off', { friendly_name: 'B' }));
    const { all } = await tileOf(hass, { lights: ['light.a', 'switch.b'] });
    all('.switch.all')[0].click();
    expect(callService).toHaveBeenCalledExactlyOnceWith('homeassistant', 'turn_on', { entity_id: ['light.a', 'switch.b'] });
  });

  test('opens a light by its name, and all of them from anywhere else', async () => {
    const { hass } = house(...LIGHTS);
    const { all, opened } = await tileOf(hass, { lights: IDS });
    all('.light-open')[2].click();
    expect(opened).toHaveBeenLastCalledWith({ entityId: 'light.buffet', anchor: undefined });
    // The card itself is a button only where nothing in it is.
    const [card] = all('.group, .story, .nt');
    card.setPointerCapture = () => {};
    card.click();
    expect(opened).toHaveBeenLastCalledWith({ view: { title: 'TV Room', tile: group({ lights: IDS }) } });
  });

  test.each<[string, Box]>([
    ['small', [285, 202, 1]],
    ['on a phone', [170, 202, 1]],
    ['high and narrow', [170, 419, 1]],
    ['wide', [585, 202, 1]],
    ['medium', [585, 419, 1]],
    ['large', [1185, 419, 1]],
    ['tiny', [120, 90, 1]],
  ])('%s, every light shows or is one of those behind a button, and all can be switched', async (_size, box) => {
    const many = Array.from({ length: 9 }, (_, i) => light(`n${i}`, i % 2 ? 'on' : 'off', `Lamp ${i}`));
    for (const states of [many, LIGHTS, LIGHTS.slice(0, 1)]) {
      const { hass, callService } = house(...states);
      const { all, text } = await tileOf(hass, { lights: states.map((s) => s.entity_id) }, box);
      const shown = all('.light:not(.more), .stand:not(.more)').length;
      const [more] = all('.more');
      if (more) expect(more.textContent).toBe(`${states.length - shown} more`);
      else if (shown) expect(shown).toBe(states.length);
      expect(text()).toMatch(/TV Room/i);
      all('.switch.all, .work').at(0)!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      if (all('.switch.all').length) expect(callService).toHaveBeenCalledOnce();
    }
  });

  test('says so when there are none', async () => {
    const { hass } = house(...LIGHTS);
    expect((await tileOf(hass, {})).text()).toContain('Choose its lights');
    expect((await tileOf(hass, { area: 'attic' })).text()).toContain('No lights in Attic');
    expect((await tileOf(hass, { area: 'cellar' })).text()).toContain('No room “cellar”');
  });
});

test('each lamp in Storybook is lit as its own light is', async () => {
  useCardTheme('storybook');
  const { all } = await tileOf(house(...LIGHTS).hass, { lights: IDS });
  // Each twice: on the wall behind, and in front.
  const lit = all('.scene .lamp').map((el) => el.classList.contains('lit'));
  expect(lit).toHaveLength(8);
  expect(lit.filter(Boolean)).toHaveLength(4);
});

test('Nothing counts those that are on', async () => {
  useCardTheme('nothing');
  const { all, text } = await tileOf(house(...LIGHTS).hass, { lights: IDS }, [585, 419, 1]);
  expect(all('.bulb')).toHaveLength(1);
  expect(text()).toContain('2/4');
});

test('opened, it has a tile for each of them', async () => {
  const { hass, callService } = house(...LIGHTS);
  const view = Object.assign(document.createElement('luxframe-lights-view') as LuxFrameLightsView, { hass, config: group({ lights: [...IDS, 'light.none'] }) });
  document.body.append(view);
  await view.updateComplete;
  expect(view.renderRoot.querySelectorAll('luxframe-tile')).toHaveLength(4);
  view.renderRoot.querySelector<HTMLButtonElement>('.chip')!.click();
  expect(callService).toHaveBeenCalledExactlyOnceWith('light', 'turn_off', { entity_id: ['light.couch', 'light.motion'] });
});

describe('its settings', () => {
  async function settings(tile: LightsTileConfig, hass = house(...LIGHTS).hass) {
    const editor = Object.assign(document.createElement('luxframe-tile-editor') as LuxFrameTileEditor, { hass, tile });
    document.body.append(editor);
    await editor.updateComplete;
    const changed = vi.fn();
    editor.addEventListener('change', (e) => changed((e as CustomEvent).detail?.tile));
    /** The one of its lists that has this in it. */
    const choose = (value: string) => {
      const list = [...editor.renderRoot.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === value))!;
      list.value = value;
      list.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const press = (label: string) => editor.renderRoot.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
    /** What there is to add, by name, with the id each stands for. */
    const offered = () =>
      [...editor.renderRoot.querySelectorAll('select')]
        .flatMap((s) => [...s.options])
        .filter((o) => /^(light|switch|input_boolean)\./.test(o.value))
        .map((o) => `${o.textContent} = ${o.value}`);
    return { changed, choose, press, offered };
  }

  test('list each light once, and tell apart those with one name', async () => {
    const { hass } = house(
      light('buffet', 'on', 'Buffet Light'),
      // What Home Assistant leaves behind a switch it shows as a light.
      entity('switch.buffet', 'on', { friendly_name: 'Buffet Light' }),
      entity('switch.buffet_child_lock', 'off', { friendly_name: 'Buffet Child lock' }),
      light('ceiling', 'on', 'Ceiling'),
      light('ceiling_2', 'on', 'Ceiling'),
      light('lamp', 'on', 'Lamp'),
      entity('switch.lamp', 'on', { friendly_name: 'Lamp' }),
      light('spare', 'on', 'Spare'),
    );
    Object.assign(hass.entities!['switch.buffet'], { hidden: true });
    Object.assign(hass.entities!['switch.buffet_child_lock'], { entity_category: 'config' });
    Object.assign(hass.entities!['light.ceiling_2'], { area_id: 'attic' });
    // One that's hidden with nothing in its place, as a group's lights can be.
    Object.assign(hass.entities!['light.spare'], { hidden: true });
    expect((await settings(group(), hass)).offered()).toEqual([
      'Buffet Light = light.buffet',
      'Ceiling · Attic = light.ceiling_2',
      'Ceiling · TV Room = light.ceiling',
      'Lamp · TV Room · light.lamp = light.lamp',
      'Lamp · TV Room · switch.lamp = switch.lamp',
      'Spare = light.spare',
    ]);
  });

  test('choose an area, or some of its lights', async () => {
    const empty = await settings(group());
    empty.choose('tv_room');
    expect(empty.changed).toHaveBeenLastCalledWith(group({ area: 'tv_room' }));
    empty.choose('light.tv');
    expect(empty.changed).toHaveBeenLastCalledWith(group({ lights: ['light.tv'] }));

    const room = await settings(group({ area: 'tv_room' }));
    room.choose('some');
    const { lights } = room.changed.mock.lastCall![0] as LightsTileConfig;
    expect([...(lights as string[])].sort()).toEqual([...IDS].sort());
  });

  test('add one, move it up, and take it out, back to all of the area’s', async () => {
    const { changed, choose, press } = await settings(group({ area: 'tv_room', lights: ['light.tv', 'light.couch'] }));
    choose('light.buffet');
    expect(changed).toHaveBeenLastCalledWith(group({ area: 'tv_room', lights: ['light.tv', 'light.couch', 'light.buffet'] }));
    press('Move Couch Light up');
    expect(changed).toHaveBeenLastCalledWith(group({ area: 'tv_room', lights: ['light.couch', 'light.tv'] }));
    press('Remove TV Light');
    expect(changed).toHaveBeenLastCalledWith(group({ area: 'tv_room', lights: ['light.couch'] }));
    choose('all');
    expect(changed).toHaveBeenLastCalledWith(group({ area: 'tv_room' }));
  });
});
