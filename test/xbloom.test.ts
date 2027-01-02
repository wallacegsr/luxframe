import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useCardTheme } from '../src/card-theme';
import '../src/editor/customize';
import type { LuxFrameCustomize } from '../src/editor/customize';
import { alongDial } from '../src/nothing/gauges';
import { record } from '../src/pages/xbloom-studio/brewlog';
import '../src/pages/xbloom-studio/cards';
import type { LuxFrameXBloomCard } from '../src/pages/xbloom-studio/cards';
import '../src/pages/xbloom-studio/recipes';
import type { LuxFrameXBloomRecipes } from '../src/pages/xbloom-studio/recipes';
import type { Recipe } from '../src/pages/xbloom-studio/shared';
import type { LuxFrameSlider } from '../src/slider';
import { roomFor, typeFor } from '../src/themed';
import type { CardTheme, HassEntity, LuxFrameConfig, XBloomCardName } from '../src/types';
import { entity, finger, hassWith } from './helpers';

const DRAWN: CardTheme[] = ['storybook', 'nothing'];

const BLOOM = {
  dose_g: 16,
  water_ratio: 15.5,
  grinder_size: 58,
  cup_type: 2,
  pours: [
    { volume_ml: 50, temperature_c: 95, flow_rate: 3.2, pattern: 3, pause_s: 45 },
    { volume_ml: 100, temperature_c: 95, flow_rate: 3.5, pattern: 2, pause_s: 20 },
    { volume_ml: 98, temperature_c: 94, flow_rate: 3.5, pattern: 1, pause_s: 0 },
  ],
};
const SENCHA = { dose_g: 3, cup_type: 4, pours: [{ volume_ml: 120, temperature_c: 75 }, { volume_ml: 100, temperature_c: 80 }] };

type States = Record<string, [state: string, attributes?: Record<string, unknown>]>;

/** A machine with a recipe ready to brew. */
const READY: States = {
  'sensor.brew_status': ['idle'],
  'sensor.scale_weight': ['0.0'],
  'sensor.current_module': ['home'],
  'binary_sensor.recipe_ready': ['on', { preparing: false, reason: null }],
  'select.recipe': ['Bloom', { options: ['Bloom', 'Sencha'], ...BLOOM }],
  'select.brew_pattern': ['spiral', { options: ['centered', 'circular', 'spiral'] }],
  'select.coffee_lab_active_bag': ['Guji', { options: ['Guji', 'House blend'], remaining_g: 142 }],
  'number.brew_dose': ['16', { min: 5, max: 30, step: 0.5, unit_of_measurement: 'g' }],
  'number.brew_ratio': ['15.5', { min: 10, max: 20, step: 0.5 }],
  'number.brew_grind_size': ['58', { min: 1, max: 80, step: 1 }],
  'number.grind_size': ['50', { min: 1, max: 80, step: 1 }],
  'number.grind_speed': ['100', { min: 60, max: 120, step: 10, unit_of_measurement: 'rpm' }],
  'number.brew_volume': ['200', { min: 10, max: 240, step: 5, unit_of_measurement: 'ml' }],
  'number.brew_temperature': ['93', { min: 40, max: 98, step: 1, unit_of_measurement: '°C' }],
  'switch.use_grinder': ['on'],
  'button.start_brew': ['unknown'],
  'button.pause_brew': ['unknown'],
  'button.resume_brew': ['unknown'],
  'button.cancel_brew': ['unknown'],
  'button.cancel_preparation': ['unknown'],
  'button.tare_scale': ['unknown'],
  'button.go_to_grinder': ['unknown'],
  'button.back_to_home': ['unknown'],
  'button.grind': ['unknown'],
  'button.brew_standalone': ['unknown'],
};

const BREWING: States = {
  ...READY,
  'sensor.brew_status': ['brewing'],
  'sensor.scale_weight': ['124.0'],
  'sensor.current_recipe': ['Bloom', { total_pours: 3 }],
  'sensor.current_pour': ['2', { total_pours: 3 }],
  'sensor.brew_time': ['72'],
  'binary_sensor.recipe_ready': ['off', { reason: 'brewing' }],
};

const idOf = (key: string) => key.replace('.', '.xb_');

