import { INKS } from '../ink/inks.js';

const FULL = 0.35; // share of the inside that has to be ink for a shape to sound solid

/** What a drawing sounds like. A part is { points, closed, width, density, share: how full it is, weighs: whether that is with ink }. */
function drawnMaterial(parts) {
  const shapes = parts.filter(({ closed }) => closed);
  if (shapes.some(({ share, weighs }) => weighs && share > FULL)) return 'filled';
  return shapes.length ? 'hollow' : 'line';
}

const reachOf = (points) => points.reduce((far, { x, y }) => Math.max(far, Math.hypot(x, y)), 0.1);

function areaOf(points) {
  const twice = points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length];
    return sum + p.x * next.y - next.x * p.y;
  }, 0);
  return Math.abs(twice / 2);
}

/** Everything that moves in the game now, for LiveKnocks. */
export function liveThings({ drawing, level }, cache) {
  const frames = new Set(drawing.axles.map(({ frame }) => frame));
  const drawn = drawing.strokes.map((stroke) => {
    // Its size never changes, because a drawing that is added to becomes a new one.
    if (!cache.has(stroke)) cache.set(stroke, reachOf(stroke.parts.flatMap(({ points }) => points)));
    const material = drawnMaterial(stroke.parts.map(({ closed, fill }) => ({ closed, share: fill?.share ?? 0, weighs: !fill?.ink?.lift })));
    return { key: stroke, body: stroke.body, material, mass: stroke.body.mass(), size: cache.get(stroke), frame: frames.has(stroke) };
  });
  const own = level.movers.filter(({ gone, spook }) => !gone && !spook).map((mover) => ({
    key: mover, body: mover.body, material: mover.material ?? 'stone', mass: mover.body.mass(), size: reachOf(mover.outline), frame: false,
  }));
  return [...drawn, ...own];
}

/** What a saved drawing is made of. Its mass is worked out from the ink in it, with what was poured in later. */
export function savedThing(body, pours = []) {
  let mass = 0;
  let far = 0.1;
  const parts = body.parts.map(({ closed, points: flat, width, full: first = 0, fill: firstFill, ink }, i) => {
    // Runs from before ink spread evenly don't say how full a shape was. Then it was mostly full.
    const { full = 800, ink: fill } = pours.findLast(({ part }) => part === i) ?? { full: first, ink: firstFill };
    const points = Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2] / 100, y: flat[i * 2 + 1] / 100 }));
    const inkOf = (id) => (Object.hasOwn(INKS, id) ? INKS[id] : INKS.black);
    const length = points.reduce((sum, p, i) => (i || closed ? sum + Math.hypot(p.x - points.at(i - 1).x, p.y - points.at(i - 1).y) : sum), 0);
    mass += length * (width / 100) * (inkOf(ink).density ?? 42);
    if (closed) mass += areaOf(points) * (full / 1000) * (inkOf(fill).density ?? 42);
    far = Math.max(far, reachOf(points));
    return { closed, share: full / 1000, weighs: !inkOf(fill).lift };
  });
  return { key: body, material: drawnMaterial(parts), mass, size: far, frame: body.hubs.length > 0 };
}

/** The same for something that belongs to the level. A replay has its body too, which never moves. */
export function savedMover(mover) {
  const { body, material = 'stone', outline } = mover;
  body.recomputeMassPropertiesFromColliders(); // the physics would do that in its first step
  return { key: mover, material, mass: body.mass(), size: reachOf(outline), frame: false };
}
