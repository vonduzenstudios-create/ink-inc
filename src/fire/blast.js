/*
 * Firecrackers and rockets: blocks with `bang`. A moment after they catch fire they go off, throw whatever is
 * loose around them and set fire to what burns.
 */

const FUSE = 0.55; // seconds from catching fire to the bang, so that a row of them goes off one by one
const LAUNCH = 0.35; // seconds from catching fire until a rocket takes off,
const FLIGHT = 0.95; // and how long it flies until its bang
const THRUST = 62; // metres per second squared along the rocket. Gravity is 20
const REACH = 4.2; // metres around a bang of 1 that things are thrown
const DEADLY = 1.7; // metres around it that nobody survives
const LIGHTS = 0.62; // share of the reach in which things catch fire
const PUSH = 1300; // newton seconds on something right beside it
const FASTEST = 13; // metres per second that something light can get
const UPWARD = 0.3; // things fly up a little rather than along the floor

/** How far a bang of this size gets. */
export const reachOf = (bang) => REACH * Math.sqrt(bang);
export const deadlyFor = (bang) => DEADLY * Math.sqrt(bang);
export const lightsFor = (bang) => reachOf(bang) * LIGHTS;

/** What a cracker does when it has burned for `age` seconds: 'bang', 'fly' or nothing yet. */
export function stageOf({ rocket }, age) {
  if (age > (rocket ? LAUNCH + FLIGHT : FUSE)) return 'bang';
  return rocket && age > LAUNCH ? 'fly' : null;
}

/** Push a rocket the way it points for one step. */
export function thrust(body, dt) {
  const angle = body.rotation();
  const push = body.mass() * THRUST * dt;
  body.applyImpulse({ x: -Math.sin(angle) * push, y: Math.cos(angle) * push }, true);
}

/**
 * Throw things away from a bang at `at`.
 * @param things everything that is loose, as { body, outline }. The outline can be left out
 */
export function blast(at, bang, things) {
  const reach = reachOf(bang);
  for (const { body, outline, gone } of things) {
    if (gone || !body.isEnabled() || !body.isDynamic()) continue;
    const middle = body.worldCom();
    const hit = nearest(body, outline, at) ?? middle;
    const far = Math.min(Math.hypot(hit.x - at.x, hit.y - at.y), Math.hypot(middle.x - at.x, middle.y - at.y));
    if (far >= reach) continue;
    const [dx, dy] = [middle.x - at.x, middle.y - at.y];
    const long = Math.hypot(dx, dy) || 1;
    const share = 1 - far / reach;
    const push = Math.min(PUSH * bang * share, body.mass() * FASTEST * Math.sqrt(share));
    // Halfway between its middle and the side that is hit, so that it spins, but not wildly.
    const from = { x: (hit.x + middle.x) / 2, y: (hit.y + middle.y) / 2 };
    body.applyImpulseAtPoint({ x: (dx / long) * push, y: (dy / long + UPWARD) * push }, from, true);
  }
}

/** The corner of an outline that is closest to a place. */
function nearest(body, outline, at) {
  if (!outline) return null;
  const { x, y } = body.translation();
  const [cos, sin] = [Math.cos(body.rotation()), Math.sin(body.rotation())];
  let best = null;
  let least = Infinity;
  for (const p of outline) {
    const q = { x: x + p.x * cos - p.y * sin, y: y + p.x * sin + p.y * cos };
    const d = Math.hypot(q.x - at.x, q.y - at.y);
    if (d < least) [least, best] = [d, q];
  }
  return best;
}
