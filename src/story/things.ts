import { nothing, svg } from 'lit';
import { climateColor } from '../climate';
import { alarmLook } from '../detail/alarm';
import { domainOf, levelOf } from '../entity';
import type { IconName } from '../icons';
import { backDoor, bolt, car, frontDoor, gate, parked, patioDoor, safe, shed } from './doors';
import { QUIET, type StoryView } from './card';
import type { Wall } from './palette';
import {
  armchair,
  blinds,
  bookcase,
  box,
  ceilingFan,
  disc,
  fitted,
  floorLamp,
  floorLampShade,
  mirrored,
  notes,
  painting,
  patch,
  plant,
  pole,
  robot,
  seedling,
  shade,
  shape,
  sideboard,
  sofa,
  sprig,
  steam,
  windowed,
} from './parts';
import { cinema, deck, desk, diningTable, fruit, single } from './rooms';
import { HIGH, type Piece, type Scene } from './stage';
import type { HassEntity, RoomKind } from '../types';
import type { RoomNow } from '../rooms/devices';

// A drawing for each kind of device, close up: the thing itself, doing what
// it's doing, and beside it as much of a room as there's width for. Each says
// how high over the floor it reaches, which decides how large it's drawn.

/** What a drawing needs to know: a room's, and how the one thing in it is. */
export interface ThingNow extends RoomNow {
  /** On, open, unlocked or going. */
  active?: boolean;
  /** How far open, full or turned up it is, 0 to 1. */
  level?: number;
  /** Heating or cooling, for what heats and cools; and the color of its mode. */
  air?: 'heating' | 'cooling';
  /** Asking for something, or on its way: it blinks. */
  busy?: boolean;
  /** It's the lock on it that it's about, and so that's drawn too. */
  bolted?: boolean;
}

export interface Thing {
  tall: number;
  scene: (now: ThingNow) => Scene;
}

const alone = (piece: Piece, ...more: Piece[]): Scene => ({ pad: 16, gap: 26, pieces: [piece, ...more] });

// ---- What stands beside them ------------------------------------------------------------------

const aPlant = (first: number, pot?: 'pale' | 'red' | 'amber'): Piece => ({ w: 46, first, tall: 94, draw: (x) => plant(x, pot) });
const aChair = (first: number): Piece => ({ w: 84, first, tall: 80, draw: armchair });
const books = (first: number): Piece => ({ w: 64, first, tall: 150, draw: bookcase });
const aSideboard = (first: number): Piece => ({ w: 92, first, tall: 130, draw: (x) => svg`${painting(x + 14, 92, 64, 46)}${sideboard(x)}` });
const aWindow = (first: number, now: RoomNow = QUIET): Piece => ({ w: 104, first, tall: 126, draw: (x) => windowed(x, 96, 104, 72, now) });

// ---- Lamps ---------------------------------------------------------------------------------------

const lamp: Thing = {
  tall: 138,
  scene: () => ({
    pad: 16,
    gap: 26,
    // Not under the name, where its light would be behind the words.
    pieces: [
      aSideboard(5),
      aChair(2),
      { w: 44, first: 1, draw: (x) => floorLamp(x + 8), light: (x) => [[x + 22, 116, 62]], front: (x) => floorLampShade(x + 8) },
      aPlant(3),
      books(4),
    ],
  }),
};

export const nightstand = (x: number) => svg`
  ${box('deep', x + 4, 172, 52, 50, 3)}
  ${box('main', x + 9, 178, 42, 17, 2)}${box('main', x + 9, 199, 42, 17, 2)}
  ${box('pale', x + 26, 185, 8, 3, 1.5)}${box('pale', x + 26, 206, 8, 3, 1.5)}`;

/** A lamp on a nightstand, `next` to it what it's for. */
const standLamp = (next: Piece): Thing => ({
  tall: 124,
  scene: () => ({
    pad: 16,
    gap: 22,
    pieces: [
      aSideboard(5),
      aPlant(3, 'pale'),
      next,
      {
        w: 60,
        first: 1,
        draw: (x) => svg`${nightstand(x)}${pole('deep', x + 30, 138, 4, 34)}${box('deep', x + 20, 168, 20, 4, 2)}`,
        light: (x) => [[x + 30, 124, 54]],
        front: (x) => shade(x + 30, 104, 28, 52, 36),
      },
      aWindow(4),
    ],
  }),
});
const bedsideLamp = standLamp({ w: 156, first: 2, tall: 80, draw: (x) => mirrored(x, 156, single(x, false)) });
const tableLamp = standLamp(aChair(2));

const deskLamp: Thing = { tall: 160, scene: (now) => ({ pad: 14, gap: 20, pieces: [desk(now), { ...books(2) }, aPlant(3), aChair(4)] }) };

const pendant: Thing = {
  tall: 140,
  scene: () => ({
    pad: 16,
    gap: 26,
    pieces: [
      aSideboard(3),
      {
        w: 188,
        first: 1,
        hangs: 94,
        draw: (x) => svg`${pole('deep', x + 94, HIGH, 2.5, 96 - HIGH)}${diningTable(x)}${fruit(x + 94, 170)}`,
        light: (x) => [[x + 94, 120, 48]],
        front: (x) => svg`${shade(x + 94, 94, 27, 56, 20, 'main')}<circle class="f-pale shade" cx=${x + 94} cy="116" r="7" />`,
      },
      aPlant(2),
      books(4),
    ],
  }),
};

