import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readyPicker, type LuxFramePicker } from '../src/editor/picker';
import type { HassEntity, HomeAssistant } from '../src/types';
import { entity, hassWith } from './helpers';

/** The browser's way of saying the end of the list is in view. */
let reachEnd: (() => void) | undefined;
class Seen {
  constructor(private readonly _told: (seen: Array<{ isIntersecting: boolean }>) => void) {}
  observe(): void {
    reachEnd = () => this._told([{ isIntersecting: true }]);
  }
  disconnect(): void {
    reachEnd = undefined;
  }
}

const manyLights = (count: number) =>
  Array.from({ length: count }, (_, i) => entity(`light.l${i}`, 'on', { friendly_name: `Lamp ${String(i).padStart(3, '0')}` }));

/** A house with lists of its own, as each Home Assistant has. */
const houseOf = (...entities: HassEntity[]): HomeAssistant => ({ ...hassWith(...entities).hass, entities: {}, devices: {}, areas: {} });

/** A house that's just had a change of state, as Home Assistant sends one. */
const changed = (hass: HomeAssistant): HomeAssistant => ({ ...hass, states: { ...hass.states } });

async function open(hass: HomeAssistant, over: Partial<LuxFramePicker> = {}) {
  const el = document.createElement('luxframe-picker') as LuxFramePicker;
  Object.assign(el, { hass, ...over });
  document.body.append(el);
  await el.updateComplete;
  const subs = () => [...el.renderRoot.querySelectorAll('.sub')].map((sub) => sub.textContent?.split(' · ')[0]);
  const names = () => [...el.renderRoot.querySelectorAll('.name')].map((name) => name.textContent);
  const lamps = () => names().filter((name) => name?.startsWith('Lamp'));
  const search = async (text: string) => {
    const field = el.renderRoot.querySelector('input')!;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    await el.updateComplete;
  };
  return { el, names, subs, lamps, search };
}

beforeEach(() => void vi.stubGlobal('IntersectionObserver', Seen));
afterEach(() => {
  document.body.replaceChildren();
  reachEnd = undefined;
  vi.unstubAllGlobals();
});

describe('the list under Add tile', () => {
  test('starts short, and grows as its end comes near', async () => {
    const { el, lamps } = await open(houseOf(...manyLights(70)));
    expect(lamps()).toHaveLength(20);
    reachEnd!();
    await el.updateComplete;
    expect(lamps()).toHaveLength(60);
    reachEnd!();
    await el.updateComplete;
    expect(lamps()).toHaveLength(70);
    expect(reachEnd).toBeUndefined();
  });

  test('finds what isn’t in the list yet, by name, id or room, and starts short again', async () => {
    const hass = houseOf(...manyLights(70), entity('sensor.porch', '4', { friendly_name: 'Outside' }));
    Object.assign(hass, {
      entities: { 'light.l65': { entity_id: 'light.l65', area_id: 'attic' } },
      areas: { attic: { area_id: 'attic', name: 'Attic' } },
    } satisfies Partial<HomeAssistant>);
    const { el, names, lamps, search } = await open(hass);
    reachEnd!();
    await el.updateComplete;
    await search('LAMP 06');
    expect(lamps()).toHaveLength(10);
    await search('attic');
    expect(lamps()).toEqual(['Lamp 065']);
    await search('sensor.porch');
    expect(names()).toContain('Outside');
    await search('lamp');
    expect(lamps()).toHaveLength(20);
  });

  test('isn’t drawn again for a change of state, only for other devices', async () => {
    const hass = houseOf(...manyLights(3));
    const { el, lamps } = await open(hass);
    // Once more when it's looked through the dashboards.
    await vi.waitFor(() => expect(el._found).toBeDefined());
    await el.updateComplete;
    const drawn = vi.spyOn(el as unknown as { render(): unknown }, 'render');
    el.hass = changed(hass);
    await el.updateComplete;
    expect(drawn).not.toHaveBeenCalled();

    const more = { ...hass, states: { ...hass.states, 'light.new': entity('light.new', 'on', { friendly_name: 'Lamp new' }) }, entities: {} };
    el.hass = more;
    await el.updateComplete;
    expect(lamps()).toContain('Lamp new');
  });

  test('asks which device from the top, and goes back to where it was', async () => {
    const sheet = document.createElement('div');
    sheet.attachShadow({ mode: 'open' }).innerHTML = '<div class="body"><slot></slot></div>';
    document.body.append(sheet);
    const { el } = await open(houseOf(...manyLights(3)));
    sheet.append(el);
    const body = sheet.shadowRoot!.querySelector('.body')!;
    // Which happy-dom doesn't say.
    Object.defineProperty(el, 'assignedSlot', { value: body.firstElementChild });
    body.scrollTop = 340;
    const tap = async (text: string) => {
      [...el.renderRoot.querySelectorAll('button')].find((button) => button.textContent?.includes(text))!.click();
      await el.updateComplete;
    };
    await tap('Light switch');
    expect(body.scrollTop).toBe(0);
    await tap('Back');
    expect(body.scrollTop).toBe(340);
  });

  test('offers only the kinds asked for, without spoiling the whole list', async () => {
    const hass = houseOf(...manyLights(2), entity('scene.relax', 'unknown', { friendly_name: 'Relax' }));
    expect((await open(hass, { entitiesOnly: true, domains: ['scene'] })).names()).toEqual(['Relax']);
    expect((await open(hass, { entitiesOnly: true })).names()).toEqual(['Lamp 000', 'Lamp 001', 'Relax']);
  });

  test('has a device’s new name the next time the dashboard is edited', async () => {
    const hass = houseOf(entity('light.l', 'on', { friendly_name: 'Lamp old' }));
    readyPicker(hass);
    const renamed = { ...hass, states: { 'light.l': entity('light.l', 'on', { friendly_name: 'Lamp new' }) } };
    readyPicker(renamed);
    expect((await open(renamed)).lamps()).toEqual(['Lamp new']);
  });
});

describe('the cards on other dashboards', () => {
  const withCards = (title: () => string) => {
    const hass = houseOf(entity('light.a', 'on'));
    hass.connection = { subscribeMessage: async () => () => {} };
    hass.callWS = vi.fn(async ({ type }: Record<string, unknown>) =>
      type === 'lovelace/dashboards/list' ? [] : { title: 'Home', views: [{ title: 'View', cards: [{ type: 'markdown', title: title() }] }] },
    ) as unknown as HomeAssistant['callWS'];
    return hass;
  };

  test('are there at once the second time, and then as they are now', async () => {
    let title = 'First';
    const hass = withCards(() => title);
    const first = await open(hass);
    expect(first.subs()).not.toContain('First');
    await vi.waitFor(() => expect(first.subs()).toContain('First'));
    first.el.remove();

    title = 'Second';
    const again = await open(hass);
    await again.el.updateComplete;
    expect(again.subs()).toContain('First');
    await vi.waitFor(() => expect(again.subs()).toContain('Second'));
    expect(again.subs()).not.toContain('First');
  });
});
