import { APPLE, CLOUD, DOOR, GRASS, STEEL, STONE, WOOD } from '../art/palette.js';
import { floorAt, gapAt, profile } from './land.js';

/*
 * Everything that can be put on a page. A page keeps each as { k, x, y, ... }, with a key of THINGS and a
 * place in metres. To add one, give it an entry here and a picture in icons.js.
 *
 * sits    where it goes: `ground` stands on the ground, with (x, y) on it. `loose` can move, with its middle
 *         at (x, y), and falls once the page is played. `free` hangs or floats where it is put. `area` is a
 *         box from its lower left corner, dragged open. `pool` is water that fills the hollow it is put in.
 * only    how many there can be. The start and the exit are always there and can't be thrown away.
 * size    the numbers that say how big it is: { key: [usual, least, most] }
 * box     its corners around (x, y): { left, right, bottom, top }
 * stretch what its corner handle does: from how far it is dragged from (x, y), the new sizes
 * ways    how many ways it can be turned with the arrow button, kept in `way`. wayName tells which.
 * put     adds it to the level's data. land is all ground of the level, as an area
 */

const BLUE = 0x4f8fd8;
const COVERS = [0xd8475b, BLUE, GRASS, WOOD, STONE];
const STEP = 0.25;

const push = (level, key, spec) => (level[key] ??= []).push(spec);
const centred = (w, h) => ({ left: -w / 2, right: w / 2, bottom: -h / 2, top: h / 2 });
const standing = (w, h) => ({ left: -w / 2, right: w / 2, bottom: 0, top: h });
const round = { box: ({ r }) => centred(2 * r, 2 * r), stretch: ({ x, y }) => ({ r: Math.max(Math.abs(x), Math.abs(y)) }) };
const wide = { stretch: ({ x }) => ({ w: 2 * Math.abs(x) }) };
const boxy = { box: ({ w, h }) => centred(w, h), stretch: ({ x, y }) => ({ w: 2 * Math.abs(x), h: 2 * Math.abs(y) }) };
const area = { sits: 'area', box: ({ w, h }) => ({ left: 0, right: w, bottom: 0, top: h }) };

const ball = (kind, name, tip, r) => ({
  name, tip, group: 'Things', sits: 'loose', size: { r: [r, 0.3, 2.5] }, ...round,
  put: (level, { x, y, r: size }) => push(level, 'balls', { x, y, r: size, kind }),
});

const crate = (name, tip, look) => ({
  name, tip, group: 'Things', sits: 'loose', size: { size: [1, 0.5, 3] },
  box: ({ size }) => centred(size, size),
  stretch: ({ x, y }) => ({ size: 2 * Math.max(Math.abs(x), Math.abs(y)) }),
  put: (level, { x, y, size }) => push(level, 'crates', { x, y, size, ...look }),
});

const WINDS = [['right', 1, 0], ['up', 0, 1], ['left', -1, 0], ['down', 0, -1]];
const FORCE = 26; // metres per second of a wind

