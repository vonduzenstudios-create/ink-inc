import ClipperLib from 'clipper-lib';

/*
 * Cutting shapes out of each other. An area is a list of rings of {x, y} in whole millimetres,
 * outlines counter-clockwise and holes clockwise. Whole numbers keep the cuts exact, and the
 * same in every browser. No three.js or physics in here.
 */

const { Clipper, ClipperOffset, ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib;
const SCALE = 1000;
const TINY = 4; // millimetres; bends and gaps smaller than this are evened out
const ROUND = 6; // millimetres that a round end may stray from a true circle

const into = (points) => points.map(({ x, y }) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) }));

/** An area from one outline in metres. */
export const areaFrom = (points) => [into(points)];

/** The rings of an area in metres. */
export const ringsOf = (area) => area.map((ring) => ring.map(({ X, Y }) => ({ x: X / SCALE, y: Y / SCALE })));

export const boxArea = ({ x, y, w, h }) => areaFrom([{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]);

/** What a round brush covers on its way along some points. */
export function brushArea(points, width) {
  const offset = new ClipperOffset(2, ROUND);
  // One point alone makes a round dab.
  offset.AddPath(into(points), JoinType.jtRound, EndType.etOpenRound);
  const out = [];
  offset.Execute(out, (width / 2) * SCALE);
  return out;
}

function combine(type, a, b) {
  if (!a.length) return type === ClipType.ctUnion ? b : [];
  const clipper = new Clipper();
  clipper.StrictlySimple = true;
  clipper.AddPaths(a, PolyType.ptSubject, true);
  clipper.AddPaths(b, PolyType.ptClip, true);
  const out = [];
  clipper.Execute(type, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  return out;
}

export const subtract = (a, b) => combine(ClipType.ctDifference, a, b);
export const intersect = (a, b) => combine(ClipType.ctIntersection, a, b);
export const unite = (a, b) => combine(ClipType.ctUnion, a, b);

/** Make an area bigger by this many metres on every side, or smaller. Corners stay sharp. */
export function grow(area, metres) {
  const offset = new ClipperOffset(3, ROUND);
  offset.AddPaths(area, JoinType.jtMiter, EndType.etClosedPolygon);
  const out = [];
  offset.Execute(out, metres * SCALE);
  return out;
}

/** The same area somewhere else, moved by a number of metres. */
export function shifted(area, { x, y }) {
  const [dx, dy] = [Math.round(x * SCALE), Math.round(y * SCALE)];
  return area.map((ring) => ring.map(({ X, Y }) => ({ X: X + dx, Y: Y + dy })));
}

const THIN = 0.14; // metres; what is left of a cut area has to be thicker than this somewhere

const HAIR = 0.02; // metres; what hangs by less than twice this has come off

/** What is left of an area once another was cut out of it, in pieces. Slivers are dropped. */
export const piecesLeft = (area, erased) => piecesOf(tidy(subtract(area, erased))).flatMap(apart).filter((piece) => grow(piece, -THIN / 2).length);

/** The parts of a piece that only hold together by a hair, which a brush along the very edge can leave. */
function apart(piece) {
  const cores = piecesOf(grow(piece, -HAIR));
  if (cores.length < 2) return [piece];
  return cores.flatMap((core) => piecesOf(intersect(piece, grow(core, HAIR))));
}

/** Drop points that make no difference to how a cut looks. */
export const tidy = (area) => Clipper.CleanPolygons(area, TINY).filter((ring) => ring.length > 2);

/** Square metres. */
export const sizeOf = (area) => area.reduce((sum, ring) => sum + Clipper.Area(ring), 0) / SCALE ** 2;

/** The rings of what a solid shape covers, if a line of this width runs around its outline: its edge, and then any holes. */
export function coveredBy(points, width) {
  const pieces = piecesOf(unite(areaFrom(points), brushArea([...points, points[0]], width)));
  return ringsOf(pieces.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a)));
}

/** The separate pieces of an area, each an outline followed by its holes, always in the same order. */
export function piecesOf(area) {
  const clipper = new Clipper();
  clipper.StrictlySimple = true;
  clipper.AddPaths(area, PolyType.ptSubject, true);
  const tree = new ClipperLib.PolyTree();
  clipper.Execute(ClipType.ctUnion, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  const pieces = [];
  const visit = (outline) => {
    pieces.push([outline.Contour(), ...outline.Childs().map((hole) => hole.Contour())]);
    for (const hole of outline.Childs()) hole.Childs().forEach(visit);
  };
  tree.Childs().forEach(visit);
  const corner = ([ring]) => ring.reduce((a, b) => (b.X < a.X || (b.X === a.X && b.Y < a.Y) ? b : a));
  return pieces
    .map((piece) => ({ piece, at: corner(piece) }))
    .sort(({ at: a }, { at: b }) => a.X - b.X || a.Y - b.Y)
    .map(({ piece }) => piece);
}

export function boundsOf(area) {
  const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (const { X, Y } of area.flat()) {
    box.left = Math.min(box.left, X / SCALE);
    box.right = Math.max(box.right, X / SCALE);
    box.bottom = Math.min(box.bottom, Y / SCALE);
    box.top = Math.max(box.top, Y / SCALE);
  }
  return box;
}

export const boxesMeet = (a, b, gap = 0) =>
  a.left <= b.right + gap && b.left <= a.right + gap && a.bottom <= b.top + gap && b.bottom <= a.top + gap;

/** True if a point lies in an area, and not in one of its holes. */
export function holdsPoint(area, { x, y }) {
  const at = { X: Math.round(x * SCALE), Y: Math.round(y * SCALE) };
  return area.filter((ring) => Clipper.PointInPolygon(at, ring) !== 0).length % 2 === 1;
}

/**
 * One outline around a piece with holes: a seam without width leads from each hole to the
 * outside. Whatever only asks if a point is in the ground can use it like any other outline.
 */
export function seamed([outline, ...holes]) {
  const rightmost = (ring) => ring.reduce((best, p, i) => (p.x > ring[best].x ? i : best), 0);
  let ring = outline;
  // From right to left, so that the way out never leads through a hole that is still separate.
  const order = holes.map((hole) => ({ hole, k: rightmost(hole) })).sort((a, b) => b.hole[b.k].x - a.hole[a.k].x);
  for (const { hole, k } of order) {
    const from = hole[k];
    let best = null;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (a.y > from.y === b.y > from.y) return;
      const x = a.x + ((from.y - a.y) / (b.y - a.y)) * (b.x - a.x);
      if (x >= from.x && (!best || x < best.x)) best = { x, i };
    });
    if (!best) continue;
    const exit = { x: best.x, y: from.y };
    ring = [...ring.slice(0, best.i + 1), exit, ...hole.slice(k), ...hole.slice(0, k + 1), { ...exit }, ...ring.slice(best.i + 1)];
  }
  return ring;
}
