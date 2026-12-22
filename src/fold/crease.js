import { boxArea, intersect, piecesOf, shifted, tidy, unite } from '../core/clip.js';

/*
 * The geometry of a folded page. No three.js or physics in here.
 *
 * A crease is { axis, a, b }: on that axis ('x' or 'y'), everything between a and b is tucked away
 * behind the page, so that a and b meet. What is below a stays where it is, and what is above b
 * moves over by b - a. A place on the open page is `flat`; the same place on the folded one is `now`.
 */

const FAR = 1000; // metres; further than any page reaches

export const widthOf = ({ a, b }) => b - a;

/** Where a place on the open page is now, or null if it is tucked away. */
export function toNow(crease, p) {
  if (!crease) return { ...p };
  const at = p[crease.axis];
  if (at > crease.a && at < crease.b) return null;
  return at <= crease.a ? { ...p } : { ...p, [crease.axis]: at - widthOf(crease) };
}

/** Where a place on the folded page was printed. */
export function toFlat(crease, p) {
  if (!crease || p[crease.axis] <= crease.a) return { ...p };
  return { ...p, [crease.axis]: p[crease.axis] + widthOf(crease) };
}

/** What is left of an area (see clip.js) on the folded page, in pieces. */
export function foldArea({ axis, a, b }, area) {
  const side = (from, to) => (axis === 'x' ? boxArea({ x: from, y: -FAR, w: to - from, h: 2 * FAR }) : boxArea({ x: -FAR, y: from, w: 2 * FAR, h: to - from }));
  const low = intersect(area, side(-FAR, a));
  const high = shifted(intersect(area, side(b, FAR)), { x: 0, y: 0, [axis]: a - b });
  return piecesOf(tidy(high.length ? unite(low, high) : low));
}

/**
 * The crease that a drag along an axis makes, from `start` to `end`. Whatever is in `kept` can't be
 * tucked away: [{ from, to }] on that axis. A drag that starts on one of those takes hold of the page just
 * beside it, so that it comes along whole, and the fold stops when it gets to one.
 */
export function creaseOf(axis, start, end, kept = []) {
  const way = Math.sign(end - start);
  const held = kept.find(({ from, to }) => start > from && start < to);
  const grip = held ? (way < 0 ? held.from : held.to) : start;
  let goal = grip + end - start;
  for (const { from, to } of kept) {
    if (way < 0 && to <= grip) goal = Math.max(goal, to);
    if (way > 0 && from >= grip) goal = Math.min(goal, from);
  }
  return { axis, a: Math.min(grip, goal), b: Math.max(grip, goal), way };
}

/**
 * How to draw a fold that isn't finished, as bands of the page side by side: { from, to, at, scale }.
 * Between from and to on the screen, it shows the page from `at` on, squeezed by `scale`.
 * @param ridge { from, to }: where the paper that is being tucked away still shows, on the folded page
 * @param shows { from, to }: which part of the open page that is
 */
export function bandsOf(ridge, shows) {
  const bands = [{ from: -Infinity, to: ridge.from, base: ridge.from, at: shows.from, scale: 1 }];
  const wide = ridge.to - ridge.from;
  if (wide > 1e-3) bands.push({ from: ridge.from, to: ridge.to, base: ridge.from, at: shows.from, scale: (shows.to - shows.from) / wide });
  bands.push({ from: ridge.to, to: Infinity, base: ridge.to, at: shows.to, scale: 1 });
  return bands;
}

/** The parts of outlines that run along a crease, where the end of some ground shows: [{ from, to, side }]. */
export function endsAlong({ axis, a }, outlines) {
  const across = axis === 'x' ? 'y' : 'x';
  const isOn = (p) => Math.abs(p[axis] - a) < 0.004;
  return outlines.flatMap((points) => points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length];
    if (!isOn(p) || !isOn(q) || Math.abs(p[across] - q[across]) < 0.1) return [];
    // Outlines run counter-clockwise, so the ground is on their left.
    const rises = q[across] > p[across];
    const side = rises === (axis === 'x') ? -1 : 1;
    return [{ from: Math.min(p[across], q[across]), to: Math.max(p[across], q[across]), side }];
  }));
}