/** One over a sofa, for a room with no table. */
const ceilingLight: Thing = {
  tall: 140,
  scene: () => ({
    pad: 16,
    gap: 26,
    pieces: [
      aSideboard(3),
      {
        w: 196,
        first: 1,
        hangs: 98,
        draw: (x) => svg`${pole('deep', x + 98, HIGH, 2.5, 92 - HIGH)}${sofa(x)}`,
        light: (x) => [[x + 98, 110, 44]],
        front: (x) => shade(x + 98, 90, 26, 54, 28),
      },
      aPlant(2),
      books(4),
    ],
  }),
};

/** A front door with its frame, 84 wide: `open` lets the light from inside out, on its hinges. */
const doorway = (x: number, open: number) => svg`
  ${box('pale', x, 74, 84, 148, 4)}
  ${box('yellow', x + 6, 80, 72, 142)}
  <g class="leaf" style="--open: ${open.toFixed(2)}">
    ${box('main', x + 6, 80, 72, 142)}
    ${box('deep', x + 16, 91, 52, 42, 2)}${box('deep', x + 16, 172, 52, 38, 2)}
    ${disc('yellow', x + 68, 152, 4)}
  </g>`;

const porchLight: Thing = {
  tall: 154,
  scene: () => ({
    pad: 16,
    gap: 24,
    pieces: [
      aPlant(3, 'red'),
      { w: 84, first: 2, draw: (x) => doorway(x, 0) },
      {
        w: 30,
        first: 1,
        draw: (x) => svg`${box('deep', x + 12, 92, 6, 12, 2)}${box('deep', x + 4, 102, 22, 6, 3)}`,
        light: (x) => [[x + 15, 122, 46]],
        front: (x) => svg`<path class="f-pale shade" d=${`M${x + 4} 108H${x + 26}L${x + 22} 138H${x + 8}z`} />${box('deep', x + 7, 138, 16, 4, 2)}`,
      },
      { w: 28, first: 4, draw: (x) => seedling(x) },
      aWindow(5),
    ],
  }),
};

const stringLights: Thing = { tall: 168, scene: (now) => deck(now) };

