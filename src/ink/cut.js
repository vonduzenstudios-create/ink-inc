import { areaFrom, boundsOf, brushArea, coveredBy, intersect, piecesOf, ringsOf, seamed, sizeOf, subtract, tidy, unite } from '../core/clip.js';
import { areaMass, combineMass, dist, distToSegment, lineMass, pathLength, resample } from './geometry.js';
import { groupUp, MIN_SCRAP, nearestOn, weldsBetween } from './parts.js';

/*
 * Cutting drawings with correction fluid. It has no physics or artwork, so that the score server can
 * use it too.
 *
 * Lines and hollow shapes are cut where the brush covers the middle of the line. What is left of
 * them are open lines, so a hollow shape that was cut can't hold anything any more. The inside of a
 * shape that is filled with ink is solid, so pieces of any shape can be cut out of that. Those are
 * closed parts with `rims`: the bits of the old outline that are still there.
 *
 * A shape here is { points, closed, width, solid }, placed in the world. A brush comes from brushOf().
 */

const STEP = 0.02; // metres between the places on a line where the brush is looked for
const LEAST_GAP = 0.1; // metres; a brush that covers less of a line than this only grazes it
const LEAST_BITE = 0.005; // square metres; the same for solid shapes
const LINE_DETAIL = 0.12; // metres between the points of what is left of an outline
const EDGE_DETAIL = 0.06;
const SAME = 0.1; // metres that a weld can move without counting as another place
const WELD_GAP = 0.3; // metres between two points that a weld holds together
const FAR = 1000;

/** What a round brush covers on its way along one path or more. */
export function brushOf(paths, width) {
  const all = paths.flat();
  const [xs, ys] = [all.map(({ x }) => x), all.map(({ y }) => y)];
  const box = { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
  return { paths, width, box };
}

/** How far a point is from the middle of the brush's way, or FAR if it is nowhere near. */
export function gapToBrush({ paths, width, box }, p) {
  const reach = width / 2 + 0.5;
  if (p.x < box.left - reach || p.x > box.right + reach || p.y < box.bottom - reach || p.y > box.top + reach) return FAR;
  let least = FAR;
  for (const path of paths) {
    if (path.length === 1) least = Math.min(least, dist(p, path[0]));
    for (let i = 1; i < path.length; i++) least = Math.min(least, distToSegment(p, path[i - 1], path[i]));
  }
  return least;
}

const areaOf = ({ paths, width }, wider = 0) => paths.reduce((area, path) => unite(area, brushArea(path, width + wider)), []);

/** Everything that a solid shape covers, with its outline, as an area. */
const regionOf = (points, width) => unite(areaFrom(points), brushArea([...points, points[0]], width));

function isNear({ points, width }, { box, width: brush }) {
  const reach = (width + brush) / 2;
  let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  return left <= box.right + reach && right >= box.left - reach && bottom <= box.top + reach && top >= box.bottom - reach;
}

/** Square metres of ink that a brush would erase of a shape. */
export function erasedFrom(shape, brush) {
  if (!isNear(shape, brush)) return 0;
  if (shape.solid) {
    const bite = sizeOf(intersect(regionOf(shape.points, shape.width), areaOf(brush)));
    return bite < LEAST_BITE ? 0 : bite;
  }
  const track = trackOf(shape, brush);
  return gapsIn(track, brush.width / 2).reduce((sum, [from, to]) => sum + to - from, 0) * shape.width;
}

/**
 * What is left of a line or a hollow shape, as { points, from, to } for each piece, or null if the
 * brush misses it. from and to are metres along the line.
 */
export function cutLine(shape, brush) {
  if (!isNear(shape, brush)) return null;
  const track = trackOf(shape, brush);
  const hit = gapsIn(track, brush.width / 2);
  if (!hit.length) return null;
  // The ends of the pen's lines are round. Move them back, so that no ink is left where the brush was.
  const { at, gap } = track;
  const isUnder = (i) => gap[i] < (brush.width + shape.width) / 2;
  const gone = hit.map(([from, to]) => {
    let i = at.findIndex((s) => s >= from);
    let j = at.findLastIndex((s) => s <= to);
    while (i > 0 && from - at[i] < shape.width / 2 && isUnder(i)) i--;
    while (j < at.length - 1 && at[j] - to < shape.width / 2 && isUnder(j)) j++;
    return [i, j];
  });
  const kept = [];
  let start = 0;
  for (const [i, j] of [...gone, [at.length - 1, Infinity]]) {
    if (i > start) kept.push({ points: track.points.slice(start, i + 1), corners: track.corners.slice(start, i + 1), from: at[start], to: at[i] });
    start = Math.max(start, j);
  }
  if (shape.closed && kept.length > 1 && !kept[0].from && kept.at(-1).to === at.at(-1)) {
    // The outline was only opened up at a point that the brush didn't touch.
    const last = kept.pop();
    kept[0] = { points: [...last.points, ...kept[0].points.slice(1)], from: last.from, to: kept[0].to };
  }
  return kept
    .filter(({ points }) => pathLength(points) >= MIN_SCRAP)
    .map(({ points, corners, from, to }) => ({ from, to, points: shape.closed ? resample(points, LINE_DETAIL) : cornersOf(points, corners) }));
}

/** The points that a line had before, apart from any right beside its new ends. */
function cornersOf(points, corners) {
  const [a, b] = [points[0], points.at(-1)];
  return [a, ...points.slice(1, -1).filter((p, i) => corners[i + 1] && dist(p, a) > LINE_DETAIL / 2 && dist(p, b) > LINE_DETAIL / 2), b];
}

/** A line as many small steps: its points, which of them it had before, how far along each is, and how far the brush is from it. */
function trackOf({ points, closed }, brush) {
  let path = points;
  if (closed) {
    const gaps = points.map((p) => gapToBrush(brush, p));
    const far = gaps.indexOf(Math.max(...gaps));
    path = [...points.slice(far), ...points.slice(0, far + 1)];
  }
  const track = { points: [path[0]], corners: [true], at: [0], gap: [gapToBrush(brush, path[0])] };
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const length = dist(a, b);
    const steps = Math.max(1, Math.ceil(length / STEP));
    const start = track.at.at(-1);
    for (let k = 1; k <= steps; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps };
      track.points.push(p);
      track.corners.push(k === steps);
      track.at.push(start + (length * k) / steps);
      track.gap.push(gapToBrush(brush, p));
    }
  }
  return track;
}

