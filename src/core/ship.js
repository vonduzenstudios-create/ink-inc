import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK } from '../art/palette.js';
import { emit } from './events.js';

const FLOOR = 0.55; // how thick it is under the feet
const SIDE = 0.28;
const LIP = 0.45; // height of the doorstep over the floor, which keeps the rider in
const DOOR_HIGH = 2.15;
const DENSITY = 22;
const PUSHES = 20; // metres per second squared that the engine has to spare, on top of what holds it up
const STEERS = 9; // metres per second squared to the side for each metre that the rider stands off its middle
const DRIFTS = 1.1; // how quickly it loses speed to the side, per second
const FASTEST = 5; // metres per second to the side
const LIT = 0.6; // metres beside its foot, or above and below it, at which something burning lights it

/**
 * A rocket ship to ride in: { x, y, w, h, climb, top, color }, with (x, y) the middle of its foot. A flame at its foot lights the engine,
 * which lifts it at `climb` metres per second until its foot is at `top`, and holds it there. It has no rudder: it drifts to the side on which its rider
 * stands. The door is on the left, and with `flip: true` on the right.
 */
export function makeShip({ x, y, w = 2.6, h = 4.4, climb = 4.5, top, color = APPLE, flip = false }, { RAPIER, world, physics }) {
  const a = w / 2;
  const side = flip ? -1 : 1;
  const roof = FLOOR + LIP + DOOR_HIGH;
  const shape = (points) => (flip ? points.map(([px, py]) => ({ x: -px, y: py })).reverse() : points.map(([px, py]) => ({ x: px, y: py })));
  const parts = [
    shape([[-a, 0.15], [a, 0.15], [a, FLOOR], [-a, FLOOR]]),
    shape([[-a, FLOOR - 0.05], [-a + SIDE, FLOOR - 0.05], [-a + SIDE, FLOOR + LIP], [-a, FLOOR + LIP]]),
    shape([[a - SIDE, FLOOR - 0.05], [a, FLOOR - 0.05], [a, roof], [a - SIDE, roof]]),
    shape([[-a, roof], [a, roof], [a * 0.55, roof + (h - roof) * 0.6], [0, h], [-a * 0.55, roof + (h - roof) * 0.6]]),
  ];
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).lockRotations().setCanSleep(false).setCcdEnabled(true));
  for (const points of parts) world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(points.flatMap((p) => [p.x, p.y]))).setDensity(DENSITY).setFriction(0.8), body);
  // Legs to stand on.
  for (const at of [-a + 0.2, a - 0.2]) world.createCollider(RAPIER.ColliderDesc.cuboid(0.16, 0.12).setTranslation(at, 0.12).setDensity(DENSITY).setFriction(0.9), body);

  const art = shipArt({ a, h, roof, color, side });
  physics.track(body, art);
  const outline = shape([[-a, 0], [a, 0], [a, roof], [a * 0.55, roof + (h - roof) * 0.6], [0, h], [-a * 0.55, roof + (h - roof) * 0.6], [-a, roof], [a - SIDE, roof], [a - SIDE, FLOOR], [-a + SIDE, FLOOR], [-a + SIDE, FLOOR + LIP], [-a, FLOOR + LIP]]);

  const ship = {
    isLit: false,
    /** Something burns at these places. */
    warm(spots) {
      if (ship.isLit) return;
      const at = body.translation();
      if (!spots.some((spot) => Math.abs(spot.x - at.x) < a + LIT && Math.abs(spot.y - at.y) < LIT)) return;
      ship.isLit = true;
      emit('sound', { name: 'rocket', x: at.x, y: at.y });
    },
    /** One step, before the physics. The motor is the player's, or null while there is none. */
    fly(dt, motor) {
      const at = body.translation();
      const v = body.linvel();
      if (!ship.isLit) {
        // Clamps hold it on its pad, so that nobody pushes it off.
        body.applyImpulse({ x: -v.x * body.mass(), y: 0 }, true);
        return;
      }
      const rides = motor?.state === 'ground' && motor.ground?.body?.handle === body.handle;
      const load = body.mass() + (rides ? motor.body.mass() : 0);
      const goal = Math.max(-climb, Math.min(climb, (top - at.y) * 1.2));
      const weight = -physics.gravity.at(at).y * dt;
      const up = Math.max(0, Math.min(PUSHES * dt, goal - v.y) + weight);
      const off = rides ? motor.body.translation().x - at.x : 0;
      const across = Math.max(-FASTEST, Math.min(FASTEST, v.x + (off * STEERS - v.x * DRIFTS) * dt)) - v.x;
      body.applyImpulse({ x: across * load, y: up * load }, true);
    },
    reset() {
      ship.isLit = false;
    },
  };
  let last = null;
  let time = 0;
  /** Flames show while it flies, which is read off the artwork, as replays move that too. */
  const render = (dt) => {
    const { x: px, y: py } = art.position;
    if (dt > 0) {
      time += dt;
      const isUp = Math.abs(py - y) > 0.12 && last && (Math.hypot(px - last.x, py - last.y) > 0.02 * dt || Math.abs(py - top) < 0.5) && py - last.y > -2 * dt;
      art.userData.flame.visible = Boolean(isUp);
      art.userData.flame.scale.set(1 + 0.1 * Math.sin(time * 37), 1 + 0.18 * Math.sin(time * 29), 1);
      last = { x: px, y: py };
    }
  };
  return { body, outline, art, material: 'steel', home: { x, y }, ship, render, reset: ship.reset };
}