const BAUBLES: Array<[number, number, 'red' | 'yellow' | 'pale']> = [[38, 124, 'red'], [54, 136, 'yellow'], [30, 152, 'yellow'], [50, 160, 'red'], [66, 166, 'pale'], [22, 184, 'red'], [42, 190, 'pale'], [60, 194, 'yellow'], [74, 190, 'red']];
const tree: Thing = {
  tall: 142,
  scene: () =>
    alone(
      {
        w: 92,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x + 39, 200, 14, 22)}
          ${shape('leaf', `M${x + 46} 92L${x + 68} 134H${x + 24}zM${x + 46} 114L${x + 78} 168H${x + 14}zM${x + 46} 142L${x + 88} 206H${x + 4}z`)}
          ${BAUBLES.filter(([, , c]) => c !== 'pale').map(([dx, y, c]) => disc(c, x + dx, y, 4.5))}`,
        light: (x) => [[x + 46, 150, 66]],
        front: (x) => svg`
          ${BAUBLES.filter(([, , c]) => c === 'pale').map(([dx, y]) => svg`<circle class="f-pale shade" cx=${x + dx} cy=${y} r="4.5" />`)}
          <g class="bright">${shape('yellow', `M${x + 46} 80l4 8.5 9 1-6.5 6 1.8 9-8.3-4.5-8.3 4.5 1.8-9-6.5-6 9-1z`)}</g>`,
      },
      { w: 74, first: 2, draw: (x) => svg`${box('red', x, 192, 34, 30, 2)}${box('yellow', x + 14, 192, 6, 30)}${box('amber', x + 38, 200, 32, 22, 2)}${box('red', x + 51, 200, 6, 22)}` },
      aChair(3),
      aWindow(4),
    ),
};

// ---- What turns, opens and locks -------------------------------------------------------------------

const fan: Thing = {
  tall: 142,
  scene: (now) => ({
    pad: 14,
    gap: 20,
    pieces: [
      aPlant(2),
      { w: 150, first: 1, hangs: 75, draw: (x) => svg`${armchair(x + 33)}${ceilingFan(x + 75, HIGH, 1.72, now.fan ?? 0, 98)}` },
      books(3),
      aSideboard(4),
    ],
  }),
};

const curtains: Thing = {
  tall: 140,
  scene: (now) => ({
    pad: 18,
    gap: 24,
    pieces: [
      aPlant(3),
      {
        w: 172,
        first: 1,
        draw: (x) => svg`${windowed(x, 86, 172, 96, now)}${box('deep', x + 26, 200, 120, 8, 3)}${box('deep', x + 36, 206, 6, 16)}${box('deep', x + 130, 206, 6, 16)}${box('main', x + 28, 192, 116, 9, 4)}`,
      },
      aChair(2),
      aSideboard(4),
    ],
  }),
};

const slats: Thing = {
  tall: 140,
  scene: (now) => ({
    pad: 18,
    gap: 24,
    pieces: [
      aSideboard(4),
      { w: 150, first: 1, draw: (x) => svg`${blinds(x, 86, 150, 104, now.level ?? 0)}${box('pale', x - 5, 188, 160, 6, 2)}` },
      aPlant(2),
      aChair(3),
    ],
  }),
};

const garage: Thing = {
  tall: 142,
  scene: (now) => ({
    pad: 14,
    gap: 16,
    pieces: [
      aPlant(3, 'red'),
      {
        w: 184,
        first: 1,
        draw: (x) => svg`
          ${shape('main', `M${x + 8} 222V114L${x + 92} 86 ${x + 176} 114V222z`)}
          ${shape('deep', `M${x} 118L${x + 92} 84 ${x + 184} 118V108L${x + 92} 74 ${x} 108z`)}
          ${box('deep', x + 30, 128, 124, 94, 3)}${box('dark', x + 36, 134, 112, 88)}
          ${car(x + 53)}
          <svg x=${x + 36} y="134" width="112" height="88" viewBox="0 0 112 88">
            <g class="panels" style="--open: ${(now.level ?? 0).toFixed(2)}">
              <rect class="f-soft" width="112" height="88" />
              ${[0, 1, 2, 3].map((i) => svg`<rect class="f-pale" y=${i * 22} width="112" height="20.5" />`)}
              ${[0, 1, 2].map((i) => svg`<rect class="f-deep" x=${10 + i * 33} y="5" width="26" height="11" rx="1.5" />`)}
            </g>
          </svg>
          ${now.bolted ? bolt(x + 165, 156, now) : nothing}`,
      },
      { w: 28, first: 2, draw: (x) => seedling(x) },
      {
        w: 92,
        first: 4,
        draw: (x) => svg`${box('deep', x + 40, 160, 12, 62)}${disc('leaf', x + 46, 128, 40, 44)}`,
      },
    ],
  }),
};

const door: Thing = {
  tall: 152,
  scene: (now) => ({
    pad: 16,
    gap: 24,
    pieces: [
      aSideboard(3),
      { w: 84, first: 1, draw: (x) => svg`${doorway(x, now.level ?? (now.active ? 1 : 0))}${now.bolted ? bolt(x + 94, 146, now) : nothing}` },
      aPlant(2),
      aWindow(4),
    ],
  }),
};

const lock: Thing = {
  tall: 152,
  scene: (now) => ({
    pad: 16,
    gap: 24,
    pieces: [
      aSideboard(3),
      {
        w: 84,
        first: 1,
        draw: (x) => svg`
          ${box('pale', x, 74, 84, 148, 4)}${box('main', x + 6, 80, 72, 142)}
          ${box('deep', x + 16, 91, 52, 30, 2)}${box('deep', x + 16, 182, 52, 30, 2)}
          <path class="shackle ${now.active ? 'open' : ''}" d=${`M${x + 31} 152v-10a11 11 0 0 1 22 0v10`} />
          ${box(now.active ? 'peach' : 'yellow', x + 24, 144, 36, 30, 6)}
          ${disc('deep', x + 42, 156, 4)}${box('deep', x + 40.5, 157, 3, 9, 1.5)}`,
      },
      aPlant(2),
      aWindow(4),
    ],
  }),
};

// ---- What plays -------------------------------------------------------------------------------------

const telly: Thing = { tall: 142, scene: (now) => ({ pad: 22, gap: 26, pieces: [aPlant(2), cinema(now), aChair(3), books(4)] }) };

/** A speaker on the floor, 60 wide. */
export const speakerBox = (x: number, going: boolean) => svg`
  ${box('deep', x, 104, 60, 112, 6)}${box('deep', x + 8, 214, 8, 8)}${box('deep', x + 44, 214, 8, 8)}
  ${disc('main', x + 30, 132, 13)}<g class="cone ${going ? 'going' : ''}">${disc('pale', x + 30, 132, 5)}</g>
  ${disc('main', x + 30, 180, 23)}<g class="cone ${going ? 'going' : ''}">${disc('soft', x + 30, 180, 16)}${disc('pale', x + 30, 180, 6)}</g>`;

const speaker: Thing = {
  tall: 126,
  scene: (now) =>
    alone(
      { w: 60, first: 1, draw: (x) => speakerBox(x, !!now.active), front: (x) => (now.active ? notes(x + 74, 116) : nothing) },
      aPlant(2),
      aChair(3),
      books(4),
    ),
};

// ---- What's switched ----------------------------------------------------------------------------------

const wallSwitch: Thing = {
  tall: 126,
  scene: (now) =>
    alone(
      {
        w: 72,
        first: 1,
        draw: (x) => svg`
          ${box('pale', x + 2, 102, 68, 94, 8)}
          ${box('soft', x + 17, 114, 38, 70, 5)}
          ${box('white', x + 17, now.active ? 114 : 149, 38, 35, 5)}
          ${box(now.active ? 'amber' : 'deep', x + 33, now.active ? 128 : 163, 6, 8, 3)}`,
      },
      aSideboard(2),
      aPlant(3),
      aChair(4),
    ),
};

const coffee: Thing = {
  tall: 122,
  scene: (now) =>
    alone(
      {
        w: 130,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x + 5, 188, 120, 34, 2)}${box('main', x + 12, 196, 50, 20, 2)}${box('main', x + 68, 196, 50, 20, 2)}
          ${box('white', x, 182, 130, 8, 2.5)}
          ${box('dark', x + 28, 104, 22, 78, 3)}${box('dark', x + 28, 104, 62, 24, 5)}${box('dark', x + 28, 174, 62, 8, 3)}
          ${box('steel', x + 64, 128, 12, 7, 2)}
          ${box('white', x + 60, 156, 20, 18, 3)}${box('white', x + 78, 160, 7, 8, 3)}
          ${disc(now.active ? 'yellow' : 'steel', x + 78, 116, 4)}
          ${box('orange', x + 100, 158, 10, 24, 2)}${box('white', x + 113, 164, 9, 18, 2.5)}`,
        front: (x) => (now.active ? steam(x + 70, 154, '', 6) : nothing),
      },
      { w: 46, first: 2, draw: (x) => svg`${box('pale', x, 82, 46, 140, 6)}${box('soft', x, 128, 46, 3)}${box('soft', x + 7, 100, 4, 20, 2)}${box('soft', x + 7, 140, 4, 30, 2)}` },
      aPlant(3),
      aWindow(4),
    ),
};

