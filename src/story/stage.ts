import { nothing, svg, type SVGTemplateResult } from 'lit';
import { FLOOR, box, drawFor, glow, lampStyle, type Light } from './parts';
import type { RoomNow } from '../rooms/devices';

// What every Storybook drawing stands on. A card can be any shape, so a scene
// is pieces of furniture stood along a wall: the ones it can't do without,
// then as many more as there's width for, spread out over it.

export type Drawing = SVGTemplateResult | typeof nothing | Array<SVGTemplateResult | typeof nothing>;

/** A piece of furniture, and what hangs over it, drawn from its left edge. */
export interface Piece {
  w: number;
  /** Which are put in first; the ones at 1 always are. */
  first: number;
  /** Stands right against the next piece. */
  snug?: boolean;
  /** How high over the floor it reaches, for one that can be left out if that's too high. */
  tall?: number;
  /** Where in it a cord comes down from the ceiling, which is to be clear of the card's name. */
  hangs?: number;
  /** Behind everything: a glow on the wall. */
  wall?: (x: number) => Drawing;
  /** On the wall, or stood against it. */
  draw: (x: number) => Drawing;
  /** The light its lamps give. */
  light?: (x: number) => Light[];
  /** In front of the light. */
  front?: (x: number) => Drawing;
}

export interface Scene {
  pieces: Piece[];
  /** The least there is at each end, and between two pieces. */
  pad: number;
  gap: number;
  /**
   * What runs the width of the card, from where words beside it end: behind the pieces, in front of them, the light
   * over that, and its bulbs. `name` is how far across the card's name goes, for what hangs from the ceiling.
   */
  behind?: (w: number, from: number) => Drawing;
  over?: (w: number, from: number, name: number) => Drawing;
  lights?: (w: number, from: number, name: number) => Light[];
  strung?: (w: number, from: number) => Drawing;
}

/** A card's shape, in the drawing's units: its floor is always at 222, however large it's drawn. */
export interface Stage {
  w: number;
  /** The top of the card. */
  top: number;
  /** The bottom of the card, under the floor. */
  bottom: number;
  /** The card's pixels to a unit, and the screen's. */
  scale: number;
  grain: number;
}

/** Above the top of any card, for what hangs from its ceiling. */
export const HIGH = -400;

/** Floor enough for the buttons, in pixels. */
export const floorFor = (height: number): number => Math.max((height * 54) / 276, height < 160 ? 50 : 54);

/** Where the floor starts, down from the top of the card: on one of the screen's own pixels, as everything's counted from there. */
export const wallFor = (height: number, dense: number, ground = floorFor(height)): number => Math.round((height - ground) * dense) / dense;

/** The stage for a card this many pixels large, `scale` of them to a unit, with a wall this high. */
export const stageOf = (width: number, height: number, dense: number, wall: number, scale: number): Stage => ({
  w: width / scale,
  top: FLOOR - wall / scale,
  bottom: FLOOR + (height - wall) / scale,
  scale,
  grain: scale * dense,
});

/** The stage for a room, on a card this many pixels large and a screen with `dense` of its own to each. */
export function stageFor(width: number, height: number, dense = 1): Stage {
  const wall = wallFor(height, dense);
  // On a low card everything is drawn smaller, to stay clear of its name.
  return stageOf(width, height, dense, wall, Math.max(0.12, Math.min(wall / FLOOR, (wall - 34) / 160)));
}

