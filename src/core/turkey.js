import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK } from '../art/palette.js';
import { emit } from './events.js';

const FOOT = 0.65; // metres from its middle down to its feet
const HALF = 0.62; // half as wide as its body
const MASS = 45;
const BROWN = 0xb5703c;
const FEATHERS = [APPLE, 0xf08a32, DOOR, 0xf08a32, APPLE];

const SEES = { x: 5, y: 1.9 }; // how near the player has to come to scare it
const PANIC = 2.6; // metres at which it runs as fast as it can
const PACE = { walk: 3.4, run: 6, ridden: 5 }; // metres per second. The player runs 7
const QUICK = 40; // how fast it changes speed
const CALMS = 0.45; // seconds that it runs on once nobody is near
const TURNS = 0.35; // seconds that it stands before it turns around under a rider
const DEEPEST = 1.15; // metres down that it dares to step
const HOP = { least: 0.22, most: 0.85, spare: 0.3 }; // steps that it hops up
const AHEAD = 0.3; // metres in front of its chest that it looks at
const FLUTTER = 5; // it never falls faster than this
const HOPS_OFF = 1.3; // seconds that a rider can be in the air above it, and it still runs on
const LOST = 4; // metres under the page at which it comes back

/**
 * A live turkey, { x, y } with its middle at (x, y), among a level's `apples` or `blocks` with `turkey: true`. It runs away from the player, turns
 * back at anything deep and at thorns, and hops up low steps. Whoever stands on its back rides it: then it runs on the way it
 * looks, through thorns too, and turns around at walls and edges. It comes back if its rider dies: to where it was at first, or to
 * `also`, another x on ground just as high, if that is nearer to where the player starts again. `way: -1` lets it look to the left at first.
 */