/** The stretches of a line that are nearer to the brush than this, as [from, to] in metres along it. */
function gapsIn({ at, gap }, reach) {
  const out = [];
  let from = gap[0] < reach ? 0 : null;
  for (let i = 1; i < at.length; i++) {
    if (gap[i] < reach === gap[i - 1] < reach) continue;
    const edge = at[i - 1] + ((at[i] - at[i - 1]) * (gap[i - 1] - reach)) / (gap[i - 1] - gap[i]);
    if (from === null) from = edge;
    else {
      out.push([from, edge]);
      from = null;
    }
  }
  if (from !== null) out.push([from, at.at(-1)]);
  // A line that is shorter than that can still be erased as a whole.
  return out.filter(([a, b]) => b - a >= Math.min(LEAST_GAP, at.at(-1) - 0.001));
}

/**
 * What is left of a solid shape, as { points, rims } for each piece, or null if the brush misses it.
 * Its points are around where the middle of its outline would be, as for any other closed part, so
 * they stay half a line's width away from what was erased.
 */
export function cutSolid(shape, brush, rims = [[...shape.points, shape.points[0]]]) {
  if (!erasedFrom(shape, brush)) return null;
  const { points, width } = shape;
  const left = piecesOf(tidy(subtract(areaFrom(points), areaOf(brush, width)))).filter((piece) => {
    const { left: l, right, bottom, top } = boundsOf(piece);
    return Math.hypot(right - l, top - bottom) >= MIN_SCRAP;
  });
  const pieces = left.map((piece) => ({ points: finely(seamed(ringsOf(piece))), rims: [] }));
  if (!pieces.length) return [];
  for (const rim of rims.flatMap((line) => keptOf(line, brush, (brush.width + width) / 2))) {
    const middle = rim[rim.length >> 1];
    const gap = (piece) => nearestOn({ points: piece.points, closed: true }, middle).d;
    const piece = pieces.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    if (gap(piece) < width / 2) piece.rims.push(rim);
  }
  return pieces;
}

