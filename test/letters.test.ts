import { afterEach, describe, expect, test, vi } from 'vitest';
import { Ruler, widthOf } from '../src/letters';

/** A page that draws words so many times as large as it's asked to. */
function pageAt(scale: number, shown = true) {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return shown ? 200 * (this.localName === 'span' ? scale : 1) : 0;
  });
  const host = Object.assign(document.createElement('div'), { addController: vi.fn(), removeController: vi.fn(), requestUpdate: vi.fn(), updateComplete: Promise.resolve(true) });
  const renderRoot = host.attachShadow({ mode: 'open' });
  document.body.append(host);
  return Object.assign(host, { renderRoot });
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('how large letters come out', () => {
  test('is as large as the device draws them, and leaves nothing behind', () => {
    const host = pageAt(1.15);
    const ruler = new Ruler(host);
    expect(ruler.scale).toBe(1);
    ruler.hostConnected();
    ruler.hostUpdate();
    expect(ruler.scale).toBeCloseTo(1.15);
    expect(ruler.width('Swim', 15)).toBeCloseTo(widthOf('Swim', 15) * 1.15);
    expect(host.renderRoot.childNodes).toHaveLength(0);
  });

  test('is looked at again when it couldn’t be seen, and not once it has been', () => {
    const ruler = new Ruler(pageAt(1.3, false));
    ruler.hostConnected();
    ruler.hostUpdate();
    expect(ruler.scale).toBe(1);
    vi.restoreAllMocks();
    pageAt(1.3);
    ruler.hostUpdate();
    expect(ruler.scale).toBeCloseTo(1.3);
    const look = vi.spyOn(document, 'createElement');
    ruler.hostUpdate();
    expect(look).not.toHaveBeenCalled();
  });
});
