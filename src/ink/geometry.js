// Pure geometry on arrays of {x, y}. No three.js or physics in here.

export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function pathLength(points) {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += dist(points[i - 1], points[i]);
  return sum;
}

const FOLD_REACH = 0.25; // metres on both sides of a point that show whether the path turns back there

/**
 * Cut a path wherever it turns back on itself, as when someone goes over a line again without
 * lifting the pen. Each piece starts where the one before it ends.
 * @param width how wide the line is, because the way back has to overlap the way there
 */
export function unfold(points, width) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + dist(points[i - 1], points[i]));
  // How far apart the path is a little before and a little after each point. It is near 0 at a fold.
  const spread = points.map((_, i) => {
    let [a, b] = [i, i];
    while (a > 0 && at[i] - at[a] < FOLD_REACH) a--;
    while (b < points.length - 1 && at[b] - at[i] < FOLD_REACH) b++;
    const isShort = at[i] - at[a] < FOLD_REACH || at[b] - at[i] < FOLD_REACH;
    return isShort ? Infinity : dist(points[a], points[b]) / (at[b] - at[a]);
  });
  const pieces = [];
  let start = 0;
  for (let i = 0; i < points.length; i++) {
    if (spread[i] > 0.4) continue;
    let sharpest = i;
    while (i < points.length && spread[i] <= 0.4) {
      if (spread[i] < spread[sharpest]) sharpest = i;
      i++;
    }
    const there = points.slice(start, sharpest + 1);
    const back = points.filter((_, k) => k > sharpest && at[k] - at[sharpest] < 2 * FOLD_REACH);
    // Otherwise it is only a sharp corner.
    if (!back.every((p) => distToPath(there, p) < width)) continue;
    pieces.push(there);
    start = sharpest;
  }
  return [...pieces, points.slice(start)];
}

function distToPath(points, p) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const along = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y);
    best = Math.min(best, dist(p, lerp(a, b, Math.min(1, Math.max(0, along / (dist(a, b) ** 2 || 1))))));
  }
  return best;
}

/** Points at even steps along a path. A closed path does not repeat its first point. */
export function resample(points, spacing, closed = false) {
  const path = closed ? [...points, points[0]] : points;
  const total = pathLength(path);
  const steps = Math.max(1, Math.round(total / spacing));
  const out = [path[0]];
  let i = 1;
  let walked = 0;
  for (let s = 1; s < steps; s++) {
    const goal = (total * s) / steps;
    while (i < path.length - 1 && walked + dist(path[i - 1], path[i]) < goal) {
      walked += dist(path[i - 1], path[i]);
      i++;
    }
    out.push(lerp(path[i - 1], path[i], (goal - walked) / (dist(path[i - 1], path[i]) || 1)));
  }
  if (!closed) out.push(path.at(-1));
  return out;
}

/** Take out mouse jitter. Too gentle to change the shape someone drew. */
export function smooth(points, passes, closed = false) {
  const n = points.length;
  for (let k = 0; k < passes; k++) {
    points = points.map((p, i) => {
      if (!closed && (i === 0 || i === n - 1)) return p;
      const a = points[(i + n - 1) % n];
      const b = points[(i + 1) % n];
      return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
    });
  }
  return points;
}

/** Add in-between points along the curve through a closed outline (Catmull-Rom). */
export function refineLoop(points, pieces) {
  const n = points.length;
  return points.flatMap((p1, i) => {
    const p0 = points[(i + n - 1) % n];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const at = (k, t) =>
      p1[k] +
      0.5 * t * (p2[k] - p0[k] + t * (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k] + t * (3 * (p1[k] - p2[k]) + p3[k] - p0[k])));
    return Array.from({ length: pieces }, (_, j) => ({ x: at('x', j / pieces), y: at('y', j / pieces) }));
  });
}

/** Drop points that are within tolerance of the line through their neighbours. */
export function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const a = points[0];
  const b = points.at(-1);
  let far = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distToSegment(points[i], a, b);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tolerance) return [a, b];
  const head = simplify(points.slice(0, at + 1), tolerance);
  return [...head.slice(0, -1), ...simplify(points.slice(at), tolerance)];
}

export function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  return dist(p, lerp(a, b, Math.min(1, Math.max(0, t))));
}

/** Where segments ab and cd cross, or null. */
function crossing(a, b, c, d) {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (d1 * d2 >= 0 || d3 * d4 >= 0) return null;
  return lerp(a, b, d1 / (d1 - d2));
}

/** True if a closed outline never crosses itself. */
export function isSimple(points) {
  const n = points.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (crossing(points[i], points[i + 1], points[j], points[(j + 1) % n])) return false;
    }
  }
  return true;
}

/** Twice-signed area halved: positive when points run counter-clockwise. */
export function signedArea(points) {
  let sum = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  });
  return sum / 2;
}

/** How near the two ends of a line must be to join up. */
export const joinDistance = (length) => Math.min(0.4, length * 0.15);

/**
 * If the ends of an evenly sampled line meet, or nearly do, return the loop they make.
 * Short tails that run past the join are trimmed. Otherwise returns null.
 */