export function makeTurkey({ x, y, way = 1, to, also = null }, { RAPIER, world, physics, bottom = -Infinity, thorns = [] }) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).lockRotations().setCcdEnabled(true));
  const outline = [[-0.4, -FOOT], [0.4, -FOOT], [HALF, -0.4], [HALF, 0.35], [0.5, 0.5], [-0.5, 0.5], [-HALF, 0.35], [-HALF, -0.4]].map(([px, py]) => ({ x: px, y: py }));
  const collider = world.createCollider(
    // It holds on with its feet, so nothing else has to slow it down.
    RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y]))).setMass(MASS).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
    body,
  );
  const { art, move } = turkeyArt();
  physics.track(body, art);

  let facing = way;
  let scared = 0;
  let stood = 0;
  let gobbled = 0;
  let ridden = 0; // seconds that it still counts as ridden
  let isAway = false; // whether someone rode it since it was at home

  const isThorny = ({ x: px, y: py }) => thorns.some(({ points }) => px > points[0].x - 0.1 && px < points.at(-1).x + 0.1 && Math.abs(py - FOOT - points[0].y) < 1.2);
  const look = (from, dir, far, skip) => world.castRayAndGetNormal(new RAPIER.Ray(from, dir), far, true, undefined, undefined, undefined, body, (other) => !other.isSensor() && other.parent()?.handle !== skip);

  /** What is in front of its feet: a step to hop up, a wall, an edge or nothing special. */
  const ahead = (at, side, skip) => {
    const chest = at.x + side * (HALF + AHEAD);
    if (ridden <= 0 && isThorny({ x: chest, y: at.y }) && !isThorny(at)) return { edge: true };
    if (look({ x: at.x, y: at.y - 0.05 }, { x: side, y: 0 }, HALF + AHEAD, skip) || look({ x: at.x, y: at.y - FOOT + HOP.least }, { x: side, y: 0 }, HALF + AHEAD, skip)) {
      const top = look({ x: chest, y: at.y - FOOT + HOP.most + 0.02 }, { x: 0, y: -1 }, HOP.most, skip);
      const height = top ? HOP.most + 0.02 - top.timeOfImpact : HOP.most + 1;
      const isRoof = look({ x: at.x, y: at.y }, { x: 0, y: 1 }, 0.5 + HOP.most, skip);
      if (top && top.timeOfImpact > 0.01 && Math.abs(top.normal.x) < 0.75) return isRoof && height > HOP.least ? { wall: true } : { step: height };
      return { wall: true };
    }
    return look({ x: chest, y: at.y }, { x: 0, y: -1 }, FOOT + DEEPEST, skip) ? {} : { edge: true };
  };

  const turkey = {
    body, outline, art, to, material: 'apple', home: { x, y },

    /** Before each physics step. The motor is the player's, or null while there is none. */
    act(dt, { motor, isHurt, start }) {
      const at = body.translation();
      if (at.y < bottom - LOST || (isHurt && isAway)) {
        turkey.reset();
        const isThere = also !== null && start && Math.abs(start.x - also) < Math.abs(start.x - x);
        physics.place(body, isThere ? { x: also, y } : turkey.home);
        return;
      }
      const player = motor?.body.translation();
      const skip = motor?.body.handle;
      const rider = motor?.state === 'ground' && motor.ground?.body?.handle === body.handle;
      const under = look({ x: at.x, y: at.y }, { x: 0, y: -1 }, FOOT + 0.14, skip) ?? look({ x: at.x - 0.36, y: at.y }, { x: 0, y: -1 }, FOOT + 0.14, skip) ?? look({ x: at.x + 0.36, y: at.y }, { x: 0, y: -1 }, FOOT + 0.14, skip);
      const speed = body.linvel();
      let goal = 0;
      gobbled -= dt;
      ridden = rider ? HOPS_OFF : player && Math.abs(player.x - at.x) < 3 && player.y > at.y && motor.state === 'air' ? ridden - dt : 0;
      isAway ||= rider;
      if (ridden > 0) {
        goal = PACE.ridden * facing;
        scared = 0;
      } else if (player) {
        const [dx, dy] = [player.x - at.x, player.y - at.y];
        const far = Math.hypot(dx, dy) || 1;
        const isNear = Math.abs(dx) < SEES.x && Math.abs(dy) < SEES.y && Math.abs(dx) > 0.15
          && !look(at, { x: dx / far, y: dy / far }, far, skip);
        if (isNear) {
          if (scared <= 0 && gobbled <= 0) {
            emit('sound', { name: 'gobble', x: at.x, y: at.y });
            gobbled = 1.4;
          }
          scared = CALMS;
          facing = -Math.sign(dx);
        } else scared -= dt;
        if (scared > 0) goal = facing * (Math.abs(dx) < PANIC ? PACE.run : PACE.walk);
      }
      let vy = Math.max(-FLUTTER, speed.y);
      if (goal && under) {
        const { step, wall, edge } = ahead(at, facing, skip);
        if (wall || edge) {
          goal = 0;
          stood += dt;
          if (ridden > 0 && stood > TURNS) facing = -facing;
        } else stood = 0;
        if (step > HOP.least) vy = Math.max(vy, Math.sqrt(2 * 20 * (step + HOP.spare)));
      }
      if (!under && goal) goal *= 0.8;
      const change = Math.max(-QUICK * dt, Math.min(QUICK * dt, goal - speed.x));
      let next = { x: speed.x + change, y: vy };
      // Along the slope, or it would hop down every hill.
      if (under && vy <= 1.5 && under.normal.y > 0.6) {
        const { x: nx, y: ny } = under.normal;
        next = { x: next.x, y: (-nx / ny) * next.x - 0.3 };
      }
      if (goal || Math.abs(speed.x) > 0.02 || !under) body.setLinvel(next, true);
      if (!goal && under && Math.abs(speed.x) <= 0.05) body.setLinvel({ x: 0, y: Math.min(0, speed.y) }, false);
    },

    /** Its legs and head go by how it is seen to move, so replays have them too. */
    animate: (dt) => move(dt, way),

    reset() {
      facing = way;
      scared = stood = gobbled = ridden = 0;
      isAway = false;
    },
  };
  collider.setRestitution(0);
  return turkey;
}

