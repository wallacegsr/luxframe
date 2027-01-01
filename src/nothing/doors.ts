import { css, html } from 'lit';
import type { DoorKind } from '../locks';

// The door a lock is on, in dots, shut or open as it is. Its lock is red
// while it's off, as everything that's on is.

const W = 17;
const H = 17;

/** What a dot is: faint, lit, or part of the lock. */
type Ink = '-' | '1' | '2';

/** Every dot of a door, drawn onto a field of them. */
function plan(kind: DoorKind, unlocked: boolean, open: boolean): string[][] {
  const field = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  const put = (x: number, y: number, ink: Ink = '1') => {
    if (x >= 0 && y >= 0 && x < W && y < H) field[y][x] = ink;
  };
  const row = (x: number, y: number, n: number, ink?: Ink) => Array.from({ length: n }, (_, i) => put(x + i, y, ink));
  const column = (x: number, y: number, n: number, ink?: Ink) => Array.from({ length: n }, (_, i) => put(x, y + i, ink));
  const fill = (x: number, y: number, w: number, h: number, ink: Ink = '-') => Array.from({ length: h }, (_, i) => row(x, y + i, w, ink));
  const frame = (x: number, y: number, w: number, h: number) => {
    row(x, y, w);
    row(x, y + h - 1, w);
    column(x, y, h);
    column(x + w - 1, y, h);
  };
  const lock = (x: number, y: number) => {
    put(x, y, '2');
    put(x, y + 1, '2');
  };
  /** A leaf that has swung open, from its hinge at `x`: its far edge is nearer, and so higher. */
  const ajar = (x: number, y: number, h: number, w = 4) => {
    column(x, y, h);
    for (let i = 1; i < w; i++) {
      put(x + i, y + Math.ceil(i / 2));
      put(x + i, y + h - 1 + Math.ceil(i / 2));
    }
    column(x + w, y + 2, h);
    lock(x + w - 1, y + Math.round(h / 2) + 1);
  };
  switch (kind) {
    case 'frontDoor':
    case 'backDoor':
      frame(3, 0, 11, 16);
      fill(4, 1, 9, 15);
      row(1, 16, 15);
      if (open) ajar(4, 1, 14);
      else if (kind === 'frontDoor') {
        row(5, 2, 7);
        frame(5, 4, 3, 4);
        frame(9, 4, 3, 4);
        frame(5, 11, 3, 4);
        frame(9, 11, 3, 4);
        lock(12, 9);
      } else {
        frame(5, 2, 7, 6);
        column(8, 2, 6);
        frame(6, 11, 5, 5);
        lock(12, 9);
      }
      break;
    case 'patioDoor':
      frame(0, 1, 17, 15);
      fill(1, 2, 15, 13);
      column(8, 1, 15);
      for (const [x, y] of [[2, 6], [3, 5], [4, 4], [3, 8], [4, 7], [5, 6]]) put(x, y);
      if (open) {
        column(4, 2, 13);
        lock(5, 8);
      }
      else {
        lock(10, 8);
        for (const [x, y] of [[12, 6], [13, 5], [14, 4]]) put(x, y);
      }
      break;
    case 'garage':
      for (let i = 0; i <= 8; i++) {
        put(8 - i, Math.round(i * 0.6));
        put(8 + i, Math.round(i * 0.6));
      }
      column(1, 5, 12);
      column(15, 5, 12);
      fill(3, 7, 11, 10);
      row(3, 7, 11);
      if (open) {
        row(3, 9, 11);
        row(6, 11, 5);
        put(5, 12);
        put(11, 12);
        fill(4, 13, 9, 2, '1');
        put(5, 15);
        put(11, 15);
        lock(8, 13);
      } else {
        for (const y of [9, 11, 13]) row(3, y, 11);
        row(3, 16, 11);
        put(8, 14, '2');
        put(8, 15, '2');
      }
      break;
    case 'gate':
      for (const x of [0, 15]) {
        fill(x, 4, 2, 13, '1');
        put(x, 2);
        put(x + 1, 2);
      };
      if (open) {
        fill(3, 6, 11, 11);
        for (const [i, x] of [3, 5, 7].entries()) column(x, 5 + i, 11);
        row(3, 8, 5);
        row(3, 13, 5);
        lock(7, 10);
      } else {
        for (const [i, x] of [3, 5, 7, 9, 11, 13].entries()) column(x, [6, 5, 4, 4, 5, 6][i], 13 - [2, 1, 0, 0, 1, 2][i]);
        row(3, 8, 11);
        row(3, 13, 11);
        lock(13, 10);
      }
      break;
    case 'car':
      row(5, 3, 7);
      put(4, 4);
      put(12, 4);
      put(4, 5);
      put(12, 5);
      put(3, 6);
      put(13, 6);
      fill(5, 4, 7, 3);
      fill(1, 7, 15, 6, '1');
      fill(6, 9, 5, 2);
      for (const x of [2, 13]) {
        fill(x, 13, 2, 2, '1');
        lock(x, 9);
        lock(x + 1, 9);
      };
      if (open) {
        column(0, 5, 3);
        column(16, 5, 3);
      }
      break;
    case 'shed':
      for (let i = 0; i <= 8; i++) {
        put(8 - i, Math.round(i * 0.75));
        put(8 + i, Math.round(i * 0.75));
      }
      column(2, 6, 11);
      column(14, 6, 11);
      row(1, 16, 15);
      frame(4, 7, 9, 10);
      fill(5, 8, 7, 8);
      if (open) ajar(4, 7, 8);
      else {
        for (let i = 0; i < 7; i++) put(5 + i, 15 - i);
        lock(11, 11);
      }
      break;
    case 'safe':
      frame(0, 1, 17, 14);
      row(2, 15, 2);
      row(13, 15, 2);
      fill(2, 3, 13, 10);
      if (open) {
        row(7, 7, 8);
        for (const x of [8, 10, 12, 13]) column(x, 4, 3);
        for (const x of [9, 11, 12]) column(x, 10, 2);
        ajar(2, 3, 8, 3);
      } else {
        frame(2, 3, 13, 10);
        row(6, 5, 3);
        row(6, 10, 3);
        column(4, 7, 2);
        column(10, 7, 2);
        put(5, 6);
        put(9, 6);
        put(5, 9);
        put(9, 9);
        put(7, 7);
        put(7, 8);
        lock(12, 7);
      }
      break;
    default:
      row(6, 0, 5);
      put(5, 1);
      put(11, 1);
      column(4, 2, 6);
      column(12, 2, unlocked ? 3 : 6);
      fill(2, 8, 13, 9, '2');
      fill(8, 11, 1, 3);
  }
  return field;
}

const dots = (field: string[][], ink: Ink): string =>
  field.flatMap((line, y) => line.flatMap((c, x) => (c === ink ? [`M${x * 10 + 5} ${y * 10 + 5}h.01`] : []))).join('');

/** A door in dots, as large as fits in this many pixels. */
export function dotDoor(kind: DoorKind, { unlocked, open, size, dense }: { unlocked: boolean; open: boolean; size: number; dense: number }) {
  const field = plan(kind, unlocked, open);
  const cell = Math.max(1, Math.floor((size / H) * dense)) / dense;
  return html`<svg class="matrix dot-door" viewBox="0 0 ${W * 10} ${H * 10}" width=${W * cell} height=${H * cell} aria-hidden="true">
    <path class="unlit" d=${dots(field, '-')} /><path d=${dots(field, '1')} /><path class=${unlocked ? 'hot' : ''} d=${dots(field, '2')} />
  </svg>`;
}

export const dotDoorStyles = css`
  .dot-door {
    flex: none;
    display: block;
  }
`;
