import {
  areaFrom, boundsOf, boxArea, boxesMeet, brushArea, grow, holdsPoint, intersect, piecesLeft, sizeOf, subtract, unite,
} from './clip.js';
import { basketsOf } from './goal.js';

export const CRUMB = 0.12; // square metres; anything smaller that comes loose is gone
const TOUCH = 0.03; // metres between two solids that still hold on to each other
const START_ROOM = 0.9; // metres to each side of the start that stay, so nobody starts over a hole
const START_DEPTH = 2; // and how far down
const DOOR_ROOM = 1;
const MARGIN = 100; // metres around the page

/**
 * The shape of a level's walls and floors, and what is left of them as parts are erased. It has
 * no physics or artwork, so the score server can use it too.
 *
 * A piece comes loose once nothing holds it: it isn't connected to ground that can't be erased,
 * such as the edge of the page, not even through other solids that it touches. A solid with
 * `superglue: true` is stuck to the page itself: it can be erased, but no piece of it ever falls.
 * Every solid that a level lets float in the air needs that.
 *
 * A solid with holes has `points` with a seam to each hole (see `seamed` in clip.js), and the outline and
 * the holes on their own in `rings`, so that the seam isn't drawn.
 *
 * Some parts can't be erased: solids with `permanent: true`, the boxes in the level's `permanent`
 * list ({ x, y, w, h }), everything outside its bounds, and what the start, the exit, seesaws and
 * thorns stand on.
 */
export class Terrain {
  /** One for each of the level's solids: { points, color, ice, permanent, superglue, whole, box, pieces }. */
  parts;
  /** The ground that has to be marked as permanent: [{ area, color }]. */
  permanent = [];
  #kept = null; // the area that can't be erased, or null if nothing can be

  constructor(level) {
    this.parts = level.solids.map(({ points, rings = null, color, permanent = false, superglue = false, ice = false }) => {
      const whole = areaFrom(points);
      return { points, rings, color, ice, permanent, superglue, whole, box: boundsOf(whole), pieces: [whole] };
    });
    if (!level.ink.whiteout) return;
    const marked = [...(level.permanent ?? []), ...neededBoxes(level)].reduce((area, box) => unite(area, boxArea(box)), []);
    this.#kept = unite(outsideOf(level.bounds), marked);
    this.permanent = this.parts.flatMap(({ permanent, whole, color }) => {
      const area = permanent ? whole : intersect(whole, marked);
      return area.length ? [{ area, color }] : [];
    });
  }

  /** How many square metres a brush of this width would erase on its way along these points. */
  sizeUnder(points, width) {
    return this.#under(brushArea(points, width)).reduce((sum, { erased }) => sum + sizeOf(erased), 0);
  }

  /** The parts under an area, with what would be erased of each. */
  #under(area) {
    if (!this.#kept) return [];
    const box = boundsOf(area);
    return this.parts.flatMap((part) => {
      if (part.permanent || !boxesMeet(part.box, box)) return [];
      const erased = subtract(intersect(part.pieces.flat(), area), this.#kept);
      return erased.length ? [{ part, erased }] : [];
    });
  }

  /**
   * Erase what a brush of this width covers on its way along these points. Tells what changed, as
   * [{ part, gone, loose }]: the area that a part lost, and the pieces of it that came loose. That
   * can be a part that the brush never touched, if what it stood on is gone.
   */
  erase(points, width) {
    const under = this.#under(brushArea(points, width));
    if (!under.length) return [];
    const before = new Map(this.parts.map((part) => [part, part.pieces]));
    for (const { part, erased } of under) {
      part.pieces = piecesLeft(part.pieces.flat(), erased);
    }
    const held = this.#held();
    return this.parts.flatMap((part) => {
      const loose = part.pieces.filter((piece) => !held.has(piece));
      if (loose.length) part.pieces = part.pieces.filter((piece) => held.has(piece));
      if (part.pieces === before.get(part)) return [];
      const gone = subtract(before.get(part).flat(), part.pieces.flat());
      return [{ part, gone, loose: loose.filter((piece) => sizeOf(piece) > CRUMB) }];
    });
  }

  /** The solids that nothing holds up. A level shouldn't have any: they would fall at the first cut anywhere. */
  get adrift() {
    const held = this.#held();
    return this.parts.filter(({ pieces }) => pieces.some((piece) => !held.has(piece)));
  }

  /** The pieces that are held in place, by themselves or by others that they touch. */
  #held() {
    const all = this.parts.flatMap((part) => part.pieces.map((piece) => ({ part, piece, box: boundsOf(piece) })));
    const holds = ({ part, piece }) => part.permanent || part.superglue || intersect(piece, this.#kept).length > 0;
    const found = all.filter(holds);
    const held = new Set(found.map(({ piece }) => piece));
    // The list grows while it is gone through.
    for (const { part, piece, box } of found) {
      const reach = grow(piece, TOUCH);
      for (const other of all) {
        if (other.part === part || held.has(other.piece) || !boxesMeet(box, other.box, TOUCH)) continue;
        if (!intersect(other.piece, reach).length) continue;
        held.add(other.piece);
        found.push(other);
      }
    }
    return held;
  }

  /** True if there is ground at a point. */
  holds(point) {
    return this.parts.some(({ pieces }) => pieces.some((piece) => holdsPoint(piece, point)));
  }

  /** Put back everything that was erased. Gives the parts that this changed. */
  reset() {
    const changed = this.parts.filter((part) => part.pieces[0] !== part.whole);
    for (const part of changed) part.pieces = [part.whole];
    return changed;
  }
}

/** Boxes of ground that a level can't do without. */
function neededBoxes({ spawn, exit, bookmarks = [], gates = [], scales = [], seesaws = [], thorns = [], ...level }) {
  const under = (x, y, half, depth) => ({ x: x - half, y: y - depth, w: half * 2, h: depth });
  return [
    under(spawn.x, spawn.y, START_ROOM, START_DEPTH),
    ...(exit ? [under(exit.x, exit.y + 0.1, DOOR_ROOM, 1)] : []),
    ...bookmarks.map(({ x, y }) => under(x, y + 0.1, DOOR_ROOM, 1)),
    // A gate also needs what it closes against, or there would be a way around it.
    ...gates.map(({ x, y, w = 0.6, h }) => ({ x: x - w / 2 - 0.3, y: y - h - 0.4, w: w + 0.6, h: 2 * h + 1.4 })),
    ...scales.map(({ x, y, w = 2.6 }) => under(x, y + 0.1, w / 2 + 0.4, 1)),
    ...basketsOf(level).map(({ x, y, w }) => under(x, y + 0.1, w / 2 + 0.4, 1)),
    ...seesaws.map(({ x, y, height }) => under(x, y + 0.1, height * 0.55 + 0.2, 1)),
    ...thorns.map(({ points }) => {
      const ys = points.map(({ y }) => y);
      const [x, bottom] = [points[0].x, Math.min(...ys) - 1];
      return { x, y: bottom, w: points.at(-1).x - x, h: Math.max(...ys) + 0.1 - bottom };
    }),
  ];
}

function outsideOf({ left, right, bottom, top }) {
  const all = boxArea({ x: left - MARGIN, y: bottom - MARGIN, w: right - left + MARGIN * 2, h: top - bottom + MARGIN * 2 });
  return subtract(all, boxArea({ x: left, y: bottom, w: right - left, h: top - bottom }));
}