export const THINGS = {
  start: {
    name: 'Start', tip: 'Where the player begins. Drag it to where you want it', group: 'Goal', sits: 'ground', only: 1, always: true,
    box: () => standing(0.9, 1.7),
    put: (level, { x, y }) => (level.spawn = { x, y: y + 0.85 }),
  },
  door: {
    name: 'Exit', tip: 'The door that players have to reach', group: 'Goal', sits: 'ground', only: 1, always: true,
    box: () => standing(1.5, 2.4),
    put: (level, { x, y }) => (level.exit = { x, y }),
  },
  apple: {
    name: 'Apple', tip: 'With a basket on the page, the exit stays locked until every apple is in it', group: 'Goal', sits: 'loose', size: { r: [0.5, 0.3, 1.2] }, ...round,
    put: (level, { x, y, r }) => push(level, 'apples', { x, y, r }),
  },
  basket: {
    name: 'Basket', tip: 'The exit opens once every apple on the page is in here', group: 'Goal', sits: 'ground', only: 1, size: { w: [2.5, 1.5, 7] }, ...wide,
    box: ({ w }) => standing(w + 0.7, 1.2),
    put: (level, { x, y, w }) => (level.basket = { x, y, w, h: 1.2 }),
  },

  crate: crate('Crate', 'A wooden crate to push and climb on. It burns, and it floats', { color: WOOD }),
  steelBox: crate('Steel box', 'Heavier than a crate. It sinks, and it doesn’t burn', { color: STEEL, steel: true }),
  plank: {
    name: 'Plank', tip: 'A loose wooden plank', group: 'Things', sits: 'loose', size: { w: [3, 1, 8] }, ...wide,
    box: ({ w }) => centred(w, 0.3),
    put: (level, { x, y, w }) => push(level, 'blocks', { x, y, w, h: 0.3, density: 24, color: WOOD, burns: true }),
  },
  book: {
    name: 'Book', tip: 'A big heavy book. Several make a wall', group: 'Things', sits: 'loose', size: { w: [3, 1.5, 5], h: [1, 0.75, 1.5] }, ...boxy,
    put: (level, { x, y, w, h }) => push(level, 'blocks', { x, y, w, h, density: 34, color: COVERS[(level.blocks?.length ?? 0) % COVERS.length], book: true }),
  },
  can: {
    name: 'Can', tip: 'An empty tin can. Stack them up and knock them over', group: 'Things', sits: 'loose',
    box: () => centred(0.6, 1),
    put: (level, { x, y }) => push(level, 'blocks', { x, y, w: 0.6, h: 1, density: 6, color: [APPLE, BLUE, GRASS][(level.blocks?.length ?? 0) % 3], can: true }),
  },
  domino: {
    name: 'Domino', tip: 'Put some in a row, and roll a ball at them', group: 'Things', sits: 'loose', size: { h: [1.5, 1, 4] },
    box: ({ h }) => centred(h * 0.2, h),
    stretch: ({ y }) => ({ h: 2 * Math.abs(y) }),
    put: (level, { x, y, h }) => {
      const n = level.blocks?.length ?? 0;
      push(level, 'blocks', { x, y, w: h * 0.2, h, density: 26, color: [DOOR, BLUE, APPLE, GRASS, STONE][n % 5], pips: [(n * 5 + 1) % 7, (n * 3 + 4) % 7] });
    },
  },
  rubberBall: ball('rubber', 'Bouncy ball', 'It bounces nearly as high as it fell', 0.5),
  beachBall: ball('beach', 'Beach ball', 'Light as a feather. It floats, and the wind takes it', 0.75),
  bowlingBall: ball('bowling', 'Bowling ball', 'Small and very heavy', 0.5),
  boulder: {
    name: 'Boulder', tip: 'A huge rock that rolls. It flattens whoever is in its way', group: 'Things', sits: 'loose', size: { r: [1.25, 0.75, 3] }, ...round,
    put: (level, { x, y, r }) => push(level, 'boulders', { x, y, r, color: STONE }),
  },
  seesaw: {
    name: 'Seesaw', tip: 'Something heavy on one end throws up what is on the other', group: 'Things', sits: 'ground', size: { w: [5, 3, 10] }, ...wide,
    box: ({ w }) => standing(w, 1.6),
    put: (level, { x, y, w }) => push(level, 'seesaws', { x, y, height: 0.9, left: w / 2, right: w / 2 }),
  },
  swing: {
    name: 'Swing', tip: 'A seat on two ropes, hanging from a nail in the page', group: 'Things', sits: 'free', size: { length: [4, 2, 10] },
    box: ({ length }) => ({ left: -1.3, right: 1.3, bottom: -length - 0.2, top: 0.3 }),
    stretch: ({ y }) => ({ length: -y }),
    put: (level, { x, y, length }) => push(level, 'swings', { x, y, length, seat: 2.4 }),
  },
  wreckingBall: {
    name: 'Wrecking ball', tip: 'It swings as soon as the page is played. The arrow picks the side it starts on', group: 'Things', sits: 'free', size: { length: [5, 2.5, 12] },
    ways: 3, wayName: (way) => ['from the left', 'hanging still', 'from the right'][way],
    box: ({ length, way = 0 }) => {
      const t = [-0.8, 0, 0.8][way];
      const [bx, by] = [Math.sin(t) * length, -Math.cos(t) * length];
      return { left: Math.min(-0.3, bx - 0.9), right: Math.max(0.3, bx + 0.9), bottom: by - 0.9, top: 0.3 };
    },
    stretch: ({ x, y }) => ({ length: Math.hypot(x, y) - 1 }),
    put: (level, { x, y, length, way = 0 }) => push(level, 'swings', { x, y, length, r: 0.9, angle: [-0.8, 0, 0.8][way] }),
  },
  pinwheel: {
    name: 'Pinwheel', tip: 'Wind turns it, and so does what falls on it', group: 'Things', sits: 'free', size: { r: [1.5, 0.75, 3] }, ...round,
    put: (level, { x, y, r }) => push(level, 'pinwheels', { x, y, r }),
  },

  thorns: {
    name: 'Thorns', tip: 'Deadly, also inside a drawn loop. They follow the ground', group: 'Danger', sits: 'ground', size: { w: [3, 1, 30] }, ...wide,
    box: ({ w }) => standing(w, 0.7),
    put: (level, { x, y, w }, land) => {
      const points = profile(land, x, y, w / 2);
      if (points && points.at(-1).x - points[0].x > 0.4) push(level, 'thorns', { points });
    },
  },
  fire: {
    name: 'Fire', tip: 'It burns until water puts it out, and spreads to wood and ink', group: 'Danger', sits: 'ground', size: { w: [1.5, 0.5, 8] }, ...wide,
    box: ({ w }) => standing(w, 1.4),
    put: (level, { x, y, w }) => push(level, 'fires', { x, y, w }),
  },
  coffee: {
    name: 'Coffee', tip: 'No ink holds here: drawings that touch it dissolve. Players can walk through. Drag a box', group: 'Danger', ...area, size: { w: [3, 1, 40], h: [2, 1, 20] },
    put: (level, { x, y, w, h }) => push(level, 'stains', { x, y, w, h }),
  },
  water: {
    name: 'Water', tip: 'Click in a hollow, and it fills up to there. Deep water dissolves the player. The arrow makes it flow', group: 'Weather', sits: 'pool', only: 6,
    ways: 3, wayName: (way) => ['still', 'flowing to the right', 'flowing to the left'][way],
    box: () => centred(1.2, 0.8),
    put: (level, { x, y, way = 0 }, land) => {
      const gap = gapAt(land, { x, y });
      if (!gap || gap.right - gap.left < 1 || gap.right - gap.left > 200) return;
      const others = level.water ?? [];
      // Two pools in the same place would be one.
      if (others.some((pool) => pool.x < gap.right && pool.x + pool.w > gap.left)) return;
      push(level, 'water', { x: gap.left, y, w: gap.right - gap.left, current: [0, 1.2, -1.2][way] });
    },
  },
  wind: {
    name: 'Wind', tip: 'It pushes sails, balloons and light things. Drag a box, and turn it with the arrow', group: 'Weather', ...area, only: 6, size: { w: [8, 2, 120], h: [5, 2, 32] },
    ways: 4, wayName: (way) => `blowing ${WINDS[way][0]}`,
    put: (level, { x, y, w, h, way = 0 }) => push(level, 'winds', { x, y, w, h, vx: WINDS[way][1] * FORCE, vy: WINDS[way][2] * FORCE, gust: 0.15 }),
  },
  cloud: {
    name: 'Cloud', tip: 'Only pretty', group: 'Weather', sits: 'free', size: { scale: [1.2, 0.6, 2.5] },
    box: ({ scale }) => ({ left: -2.1 * scale, right: 2.1 * scale, bottom: -0.3 * scale, top: 1.6 * scale }),
    stretch: ({ x }) => ({ scale: Math.abs(x) / 2.1 }),
    put: (level, { x, y, scale }) => push(level, 'clouds', { x, y, scale, color: CLOUD }),
  },
};