/** Where each piece that fits goes, and how much smaller they're drawn when even the first ones don't. */
export function arrange({ pieces, pad, gap }: Pick<Scene, 'pieces' | 'pad' | 'gap'>, width: number): { scale: number; at: Array<[Piece, number]> } {
  const wide = (some: Piece[]) => some.reduce((sum, p, i) => sum + p.w + (i && !some[i - 1].snug ? gap : 0), 2 * pad);
  const scale = Math.min(1, width / wide(pieces.filter((p) => p.first === 1)));
  const room = width / scale;
  let chosen = pieces.filter((p) => p.first === 1);
  for (const more of pieces.filter((p) => p.first > 1).sort((a, b) => a.first - b.first)) {
    const next = pieces.filter((p) => p === more || chosen.includes(p));
    if (wide(next) <= room + 0.5) chosen = next;
  }
  // What's left over goes between them, up to a point, then to either side.
  const joints = chosen.filter((p, i) => i < chosen.length - 1 && !p.snug).length;
  const spare = room - wide(chosen);
  const between = gap + Math.min(joints ? spare / (joints + 1) : 0, 64);
  let x = (room - chosen.reduce((sum, p) => sum + p.w, 0) - joints * between) / 2;
  const at = chosen.map((p): [Piece, number] => {
    const from = Math.round(x);
    x += p.w + (p.snug ? 0 : between);
    return [p, from];
  });
  return { scale, at };
}

/** The corner of the card its name takes: how far across, and how high over the floor its line ends. */
export type Corner = [across: number, above: number];

/** Where its pieces go with the first `from` left free, clear of the card's top and of its name. */
function place(scene: Scene, { w, top }: Stage, from: number, [across, above]: Corner): ReturnType<typeof arrange> {
  let pieces = scene.pieces.filter((p) => p.first === 1 || !p.tall || p.tall <= FLOOR - top - 4);
  for (let start = from; ; ) {
    const { scale, at: placed } = arrange({ ...scene, pieces }, w - start);
    const at = placed.map(([piece, x]): [Piece, number] => [piece, x + Math.round(start / scale)]);
    // Something that would stand behind the name is left out, and a cord moves along until it misses it.
    const behind = at.find(([p, x]) => p.first > 1 && p.tall && p.tall > above && x * scale < across)?.[0];
    if (behind) pieces = pieces.filter((p) => p !== behind);
    else if (start - from < w * 0.4 && at.some(([p, x]) => p.hangs !== undefined && (x + p.hangs) * scale <= across)) start += 8;
    else return { scale, at };
  }
}

/**
 * A scene on its stage. `from` keeps its pieces clear of words at its left,
 * and `name` clear of those along the top; `start` is where what runs the
 * width of the card begins, and `extra` is drawn to the card's own size, over
 * the rest.
 */
export function drawScene(
  scene: Scene,
  now: RoomNow,
  stage: Stage,
  { from = 0, name = [0, 0], start: begin = from, extra }: { from?: number; name?: Corner; start?: number; extra?: () => Drawing } = {},
) {
  const { w, top, bottom, grain } = stage;
  const { scale, at } = place(scene, stage, from, name);
  const inner = w / scale;
  const start = begin / scale;
  const across = name[0] / scale;
  const layer = (which: 'wall' | 'draw' | 'front') => at.map(([piece, x]) => piece[which]?.(x) ?? nothing);
  const lights = [...(scene.lights?.(inner, start, across) ?? []), ...at.flatMap(([piece, x]) => piece.light?.(x) ?? [])];
  drawFor(grain);
  const ground = box('floor', -10, FLOOR, w + 20, bottom - FLOOR + 10);
  const over = extra?.() ?? nothing;
  drawFor(grain * scale);
  return svg`<svg class="scene" style=${lampStyle(now)} viewBox="0 ${top} ${w} ${bottom - top}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g transform="translate(0 ${FLOOR}) scale(${scale}) translate(0 ${-FLOOR})">${scene.behind?.(inner, start) ?? nothing}</g>
    ${ground}
    <g class="pieces" transform="translate(0 ${FLOOR}) scale(${scale}) translate(0 ${-FLOOR})">
      ${layer('wall')}${glow(lights, 'wall')}${layer('draw')}${scene.over?.(inner, start, across) ?? nothing}
      ${glow(lights, 'over')}${scene.strung?.(inner, start) ?? nothing}${layer('front')}
    </g>
    ${over}
  </svg>`;
}
