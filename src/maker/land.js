import {
  areaFrom, boundsOf, boxArea, holdsPoint, intersect, piecesOf, ringsOf, seamed, sizeOf, subtract, tidy, unite,
} from '../core/clip.js';

/*
 * The ground that players draw. A page keeps it as `ground: { grass, stone, steel }`, each a list of
 * rings, [x, y, x, y...] in whole centimetres: outlines counter-clockwise and holes clockwise. The
 * three never lie over each other. No three.js or physics in here.
 */

export const KINDS = ['grass', 'stone', 'steel'];
export const STEP = 0.5; // metres between the points that corners snap to
export const MOST_CORNERS = 1200; // of all ground on a page

const STRAY = 0.32; // metres that a hand-drawn edge may stray from a straight one
const LEAST = 0.2; // square metres; smaller pieces are dropped
const LEVEL = 0.14; // slope under which an edge was meant to be flat, or upright the other way round

const MM = 10; // in a centimetre

export const toArea = (rings) => rings.map((ring) => {
  const out = [];
  for (let i = 0; i < ring.length; i += 2) out.push({ X: ring[i] * MM, Y: ring[i + 1] * MM });
  return out;
});

const toRings = (area) =>
  piecesOf(tidy(area))
    .filter((piece) => sizeOf(piece) > LEAST)
    .flat()
    .map((ring) => ring.flatMap(({ X, Y }) => [Math.round(X / MM), Math.round(Y / MM)]))
    .filter((ring) => ring.length >= 6);

export const emptyLand = () => ({ grass: [], stone: [], steel: [] });

export const boxPoints = ({ left, right, bottom, top }) => [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }];

/** Ground with a shape added. It takes the place of other kinds of ground that it covers. */
export function add(ground, kind, area) {
  return Object.fromEntries(KINDS.map((k) => {
    const old = toArea(ground[k]);
    return [k, toRings(k === kind ? unite(old, area) : subtract(old, area))];
  }));
}

/** Ground with a shape cut out of it. */
export const cut = (ground, area) => Object.fromEntries(KINDS.map((k) => [k, toRings(subtract(toArea(ground[k]), area))]));

/** What lies inside a box. */
export const crop = (ground, box) => {
  const area = areaFrom(boxPoints(box));
  return Object.fromEntries(KINDS.map((k) => [k, toRings(intersect(toArea(ground[k]), area))]));
};

export const cornersOf = (ground) => KINDS.reduce((sum, k) => sum + ground[k].reduce((n, ring) => n + ring.length / 2, 0), 0);

export const allLand = (ground) => KINDS.flatMap((k) => toArea(ground[k]));

/**
 * The page has other edges now. Ground that ran up to an edge follows it out, so a floor stays a
 * floor when the page gets longer, and what is past an edge that came in is gone.
 */
export function refit(ground, from, to) {
  let out = ground;
  const sides = [
    ['right', { left: from.right - 0.02, right: from.right, bottom: from.bottom, top: from.top }],
    ['left', { left: from.left, right: from.left + 0.02, bottom: from.bottom, top: from.top }],
    ['bottom', { left: Math.min(from.left, to.left), right: Math.max(from.right, to.right), bottom: from.bottom, top: from.bottom + 0.02 }],
    ['top', { left: Math.min(from.left, to.left), right: Math.max(from.right, to.right), bottom: from.top - 0.02, top: from.top }],
  ];
  for (const [side, strip] of sides) {
    const isOut = side === 'right' || side === 'top' ? to[side] > from[side] : to[side] < from[side];
    if (!isOut) continue;
    for (const kind of KINDS) {
      for (const piece of piecesOf(intersect(toArea(out[kind]), areaFrom(boxPoints(strip))))) {
        const b = boundsOf(piece);
        const reach = side === 'left' || side === 'right'
          ? { left: Math.min(from[side], to[side]), right: Math.max(from[side], to[side]), bottom: b.bottom, top: b.top }
          : { left: b.left, right: b.right, bottom: Math.min(from[side], to[side]), top: Math.max(from[side], to[side]) };
        out = add(out, kind, areaFrom(boxPoints(reach)));
      }
    }
  }
  return crop(out, to);
}

const snap = (v) => Math.round(v / STEP) * STEP;

/**
 * Tidy up a shape that was drawn by hand: its wobbles become straight edges, nearly flat ones become
 * flat, and corners snap to the grid. Gives an area, or null if the shape is too small.
 */