export const MOST = 60; // of any one thing
const MOST_ALL = 220;

/** A new thing of a kind at a place, with its usual size. */
export function make(k, { x, y }) {
  const sizes = Object.fromEntries(Object.entries(THINGS[k].size ?? {}).map(([key, [usual]]) => [key, usual]));
  return { k, x, y, ...sizes };
}

/** Where a thing is on the page. */
export function boxOf(thing) {
  const { left, right, bottom, top } = THINGS[thing.k].box(thing);
  return { left: thing.x + left, right: thing.x + right, bottom: thing.y + bottom, top: thing.y + top };
}

const clamp = (v, least, most) => Math.min(most, Math.max(least, v));
const inSteps = (v) => Math.round(v / STEP) * STEP;

/** The thing with its corner dragged to a place on the page. */
export function stretched(thing, p) {
  const { size, stretch, sits } = THINGS[thing.k];
  const off = { x: p.x - thing.x, y: p.y - thing.y };
  // An area is held by its lower right corner, so its upper left one stays where it is.
  const top = thing.y + thing.h;
  const wanted = sits === 'area' ? { w: off.x, h: top - p.y } : stretch(off);
  const next = { ...thing };
  for (const [key, value] of Object.entries(wanted)) next[key] = clamp(inSteps(value), size[key][1], size[key][2]);
  if (sits === 'area') next.y = top - next.h;
  if (sits === 'loose') next.y += boxOf(thing).bottom - boxOf(next).bottom; // it stays on what it lies on
  return next;
}

