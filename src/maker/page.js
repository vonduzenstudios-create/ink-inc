import { STONE, GRASS } from '../art/palette.js';
import { Terrain } from '../core/terrain.js';
import { BRUSHES, INKS } from '../ink/inks.js';
import { checkLevel } from '../replay/format.js';
import { capacityOf } from '../scores/rules.js';
import {
  add, areaFrom, boundsOf, boxArea, boxPoints, cornersOf, crop, emptyLand, intersect, KINDS, MOST_CORNERS, piecesOf, solidsOf, subtract, toArea, unite,
} from './land.js';
import { hasRoom, make, THINGS } from './things.js';

/*
 * A page that a player makes, as plain data that can be saved and sent:
 *   id      its name in the browser's storage
 *   name, hint   what the player calls it, and what it tells whoever plays it
 *   size    { left, right, bottom, top } in metres. A wall stands past the left and right edges
 *   ground  see land.js
 *   things  [{ k, x, y, ... }], see things.js
 *   ink     units of each ink, { black: 60 }
 *   brushes the pens for it
 *   tilt, rain, burning   what else the page does, true or false
 *   run     { used, seconds } of the maker's own best run since they last changed it, or null
 * levelOf() turns it into a level like those in src/levels.
 */

export const NAME_LENGTH = 28;
export const HINT_LENGTH = 110;
export const SMALLEST = { width: 16, height: 9 };
export const LARGEST = { width: 120, height: 32 };

const WALL = 1; // metres of wall that show at each side
const DEEP = 8; // metres that ground goes on past the edge of the page
const SKY = 36; // and that walls go on over it, because a drawn seesaw throws far
const COLORS = { grass: GRASS, stone: STONE };

/** What a level can hand out besides black ink: [usual, least, most, step]. */
export const SUPPLIES = {
  black: [80, 10, 300, 10],
  helium: [15, 3, 100, 3],
  glue: [12, 2, 100, 2],
  watercolor: [12, 2, 60, 2],
  whiteout: [10, 2, 100, 2],
};

const box = (left, bottom, right, top) => areaFrom(boxPoints({ left, right, bottom, top }));
const shape = (...points) => areaFrom(points.map(([x, y]) => ({ x, y })));

function start(name, size, parts, things, extra = {}) {
  let ground = emptyLand();
  for (const [kind, area] of parts) ground = add(ground, kind, area);
  return {
    id: null, name, hint: '', size, ground,
    things: things.map(([k, x, y, more]) => ({ ...make(k, { x, y }), ...more })),
    ink: { black: SUPPLIES.black[0] }, brushes: ['pen'], tilt: false, rain: false, burning: false, run: null, ...extra,
  };
}

/** Pages to start from. */
export const STARTERS = [
  start('Blank page', { left: 0, right: 30, bottom: -4, top: 12 }, [['grass', box(0, -4, 30, 0)]], [['start', 2, 0], ['door', 27, 0], ['cloud', 8, 8], ['cloud', 21, 9]]),
  start('Big gap', { left: 0, right: 34, bottom: -6, top: 12 }, [['grass', box(0, -6, 11, 0)], ['grass', box(21, -6, 34, 0)]], [['start', 2, 0], ['door', 31, 0], ['cloud', 16, 8]]),
  start('High wall', { left: 0, right: 30, bottom: -3, top: 16 }, [['grass', box(0, -3, 17, 0)], ['stone', box(17, -3, 30, 7)]], [['start', 2, 0], ['door', 27, 7], ['cloud', 8, 9]]),
  start('Pond', { left: 0, right: 40, bottom: -7, top: 11 }, [['grass', shape([0, -7], [40, -7], [40, 0], [31, 0], [27, -4], [14, -4], [10, 0], [0, 0])]], [['start', 2, 0], ['door', 37, 0], ['water', 20, -1], ['cloud', 12, 8], ['cloud', 29, 7]]),
  start('Hill ride', { left: 0, right: 44, bottom: -9, top: 11 }, [['grass', shape([0, -9], [44, -9], [44, -5], [28, -5], [10, 0], [0, 0])]], [['start', 2, 0], ['door', 41, -5], ['thorns', 24, -3, { w: 14 }], ['cloud', 18, 7]]),
];

export const copyOf = (page) => structuredClone(page);