/** A push button on a plinth, 84 wide; `down` while it's pressed. */
const pushButton = (x: number, now: ThingNow) => svg`
  ${box('deep', x + 2, 176, 80, 46, 5)}${box('main', x + 10, 184, 64, 30, 3)}
  <g class="push ${now.active ? 'down' : ''} ${now.busy ? 'blink' : ''}">${shape('red', `M${x + 18} 172v-10a24 22 0 0 1 48 0v10z`)}${shape('peach', `M${x + 26} 158a15 13 0 0 1 12-12v4a12 10 0 0 0-8 8z`)}</g>
  ${box('pale', x + 8, 167, 68, 10, 4)}`;

/** Something to press. While it asks to be pressed again it blinks. */
const button: Thing = {
  tall: 92,
  scene: (now) =>
    alone(
      { w: 84, first: 1, light: (x) => (now.active ? [[x + 42, 158, 56]] : []), draw: (x) => pushButton(x, now) },
      aPlant(2),
      aSideboard(3),
      aChair(4),
    ),
};

// ---- Scenes: what they're for, from their names --------------------------------------------------------

const candle = (x: number, h: number, now: ThingNow) => svg`
  ${box('pale', x, 186 - h, 14, h, 2)}
  ${now.active
    ? svg`<g class="flame">${shape('yellow', `M${x + 7} ${166 - h}c3.5 5 4.5 8 4.5 11a4.5 5 0 0 1-9 0c0-3 1-6 4.5-11z`)}</g>`
    : box('deep', x + 6, 182 - h, 2, 4)}`;

const mood: Thing = {
  tall: 128,
  scene: (now) =>
    alone(
      {
        w: 136,
        first: 1,
        light: (x) => (now.active ? [[x + 68, 130, 60]] : []),
        draw: (x) => svg`${box('deep', x + 14, 192, 7, 30)}${box('deep', x + 115, 192, 7, 30)}${box('deep', x, 186, 136, 8, 3)}`,
        front: (x) => svg`${candle(x + 34, 36, now)}${candle(x + 58, 54, now)}${candle(x + 82, 28, now)}`,
      },
      aPlant(2),
      aChair(3),
      aWindow(4),
    ),
};

/** A window on the sky at night, or as the sun comes up; 96 wide. */
const skyWindow = (x: number, y: number, night: boolean, pane = fitted(x + 5, y + 5, 86, 62)) => svg`
  ${box('pale', x, y, 96, 72, 5)}
  <rect x=${pane.x} y=${pane.y} width=${pane.w} height=${pane.h} fill=${night ? '#27305f' : '#fbd29b'} />
  ${night
    ? svg`<path fill="#fdf1cc" d=${`M${x + 62} ${y + 14}a15 15 0 1 0 15 21 12.5 12.5 0 0 1-15-21z`} />
        ${[[18, 20], [32, 42], [44, 16], [22, 54], [78, 54]].map(([dx, dy]) => svg`<circle cx=${x + dx} cy=${y + dy} r="1.4" fill="#fdf1cc" />`)}`
    : svg`<circle cx=${x + 48} cy=${y + 48} r="17" fill="#fdf1cc" />
        <path fill="#d98a5c" d=${`M${x + 5} ${y + 54}q24-14 46-4t40-6v23H${x + 5}z`} />`}
  ${box('pale', x + 46, y, 4, 72)}`;

const bedtime: Thing = {
  tall: 152,
  scene: () => alone({ w: 156, first: 1, draw: (x) => svg`${skyWindow(x + 52, 70, true)}${single(x, false)}` }, { w: 60, first: 2, draw: nightstand }, aPlant(3, 'pale'), books(4)),
};

const sunup: Thing = {
  tall: 140,
  scene: () =>
    alone(
      { w: 118, first: 1, draw: (x) => svg`${skyWindow(x + 11, 84, false)}${box('deep', x + 10, 192, 6, 30)}${box('deep', x + 102, 192, 6, 30)}${box('deep', x, 186, 118, 8, 3)}${box('white', x + 30, 170, 18, 16, 3)}${box('white', x + 46, 173, 6, 8, 3)}${sprig(x + 88, 174)}${box('orange', x + 80, 173, 15, 13, 2)}`, front: (x) => steam(x + 39, 166, '', 5) },
      aPlant(2),
      aChair(3),
      books(4),
    ),
};

const dinner: Thing = {
  tall: 122,
  scene: (now) =>
    alone(
      {
        w: 188,
        first: 1,
        light: (x) => (now.active ? [[x + 94, 128, 50]] : []),
        draw: diningTable,
        front: (x) => svg`<g transform="translate(0 -16)">${candle(x + 87, 30, now)}</g>${disc('pale', x + 58, 168, 14, 2.5)}${disc('pale', x + 130, 168, 14, 2.5)}`,
      },
      aPlant(2),
      aSideboard(3),
      aWindow(4),
    ),
};

const movie: Thing = { ...telly, scene: (now) => telly.scene({ ...now, tv: true }) };

const leaving: Thing = {
  ...door,
  scene: (now) => ({
    ...door.scene({ ...now, level: 0.7 }),
    pieces: [
      aSideboard(4),
      { w: 84, first: 1, draw: (x) => doorway(x, 0.7) },
      { w: 58, first: 2, draw: (x) => svg`${box('deep', x + 20, 162, 18, 12, 4)}${box('red', x, 170, 58, 50, 6)}${box('yellow', x + 10, 170, 5, 50)}${box('yellow', x + 43, 170, 5, 50)}` },
      aPlant(2),
      aWindow(3),
    ],
  }),
};

// ---- What heats and cools ---------------------------------------------------------------------------------

