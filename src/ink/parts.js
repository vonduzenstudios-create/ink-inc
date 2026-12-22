import { combineMass, containsPoint, dist, lineMass, pathLength, signedArea } from './geometry.js';

/*
 * A drawing is made of parts, one for each stroke of the pen that joined it:
 * { points, closed, ink, art, fill, cage }, and `rims` and `scribble` if it was cut out of a filled
 * shape (see cut.js). An open part is a chain of straight pieces, one between each pair of points.
 * A closed part is a single piece. It is a cage if something is inside it, such as the player:
 * then only its outline is solid, and only gas can fill it.
 *
 * Welds hold parts together: { a, b, pairs, over }. Each pair [i, j] fixes point i of a to
 * point j of b. `over` means that a was drawn along b, rather than across or away from it.
 */

export const OVER_LENGTH = 0.5; // metres two lines run along each other before one counts as drawn over
const OVER_GAP = 0.5; // a shaky line may stray this far along without starting a new contact
export const MIN_SCRAP = 0.2; // metres of line; shorter bits are lost when a line snaps

export const pieceCount = (part) => (part.closed ? 1 : part.points.length - 1);
export const pieceAt = (part, point) => (part.closed ? 0 : Math.min(point, part.points.length - 2));

/** Weight in kg, balance point and moment of inertia of one part. */
export function partMass({ points, closed, ink, fill }) {
  const rim = fill ? fill.rim : lineMass(points, ink.width, closed); // a piece cut out of the middle has none
  const inside = fill?.inside;
  return combineMass([...(rim ? [weigh(rim, ink)] : []), ...(inside ? [weigh(inside, fill.ink)] : [])]);
}

/** Weight in kg of a whole drawing, with the water in it. */
export const weightOf = ({ parts, cargo }) => parts.reduce((sum, part) => sum + partMass(part).area, cargo?.area ?? 0);

const weigh = ({ area, centre, inertia }, { density }) => ({ area: area * density, centre, inertia: inertia * density });

/** The place on a part's line that is nearest to p: its distance d, position, and point index. */
export function nearestOn({ points, closed }, p) {
  let best = { d: Infinity };
  const n = points.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const at = { x: a.x + dx * t, y: a.y + dy * t };
    const d = dist(p, at);
    if (d < best.d) best = { d, at, i: t > 0.5 ? (i + 1) % n : i };
  }
  return best;
}

/** How far a line of this ink is from overlapping a part here. Below 0 they overlap. */
function gapTo(part, p, ink) {
  const { d, i } = nearestOn(part, p);
  const solid = part.closed && !part.cage && containsPoint(part.points, p);
  return { gap: solid ? -ink.width : d - (ink.width + part.ink.width) / 2, i };
}

export function touches(points, ink, part) {
  // Most lines are nowhere near each other, which is quick to see.
  const a = boxOf(points);
  const b = boxOf(part.points);
  const reach = (ink.width + part.ink.width) / 2;
  if (a.left > b.right + reach || b.left > a.right + reach || a.bottom > b.top + reach || b.bottom > a.top + reach) return false;
  return points.some((p) => gapTo(part, p, ink).gap < 0);
}

function boxOf(points) {
  const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (const { x, y } of points) {
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.bottom = Math.min(box.bottom, y);
    box.top = Math.max(box.top, y);
  }
  return box;
}

/** Whether a line lies inside a loop without touching it. */
export function isInside(line, { shape, ink }) {
  if (!shape.closed || !line.points.every((p) => containsPoint(shape.points, p))) return false;
  return !touches(line.points, line.ink, { ...shape, ink, cage: true });
}

/** Whether a line runs along a part the whole way, instead of across it or beside it. */
export const runsAlong = (points, ink, part) => !part.closed && points.every((p) => gapTo(part, p, ink).gap < 0);

/** Closed shapes from small to large, then open lines. */
export function byShape({ shape: a }, { shape: b }) {
  if (!a.closed || !b.closed) return b.closed - a.closed;
  return signedArea(a.points) - signedArea(b.points);
}

/** Fix a new part to an older one wherever they overlap. Returns a weld for each contact. */
export function weldsBetween(a, b) {
  const contacts = [];
  a.points.forEach((p, i) => {
    const { gap, i: j } = gapTo(b, p, a.ink);
    if (gap < 0) contacts.push({ i, j, gap });
  });
  const runs = [];
  for (const contact of contacts) {
    const run = runs.at(-1);
    if (run && pathLength(a.points.slice(run.at(-1).i, contact.i + 1)) <= OVER_GAP) run.push(contact);
    else runs.push([contact]);
  }
  return runs.map((run) => {
    const over = !a.closed && pathLength(a.points.slice(run[0].i, run.at(-1).i + 1)) > OVER_LENGTH;
    const deepest = run.reduce((x, y) => (y.gap < x.gap ? y : x));
    const kept = over || a.closed ? run : [deepest];
    return { a, b, over, pairs: kept.map(({ i, j }) => [i, j]) };
  });
}

/**
 * Break a drawing in two. sideOf(part, piece) tells which side of the break a piece is on.
 * Returns the drawings that are left, as { parts, welds }.
 */
export function split(parts, welds, sideOf) {
  const scraps = new Map(); // what became of each part: { part, side, from, to }
  for (const part of parts) {
    const list = [];
    const last = part.points.length - 1;
    const count = pieceCount(part);
    for (let start = 0, i = 1; i <= count; i++) {
      const side = sideOf(part, start);
      if (i < count && sideOf(part, i) === side) continue;
      // Leave out the broken point itself, so the two halves don't start inside each other.
      const from = start > 0 ? start + 1 : 0;
      const to = i < count ? i - 1 : last;
      const whole = part.closed || (from === 0 && to === last);
      const points = part.points.slice(from, to + 1);
      if (whole) list.push({ part, side, from, to });
      else if (pathLength(points) >= MIN_SCRAP) list.push({ part: { ...part, points, art: null }, side, from, to });
      start = i;
    }
    scraps.set(part, list);
  }

  /** The scrap that a welded point ended up on, and the point's number there. */
  const find = (part, point) => {
    const side = sideOf(part, pieceAt(part, point));
    const away = ({ from, to }) => Math.max(from - point, point - to, 0);
    const [scrap] = scraps.get(part).filter((s) => s.side === side).sort((x, y) => away(x) - away(y));
    return scrap && { part: scrap.part, point: Math.min(scrap.to, Math.max(scrap.from, point)) - scrap.from };
  };
  const kept = [];
  for (const { a, b, pairs, over } of welds) {
    for (const [i, j] of pairs) {
      const p = find(a, i);
      const q = find(b, j);
      if (!p || !q) continue;
      let weld = kept.find((w) => w.a === p.part && w.b === q.part && w.from === pairs);
      if (!weld) kept.push((weld = { a: p.part, b: q.part, over, pairs: [], from: pairs }));
      weld.pairs.push([p.point, q.point]);
    }
  }

  return groupUp([...scraps.values()].flat().map(({ part }) => part), kept);
}

/** Sort parts into drawings: those that welds hold together, directly or through others, are one. */
export function groupUp(parts, welds) {
  const groups = parts.map((part) => ({ parts: [part], welds: [] }));
  for (const { a, b, pairs, over } of welds) {
    const one = groups.find((g) => g.parts.includes(a));
    const two = groups.find((g) => g.parts.includes(b));
    one.welds.push({ a, b, pairs, over });
    if (one === two) continue;
    one.parts.push(...two.parts);
    one.welds.push(...two.welds);
    groups.splice(groups.indexOf(two), 1);
  }
  return groups;
}