/** All ground of the level that a page makes, by kind, with what goes on past its edges and the walls at its sides. */
export function landOf({ ground, size }) {
  const { left, right, bottom, top } = size;
  const land = Object.fromEntries(KINDS.map((kind) => {
    let area = toArea(ground[kind]);
    for (const [strip, reach] of [
      [boxArea({ x: left, y: bottom, w: right - left, h: 0.02 }), (b) => box(b.left, bottom - DEEP, b.right, bottom)],
      [boxArea({ x: left, y: top - 0.02, w: right - left, h: 0.02 }), (b) => box(b.left, top, b.right, top + SKY)],
    ]) {
      for (const piece of piecesOf(intersect(area, strip))) area = unite(area, reach(boundsOf(piece)));
    }
    return [kind, area];
  }));
  for (const [from, to] of [[left - DEEP, left], [right, right + DEEP]]) land.grass = unite(land.grass, box(from, bottom - DEEP, to, top + SKY));
  return land;
}

export const wholeLand = (page) => Object.values(landOf(page)).flat();

/** The level that a page makes, as plain data like in src/levels. */
export function levelOf(page) {
  const { size, name, hint, ink, brushes, tilt, rain, burning, run } = page;
  const byKind = landOf(page);
  const land = Object.values(byKind).flat();
  const level = {
    id: 'own-page', name: name || 'My page', hint: hint || 'Get to the door.',
    ink: { ...ink }, brushes: [...brushes],
    bounds: { left: size.left - WALL, right: size.right + WALL, bottom: size.bottom, top: size.top },
    solids: KINDS.flatMap((kind) => solidsOf(byKind[kind], { color: COLORS[kind] })),
  };
  const { left, right, bottom, top } = level.bounds;
  if (tilt) level.tilt = true;
  if (rain) level.rain = 0.7;
  if (burning) level.paper = { x: left, y: bottom, w: right - left, h: top - bottom, speed: 0.5, wait: 4, chases: 2 };
  // Apples come last in the list of what can move, and pools have to be asked about in order.
  for (const thing of page.things) THINGS[thing.k].put(level, thing, land);
  // Whatever nothing holds up is stuck to the page with glue, so that it can float.
  const adrift = new Set(new Terrain({ ...level, ink: { whiteout: 1 } }).adrift.map(({ points }) => points));
  for (const solid of level.solids) if (adrift.has(solid.points)) solid.superglue = true;
  Object.assign(level, gradesOf(level, run));
  return level;
}

/** How far a good run may go. The maker's own run sets the grades, so a page is as hard as they can play it. */
function gradesOf(level, run) {
  const supply = capacityOf(level);
  if (!run) return { par: Math.max(1, Math.round(supply / 3)), time: 90 };
  // As in the game's own levels: such a run leaves three quarters of the ink and two thirds of the time.
  return { par: Math.min(supply, Math.max(4, Math.round((run.used / 1000) * 4))), time: Math.max(20, Math.round(run.seconds * 3)) };
}

/** Whether one run is better than another, or there was none. */
export const isBetter = (run, old) => !old || run.used / 1000 + run.seconds / 3 < old.used / 1000 + old.seconds / 3;

/** What somebody should know before they play or share a page: a list of sentences. */
export function worriesOf(page) {
  const land = wholeLand(page);
  const count = (k) => page.things.filter((t) => t.k === k).length;
  const worries = [];
  const level = levelOf(page);
  for (const [k, what] of [['start', 'The start'], ['door', 'The exit']]) {
    const thing = page.things.find((t) => t.k === k);
    if (!hasFloor(land, thing)) worries.push(`${what} has no ground under it.`);
  }
  if (count('water') > (level.water?.length ?? 0)) worries.push('Some water has no hollow of its own to fill.');
  if (count('apple') && !count('basket')) worries.push('There are apples, but no basket for them.');
  return worries;
}

const hasFloor = (land, { x, y }) => intersect(land, box(x - 0.1, y - 0.1, x + 0.1, y)).length > 0;

const isObject = (o) => typeof o === 'object' && o !== null && !Array.isArray(o);
const number = (v, least, most) => {
  if (!Number.isFinite(v)) throw new Error('This is not a page.');
  return Math.min(most, Math.max(least, Math.round(v * 1000) / 1000));
};
const words = (v, length) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, length) : '');