/** A radiator, 128 wide. */
export const radiator = (x: number) => svg`
  ${box('deep', x + 14, 212, 8, 10, 1)}${box('deep', x + 98, 212, 8, 10, 1)}
  ${box('soft', x + 4, 158, 114, 6, 2)}${box('soft', x + 4, 198, 114, 6, 2)}
  ${Array.from({ length: 7 }, (_, i) => box('pale', x + 6 + i * 16, 148, 13, 66, 5))}
  ${box('steel', x + 116, 199, 8, 5)}${box('red', x + 122, 194, 7, 14, 2)}`;

/** An air conditioner on the wall, 128 wide. */
const cooler = (x: number) => svg`
  ${box('pale', x, 104, 128, 40, 8)}${box('soft', x + 10, 130, 108, 6, 3)}${disc('leaf', x + 114, 116, 3)}`;

export const heating = (now: ThingNow): Piece => ({
  w: 128,
  first: 1,
  draw: (x) => (now.air === 'cooling' ? cooler(x) : radiator(x)),
  front: (x) =>
    now.air === 'cooling' ? steam(x + 64, 166, 'cool', 30) : now.air === 'heating' ? steam(x + 62, 140, 'warm', 34) : nothing,
});
const climate: Thing = { tall: 122, scene: (now) => alone(heating(now), aPlant(2), aChair(3), aSideboard(4)) };

// ---- Readings ------------------------------------------------------------------------------------------------

const level = (now: ThingNow): number => Math.min(1, Math.max(0, now.level ?? 0.5));

const thermometer: Thing = {
  tall: 138,
  scene: (now) => {
    const top = 184 - level(now) * 78;
    return alone(
      {
        w: 58,
        first: 1,
        draw: (x) => svg`
          ${box('main', x, 86, 58, 134, 10)}
          ${box('pale', x + 20, 94, 18, 102, 9)}${disc('pale', x + 29, 196, 17)}
          ${box('red', x + 25, top, 8, 200 - top, 4)}${disc('red', x + 29, 196, 11)}
          ${[0, 1, 2, 3, 4].map((i) => box('pale', x + 43, 106 + i * 18, i % 2 ? 5 : 9, 2, 1))}`,
      },
      aPlant(2),
      aSideboard(3),
      aChair(4),
    );
  },
};

const jar: Thing = {
  tall: 118,
  scene: (now) => {
    const high = Math.max(5, level(now) * 74);
    return alone(
      {
        w: 72,
        first: 1,
        draw: (x) => svg`
          ${box('pale', x, 136, 72, 86, 10)}${box('soft', x + 6, 142, 60, 74, 6)}
          ${box('water', x + 6, 216 - high, 60, high, 5)}${box('pale', x + 48, 150, 4, 40, 2)}`,
        front: (x) => svg`<g class="bob">${shape('water', `M${x + 36} 106c7 9 10 13 10 17a10 10 0 0 1-20 0c0-4 3-8 10-17z`)}</g>`,
      },
      aPlant(2),
      aSideboard(3),
      aChair(4),
    );
  },
};

/** A dial on a stand, 104 wide, its needle at `level`. */
export const dial = (x: number, to: number) => svg`
  ${box('deep', x + 46, 196, 12, 26)}${box('deep', x + 30, 216, 44, 6, 3)}
  ${disc('deep', x + 52, 152, 50)}${disc('pale', x + 52, 152, 43)}
  ${Array.from({ length: 9 }, (_, i) => svg`<g transform="rotate(${-120 + i * 30} ${x + 52} 152)">${box('soft', x + 50.5, 114, 3, i % 4 ? 6 : 10, 1.5)}</g>`)}
  <g transform="translate(${x + 52} 152)"><g class="needle" style="--turned: ${(-120 + to * 240).toFixed(1)}deg"><path class="f-red" d="M-3 6L0-34 3 6z" /></g></g>
  ${disc('deep', x + 52, 152, 7)}`;

const gauge: Thing = { tall: 124, scene: (now) => alone({ w: 104, first: 1, draw: (x) => dial(x, level(now)) }, aPlant(2), aSideboard(3), aChair(4)) };

const battery: Thing = {
  tall: 122,
  scene: (now) => {
    const full = level(now);
    const high = Math.max(6, full * 92);
    return alone(
      {
        w: 68,
        first: 1,
        draw: (x) => svg`
          ${box('deep', x + 22, 102, 24, 12, 3)}${box('deep', x, 110, 68, 112, 9)}${box('pale', x + 7, 117, 54, 98, 5)}
          ${box(full <= 0.2 ? 'red' : 'leaf', x + 10, 212 - high, 48, high, 3)}`,
      },
      aPlant(2),
      aSideboard(3),
      aChair(4),
    );
  },
};

/** Someone, or no one, in the doorway. */
const person: Thing = {
  tall: 152,
  scene: (now) => ({
    pad: 16,
    gap: 24,
    pieces: [
      aSideboard(3),
      {
        w: 84,
        first: 1,
        draw: (x) => svg`
          ${box('pale', x, 74, 84, 148, 4)}${box('deep', x + 6, 80, 72, 142)}
          <g class="there ${now.active ? 'on' : ''}">
            ${box('yellow', x + 6, 80, 72, 142)}
            ${box('dark', x + 31, 190, 9, 32, 3)}${box('dark', x + 44, 190, 9, 32, 3)}
            ${box('main', x + 24, 136, 36, 60, 13)}${disc('skin', x + 42, 119, 13)}
            ${shape('dark', `M${x + 28.5} 118a13.5 13.5 0 0 1 27 0q-8-7-27 0z`)}
          </g>`,
      },
      aPlant(2),
      aWindow(4),
    ],
  }),
};

