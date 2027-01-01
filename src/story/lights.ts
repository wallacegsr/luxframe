import { css, nothing, svg } from 'lit';
import type { GroupLight } from '../lights';
import { QUIET, type StoryView } from './card';
import {
  armchair,
  box,
  cat,
  disc,
  fitted,
  floorLamp,
  floorLampShade,
  lampStyle,
  painting,
  patch,
  plant,
  pole,
  seedling,
  shade,
  sideboard,
  sprig,
  tableLamp,
  tableLampShade,
  type Light,
} from './parts';
import { fruit } from './rooms';
import type { Drawing, Piece } from './stage';
import { THINGS, lampNamed, nightstand, type ThingKind } from './things';

// A few lights along one wall, a lamp for each, lit or not as it is. Which
// lamp goes by its name: one by the couch is over a couch, and one for the
// television is behind it. What hangs does so from a beam under the card's
// name, so that no cord runs through the words.

/** The beam's top, and where what's under it starts. */
const BEAM = 76;
const UNDER = 83;
/** Every lamp has this much of the wall, or more. */
const WIDE = 76;

/** A lamp around the middle of its part of the wall: itself, the light it gives, and what's lit of it. */
interface Lamp {
  draw: (cx: number) => Drawing;
  light: (cx: number) => Light[];
  lit: (cx: number) => Drawing;
  hangs?: boolean;
}

const bulb = (cx: number, cy: number, r = 4) => svg`<circle class="f-pale shade" cx=${cx} cy=${cy} r=${r} />`;
/** Where a string of lights hangs, `at` from -1 to 1 along it. */
const sag = (at: number): number => UNDER + 30 * (1 - at * at);
const STRUNG = [-0.8, -0.42, 0, 0.42, 0.8];
/** Where the lights on a ladder are, from side to side and down. */
const WOUND: Array<[number, number]> = [[-9, 106], [7, 119], [-11, 133], [10, 148], [-14, 163], [13, 178], [-15, 194]];
const christmas = THINGS.tree.scene(QUIET).pieces[0];