export function findLoop(points, spacing) {
  const n = points.length;
  const length = (n - 1) * spacing;
  if (n < 8 || length < 0.8) return null;
  const tail = Math.floor(n * 0.2);
  const candidates = [];

  // Ends that cross: cut at the crossing. Ends drawn over each other can cross several times.
  for (let i = 0; i < tail; i++) {
    for (let j = n - 2; j >= n - 1 - tail; j--) {
      const x = crossing(points[i], points[i + 1], points[j], points[j + 1]);
      if (x) candidates.push([x, ...points.slice(i + 1, j + 1)]);
    }
  }
  candidates.sort((a, b) => b.length - a.length);

  // Ends that nearly touch: join the closest pair, preferring to trim less.
  let best = Infinity;
  let joined = null;
  for (let i = 0; i < tail; i++) {
    for (let j = n - 1; j >= n - tail; j--) {
      const d = dist(points[i], points[j]);
      const score = d + 0.5 * spacing * (i + n - 1 - j);
      if (d <= joinDistance(length) && score < best) {
        best = score;
        joined = [i, j];
      }
    }
  }
  if (joined) candidates.push(points.slice(joined[0], joined[1] + 1));

  // A line that doubles back on itself encloses next to nothing, so it stays a line.
  const loop = candidates.find((c) => Math.abs(signedArea(c)) >= 0.04 * length && isSimple(c));
  if (!loop) return null;
  return signedArea(loop) > 0 ? loop : loop.reverse();
}

/** Convex hull, counter-clockwise. */
export function convexHull(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Drop corners of a convex outline that turn by less than minTurn radians. */
export function dropFlatCorners(points, minTurn) {
  const out = [...points];
  let dropped = true;
  while (dropped && out.length > 3) {
    dropped = false;
    // Skip a corner after each drop, so one pass thins a smooth curve evenly.
    for (let i = 0; i < out.length && out.length > 3; i++) {
      const a = out[(i + out.length - 1) % out.length];
      const p = out[i];
      const b = out[(i + 1) % out.length];
      if (cross(a, p, b) < minTurn * dist(a, p) * dist(p, b)) {
        out.splice(i, 1);
        dropped = true;
      }
    }
  }
  return out;
}

/** True if no point of the outline sits deeper than tolerance inside its hull. */
export function isNearlyConvex(points, tolerance) {
  const hull = convexHull(points);
  return points.every((p) =>
    hull.some((a, i) => distToSegment(p, a, hull[(i + 1) % hull.length]) <= tolerance),
  );
}

export function containsPoint(polygon, p) {
  let inside = false;
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x)) {
      inside = !inside;
    }
  });
  return inside;
}

/** Area, centre and second moment of area about that centre, for a line of even width. */
export function lineMass(points, width, closed = false) {
  const path = closed ? [...points, points[0]] : points;
  const parts = [];
  for (let i = 1; i < path.length; i++) {
    const l = dist(path[i - 1], path[i]);
    const area = l * width;
    parts.push({ area, centre: lerp(path[i - 1], path[i], 0.5), inertia: (area * (l * l + width * width)) / 12 });
  }
  return combineMass(parts);
}

/** Area, centre and second moment of area about that centre, for the inside of a closed outline. */
export function areaMass(points) {
  const [o] = points; // measured from here, to stay exact far from the origin
  let area = 0;
  let x = 0;
  let y = 0;
  let inertia = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const [ax, ay, bx, by] = [p.x - o.x, p.y - o.y, q.x - o.x, q.y - o.y];
    const twice = ax * by - bx * ay;
    area += twice / 2;
    x += (twice * (ax + bx)) / 6;
    y += (twice * (ay + by)) / 6;
    inertia += (twice * (ax * ax + ax * bx + bx * bx + ay * ay + ay * by + by * by)) / 12;
  });
  x /= area;
  y /= area;
  return { area: Math.abs(area), centre: { x: o.x + x, y: o.y + y }, inertia: Math.abs(inertia - area * (x * x + y * y)) };
}

/** Several areas taken as one. */
export function combineMass(parts) {
  const area = parts.reduce((s, p) => s + p.area, 0);
  const centre = {
    x: parts.reduce((s, p) => s + p.area * p.centre.x, 0) / area,
    y: parts.reduce((s, p) => s + p.area * p.centre.y, 0) / area,
  };
  const inertia = parts.reduce((s, p) => s + p.inertia + p.area * dist(p.centre, centre) ** 2, 0);
  return { area, centre, inertia };
}

/** Diagonal shading lines inside a polygon, as [from, to] pairs. */
export function hatch(points, gap, angle = Math.PI / 4) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const turned = points.map((p) => ({ x: p.x * c + p.y * s, y: p.y * c - p.x * s }));
  const back = (x, y) => ({ x: x * c - y * s, y: x * s + y * c });
  const ys = turned.map((p) => p.y);
  const lines = [];
  for (let y = Math.min(...ys) + gap * 0.6; y < Math.max(...ys); y += gap) {
    const hits = [];
    turned.forEach((a, i) => {
      const b = turned[(i + 1) % turned.length];
      if (a.y > y !== b.y > y) hits.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
    });
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      if (hits[i + 1] - hits[i] > 0.12) lines.push([back(hits[i], y), back(hits[i + 1], y)]);
    }
  }
  return lines;
}