const openWindow: Thing = {
  ...slats,
  scene: (now) => ({
    ...slats.scene(now),
    pieces: [
      {
        w: 130,
        first: 1,
        draw: (x) => svg`
          ${box('pale', x, 86, 130, 104, 5)}
          ${patch('pane', x + 6, 92, 118, 92)}
          ${box('pale', x + 62, 88, 6, 98)}
          ${now.active
            ? svg`${shape('pale', `M${x + 68} 92L${x + 104} 100V196L${x + 68} 184z`)}<path class="pane" d=${`M${x + 73} 99L${x + 99} 105V188L${x + 73} 179z`} />`
            : nothing}
          ${box('pale', x - 6, 188, 142, 6, 2)}`,
      },
      aPlant(2),
      aChair(3),
      aSideboard(4),
    ],
  }),
};

// ---- What cleans, and what guards ------------------------------------------------------------------------------

const vacuum: Thing = {
  tall: 112,
  scene: (now) => ({
    pad: 16,
    gap: 26,
    // Its dock has the wall to itself.
    pieces: [{ w: 92, first: 1, draw: () => nothing }, aPlant(3), aChair(2), aSideboard(4), books(5)],
    strung: (w) => robot(22, Math.max(w - 20, 130), 210, now.vacuum ?? 'docked', 1.7),
  }),
};