/**
 * A page from anywhere, such as a link from a stranger, with everything in it checked. Whatever this
 * version of the game doesn't know is left out. Throws if it can't be a page.
 */
export function readPage(raw) {
  if (!isObject(raw) || !isObject(raw.size) || !isObject(raw.ground) || !Array.isArray(raw.things)) throw new Error('This is not a page.');
  const size = Object.fromEntries(['left', 'right', 'bottom', 'top'].map((key) => [key, Math.round(number(raw.size[key], -500, 500))]));
  const [width, height] = [size.right - size.left, size.top - size.bottom];
  if (width < SMALLEST.width || width > LARGEST.width || height < SMALLEST.height || height > LARGEST.height) throw new Error('This page has no good size.');

  let ground = emptyLand();
  let corners = 0;
  for (const kind of KINDS) {
    // Ground could be steel once. That is stone now, so old pages keep their shape.
    const rings = [kind, ...(kind === 'stone' ? ['steel'] : [])].flatMap((k) => (Array.isArray(raw.ground[k]) ? raw.ground[k] : []));
    for (const ring of rings) {
      if (!Array.isArray(ring) || ring.length % 2 || ring.length < 6) throw new Error('This page has broken ground.');
      corners += ring.length / 2;
      if (corners > MOST_CORNERS * 2) throw new Error('This page has too much ground.');
      ring.forEach((v) => number(v / 100, -1000, 1000));
    }
    // Cutting it up again also mends whatever is wrong with it.
    const area = subtract(unite(toArea(rings.map((ring) => ring.map(Math.round))), []), []);
    if (area.length) ground = add(ground, kind, area);
  }
  ground = crop(ground, size);
  if (cornersOf(ground) > MOST_CORNERS) throw new Error('This page has too much ground.');

  const things = [];
  for (const thing of raw.things.slice(0, 400)) {
    if (!isObject(thing) || !Object.hasOwn(THINGS, thing.k) || !hasRoom(things, thing.k)) continue;
    const { size: sizes = {}, ways } = THINGS[thing.k];
    const clean = { k: thing.k, x: number(thing.x, size.left, size.right), y: number(thing.y, size.bottom - 1, size.top + 1) };
    for (const [key, [usual, least, most]] of Object.entries(sizes)) clean[key] = number(thing[key] ?? usual, least, most);
    if (ways && Number.isInteger(thing.way) && thing.way > 0 && thing.way < ways) clean.way = thing.way;
    things.push(clean);
  }
  for (const k of ['start', 'door']) if (!things.some((t) => t.k === k)) throw new Error('This page has no start or no exit.');

  const given = isObject(raw.ink) ? raw.ink : {};
  const ink = {};
  for (const [id, [usual, least, most]] of Object.entries(SUPPLIES)) {
    if (id === 'black' || Object.hasOwn(given, id)) ink[id] = number(given[id] ?? usual, least, most);
  }
  const run = isObject(raw.run) ? { used: Math.round(number(raw.run.used, 0, 1e6)), seconds: number(raw.run.seconds, 0, 1e5) } : null;
  const page = {
    id: typeof raw.id === 'string' ? raw.id.slice(0, 40) : null,
    name: words(raw.name, NAME_LENGTH), hint: words(raw.hint, HINT_LENGTH), size, ground, things, ink,
    brushes: Object.keys(BRUSHES).filter((id) => id === 'pen' || (Array.isArray(raw.brushes) && raw.brushes.includes(id))),
    tilt: raw.tilt === true, rain: raw.rain === true, burning: raw.burning === true, run,
  };
  checkPage(page);
  return page;
}

/** Throws if a page makes a level that is too much for the game, or for a replay of it. */
export function checkPage(page) {
  if (cornersOf(page.ground) > MOST_CORNERS) throw new Error('This page has too much ground.');
  const { name, hint, ...level } = levelOf(page);
  checkLevel(level);
}

/** The tools that a page can hand out, in the order to show them. */
export const TOOLS = [
  ...Object.keys(BRUSHES).filter((id) => id !== 'pen').map((id) => ({ id, isBrush: true })),
  ...Object.keys(SUPPLIES).filter((id) => id !== 'black').map((id) => ({ id, isBrush: false, name: INKS[id].name })),
];
