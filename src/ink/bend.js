const LOAD_SMOOTHING = 0.2; // seconds, so a landing counts for more than standing, but not endlessly
const MAX_SPRING = 24; // how fast a short line springs to its bent shape, in radians per second
const SPRING_DAMPING = 1.2; // heavily damped: a bouncier line shakes itself loose from its supports
const MAX_TURN = 0.5; // radians between neighbouring pieces

/**
 * Makes one rigid body behave like a bendy stick.
 *
 * Each step it reads the forces on the line from the physics engine, works out how hard
 * they bend it at every point (the bending moment, as for a real beam), and curves the
 * body's colliders to match. A chain of jointed pieces would be simpler, but it sags and
 * stretches when something as heavy as the player stands on something this light.
 */
export class Bend {
  /** @param points the line at rest, around the body's centre, with one collider per gap
   *  @param mass its weight in kg, which the body only knows after the next step */
  constructor({ RAPIER, world }, body, points, ink, mass) {
    this.world = world;
    this.body = body;
    this.stiffness = ink.stiffness;
    this.strength = ink.strength;
    this.rest = points;
    this.points = points.map((p) => ({ ...p }));
    this.before = points.map((p) => ({ ...p })); // the same points one step ago
    const n = points.length;
    this.turn = new Float64Array(n); // extra angle at each point, compared to rest
    this.turnRate = new Float64Array(n);
    this.moment = new Float64Array(n);
    this.fx = new Float64Array(n);
    this.fy = new Float64Array(n);

    this.axles = []; // points where wheels hold the line up
    this.weight = mass * Math.hypot(world.gravity.x, world.gravity.y);

    this.colliders = [];
    this.lengths = [];
    for (let i = 0; i < n - 1; i++) {
      const length = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      this.lengths.push(length);
      const desc = RAPIER.ColliderDesc.capsule(length / 2, ink.width / 2)
        .setDensity(0)
        .setFriction(ink.friction)
        .setRestitution(ink.restitution);
      this.colliders.push(world.createCollider(desc, body));
    }
    const total = this.lengths.reduce((a, b) => a + b, 0);
    // How fast a real beam of this length and weight would swing. A quicker spring in a long line
    // fights the supports it rests on, and shakes itself to pieces.
    const beam = (Math.PI / total) ** 2 * Math.sqrt((this.stiffness * total) / mass);
    this.spring = Math.min(MAX_SPRING, beam);
    this.share = points.map((_, i) => ((this.lengths[i - 1] ?? 0) + (this.lengths[i] ?? 0)) / 2 / total);
    this.#placeColliders();
  }

  /** How close the line is to snapping, from 0 to 1. */
  get strain() {
    return Math.max(...this.moment.map(Math.abs)) / this.strength;
  }

  /**
   * Call after each physics step.
   * Returns { changed, snapAt } where snapAt is the point where the line broke, or -1.
   */
  update(dt) {
    this.points.forEach((p, i) => Object.assign(this.before[i], p));
    if (this.body.isSleeping()) return { changed: false, snapAt: -1 };
    this.#readForces(dt);
    this.#addAxleForces();
    this.#updateMoments(dt);

    let worst = 0;
    let snapAt = -1;
    let motion = 0;
    for (let i = 1; i < this.points.length - 1; i++) {
      const m = Math.abs(this.moment[i]);
      if (m > worst) [worst, snapAt] = [m, i];

      const spacing = (this.lengths[i - 1] + this.lengths[i]) / 2;
      const goal = clamp((-this.moment[i] * spacing) / this.stiffness, MAX_TURN);
      const pull = this.spring * this.spring * (goal - this.turn[i]) - 2 * SPRING_DAMPING * this.spring * this.turnRate[i];
      this.turnRate[i] += pull * dt;
      this.turn[i] += this.turnRate[i] * dt;
      motion = Math.max(motion, Math.abs(this.turnRate[i]));
    }
    if (worst > this.strength) return { changed: false, snapAt };
    if (motion < 1e-3) return { changed: false, snapAt: -1 };
    this.#shape();
    this.#stayOnSupports();
    this.#placeColliders();
    return { changed: true, snapAt: -1 };
  }

  /** The line between the last two steps, for drawing. */
  pointsAt(alpha) {
    return this.points.map((p, i) => {
      const q = this.before[i];
      return { x: q.x + (p.x - q.x) * alpha, y: q.y + (p.y - q.y) * alpha };
    });
  }