const LAMPS = {
  floor: {
    draw: (cx) => floorLamp(cx - 14),
    light: (cx) => [[cx, 114, 52]],
    lit: (cx) => floorLampShade(cx - 14),
  },
  table: {
    draw: (cx) => svg`
      ${box('main', cx - 25, 178, 50, 6, 3)}${pole('deep', cx, 184, 5, 36)}${box('deep', cx - 14, 218, 28, 4, 2)}
      ${pole('deep', cx, 150, 3, 14)}${disc('orange', cx, 168, 9, 10)}`,
    light: (cx) => [[cx, 140, 46]],
    lit: (cx) => shade(cx, 122, 24, 46, 30),
  },
  bedside: {
    draw: (cx) => svg`${nightstand(cx - 30)}${pole('deep', cx, 138, 4, 34)}${box('deep', cx - 10, 168, 20, 4, 2)}`,
    light: (cx) => [[cx, 124, 50]],
    lit: (cx) => shade(cx, 104, 28, 52, 36),
  },
  pendant: {
    hangs: true,
    draw: (cx) => svg`
      ${pole('deep', cx, UNDER, 2.5, 22)}
      ${box('deep', cx - 24, 184, 5, 38)}${box('deep', cx + 19, 184, 5, 38)}${box('main', cx - 32, 178, 64, 7, 3)}${fruit(cx, 178)}`,
    light: (cx) => [[cx, 126, 46]],
    lit: (cx) => svg`${bulb(cx, 130, 6)}${shade(cx, 103, 20, 50, 26)}`,
  },
  couch: {
    draw: (cx) => svg`
      <path class="stem" d=${`M${cx + 33} 220V114Q${cx + 33} 92 ${cx + 12} 92H${cx + 2}V98`} />
      ${box('main', cx - 29, 158, 58, 44, 9)}${box('main', cx - 37, 174, 14, 36, 7)}${box('main', cx + 23, 174, 14, 36, 7)}
      ${box('soft', cx - 24, 186, 48, 16, 4)}${box('main', cx - 28, 198, 56, 12)}
      ${box('deep', cx - 32, 210, 6, 12)}${box('deep', cx + 26, 210, 6, 12)}${box('yellow', cx - 20, 170, 20, 18, 5)}`,
    light: (cx) => [[cx, 126, 46]],
    lit: (cx) => shade(cx + 2, 97, 12, 40, 18),
  },
  buffet: {
    draw: (cx) => svg`
      ${box('deep', cx - 31, 210, 6, 12)}${box('deep', cx + 25, 210, 6, 12)}${box('deep', cx - 37, 172, 74, 40, 4)}
      ${box('main', cx - 32, 178, 30, 28, 2)}${box('main', cx + 2, 178, 30, 28, 2)}
      ${box('pale', cx - 8, 188, 3, 8, 1.5)}${box('pale', cx + 5, 188, 3, 8, 1.5)}
      ${tableLamp(cx - 14, 172)}${box('deep', cx - 21, 169, 14, 3, 1.5)}
      ${sprig(cx + 20, 159)}${box('orange', cx + 13, 158, 14, 14, 2)}`,
    light: (cx) => [[cx - 14, 146, 42]],
    lit: (cx) => tableLampShade(cx - 14, 172),
  },
  telly: {
    draw: (cx) => {
      const { x, y, w, h } = fitted(cx - 31, 129, 62, 36);
      return svg`
        ${box('deep', cx - 37, 192, 74, 18, 4)}${box('deep', cx - 30, 208, 6, 14)}${box('deep', cx + 24, 208, 6, 14)}
        ${pole('deep', cx, 166, 8, 27)}${box('deep', cx - 34, 126, 68, 42, 4)}<rect class="screen" x=${x} y=${y} width=${w} height=${h} rx="1.5" />
        ${box('yellow', cx + 18, 182, 11, 10, 2)}${box('pale', cx - 27, 199, 54, 3, 1.5)}`;
    },
    // All round it, from behind.
    light: (cx) => [[cx, 147, 54]],
    lit: (cx) => patch('f-pale shade', cx - 29, 168, 58, 4, 2),
  },
  desk: {
    draw: (cx) => svg`
      ${box('deep', cx - 32, 178, 5, 44)}${box('deep', cx + 27, 178, 5, 44)}${box('main', cx - 37, 173, 74, 7, 2)}${box('main', cx + 3, 180, 26, 14, 2)}
      <path class="stem" d=${`M${cx - 20} 171L${cx - 27} 146L${cx - 6} 124`} />${box('deep', cx - 29, 169, 18, 4, 2)}
      ${box('red', cx + 11, 167, 22, 6, 1)}${box('yellow', cx + 13, 161, 18, 6, 1)}`,
    light: (cx) => [[cx + 5, 146, 42]],
    lit: (cx) => svg`<path class="f-pale shade" d=${`M${cx - 10} 117L${cx + 1} 113L${cx + 19} 131L${cx - 7} 141z`} />`,
  },
  strung: {
    hangs: true,
    draw: (cx) => svg`
      <path class="wire" d=${`M${cx - 38} ${UNDER}Q${cx} ${UNDER + 60} ${cx + 38} ${UNDER}`} />${plant(cx - 30)}`,
    light: (cx) => STRUNG.map((at): Light => [cx + at * 38, sag(at) + 5, 24]),
    lit: (cx) => svg`${STRUNG.map((at) => bulb(cx + at * 38, sag(at) + 4, 4.6))}`,
  },
  ladder: {
    draw: (cx) => svg`
      <path class="rail" d=${`M${cx - 22} 220L${cx - 12} 94M${cx + 22} 220L${cx + 12} 94`} />
      ${[110, 132, 154, 176, 198].map((y, i) => box('amber', cx - 13 - i * 1.7, y, 26 + i * 3.4, 4, 1))}
      ${box('soft', cx - 12, 152, 22, 34, 2)}${box('pale', cx - 12, 176, 22, 3)}${box('pale', cx - 12, 181, 22, 2)}
      <path class="wire" d=${`M${WOUND.map(([dx, y]) => `${cx + dx} ${y}`).join('L')}`} />`,
    light: (cx) => [[cx, 128, 40], [cx, 172, 40]],
    lit: (cx) => svg`${WOUND.map(([dx, y]) => bulb(cx + dx, y))}`,
  },
  spots: {
    hangs: true,
    draw: (cx) => svg`
      ${[-22, 0, 22].map((dx) => svg`${pole('deep', cx + dx, UNDER, 3, 5)}${box('deep', cx + dx - 6, UNDER + 4, 12, 12, 2)}`)}
      ${painting(cx - 28, 124, 56, 42)}
      ${box('deep', cx - 26, 208, 5, 14)}${box('deep', cx + 21, 208, 5, 14)}${box('main', cx - 31, 203, 62, 7, 3)}${cat(cx - 21, 203)}`,
    light: (cx) => [-22, 0, 22].map((dx): Light => [cx + dx, 116, 26]),
    lit: (cx) => svg`${[-22, 0, 22].map((dx) => svg`
      <path class="beam" d=${`M${cx + dx - 4} 100H${cx + dx + 4}L${cx + dx + 14} 168H${cx + dx - 14}z`} />
      ${patch('f-pale shade', cx + dx - 4.5, UNDER + 15, 9, 4, 1.5)}`)}`,
  },
  porch: {
    draw: (cx) => svg`${box('deep', cx - 3, 92, 6, 12, 2)}${box('deep', cx - 11, 102, 22, 6, 3)}${seedling(cx - 14, 'red')}`,
    light: (cx) => [[cx, 122, 46]],
    lit: (cx) => svg`<path class="f-pale shade" d=${`M${cx - 11} 108H${cx + 11}L${cx + 7} 138H${cx - 7}z`} />${box('deep', cx - 8, 138, 16, 4, 2)}`,
  },
  tree: {
    draw: (cx) => christmas.draw(cx - 46),
    light: (cx) => [[cx, 150, 56]],
    lit: (cx) => christmas.front!(cx - 46),
  },
} satisfies Record<string, Lamp>;
export type LampKind = keyof typeof LAMPS;

