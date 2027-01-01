import { afterEach, describe, expect, test, vi } from 'vitest';
import '../src/slider';
import type { LuxFrameSlider } from '../src/slider';

afterEach(() => document.body.replaceChildren());

async function slider(over: Partial<LuxFrameSlider> = {}) {
  const el = Object.assign(document.createElement('luxframe-slider') as LuxFrameSlider, { value: 40, label: 'Volume', ...over });
  document.body.append(el);
  await el.updateComplete;
  return { el, track: el.renderRoot.querySelector<HTMLElement>('.track')! };
}

describe('the ring round a slider a keyboard’s on', () => {
  test.each<[string, Partial<LuxFrameSlider>]>([
    ['a track with a thumb', {}],
    ['a wide pill', { filled: true }],
    ['a tall one', { vertical: true }],
  ])('shows on %s, whatever shadow it has of its own', async (_, shape) => {
    const styled = async (focused: boolean) => {
      const { track } = await slider(shape);
      track.style.setProperty('--lf-accent', '#ff9f0a');
      // To happy-dom, what's focused in a shadow root is only ever its host.
      vi.spyOn(document, 'activeElement', 'get').mockReturnValue(focused ? track : document.body);
      const { outlineWidth, outlineStyle, outlineColor, boxShadow } = getComputedStyle(track);
      return { ring: `${outlineWidth} ${outlineStyle} ${outlineColor}`, boxShadow };
    };
    const [without, on] = [await styled(false), await styled(true)];
    expect(without.ring).not.toContain('solid');
    expect(on).toEqual({ ring: '3px solid #ff9f0a', boxShadow: without.boxShadow });
  });

  test('has nothing to go round on one that can’t be set', async () => {
    expect((await slider({ disabled: true })).track.tabIndex).toBe(-1);
  });
});

test('a slider’s keys move it by a step or a tenth, and to either end', async () => {
  const { el, track } = await slider({ step: 2 });
  const set = vi.fn();
  el.addEventListener('change', (e) => set((e as CustomEvent<number>).detail));
  for (const key of ['ArrowRight', 'ArrowDown', 'PageUp', 'End', 'ArrowUp', 'Home', 'a']) track.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  expect(set.mock.calls.flat()).toEqual([42, 40, 50, 100, 100, 0]);
});