/** The same thing turned another way. */
export const turned = (thing) => ({ ...thing, way: ((thing.way ?? 0) + 1) % THINGS[thing.k].ways });

/** Whether there is room for one more of these on a page. */
export const hasRoom = (things, k) => things.length < MOST_ALL && things.filter((t) => t.k === k).length < (THINGS[k].only ?? MOST);

/**
 * Put a thing near a place: on the ground, on top of what lies there, or on the grid. Gives null if it
 * can't be there, as with a door that has no ground under it.
 * @param land all ground of the level, as an area
 * @param others the other things on the page
 */
export function placed(thing, { x, y }, land, others) {
  const { sits } = THINGS[thing.k];
  const at = { ...thing, x: inSteps(x), y: inSteps(y) };
  if (sits === 'ground') {
    const floor = floorAt(land, at.x, y);
    return floor === null ? null : { ...at, y: floor };
  }
  if (sits === 'pool') return gapAt(land, at) ? at : null;
  if (sits !== 'loose') return at;
  const box = boxOf(at);
  const half = (box.right - box.left) / 2;
  const under = [-0.8, 0, 0.8].map((s) => floorAt(land, at.x + s * half, box.bottom)).filter((top) => top !== null);
  for (const other of others) {
    if (THINGS[other.k].sits !== 'loose') continue;
    const o = boxOf(other);
    if (o.left < box.right - 0.05 && o.right > box.left + 0.05 && o.top < box.bottom + 0.6) under.push(o.top);
  }
  const rest = Math.max(-Infinity, ...under);
  if (Math.abs(box.bottom - rest) < 0.6 || box.bottom < rest) at.y += rest - box.bottom;
  return at;
}

/** Things after the ground under them has changed: what stands on it follows, and nothing is stuck inside. */
export function settled(things, land) {
  return things.map((thing) => {
    const { sits } = THINGS[thing.k];
    if (sits === 'ground') {
      const floor = floorAt(land, thing.x, thing.y);
      return floor === null ? thing : { ...thing, y: floor };
    }
    if (sits !== 'loose') return thing;
    const { bottom } = boxOf(thing);
    const floor = floorAt(land, thing.x, bottom + 0.05, 0);
    return floor !== null && floor > bottom + 0.05 ? { ...thing, y: thing.y + floor - bottom } : thing;
  });
}
