import { vi } from 'vitest';
import type { HassEntity, HomeAssistant } from '../src/types';

export const entity = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({
  entity_id,
  state,
  attributes: { friendly_name: entity_id, ...attributes },
});

/** A Home Assistant with these states, which does whatever it's asked. */
export function hassWith(...entities: HassEntity[]) {
  const callService = vi.fn(async (_domain: string, _service: string, _data?: Record<string, unknown>): Promise<unknown> => ({}));
  const hass: HomeAssistant = { states: Object.fromEntries(entities.map((e) => [e.entity_id, e])), callService };
  return { hass, callService };
}

/** A finger on an element. */
export function finger(el: Element, type: 'down' | 'move' | 'up' | 'cancel', x = 0, y = 0, pointerId = 1): void {
  el.dispatchEvent(
    new PointerEvent(`pointer${type}`, {
      pointerId,
      clientX: x,
      clientY: y,
      button: type === 'move' ? -1 : 0,
      pointerType: 'touch',
      bubbles: true,
      composed: true,
      cancelable: true,
    }),
  );
}

/** What a reactive controller asks of its host, without the host. */
export const fakeHost = () => ({
  addController: vi.fn(),
  removeController: vi.fn(),
  requestUpdate: vi.fn(),
  updateComplete: Promise.resolve(true),
});