function machine(states: States, ...others: HassEntity[]) {
  const made = hassWith(...Object.entries(states).map(([key, [state, attributes]]) => entity(idOf(key), state, attributes)), ...others);
  const entities = Object.fromEntries(Object.keys(states).map((key) => [key, idOf(key)]));
  /** What it was asked to do, last. */
  const asked = () => made.callService.mock.calls.at(-1)?.slice(0, 3);
  return { ...made, entities, asked };
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function card(name: XBloomCardName, states: States = READY, over: Partial<LuxFrameXBloomCard> = {}, ...others: HassEntity[]) {
  const made = machine(states, ...others);
  const el = Object.assign(document.createElement('luxframe-xbloom-card') as LuxFrameXBloomCard, { hass: made.hass, entities: made.entities, card: name, ...over });
  document.body.append(el);
  const settle = async () => {
    await el.updateComplete;
    await el.renderRoot.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('luxframe-xbloom-drawn')?.updateComplete;
  };
  await settle();
  const root = () => (el.renderRoot.querySelector('luxframe-xbloom-drawn')?.shadowRoot ?? el.renderRoot) as ShadowRoot;
  /** A button, by what's on it or what it's called. */
  const button = (called: string) =>
    [...root().querySelectorAll('button')].find((b) => text(b) === called || b.getAttribute('aria-label')?.startsWith(called) || text(b.querySelector('.said')) === called);
  const press = async (called: string) => {
    const found = button(called);
    if (!found) throw new Error(`There’s no “${called}” in: ${[...root().querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? text(b)).join(', ')}`);
    found.click();
    await settle();
  };
  return { ...made, el, root, button, press, settle, said: () => text(root().querySelector('.story, .nt')) };
}

afterEach(() => {
  document.body.replaceChildren();
  useCardTheme('luxframe');
  vi.useRealTimers();
});

test('each theme draws every card in a way of its own, and the glass stays the glass', async () => {
  for (const name of ['machine', 'recipe', 'graph', 'brew', 'today', 'grinder', 'pour', 'scale'] as const) {
    for (const states of [READY, BREWING]) {
      const { el, root, settle } = await card(name, states);
      expect(el.renderRoot.querySelector('luxframe-xbloom-drawn'), name).toBeNull();
      useCardTheme('storybook');
      await settle();
      expect(root().querySelector('.story.xb'), name).not.toBeNull();
      useCardTheme('nothing');
      await settle();
      expect(root().querySelector('.nt.xb'), name).not.toBeNull();
      useCardTheme('luxframe');
      await settle();
      expect(el.renderRoot.querySelector('luxframe-xbloom-drawn'), name).toBeNull();
    }
  }
  // Sixteen cards in three themes, which a busy computer needs more than the usual 5 seconds for.
}, 30_000);

test('the machine’s in the color it’s said to be, or else white', async () => {
  useCardTheme('storybook');
  const { el, root, settle } = await card('machine');
  const drawing = () => root().innerHTML;
  const white = drawing();
  Object.assign(el, { machineColor: 'black' });
  await settle();
  expect(drawing()).not.toBe(white);
  Object.assign(el, { machineColor: 'mauve' });
  await settle();
  expect(drawing()).toBe(white);
});

describe.each(DRAWN)('the xBloom page in %s', (theme) => {
  beforeEach(() => useCardTheme(theme));

  test('starts a brew once it’s ready and the beans are in', async () => {
    const beans = (state: string) => entity('input_boolean.beans', state);
    const none = await card('brew', { ...READY, 'binary_sensor.recipe_ready': ['off', { reason: 'no_bag' }] });
    // The button itself says what there's still to do.
    expect(none.button('Start brew')).toBeUndefined();
    expect(none.button('Pick the bag of coffee you’re brewing.')!.disabled).toBe(true);

    const without = await card('brew', READY, { beansLoaded: 'input_boolean.beans' }, beans('off'));
    expect(without.button('Load the beans')!.disabled).toBe(true);
    without.root().querySelector<HTMLElement>('[role="switch"]')!.click();
    expect(without.asked()).toEqual(['input_boolean', 'turn_on', { entity_id: 'input_boolean.beans' }]);

    const ready = await card('brew', READY, { beansLoaded: 'input_boolean.beans' }, beans('on'));
    expect(ready.said()).toContain('142 g left');
    await ready.press('Start brew');
    expect(ready.asked()).toEqual(['button', 'press', { entity_id: 'button.xb_start_brew' }]);
  });

  test('only shows beans that a sensor sees to', async () => {
    const { root } = await card('brew', READY, { beansLoaded: 'binary_sensor.beans' }, entity('binary_sensor.beans', 'off'));
    expect(root().querySelector<HTMLButtonElement>('[role="switch"]')!.disabled).toBe(true);
  });

  test('has the bags to choose from, and whether to grind', async () => {
    const { root, asked } = await card('brew');
    const radio = (called: string) => [...root().querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => text(r).includes(called))!;
    expect(radio('Guji').getAttribute('aria-checked')).toBe('true');
    radio('House blend').click();
    expect(asked()).toEqual(['select', 'select_option', { entity_id: 'select.xb_coffee_lab_active_bag', option: 'House blend' }]);
    radio('Already ground').click();
    expect(asked()).toEqual(['switch', 'toggle', { entity_id: 'switch.xb_use_grinder' }]);
  });

  test('cancels a brew only at a second tap', async () => {
    vi.useFakeTimers();
    const { press, button, callService, asked } = await card('machine', BREWING);
    await press('Cancel');
    expect(callService).not.toHaveBeenCalled();
    expect(button('Cancel')).toBeUndefined();
    await press('Tap again');
    expect(asked()).toEqual(['button', 'press', { entity_id: 'button.xb_cancel_brew' }]);
  });

  test('forgets a first tap on Cancel that nothing came of', async () => {
    vi.useFakeTimers();
    const { press, button, settle, callService } = await card('machine', BREWING);
    await press('Cancel');
    vi.advanceTimersByTime(3000);
    await settle();
    expect(button('Tap again')).toBeUndefined();
    await press('Cancel');
    expect(callService).not.toHaveBeenCalled();
  });

  test('pauses a brew, and goes on with one that’s paused', async () => {
    const on = await card('machine', BREWING);
    expect(on.said()).toContain('2 of 3');
    await on.press('Pause');
    expect(on.asked()).toEqual(['button', 'press', { entity_id: 'button.xb_pause_brew' }]);
    const paused = await card('machine', { ...BREWING, 'binary_sensor.brew_paused': ['on'] });
    expect(paused.said()).toContain('Paused');
    await paused.press('Resume');
    expect(paused.asked()).toEqual(['button', 'press', { entity_id: 'button.xb_resume_brew' }]);
  });

  test('asks how the last brew was', async () => {
    const { root, said, asked } = await card('machine', {
      ...READY,
      'sensor.coffee_lab_rating_question': ['Bloom', { bag: 'Guji' }],
      'select.coffee_lab_rate_brew': ['unknown', { options: ['again', 'fine', 'not_again'] }],
    });
    expect(said()).toContain('How was it?');
    [...root().querySelectorAll('button')].find((b) => /^again$/i.test(text(b)))!.click();
    expect(asked()).toEqual(['select', 'select_option', { entity_id: 'select.xb_coffee_lab_rate_brew', option: 'again' }]);
  });

  test('is the grinder while the machine’s on that screen, with a way back', async () => {
    const { press, asked } = await card('machine', { ...READY, 'sensor.current_module': ['grinder'] });
    await press('Home screen');
    expect(asked()).toEqual(['button', 'press', { entity_id: 'button.xb_back_to_home' }]);
    await press('Grind');
    expect(asked()).toEqual(['button', 'press', { entity_id: 'button.xb_grind' }]);
    // On the Manual tab there's nowhere to go back to.
    expect((await card('grinder')).button('Home screen')).toBeUndefined();
  });

  test('can’t grind or pour by itself during a brew', async () => {
    expect((await card('grinder', BREWING)).button('Grind')!.disabled).toBe(true);
    expect((await card('pour', BREWING)).button('Pour')!.disabled).toBe(true);
  });

  test('changes a recipe’s numbers, each with the same tap that closes it', async () => {
    const { press, button, asked } = await card('recipe');
    expect(button('More dose')).toBeUndefined();
    await press('Change dose');
    expect(button('Change dose')!.getAttribute('aria-expanded')).toBe('true');
    vi.useFakeTimers();
    await press('More dose');
    await vi.advanceTimersByTimeAsync(2000);
    expect(asked()).toEqual(['number', 'set_value', { entity_id: 'number.xb_brew_dose', value: 16.5 }]);
    await press('Change dose');
    expect(button('More dose')).toBeUndefined();
  });

  test('leaves a recipe as it is while it’s brewing', async () => {
    const { root } = await card('recipe', BREWING);
    expect(root().querySelector('[aria-expanded]')).toBeNull();
  });

  test('has neither a ratio nor a grind for tea, and the water it’s steeped in', async () => {
    const coffee = (await card('recipe')).said();
    for (const what of ['Dose', 'Ratio', 'Grind', 'Water', '248']) expect(coffee.toLowerCase()).toContain(what.toLowerCase());
    const tea = (await card('recipe', { ...READY, 'select.recipe': ['Sencha', { options: ['Bloom', 'Sencha'], ...SENCHA }] })).said().toLowerCase();
    expect(tea).toContain('220');
    expect(tea).not.toContain('ratio');
    expect(tea).not.toContain('grind');
  });

  test('has the recipes to pick from until one is', async () => {
    const { root, asked } = await card('recipe', { ...READY, 'select.recipe': ['unknown', { options: ['Bloom', 'Sencha'] }] });
    const all = [...root().querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(all.map(text)).toEqual(['Bloom', 'Sencha']);
    all[1].click();
    expect(asked()).toEqual(['select', 'select_option', { entity_id: 'select.xb_recipe', option: 'Sencha' }]);
  });

  test('says why there’s no cup to suggest, and uses the one there is', async () => {
    expect((await card('today')).said()).toContain('Coffee Lab suggests a cup a day here.');
    const { said, press, asked } = await card('today', {
      ...READY,
      'sensor.coffee_lab_todays_cup': ['Guji', { bag: 'Guji', recipe: 'Bloom', dose_g: 16, reasons: ['liked'], due: true }],
      'button.coffee_lab_use_todays_cup': ['unknown'],
      'button.coffee_lab_another_cup': ['unknown'],
    });
    expect(said()).toContain('Guji');
    await press('Use today’s cup');
    expect(asked()).toEqual(['button', 'press', { entity_id: 'button.xb_coffee_lab_use_todays_cup' }]);
  });

  test('draws a brew as it goes', async () => {
    vi.useFakeTimers({ now: new Date('2026-03-04T08:00:00') });
    const during = (weight: string, pour: string) => machine({ ...BREWING, 'sensor.scale_weight': [weight], 'sensor.current_pour': [pour, { total_pours: 3 }] });
    const { root, settle, said } = await card('graph', BREWING);
    for (const [weight, pour] of [['0.0', '1'], ['24.0', '1'], ['50.0', '1'], ['62.0', '2'], ['124.5', '2']]) {
      const { hass, entities } = during(weight, pour);
      record(hass, entities);
      vi.advanceTimersByTime(3000);
    }
    await settle();
    expect(said()).toContain('124.5');
    expect(root().querySelectorAll('path').length).toBeGreaterThan(0);
    // It ends, so the next test starts without one.
    const { hass, entities } = machine(READY);
    record(hass, entities);
  });

  test('draws its recipe tiles, and the same wall for a recipe that’s searched for', async () => {
    const { hass, entities } = machine(READY);
    const recipes = [{ id: 1, name: 'Bloom', ...BLOOM }, { id: 2, name: 'Sencha', ...SENCHA }] as Recipe[];
    const el = Object.assign(document.createElement('luxframe-xbloom-recipes') as LuxFrameXBloomRecipes, { hass, entities, recipes });
    document.body.append(el);
    const tiles = async () => {
      await el.updateComplete;
      const all = [...el.renderRoot.querySelectorAll<HTMLElement & { updateComplete: Promise<unknown> }>('.recipe-card luxframe-xbloom-drawn')];
      await Promise.all(all.map((tile) => tile.updateComplete));
      return all.map((tile) => tile.shadowRoot!.querySelector<HTMLElement>('.story, .nt')!);
    };
    expect(el.getAttribute('look')).toBeNull();
    const [coffee, tea] = await tiles();
    expect(el.getAttribute('look')).toBe(theme);
    expect(text(coffee)).toContain('1:15.5');
    expect(text(tea)).toContain('220');
    expect(text(tea)).not.toContain('1:');
    const was = tea.getAttribute('style');
    const field = el.renderRoot.querySelector<HTMLInputElement>('input')!;
    field.value = 'sen';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    const found = await tiles();
    expect(found).toHaveLength(1);
    expect(found[0].getAttribute('style')).toBe(was);
  });
});

test('the machine’s color is asked for only where it’s drawn in one', async () => {
  const settings = async (card_theme: CardTheme) => {
    const el = document.createElement('luxframe-customize') as LuxFrameCustomize;
    el.hass = hassWith().hass;
    el.config = { type: 'custom:luxframe-card', card_theme, pages: [{ type: 'xbloom' }] };
    document.body.append(el);
    await el.updateComplete;
    return { el, select: [...el.renderRoot.querySelectorAll('label')].find((row) => text(row).startsWith('Machine color'))?.querySelector('select') };
  };
  expect((await settings('luxframe')).select).toBeUndefined();
  expect((await settings('nothing')).select).toBeUndefined();
  const { el, select } = await settings('storybook');
  const set = vi.fn();
  el.addEventListener('change', (e) => set((e as CustomEvent<{ config: LuxFrameConfig }>).detail?.config.pages[0]));
  expect(select!.value).toBe('white');
  for (const color of ['black', 'white']) {
    select!.value = color;
    select!.dispatchEvent(new Event('change'));
  }
  expect(set.mock.calls.flat()).toEqual([{ type: 'xbloom', machine_color: 'black' }, { type: 'xbloom' }]);
});

describe('the room a card has', () => {
  const least = () => [320, 400] as [number, number];

  test('is its own size, at the page’s scale', () => {
    expect(roomFor([360, 440, 2], 1, least)).toEqual({ w: 360, h: 440, dense: 2, zoom: 1 });
    expect(roomFor([400, 500, 1], 1.1, least)).toMatchObject({ zoom: 1.1 });
  });

  test('is never less than it needs, until nothing could be read', () => {
    expect(roomFor([320, 200, 1], 1, least)).toEqual({ w: 640, h: 400, dense: 0.5, zoom: 0.5 });
    expect(roomFor([320, 100, 1], 1, least).zoom).toBe(0.5);
  });

  test('is drawn larger where there’s a good deal of it, and not without end', () => {
    expect(roomFor([460, 580, 1], 1, least).zoom).toBeGreaterThan(1);
    expect(roomFor([2000, 2000, 1], 1, least).zoom).toBe(1.3);
  });

  test('has type as large as its longest word can be', () => {
    expect(typeFor(['Pour'], 500, 18)).toBe(18);
    expect(typeFor(['Pour', 'Zurück zum Mahlwerk'], 150, 18)).toBeLessThan(15);
    expect(typeFor(['Zurück zum Mahlwerk'], 20, 18)).toBe(12);
  });
});

describe('a dial under a finger', () => {
  test('goes round from the lower left to the lower right', () => {
    expect(alongDial(-70, 70, 100)).toBeCloseTo(0);
    expect(alongDial(0, -100, 100)).toBeCloseTo(0.5);
    expect(alongDial(70, 70, 100)).toBeCloseTo(1);
  });

  test('is at the nearer end in its opening, and can’t be told in the middle', () => {
    expect(alongDial(-10, 100, 100)).toBe(0);
    expect(alongDial(10, 100, 100)).toBe(1);
    expect(alongDial(5, 5, 100)).toBeUndefined();
  });

  test('is turned, and stays at its end when it’s turned past it', async () => {
    const el = Object.assign(document.createElement('luxframe-slider') as LuxFrameSlider, { value: 50, min: 0, max: 100, label: 'Grind', over: 'dial' });
    document.body.append(el);
    await el.updateComplete;
    const track = el.renderRoot.querySelector<HTMLElement>('.track')!;
    track.setPointerCapture = vi.fn();
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 200, height: 200 } as DOMRect);
    const set = vi.fn();
    el.addEventListener('change', (e) => set((e as CustomEvent<number>).detail));
    // In the middle there's nothing to turn.
    finger(track, 'down', 105, 105);
    finger(track, 'up', 105, 105);
    expect(set).not.toHaveBeenCalled();
    finger(track, 'down', 100, 0);
    finger(track, 'move', 200, 100);
    await el.updateComplete;
    finger(track, 'move', 110, 200);
    await el.updateComplete;
    // Round past the opening, where it would begin again.
    finger(track, 'move', 30, 170);
    finger(track, 'up', 30, 170);
    expect(set.mock.calls).toEqual([[100]]);
  });
});