const SHIELD = 'M0-17L14-11.5V-1C14 8 8 14 0 17-8 14-14 8-14-1V-11.5z';
const keypad: Thing = {
  tall: 140,
  scene: (now) => ({
    pad: 16,
    gap: 26,
    pieces: [
      {
        w: 84,
        first: 1,
        draw: (x) => svg`
          ${box('pale', x, 86, 84, 122, 8)}
          ${box('deep', x + 9, 95, 66, 46, 4)}
          <g transform="translate(${x + 42} 118)" class=${now.busy ? 'blink' : ''}>
            <path d=${SHIELD} style="fill: var(--mode, #b9b4b4)" />
            ${now.active ? svg`<path d="M-6 0l4.5 4.5L6.5-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />` : nothing}
          </g>
          ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => box('soft', x + 11 + c * 22, 148 + r * 18, 18, 13, 3)))}`,
      },
      { w: 84, first: 2, draw: (x) => doorway(x, 0) },
      aPlant(3),
      aSideboard(4),
    ],
  }),
};

/** Anything else: a picture over a sideboard. */
const other: Thing = {
  tall: 134,
  scene: () =>
    alone({ w: 116, first: 1, draw: (x) => svg`${painting(x + 14, 90, 88, 56)}<g transform="translate(12 0)">${sideboard(x)}</g>` }, aPlant(2), aChair(3), books(4)),
};

export const THINGS = {
  lamp,
  bedsideLamp,
  tableLamp,
  ceilingLight,
  deskLamp,
  pendant,
  porchLight,
  stringLights,
  tree,
  fan,
  curtains,
  slats,
  garage,
  door,
  frontDoor,
  backDoor,
  patioDoor,
  gate,
  car: parked,
  shed,
  safe,
  lock,
  telly,
  speaker,
  wallSwitch,
  coffee,
  button,
  mood,
  bedtime,
  sunup,
  dinner,
  movie,
  leaving,
  climate,
  thermometer,
  jar,
  gauge,
  battery,
  person,
  openWindow,
  vacuum,
  keypad,
  other,
};
export type ThingKind = keyof typeof THINGS;

// ---- Which is which ----------------------------------------------------------------------------------------------

// Words in a name, in any of LuxFrame's languages, and what they mean. Each list starts where a word does: at the
// start of the name, or after anything but a letter or a digit, which \b only knows for plain ones.
const first = <T,>(name: string, pairs: Array<[RegExp, T]>): T | undefined => pairs.find(([w]) => w.test(name))?.[1];

const LAMPS: Array<[RegExp, ThingKind]> = [
  [/(?:^|[^\p{L}\p{N}])(?:christmas tree|xmas tree|weihnachtsbaum|christbaum|sapin|árbol de navidad|albero di natale|kerstboom)/iu, 'tree'],
  [/(?:^|[^\p{L}\p{N}])(?:string|strip|fairy|led.?strip|lichterkette|guirlande|guirnalda|tira|striscia|lichtslinger|festoon)/iu, 'stringLights'],
  // By where they are, over what hangs or stands there.
  [/(?:^|[^\p{L}\p{N}])(?:deck\b|patio|terrace|balcony|veranda|pergola|gazebo|terrasse|balkon|balcon|terraza|balcón|terrazz|portico|terras\b)/iu, 'stringLights'],
  [/(?:^|[^\p{L}\p{N}])(?:porch|outside|outdoor|garden|front door|driveway|yard|außen|garten|haustür|extérieur|jardin|exterior|jardín|esterno|giardino|buiten|tuin|voordeur)/iu, 'porchLight'],
  [/(?:^|[^\p{L}\p{N}])(?:desk|schreibtisch|bureau|escritorio|scrivania)/iu, 'deskLamp'],
  [/(?:^|[^\p{L}\p{N}])(?:bedside|night ?(?:stand|light)|nacht|chevet|mesilla|comodino)/iu, 'bedsideLamp'],
  [/(?:^|[^\p{L}\p{N}])(?:table lamp|tischlamp|lampe de table|lámpara de mesa|lampada da tavolo|tafellamp)/iu, 'tableLamp'],
  [/(?:^|[^\p{L}\p{N}])(?:ceiling|pendant|chandelier|island|spots?\b|downlights?|decke|insel|plafon|suspension|îlot|techo|colgante|isla|soffitto|lampadario|isola|plafond|hanglamp|eiland)/iu, 'pendant'],
  [/(?:^|[^\p{L}\p{N}])(?:floor lamp|standing|reading|stehlamp|lese|lampadaire|lecture|lámpara de pie|lectura|piantana|lettura|staande|leeslamp)/iu, 'lamp'],
];
/** The lamp a light's name says it is, if it says. */
export const lampNamed = (name: string): ThingKind | undefined => first(name, LAMPS);
/** The lamp a light in each room most likely is. */
const ROOM_LAMPS: Partial<Record<RoomKind, ThingKind>> = { dining: 'pendant', kitchen: 'pendant', deck: 'stringLights', study: 'deskLamp', guest: 'bedsideLamp', master: 'bedsideLamp', foyer: 'porchLight' };

const SWITCHED: Array<[RegExp, ThingKind]> = [
  [/(?:^|[^\p{L}\p{N}])(?:coffee|espresso|kettle|kaffee|wasserkocher|café|bouilloire|hervidor|caffè|bollitore|koffie|waterkoker)/iu, 'coffee'],
  [/(?:^|[^\p{L}\p{N}])(?:christmas|xmas|weihnacht|noël|navidad|natale|kerst)/iu, 'tree'],
  [/(?:^|[^\p{L}\p{N}])(?:tv\b|telly|television|fernseh|télé|tele\b|movie|cinema)/iu, 'telly'],
  [/(?:^|[^\p{L}\p{N}])(?:fan\b|ventilat)/iu, 'fan'],
];
const LIT = /(?:^|[^\p{L}\p{N}])(?:lamps?\b|lights?\b|licht|leuchte|lampe|lumière|luz|luces|lámpara|luce|luci|lampada|lampen?)/iu;

const MOODS: Array<[RegExp, ThingKind]> = [
  [/(?:^|[^\p{L}\p{N}])(?:movie|film|cinema|kino|cine|bioscoop|tv\b)/iu, 'movie'],
  [/(?:^|[^\p{L}\p{N}])(?:dinner|supper|meal|abendessen|dîner|repas|cena|comida|diner|avondeten|eten)/iu, 'dinner'],
  [/(?:^|[^\p{L}\p{N}])(?:good ?night|night|bed ?time|bed\b|sleep|nacht|schlaf|nuit|coucher|noche|dormir|notte|letto|slaap)/iu, 'bedtime'],
  [/(?:^|[^\p{L}\p{N}])(?:morning|wake|sunrise|morgen|aufwach|matin|réveil|mañana|despert|mattin|sveglia|ochtend|wakker)/iu, 'sunup'],
  [/(?:^|[^\p{L}\p{N}])(?:leave|leaving|away|arriv|home\b|goodbye|verlassen|ankunft|zuhause|partir|départ|arrivée|maison|salir|llegar|casa|uscita|arrivo|vertrek|weg\b|thuis)/iu, 'leaving'],
];

const COVERS: Record<string, ThingKind> = { garage: 'garage', door: 'door', gate: 'door', blind: 'slats', shade: 'slats', shutter: 'slats', window: 'openWindow' };
const SENSED: Record<string, ThingKind> = {
  temperature: 'thermometer',
  humidity: 'jar',
  moisture: 'jar',
  water: 'jar',
  battery: 'battery',
  motion: 'person',
  occupancy: 'person',
  presence: 'person',
  door: 'door',
  opening: 'door',
  garage_door: 'garage',
  window: 'openWindow',
  lock: 'lock',
};

/** What a device's drawing is, from what it is, what it's called, and the room it's in. */
export function thingFor(s: HassEntity | undefined, name: string, room?: Wall): ThingKind {
  if (!s) return 'other';
  const cls = String(s.attributes.device_class ?? '');
  switch (domainOf(s.entity_id)) {
    case 'light': {
      const kind = first(name, LAMPS) ?? ROOM_LAMPS[room as RoomKind] ?? 'lamp';
      // Over the table, in a room that has one.
      return kind === 'pendant' && room && !['dining', 'kitchen', 'plain'].includes(room) ? 'ceilingLight' : kind;
    }
    case 'switch':
    case 'input_boolean':
      return first(name, SWITCHED) ?? (LIT.test(name) ? (first(name, LAMPS) ?? 'lamp') : 'wallSwitch');
    case 'fan':
      return 'fan';
    case 'cover':
      return COVERS[cls] ?? 'curtains';
    case 'lock':
      return 'lock';
    case 'media_player':
      return cls === 'tv' || /\btv\b/i.test(name) ? 'telly' : 'speaker';
    case 'scene':
      return first(name, MOODS) ?? 'mood';
    case 'script':
    case 'automation':
      return first(name, MOODS) ?? 'button';
    case 'button':
    case 'input_button':
      return 'button';
    case 'climate':
    case 'water_heater':
      return 'climate';
    case 'humidifier':
      return 'jar';
    case 'sensor':
      return SENSED[cls] ?? 'gauge';
    case 'binary_sensor':
    case 'event':
      return SENSED[cls] ?? (domainOf(s.entity_id) === 'event' ? 'door' : 'person');
    case 'input_number':
    case 'number':
      return SENSED[cls] ?? 'gauge';
    case 'person':
    case 'device_tracker':
      return 'person';
    case 'vacuum':
    case 'lawn_mower':
      return 'vacuum';
    case 'alarm_control_panel':
    case 'siren':
      return 'keypad';
    default:
      return 'other';
  }
}

/** The wall a device has when it's in no room with one of its own. */
const WALLS: Record<string, Wall> = {
  light: 'master',
  fan: 'washroom',
  cover: 'dining',
  lock: 'deck',
  media_player: 'study',
  switch: 'kids',
  input_boolean: 'kids',
  scene: 'foyer',
  script: 'living',
  automation: 'living',
  button: 'living',
  input_button: 'living',
  climate: 'guest',
  sensor: 'kitchen',
  binary_sensor: 'plain',
  person: 'plain',
  vacuum: 'washroom',
  alarm_control_panel: 'study',
  humidifier: 'kitchen',
  input_number: 'kitchen',
  number: 'kitchen',
  input_select: 'dining',
  select: 'dining',
  timer: 'foyer',
};
/** Moods and readings have one each, so a row of them isn't all one color. */
const KIND_WALLS: Partial<Record<ThingKind, Wall>> = {
  bedtime: 'guest',
  sunup: 'foyer',
  dinner: 'dining',
  movie: 'study',
  leaving: 'deck',
  mood: 'living',
  thermometer: 'living',
  jar: 'guest',
  battery: 'deck',
  tree: 'washroom',
  coffee: 'foyer',
  porchLight: 'guest',
  stringLights: 'deck',
  deskLamp: 'study',
  garage: 'plain',
};
export const ownWall = (entityId: string | undefined, kind: ThingKind): Wall =>
  KIND_WALLS[kind] ?? WALLS[domainOf(entityId ?? '')] ?? 'plain';

/** A reading as how full its drawing is, 0 to 1. */
export function fullness(s: HassEntity): number | undefined {
  const value = Number(s.state);
  if (!Number.isFinite(value)) return undefined;
  const { unit_of_measurement: unit, min, max, device_class: cls } = s.attributes;
  if (unit === '°C') return (value + 10) / 45;
  if (unit === '°F') return (value - 14) / 81;
  if (typeof min === 'number' && typeof max === 'number' && max > min) return (value - min) / (max - min);
  if (unit === '%') return value / 100;
  if (cls === 'power') return Math.sqrt(Math.max(0, value) / (unit === 'kW' ? 10 : 10_000));
  if (cls === 'illuminance') return Math.log10(1 + Math.max(0, value)) / 5;
  if (cls === 'carbon_dioxide') return value / 2000;
  return undefined;
}

/** How a device is, for its drawing: `active` and `level` as they're shown, which may be ahead of what it reports. */
export function thingNow(s: HassEntity | undefined, active: boolean, shown: number | null): ThingNow {
  const now: ThingNow = { ...QUIET, active };
  if (!s) return now;
  const share = (shown ?? levelOf(s) ?? 100) / 100;
  switch (domainOf(s.entity_id)) {
    case 'light':
    case 'switch':
    case 'input_boolean': {
      const rgb = s.attributes.rgb_color;
      const colored = Array.isArray(rgb) && s.attributes.color_mode !== 'color_temp' && s.attributes.color_mode !== 'white';
      return { ...now, on: active ? 1 : 0, lamp: active ? share : 0, glow: active && colored ? `rgb(${rgb.join(' ')})` : undefined, tv: active, fan: active ? 1.4 : 0 };
    }
    case 'scene':
    case 'script': {
      const going = active || s.state === 'on';
      return { ...now, active: going, on: going ? 1 : 0, lamp: going ? 1 : 0, tv: going };
    }
    case 'fan':
      return { ...now, fan: active ? 3 - 2.4 * share : 0 };
    case 'cover': {
      const open = s.state === 'opening' ? 0.55 : s.state === 'closing' ? 0.45 : s.state === 'open' ? 1 : 0;
      const at = shown ?? s.attributes.current_position;
      const level = typeof at === 'number' ? at / 100 : open;
      return { ...now, level, blinds: level };
    }
    case 'media_player': {
      const going = s.state === 'playing' || s.state === 'buffering';
      return { ...now, active: going, tv: active, speaker: going };
    }
    case 'climate': {
      const doing = s.attributes.hvac_action;
      const air = doing === 'heating' || doing === 'preheating' ? 'heating' : doing === 'cooling' || (!doing && s.state === 'cool') ? 'cooling' : undefined;
      return { ...now, air };
    }
    case 'vacuum':
    case 'lawn_mower':
      return { ...now, vacuum: ['cleaning', 'returning', 'mowing'].includes(s.state) ? 'cleaning' : ['docked', 'charging'].includes(s.state) ? 'docked' : 'stopped' };
    case 'alarm_control_panel':
      return { ...now, active: s.state.startsWith('armed'), busy: alarmLook(s.state).busy };
    case 'binary_sensor':
      return { ...now, active: s.state === 'on', level: s.state === 'on' ? 1 : 0 };
    case 'person':
    case 'device_tracker':
      return { ...now, active: s.state === 'home' };
    default:
      return { ...now, level: fullness(s) };
  }
}

/** A number to read, large, rather than something that's on or off. */
export const isReading = (s: HassEntity): boolean =>
  ['sensor', 'number', 'input_number', 'counter'].includes(domainOf(s.entity_id)) && Number.isFinite(Number(s.state)) && s.state !== '';

/** What's on a device's button. */
export function workIcon(s: HassEntity): IconName {
  switch (domainOf(s.entity_id)) {
    case 'light':
      return 'story-bulb';
    case 'fan':
      return 'story-fan';
    case 'cover':
      return 'story-blinds';
    case 'scene':
    case 'script':
      return 'play';
    case 'button':
    case 'input_button':
      return 'tap';
    default:
      return 'power';
  }
}

/** The color of its mode, for a drawing that shows it. */
export function modeOf(s: HassEntity): string | undefined {
  const domain = domainOf(s.entity_id);
  if (domain === 'climate') return climateColor(s);
  if (domain === 'alarm_control_panel') return alarmLook(s.state).color;
  return undefined;
}

/** What a tile's view needs to draw a thing. */
export const drawn = (kind: ThingKind, now: ThingNow): Pick<StoryView, 'scene' | 'tall' | 'now' | 'key'> => ({
  scene: () => THINGS[kind].scene(now),
  tall: THINGS[kind].tall,
  now,
  key: [kind],
});