  /** Contact forces on each point, in the body's own frame. */
  #readForces(dt) {
    this.fx.fill(0);
    this.fy.fill(0);
    const cos = Math.cos(this.body.rotation());
    const sin = Math.sin(this.body.rotation());
    const origin = this.body.translation();
    this.colliders.forEach((mine, i) => {
      this.world.contactPairsWith(mine, (other) => {
        this.world.contactPair(mine, other, (manifold, flipped) => {
          const normal = manifold.normal();
          const sign = flipped ? 1 : -1;
          for (let c = 0; c < manifold.numSolverContacts(); c++) {
            const force = (sign * manifold.contactImpulse(c)) / dt;
            const at = force && manifold.solverContactPoint(c);
            if (!at) continue;
            const x = (at.x - origin.x) * cos + (at.y - origin.y) * sin;
            const y = (at.y - origin.y) * cos - (at.x - origin.x) * sin;
            const fx = force * (normal.x * cos + normal.y * sin);
            const fy = force * (normal.y * cos - normal.x * sin);
            // Share the force between the ends of this piece.
            const a = this.points[i];
            const b = this.points[i + 1];
            const along = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / this.lengths[i] ** 2;
            const t = Math.min(1, Math.max(0, along));
            this.fx[i] += fx * (1 - t);
            this.fy[i] += fy * (1 - t);
            this.fx[i + 1] += fx * t;
            this.fy[i + 1] += fy * t;
          }
        });
      });
    });
  }

  /**
   * The engine doesn't report the forces in joints. Work out what the axles must carry
   * to hold up the line and whatever rests on it, as if it were standing still.
   */
  #addAxleForces() {
    if (!this.axles.length) return;
    const angle = this.body.rotation();
    const up = { x: Math.sin(angle), y: Math.cos(angle) };
    const along = (p) => p.x * up.y - p.y * up.x; // horizontal distance from the centre
    let load = this.weight;
    let turning = 0;
    this.points.forEach((p, i) => {
      const lift = this.fx[i] * up.x + this.fy[i] * up.y;
      load -= lift;
      turning -= lift * along(p);
    });
    const [a, b] = [this.axles[0], this.axles.at(-1)];
    const gap = along(b) - along(a);
    const onB = Math.abs(gap) < 0.1 ? 0 : (turning - load * along(a)) / gap;
    for (const [axle, force] of [[a, load - onB], [b, onB]]) {
      const i = this.#nearest(axle);
      this.fx[i] += force * up.x;
      this.fy[i] += force * up.y;
    }
  }

  #nearest(p) {
    let best = 0;
    this.points.forEach((q, i) => {
      if (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(this.points[best].x - p.x, this.points[best].y - p.y)) best = i;
    });
    return best;
  }

  /** Bending moment at each point, from the contacts and the line's own inertia. */
  #updateMoments(dt) {
    const { points, fx, fy, share } = this;
    const n = points.length;
    // Gravity pulls every part equally, so it cancels against free fall and only the
    // contact forces count. What they accelerate has to be carried through the line.
    let sx = 0;
    let sy = 0;
    let torque = 0;
    let inertia = 0;
    for (let i = 0; i < n; i++) {
      sx += fx[i];
      sy += fy[i];
      torque += points[i].x * fy[i] - points[i].y * fx[i];
      inertia += share[i] * (points[i].x ** 2 + points[i].y ** 2);
    }
    const spin = torque / inertia;

    const blend = 1 - Math.exp(-dt / LOAD_SMOOTHING);
    // Running force and turning effect about the origin of everything before point k.
    let px = 0;
    let py = 0;
    let pt = 0;
    for (let k = 0; k < n; k++) {
      const { x, y } = points[k];
      const now = pt - (x * py - y * px);
      this.moment[k] += (now - this.moment[k]) * blend;
      const qx = fx[k] - share[k] * (sx - spin * y);
      const qy = fy[k] - share[k] * (sy + spin * x);
      px += qx;
      py += qy;
      pt += x * qy - y * qx;
    }
  }

  /** Rebuild the line from its angles, keeping its centre and overall direction in place. */
  #shape() {
    const { rest, points, share, lengths } = this;
    const n = rest.length;
    let bend = 0;
    let x = 0;
    let y = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < n; i++) {
      points[i].x = x;
      points[i].y = y;
      cx += share[i] * x;
      cy += share[i] * y;
      if (i === n - 1) break;
      bend += this.turn[i];
      const angle = Math.atan2(rest[i + 1].y - rest[i].y, rest[i + 1].x - rest[i].x) + bend;
      x += Math.cos(angle) * lengths[i];
      y += Math.sin(angle) * lengths[i];
    }
    let dot = 0;
    let cross = 0;
    for (let i = 0; i < n; i++) {
      points[i].x -= cx;
      points[i].y -= cy;
      dot += share[i] * (points[i].x * rest[i].x + points[i].y * rest[i].y);
      cross += share[i] * (points[i].x * rest[i].y - points[i].y * rest[i].x);
    }
    const turn = Math.atan2(cross, dot);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (const p of points) [p.x, p.y] = [p.x * cos - p.y * sin, p.x * sin + p.y * cos];
  }

  /**
   * Bending moves the ends as well as the middle. Shift the body so that the points holding
   * it up stay where they are, or it would keep hopping off its supports and skid away.
   */
  #stayOnSupports() {
    const angle = this.body.rotation();
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let total = 0;
    let dx = 0;
    let dy = 0;
    this.points.forEach((p, i) => {
      const lift = this.fx[i] * sin + this.fy[i] * cos;
      if (lift <= 0) return;
      total += lift;
      dx += lift * (p.x - this.before[i].x);
      dy += lift * (p.y - this.before[i].y);
    });
    if (!total) return;
    dx /= total;
    dy /= total;
    const { x, y } = this.body.translation();
    this.body.setTranslation({ x: x - (dx * cos - dy * sin), y: y - (dx * sin + dy * cos) }, true);
  }

  #placeColliders() {
    this.colliders.forEach((collider, i) => {
      const a = this.points[i];
      const b = this.points[i + 1];
      collider.setTranslationWrtParent({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      collider.setRotationWrtParent(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
    });
  }
}

const clamp = (v, limit) => Math.min(limit, Math.max(-limit, v));
