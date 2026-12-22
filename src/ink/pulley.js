import { dist, pathLength } from './geometry.js';

const TAKE_UP = 0.15; // share of what a rope is too long by that is taken back in each step,
const TAKE_UP_SPEED = 3; // up to this many metres per second
const RUB = 60; // newtons that hold back a rope sliding at one metre per second. It grows with the square of the speed.

/**
 * One step of a rope that is pulled tight around corners of the ground, with something hanging from it
 * that can move. It slides over the corners and pulls equally hard on both sides of them, so what is
 * heavier sinks and lifts what is tied to the other end. A Chain can do this as well, and does while
 * the rope is slack, but its points jerk when a heavy weight pulls them past a corner.
 * @param route the shortest way for the rope: its ends, and the corners between them
 * @param length of the rope, in metres
 * @param density kg per metre
 * @param ends what the two ends are tied to, as Chain wants them
 * @param slide how fast the rope runs from the first end to the last
 * @param rider someone who hangs from it: { s, mass }, or null
 * @returns the push on each end in newton seconds, and the new slide
 */
export function haul(dt, { route, length, density, ends, gravity, slide, rider = null }) {
  const ways = [towards(route[0], route[1]), towards(route.at(-1), route.at(-2))];
  const speeds = ends.map(({ vx, vy, gravity: g }, k) => (vx + g.x * dt) * ways[k].x + (vy + g.y * dt) * ways[k].y);
  const gives = ends.map(({ give }, k) => give(ways[k].x, ways[k].y));
  const mass = density * length + (rider?.mass ?? 0);

  // Its own weight pulls it to the side that hangs lower.
  const drop = { x: route.at(-1).x - route[0].x, y: route.at(-1).y - route[0].y };
  let force = density * (gravity.x * drop.x + gravity.y * drop.y);
  if (rider) {
    const along = wayAt(route, rider.s);
    force += rider.mass * (gravity.x * along.x + gravity.y * along.y);
  }
  const pulled = slide + (force * dt) / mass;
  const free = pulled / (1 + (RUB * Math.abs(pulled) * dt) / mass);

  // Neither end may move away from the rope faster than it slides, unless there is slack left.
  const over = pathLength(route) - length;
  const back = over < 0 ? over / dt / 2 : Math.min(TAKE_UP_SPEED, (over * TAKE_UP) / dt) / 2;
  const [p, q] = [back - speeds[0] + free, back - free - speeds[1]];
  const m = 1 / mass;
  const [a, b] = [gives[0] + m, gives[1] + m];
  const whole = a * b - m * m;
  let first = (p * b + q * m) / whole;
  let last = (q * a + p * m) / whole;
  // A rope can pull, but not push.
  if (first < 0) [first, last] = [0, Math.max(0, q / b)];
  else if (last < 0) [first, last] = [Math.max(0, p / a), 0];
  return { given: [scaled(ways[0], first), scaled(ways[1], last)], slide: free + (last - first) * m };
}

/** The direction of a path at a distance from its start. */
function wayAt(path, s) {
  let left = s;
  for (let i = 1; i < path.length - 1; i++) {
    const d = dist(path[i - 1], path[i]);
    if (left <= d) return towards(path[i - 1], path[i]);
    left -= d;
  }
  return towards(path.at(-2), path.at(-1));
}

function towards(p, q) {
  const d = dist(p, q) || 1;
  return { x: (q.x - p.x) / d, y: (q.y - p.y) / d };
}

const scaled = ({ x, y }, k) => ({ x: x * k, y: y * k });