/** Feathers behind a round body, a neck with a red wattle, and two thin legs. */
function turkeyArt() {
  const art = new Group();
  const bird = new Group(); // turns with the way it looks
  art.add(bird);
  const curve = (cx, cy, a, b, n = 26) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: cx + Math.cos(t) * a, y: cy + Math.sin(t) * b }));
  const put = (parent, object, z) => {
    object.position.z += z;
    parent.add(object);
  };
  const line = (parent, points, width, color, z) => put(parent, new Mesh(lineGeometry(points.map(([px, py]) => ({ x: px, y: py })), width), lineMaterial(color)), z);

  FEATHERS.forEach((color, i) => {
    const t = 1.35 + i * 0.42;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const feather = [[0.1, -0.05], [0.7, -0.17], [0.98, -0.12], [1.08, 0], [0.98, 0.12], [0.7, 0.17], [0.1, 0.05]].map(([u, v]) => ({ x: -0.12 + c * u - s * v, y: -0.05 + s * u + c * v }));
    put(bird, outlinedShape(feather, color, { movable: true, line: 0.075, inner: 0.03, gap: 0.08 }), 0.01 * i);
  });
  const legs = [-0.16, 0.16].map((px) => {
    const leg = new Group();
    line(leg, [[0, 0], [0, -0.26], [0.17, -0.26]], 0.1, INK, 0);
    line(leg, [[0, 0], [0, -0.26], [0.17, -0.26]], 0.045, DOOR, 0.01);
    leg.position.set(px, -FOOT + 0.3, 0.06);
    bird.add(leg);
    return leg;
  });
  put(bird, outlinedShape(curve(-0.02, -0.05, 0.56, 0.42), BROWN, { movable: true, line: 0.1, inner: 0.04, gap: 0.1 }), 0.1);
  line(bird, [[-0.32, 0.02], [-0.18, -0.16], [0.08, -0.17]], 0.06, INK, 0.13);
  const head = new Group();
  put(head, outlinedShape([[-0.12, -0.3], [0.14, -0.3], [0.13, 0.16], [0.24, 0.26], [0.24, 0.44], [0.08, 0.53], [-0.08, 0.44], [-0.1, 0.2]].map(([px, py]) => ({ x: px, y: py })), BROWN, { movable: true, line: 0.085, inner: 0.03, gap: 0.08 }), 0);
  line(head, [[0.27, 0.36], [0.42, 0.31]], 0.13, INK, 0.03);
  line(head, [[0.27, 0.36], [0.41, 0.315]], 0.07, DOOR, 0.04);
  line(head, [[0.25, 0.24], [0.27, 0.1]], 0.12, APPLE, 0.045);
  const eye = new Mesh(fillGeometry(curve(0.12, 0.38, 0.045, 0.05, 10)), lineMaterial(INK));
  put(head, eye, 0.05);
  head.position.set(0.42, 0.22, 0.15);
  bird.add(head);
  art.position.z = 1;

  let last = null;
  let walked = 0;
  let turned = 1;
  const move = (dt, way) => {
    const { x } = art.position;
    const dx = last === null || Math.abs(x - last) > 1 ? 0 : x - last;
    if (last === null) turned = way;
    last = x;
    const speed = dt ? Math.abs(dx) / dt : 0;
    if (speed > 0.4) turned = Math.sign(dx);
    walked += Math.abs(dx) * 5;
    bird.scale.x = turned;
    legs.forEach((leg, i) => (leg.rotation.z = speed > 0.4 ? 0.75 * Math.sin(walked + i * Math.PI) : 0));
    head.position.x = 0.42 + (speed > 0.4 ? 0.07 * Math.sin(walked * 2) : 0);
  };
  return { art, move };
}
