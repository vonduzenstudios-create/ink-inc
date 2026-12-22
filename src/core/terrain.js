import { distToSegment, resample } from '../ink/geometry.js';
import {
  areaFrom, boundsOf, boxArea, boxesMeet, brushArea, grow, holdsPoint, intersect, piecesOf, ringsOf, sizeOf, subtract, tidy, unite,
} from './clip.js';

const THIN = 0.14; // metres; what is left of the ground has to be thicker than this somewhere
const CRUMB = 0.12; // square metres; anything smaller that comes loose is gone
const CUT_OUT = 0.5; // share of a piece's outline that is a cut, above which it comes loose
const START_ROOM = 0.9; // metres to each side of the start that stay, so nobody starts over a hole
const START_DEPTH = 2; // and how far down
const DOOR_ROOM = 1;
const MARGIN = 100; // metres around the page

/**
 * The shape of a level's walls and floors, and what is left of them as parts are erased. It has
 * no physics or artwork, so the score server can use it too.
 *
 * A piece that was cut out, which means that most of its outline is a cut, comes loose. Other
 * pieces stay on the page. In two dimensions every way through a wall parts it from top to
 * bottom, and the way would close again if the rest of the wall came down.
 *
 * Some parts can't be erased: solids with `permanent: true`, the boxes in the level's `permanent`
 * list ({ x, y, w, h }), everything outside its bounds, and what the start, the exit, seesaws and
 * thorns stand on.
 */
export class Terrain {
  /** One for each of the level's solids: { points, color, permanent, whole, box, pieces }. */
  parts;
  /** The ground that has to be marked as permanent: [{ area, color }]. */
  permanent = [];
  #kept = null; // the area that can't be erased, or null if nothing can be

  constructor(level) {
    this.parts = level.solids.map(({ points, color, permanent = false }) => {
      const whole = areaFrom(points);
      return { points, color, permanent, whole, box: boundsOf(whole), pieces: [whole] };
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
   * [{ part, gone, loose }]: the area that a part lost, and the pieces of it that came loose.
   */
  erase(points, width) {
    return this.#under(brushArea(points, width)).map(({ part, erased }) => {
      const before = part.pieces.flat();
      const pieces = piecesOf(tidy(subtract(before, erased))).filter((piece) => grow(piece, -THIN / 2).length);
      const most = Math.max(...pieces.map(sizeOf));
      const isLoose = (piece) => sizeOf(piece) < most && !intersect(piece, this.#kept).length && cutShare(piece, part.points) > CUT_OUT;
      const loose = pieces.filter(isLoose);
      part.pieces = pieces.filter((piece) => !loose.includes(piece));
      return { part, gone: subtract(before, part.pieces.flat()), loose: loose.filter((piece) => sizeOf(piece) > CRUMB) };
    });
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

/** How much of a piece's outline is a cut, rather than the edge of the solid that it was part of. */
function cutShare([outline], points) {
  const [ring] = ringsOf([outline]);
  const places = resample(ring, 0.05, true);
  const isCut = (p) => points.every((a, i) => distToSegment(p, a, points[(i + 1) % points.length]) > 0.01);
  return places.filter(isCut).length / places.length;
}

/** Boxes of ground that a level can't do without. */
function neededBoxes({ spawn, exit, seesaws = [], thorns = [] }) {
  const under = (x, y, half, depth) => ({ x: x - half, y: y - depth, w: half * 2, h: depth });
  return [
    under(spawn.x, spawn.y, START_ROOM, START_DEPTH),
    ...(exit ? [under(exit.x, exit.y + 0.1, DOOR_ROOM, 1)] : []),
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