// ---- Which is which ---------------------------------------------------------------------------------------

/** Words in a name, in any of LuxFrame's languages, each where a word starts. */
const named = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})`, 'iu');
const NAMED: Array<[RegExp, LampKind]> = [
  // Before the television, for the motion lights of a TV room.
  [named('motion|presence|spot|downlight|recessed|track\\b|gallery|picture|bewegung|strahler|mouvement|encastré|movimiento|focos?\\b|movimento|farett|beweging|inbouw'), 'spots'],
  [named('tv\\b|telly|television|fernseh|télé|televis|tele\\b'), 'telly'],
  [named('ladder|leiter|échelle|escalera|scala\\b'), 'ladder'],
  [named('couch|sofa|sofá|loveseat|sectional|canapé|divan|zetel'), 'couch'],
  [named('buffet|sideboard|credenza|console|hutch|dresser|cabinet|anrichte|kommode|commode|vitrine|aparador|cómoda|dressoir|kast\\b'), 'buffet'],
  [named('bed\\b|queen|king\\b|headboard|bett\\b|lit\\b|cama\\b|letto\\b'), 'bedside'],
];
const KNOWN: Partial<Record<ThingKind, LampKind>> = {
  lamp: 'floor',
  bedsideLamp: 'bedside',
  tableLamp: 'table',
  deskLamp: 'desk',
  pendant: 'pendant',
  porchLight: 'porch',
  stringLights: 'strung',
  tree: 'tree',
};
/** For names that don't say: a different one each, for as long as there is one. */
const VARIED: LampKind[] = ['floor', 'pendant', 'table', 'couch', 'buffet', 'desk', 'bedside'];

/** A lamp for each name. */
export function lampsFor(names: string[]): LampKind[] {
  const said = names.map((name) => NAMED.find(([words]) => words.test(name))?.[1] ?? KNOWN[lampNamed(name) ?? 'other']);
  const left = VARIED.filter((kind) => !said.includes(kind));
  let next = 0;
  return said.map((kind) => kind ?? (left.length ? left : VARIED)[next++ % (left.length || VARIED.length)]);
}

// ---- All of them --------------------------------------------------------------------------------------------

/** One of them, lit as it is, however the rest are. */
function piece(kind: LampKind, { on, level, glow }: GroupLight, w: number): Piece {
  const lamp: Lamp = LAMPS[kind];
  const style = `${lampStyle({ ...QUIET, lamp: level, glow })}${glow ? `; --shade: color-mix(in srgb, ${glow} 45%, #fff2d0)` : ''}`;
  const part = (inside: Drawing) => svg`<g class="lamp ${on ? 'lit' : ''}" style=${style}>${inside}</g>`;
  const cast = (cx: number, where: 'wall' | 'over') => lamp.light(cx).map(([x, y, r]) => svg`<circle class="cast ${where}" cx=${x} cy=${y} r=${r} />`);
  return {
    w,
    first: 1,
    wall: (x) => part(cast(x + w / 2, 'wall')),
    draw: (x) => lamp.draw(x + w / 2),
    front: (x) => part([...cast(x + w / 2, 'over'), svg`${lamp.lit(x + w / 2)}`]),
  };
}

/** What stands between two lamps with this much room there. */
const between = (cx: number, room: number, i: number): Drawing =>
  room > 100 && i % 2
    ? svg`${painting(cx - 32, 98, 64, 44)}${sideboard(cx - 46)}`
    : room > 100
      ? armchair(cx - 42)
      : room > 58
        ? i % 2
          ? svg`${painting(cx - 20, 112, 40, 32)}${seedling(cx - 14)}`
          : plant(cx - 30)
        : nothing;

/**
 * A lamp for each light, in the middle of its share of the wall, which is
 * where its switch is under it. `share` is about how wide that is, in the
 * drawing's units; `more` leaves a share at the end for lights there's no
 * room to draw.
 */
export function lampsAlong(lights: GroupLight[], share: number, more = false): Pick<StoryView, 'scene' | 'tall' | 'key' | 'now'> {
  const kinds = lampsFor(lights.map((l) => l.name));
  const n = lights.length + (more ? 1 : 0);
  // The stage spreads its pieces evenly as far as 64 apart, so on a wide card each has to be wider.
  const w = Math.max(WIDE, Math.round(share) - 32);
  return {
    now: QUIET,
    tall: 222 - BEAM + 4,
    key: ['lights', kinds, lights.map((l) => [l.on, l.level, l.glow]), w, more],
    scene: () => ({
      pad: 0,
      gap: 0,
      pieces: [...lights.map((light, i) => piece(kinds[i], light, w)), ...(more ? [{ w, first: 1, draw: (x: number) => plant(x + w / 2 - 30, 'pale') }] : [])],
      behind: (across) => {
        const each = across / n;
        return svg`
          ${kinds.some((kind) => (LAMPS[kind] as Lamp).hangs) ? svg`${box('deep', -10, BEAM, across + 20, UNDER - BEAM)}` : nothing}
          ${Array.from({ length: n - 1 }, (_, i) => between(each * (i + 1), each - WIDE, i))}
          ${each > 200 ? svg`${plant(each / 2 - 130)}${seedling(across - each / 2 + 84)}` : nothing}`;
      },
    }),
  };
}

export const lampStyles = css`
  /* Each is lit on its own, whatever the card is. */
  .story .lamp:not(.lit) .shade {
    fill: color-mix(in srgb, var(--pale), var(--night) var(--dim));
  }

  .cast {
    fill: var(--light);
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    transform: scale(0.8);
    transition:
      opacity 0.6s ease,
      transform 0.6s ease,
      fill 0.6s ease;
  }

  .lamp.lit .cast {
    opacity: calc(var(--shine, 1) * 0.36);
    transform: scale(var(--reach, 1));
  }

  .lamp.lit .cast.over {
    opacity: calc(var(--shine, 1) * 0.22);
  }

  .lamp .bright {
    opacity: 0.55;
  }

  .lamp.lit .bright {
    opacity: 1;
  }

  .beam {
    fill: var(--light);
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  .lamp.lit .beam {
    opacity: calc(var(--shine, 1) * 0.3);
  }

  .stem,
  .rail {
    fill: none;
    stroke: color-mix(in srgb, var(--deep), var(--night) var(--dim));
    stroke-width: 3.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .rail {
    stroke: color-mix(in srgb, var(--amber), var(--night) var(--dim));
    stroke-width: 5;
  }
`;