export function straighten(points) {
  const loop = points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.01);
  if (loop.length < 3) return null;
  // Start at the corner farthest from the middle, because every edge starts and ends at a corner.
  const middle = { x: loop.reduce((s, p) => s + p.x, 0) / loop.length, y: loop.reduce((s, p) => s + p.y, 0) / loop.length };
  const far = (from) => loop.reduce((best, p, i) => (dist(p, from) > dist(loop[best], from) ? i : best), 0);
  const first = far(middle);
  const ring = [...loop.slice(first), ...loop.slice(0, first)];
  const half = ring.reduce((best, p, i) => (dist(p, ring[0]) > dist(ring[best], ring[0]) ? i : best), 0);
  const corners = [...simplify(ring.slice(0, half + 1)).slice(0, -1), ...simplify([...ring.slice(half), ring[0]]).slice(0, -1)];
  // An edge that is nearly flat was meant to be.
  const out = corners.map((p) => ({ ...p }));
  out.forEach((a, i) => {
    const b = out[(i + 1) % out.length];
    const [dx, dy] = [Math.abs(b.x - a.x), Math.abs(b.y - a.y)];
    if (dy < dx * LEVEL) a.y = b.y = (a.y + b.y) / 2;
    else if (dx < dy * LEVEL) a.x = b.x = (a.x + b.x) / 2;
  });
  const area = unite(areaFrom(out.map(({ x, y }) => ({ x: snap(x), y: snap(y) }))), []);
  const solid = filled(area);
  return sizeOf(solid) > LEAST ? solid : null;
}

/** A loop that crosses itself still means everything inside of it, whichever way round it was drawn. */
function filled(area) {
  return area.reduce((sum, ring) => unite(sum, [sizeOf([ring]) < 0 ? ring.slice().reverse() : ring]), []);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Leave out points that are close to the line between their neighbours (Douglas-Peucker). */
function simplify(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const length = dist(a, b);
  let most = 0;
  let at = 0;
  points.forEach((p, i) => {
    const off = length < 1e-6 ? dist(p, a) : Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / length;
    if (off > most) [most, at] = [off, i];
  });
  if (most < STRAY) return [a, b];
  return [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))];
}

/** Where an upright line at x is in the ground: [{ bottom, top }], from low to high. */
export function spansAt(area, x) {
  const at = Math.round(x * 1000) + 0.5; // never right on a corner
  const ys = [];
  for (const ring of area) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (a.X > at !== b.X > at) ys.push((a.Y + ((b.Y - a.Y) * (at - a.X)) / (b.X - a.X)) / 1000);
    });
  }
  ys.sort((a, b) => a - b);
  const spans = [];
  for (let i = 0; i + 1 < ys.length; i += 2) {
    const last = spans.at(-1);
    // Different kinds of ground on top of each other are one.
    if (last && ys[i] - last.top < 0.02) last.top = Math.max(last.top, ys[i + 1]);
    else spans.push({ bottom: ys[i], top: ys[i + 1] });
  }
  return spans;
}

/**
 * Height of the ground to stand on at x that is nearest below y, or up to `up` metres over it. From
 * inside the ground, the way out is up. Null if there is none.
 */
export function floorAt(area, x, y, up = 0.6) {
  const spans = spansAt(area, x);
  const around = spans.find(({ bottom, top }) => bottom <= y && top > y);
  return (around ?? spans.findLast(({ top }) => top <= y + up))?.top ?? null;
}

/** How far a level line through a point runs on both sides until it meets ground, or null if the point is in the ground. */
export function gapAt(area, { x, y }) {
  if (holdsPoint(area, { x, y })) return null;
  const at = Math.round(y * 1000) + 0.5;
  let [left, right] = [-Infinity, Infinity];
  for (const ring of area) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (a.Y > at === b.Y > at) return;
      const cross = (a.X + ((b.X - a.X) * (at - a.Y)) / (b.Y - a.Y)) / 1000;
      if (cross <= x) left = Math.max(left, cross);
      else right = Math.min(right, cross);
    });
  }
  return { left, right };
}

/** The ground's outline from left to right, for something wide that lies on it. It ends early at a step or an edge. */
export function profile(area, x, y, half) {
  const middle = floorAt(area, x, y);
  if (middle === null) return null;
  const walk = (side) => {
    const points = [];
    let last = middle;
    const stops = new Set(area.flat().map(({ X }) => X / 1000).filter((cx) => (cx - x) * side > 0.01 && (cx - x) * side < half));
    for (let d = 0.25; d < half; d += 0.25) stops.add(x + side * d);
    stops.add(x + side * half);
    let from = x;
    for (const at of [...stops].sort((a, b) => (a - b) * side)) {
      const next = floorAt(area, at - side * 0.004, last, 1.3 * Math.abs(at - from) + 0.05);
      if (next === null || Math.abs(next - last) > 1.3 * Math.abs(at - from) + 0.05) break;
      points.push({ x: at, y: next });
      [from, last] = [at, next];
    }
    return points;
  };
  const all = [...walk(-1).reverse(), { x, y: middle }, ...walk(1)];
  // Only the corners matter.
  const out = all.filter((p, i) => {
    const [a, b] = [all[i - 1], all[i + 1]];
    return !a || !b || Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > 0.004;
  });
  return out.length > 1 ? out : null;
}

/** An area as the level's solids: one for each piece, with a seam to each hole, and the rings to draw it by. */
export function solidsOf(area, look) {
  return piecesOf(area).map((piece) => {
    const rings = ringsOf(piece);
    return rings.length > 1 ? { ...look, points: seamed(rings), rings } : { ...look, points: rings[0] };
  });
}

export { areaFrom, boxArea, boundsOf, intersect, piecesOf, subtract, unite };