function shipArt({ a, h, roof, color, side }) {
  const art = new Group();
  const add = (geometry, tint, z, parent = art) => {
    const mesh = new Mesh(geometry, lineMaterial(tint));
    mesh.position.z = z;
    parent.add(mesh);
  };
  const at = (list) => list.map(([x, y]) => ({ x: x * side, y }));
  const part = (list, tint, z) => {
    const points = at(list);
    const shape = outlinedShape(side < 0 ? points.reverse() : points, tint, { movable: true, line: 0.13, inner: 0.045, gap: 0.12 });
    shape.position.z = z;
    art.add(shape);
  };
  // The cabin is open to the front, so that the rider shows.
  add(fillGeometry(side < 0 ? at([[-a + 0.1, 0.4], [a - 0.1, 0.4], [a - 0.1, roof + 0.1], [-a + 0.1, roof + 0.1]]).reverse() : at([[-a + 0.1, 0.4], [a - 0.1, 0.4], [a - 0.1, roof + 0.1], [-a + 0.1, roof + 0.1]])), 0xd5dcf2, -1.2);
  for (const way of [-1, 1]) {
    const fin = [[way * (a - 0.1), 1.1], [way * (a + 0.55), 0.45], [way * (a + 0.55), 0], [way * (a - 0.1), 0.25]];
    part(way < 0 ? fin : fin.reverse(), DOOR, -0.5);
  }
  part([[-0.45, -0.02], [0.45, -0.02], [0.3, 0.3], [-0.3, 0.3]], 0x7f9bb3, -0.4);
  part([[-a + 0.06, 0.2], [a - 0.06, 0.2], [a - 0.06, FLOOR - 0.06], [-a + 0.06, FLOOR - 0.06]], 0x7f9bb3, 0);
  part([[-a + 0.05, FLOOR - 0.05], [-a + SIDE - 0.03, FLOOR - 0.05], [-a + SIDE - 0.03, FLOOR + LIP - 0.05], [-a + 0.05, FLOOR + LIP - 0.05]], color, 0.01);
  part([[a - SIDE + 0.03, FLOOR - 0.05], [a - 0.05, FLOOR - 0.05], [a - 0.05, roof], [a - SIDE + 0.03, roof]], color, 0.01);
  const dome = Array.from({ length: 17 }, (_, i) => (i / 16) * Math.PI).map((t) => [Math.cos(t) * (a - 0.06), roof + 0.06 + Math.sin(t) ** 0.85 * (h - roof - 0.1)]);
  part(dome, color, 0.02);
  const ring = (x, y, r) => Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((t) => ({ x: x + Math.cos(t) * r, y: y + Math.sin(t) * r }));
  const window = outlinedShape(ring(0, roof + (h - roof) * 0.42, 0.34), 0x4f8fd8, { movable: true, line: 0.11, inner: 0.04, gap: 0.09 });
  window.position.z = 0.05;
  art.add(window);
  const flame = new Group();
  [[0.42, 2.1, APPLE], [0.3, 1.5, 0xff8a3c], [0.17, 0.9, DOOR]].forEach(([wide, long, tint], i) => {
    const points = [[-wide, 0], [-wide * 0.9, -long * 0.3], [-wide * 0.4, -long * 0.6], [0, -long], [wide * 0.45, -long * 0.55], [wide * 0.95, -long * 0.25], [wide, 0]].map(([x, y]) => ({ x, y }));
    if (!i) add(lineGeometry(points, 0.12, { closed: true }), INK, -0.01, flame);
    add(fillGeometry(points), tint, i * 0.01, flame);
  });
  flame.visible = false;
  flame.position.z = -0.6;
  art.add(flame);
  art.userData.flame = flame;
  art.position.z = 1;
  return art;
}