/** The bits of an outline that are further from the brush than this. */
function keptOf(points, brush, reach) {
  const { points: path, gap } = trackOf({ points, closed: false }, brush);
  const kept = [[]];
  path.forEach((p, i) => {
    if (gap[i] >= reach) kept.at(-1).push(p);
    else if (kept.at(-1).length) kept.push([]);
  });
  const lines = kept.filter((line) => line.length > 2);
  // Join it again where the outline starts and ends.
  if (lines.length > 1 && dist(lines[0][0], lines.at(-1).at(-1)) < 1e-6) lines[0] = [...lines.pop(), ...lines[0].slice(1)];
  return lines.map((line) => resample(line, EDGE_DETAIL));
}

/** Add points to the long edges of an outline, so that something can be fixed to any place on it. */
function finely(points) {
  return points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const count = Math.max(1, Math.ceil(dist(a, b) / EDGE_DETAIL));
    return Array.from({ length: count }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / count, y: a.y + ((b.y - a.y) * k) / count }));
  });
}

/** What is inside a piece of a filled shape. It is as dense as before. Nothing more fits in, because the shape is open. */
export class CutFill {
  areaLeft = 0;
  lift = null;

  constructor({ points, rims }, { ink, share }, width) {
    const region = regionOf(points, width);
    const length = rims.reduce((sum, rim) => sum + pathLength(rim), 0);
    this.ink = ink;
    this.share = share;
    this.rim = length ? combineMass(rims.map((rim) => lineMass(rim, width))) : null;
    this.space = areaMass(seamed(coveredBy(points, width)));
    this.poured = Math.max(0, sizeOf(region) - length * width) * share;
  }

  takes() {
    return false;
  }

  move(to) {
    if (this.rim) this.rim.centre = to(this.rim.centre);
    this.space.centre = to(this.space.centre);
  }

  get inside() {
    const { area, centre, inertia } = this.space;
    return { area: this.poured, centre, inertia: (inertia * this.poured) / area };
  }
}

/** True for a part that is solid ink all through, and not only an outline. */
export const isSolid = ({ closed, fill }) => closed && Boolean(fill?.ink) && !fill.ink.lift;

const shapeOf = (part) => ({ points: part.points, closed: part.closed, width: part.ink.width, solid: isSolid(part) });

/** Square metres of ink that a brush would erase of some parts that are placed in the world. */
export const erasedFromParts = (parts, brush) => parts.reduce((sum, part) => sum + erasedFrom(shapeOf(part), brush), 0);

/**
 * Cut the parts of a drawing, which are placed in the world. Returns the drawings that are left, as
 * { parts, welds } with no art for the parts that are new. With `only`, the brush touches just that part.
 */
export function cutDrawing(parts, welds, brush, only = null) {
  const scraps = new Map(parts.map((part) => [part, only && part !== only ? [part] : scrapsOf(part, brush)]));
  const left = welds.flatMap((weld) => scraps.get(weld.a).flatMap((a) => scraps.get(weld.b).flatMap((b) => weldLeft(weld, a, b))));
  return groupUp([...scraps.values()].flat(), left);
}

function scrapsOf(part, brush) {
  const shape = shapeOf(part);
  const { ink } = part;
  if (!shape.solid) {
    const lines = cutLine(shape, brush);
    return lines ? lines.map(({ points }) => ({ points, closed: false, ink, art: null, fill: null, cage: false })) : [part];
  }
  const scribble = part.scribble ?? scribbleOf(part.points, ink.width);
  const pieces = cutSolid(shape, brush, part.rims);
  return pieces?.map((piece) => ({ ...piece, closed: true, ink, art: null, fill: new CutFill(piece, part.fill, ink.width), cage: false, scribble })) ?? [part];
}

/** Where the strokes that fill a shape go, so that they stay put when it is cut: its middle, its first point, and how far it reaches. */
export function scribbleOf(points, width) {
  const { centre } = lineMass(points, width, true);
  return { places: [centre, points[0]], reach: Math.max(...points.map((p) => dist(p, centre))) };
}

/** What still holds two scraps together where their parts were welded. */
function weldLeft(weld, a, b) {
  if (a === weld.a && b === weld.b) return [weld];
  const found = weldsBetween(a, b);
  if (found.length) return found;
  // Welds can also bridge a small gap.
  const pairs = weld.pairs.flatMap(([i, j]) => {
    const [p, q] = [weld.a.points[i], weld.b.points[j]];
    const [to, from] = [nearestOn(a, p), nearestOn(b, q)];
    return dist(p, q) < WELD_GAP && to.d < SAME && from.d < SAME ? [[to.i, from.i]] : [];
  });
  return pairs.length ? [{ a, b, over: weld.over, pairs }] : [];
}
