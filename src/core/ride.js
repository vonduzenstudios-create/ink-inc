import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, GRASS, INK } from '../art/palette.js';

/*
 * Things that carry the player through the air: a leaf that glides down, and a big parade balloon. Neither turns over. They wait for
 * the player, and once those die, they are back where they began.
 */

const MASS = 95; // kilograms. Any heavier, and they could squash someone
const FOLLOWS = 0.25; // seconds that a rider has to stand on it before it sets off

const LEAF = { sinks: 2.6, glides: 26, quick: 16, thick: 0.34 };
const BALLOON = { quick: 2.6, springs: 45, calms: 13 }; // so a rider presses it down by about 0.3 metres
const ORANGE = 0xf08a32;

/** The parts that both share: a body that doesn't turn or fall by itself, and when it sets off. */
function ride({ x, y }, outline, art, { RAPIER, world, physics }, { friction = 0.9, isTied = () => false, move }) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).lockRotations().setGravityScale(0).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y]))).setMass(MASS).setFriction(friction), body);
  art.position.z = 1;
  physics.track(body, art);
  let stood = 0;
  const thing = {
    body, outline, art, material: 'plank', home: { x, y }, isLoose: false,
    act(dt, { motor, isHurt, isOpen }) {
      if (isHurt && thing.isLoose) {
        thing.reset();
        physics.place(body, thing.home);
      }
      const rider = motor?.state === 'ground' && motor.ground?.body?.handle === body.handle;
      stood = rider ? stood + dt : 0;
      thing.isLoose ||= stood > FOLLOWS && !isTied(isOpen);
      const v = body.linvel();
      const next = move(dt, { at: body.translation(), v, down: world.gravity, isLoose: thing.isLoose });
      body.setLinvel(next, true);
    },
    reset() {
      thing.isLoose = false;
      stood = 0;
    },
  };
  return thing;
}

const toward = (from, goal, most) => from + Math.max(-most, Math.min(most, goal - from));

/**
 * An autumn leaf, a block with `leaf: true`: { x, y, w, color }. It hangs still until the player stands on it, and then sinks slowly. On a page that
 * is tipped it glides to the lower side.
 */
export function makeLeaf({ x, y, w = 4, color = ORANGE }, tools) {
  const h = LEAF.thick;
  const outline = [[-w / 2 + 0.3, -h / 2], [w / 2 - 0.3, -h / 2], [w / 2, 0], [w / 2 - 0.05, h / 2], [-w / 2 + 0.05, h / 2], [-w / 2, 0]].map(([px, py]) => ({ x: px, y: py }));
  return ride({ x, y }, outline, leafArt(w, h, color), tools, {
    move(dt, { v, down, isLoose }) {
      const gravity = Math.hypot(down.x, down.y) || 1;
      if (!isLoose) return { x: 0, y: 0 };
      return { x: toward(v.x, (down.x / gravity) * LEAF.glides, LEAF.quick * dt), y: toward(v.y, -LEAF.sinks, LEAF.quick * dt) };
    },
  });
}

/** Seen from its side and a little from above: a flat top to stand on, and lobes along its lower edge. */
function leafArt(w, h, color) {
  const top = [[0.5, 0.05], [0.44, 0.42], [-0.44, 0.42], [-0.5, 0.05]];
  const low = [[-0.42, -0.6], [-0.33, -0.35], [-0.22, -1.25], [-0.1, -0.55], [0.02, -1.5], [0.13, -0.55], [0.25, -1.15], [0.34, -0.35], [0.43, -0.55]];
  const art = outlinedShape([...low, ...top].map(([px, py]) => ({ x: px * w, y: py * h })), color, { movable: true, line: 0.11, inner: 0.04, gap: 0.1 });
  const vein = (points, width) => {
    const mesh = new Mesh(lineGeometry(points.map(([px, py]) => ({ x: px * w, y: py * h })), width), lineMaterial(INK));
    mesh.position.z = 0.015;
    art.add(mesh);
  };
  vein([[-0.44, 0], [0, -0.12], [0.44, 0], [0.56, 0.3], [0.62, 0.9]], 0.07);
  for (const px of [-0.22, 0.02, 0.25]) vein([[px + 0.07, -0.08], [px + 0.01, -0.85]], 0.045);
  return art;
}

/**
 * A big balloon of a parade, a block with `parade: 'turkey'`, 'pumpkin' or 'pie': { x, y, w, h, color, speed, to, tie, lock }. It floats at its height
 * and gives way a little under the player. Once they stand on it, it flies off with `speed`. Once its middle is at x = `to` it slows down, which takes about 3 metres more at a speed of 4.
 * `tie` is where its rope is made fast, [x, y]. With a `lock` it needs the key of that color, or its scales have to be down.
 */
export function makeParade({ x, y, w, h, parade, color = ORANGE, speed = 3, to = null, tie = null, lock = null }, tools) {
  // Rounded, but nearly flat on top, so that nobody slides off.
  const outline = Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2).map((t) => {
    const round = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
    return { x: (round(Math.cos(t)) * w) / 2, y: (round(Math.sin(t)) * h) / 2 };
  });
  const art = paradeArt({ w, h, parade, color, outline });
  const rope = tie && new Mesh(lineGeometry([{ x: 0, y: -h / 2 }, { x: (tie[0] - x) * 0.4 + 0.15, y: (tie[1] - y - h / 2) / 2 }, { x: tie[0] - x, y: tie[1] - y }], 0.09), lineMaterial(INK));
  if (rope) {
    rope.position.z = -0.6;
    art.add(rope);
  }
  const way = Math.sign(speed) || 1;
  const thing = ride({ x, y }, outline, art, tools, {
    isTied: (isOpen) => lock !== null && !isOpen(lock),
    move(dt, { at, v, isLoose }) {
      const goal = isLoose && (to === null || (to - at.x) * way > 0) ? speed : 0;
      return { x: toward(v.x, goal, BALLOON.quick * dt), y: v.y + ((y - at.y) * BALLOON.springs - v.y * BALLOON.calms) * dt };
    },
  });
  // The rope is gone once it is seen to have left, in a replay too.
  if (rope) thing.animate = () => (rope.visible = Math.abs(art.position.x - x) < 0.4);
  return thing;
}

function paradeArt({ w, h, parade, color, outline }) {
  const art = new Group();
  const put = (object, z) => {
    object.position.z = z;
    art.add(object);
  };
  const [a, b] = [w / 2, h / 2];
  const at = (points) => points.map(([px, py]) => ({ x: px * a, y: py * b }));
  const line = (points, width, tint, z = 0.03) => put(new Mesh(lineGeometry(at(points), width), lineMaterial(tint)), z);
  const shape = (points, tint, z) => put(outlinedShape(at(points), tint, { movable: true, line: 0.13, inner: 0.045, gap: 0.13 }), z);
  if (parade === 'turkey') {
    // Its tail stands up behind the rider.
    [APPLE, DOOR, ORANGE, GRASS, APPLE].forEach((tint, i) => {
      const t = 1.75 + i * 0.3;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      const long = 1.35 * b + 0.7;
      put(outlinedShape([[0, -0.18], [0.75, -0.36], [1, -0.2], [1, 0.2], [0.75, 0.36], [0, 0.18]].map(([u, v]) => ({ x: -a * 0.72 + c * u * long - s * v * 1.1, y: s * u * long + c * v * 1.1 })), tint, { movable: true, line: 0.12, inner: 0.045, gap: 0.12 }), -0.3 + i * 0.02);
    });
    shape([[0.86, -0.1], [1.14, 0], [1.2, 0.85], [1.34, 1.1], [1.3, 1.5], [1.13, 1.6], [0.98, 1.42], [0.96, 0.8]], 0xb5703c, -0.1);
    line([[1.33, 1.3], [1.5, 1.22]], 0.3, INK, -0.04);
    line([[1.33, 1.3], [1.49, 1.225]], 0.16, DOOR, -0.03);
    line([[1.33, 1.05], [1.35, 0.75]], 0.24, APPLE, -0.02);
    line([[1.17, 1.38], [1.17, 1.385]], 0.17, INK, -0.02);
  }
  if (parade === 'pumpkin') {
    line([[-0.02, 0.95], [-0.05, 1.22], [0.05, 1.32]], 0.42, INK, -0.05);
    line([[-0.02, 0.95], [-0.05, 1.22], [0.05, 1.32]], 0.24, GRASS, -0.04);
  }
  put(outlinedShape(outline, color, { movable: true, line: 0.15, inner: 0.05, gap: 0.16 }), 0);
  if (parade === 'turkey') line([[-0.55, 0.2], [-0.3, -0.35], [0.15, -0.4], [0.4, -0.05]], 0.13, INK);
  if (parade === 'pumpkin') for (const px of [-0.62, -0.24, 0.24, 0.62]) line(Array.from({ length: 9 }, (_, i) => i / 4 - 1).map((t) => [px * (0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - t * t))), t * 0.86]), 0.07, INK);
  if (parade === 'pie') {
    line([[-0.96, 0.1], [0.96, 0.1]], 0.1, INK);
    for (let i = 0; i < 7; i++) line([[-0.84 + i * 0.28, 0.1], [-0.84 + i * 0.28, 0.34]], 0.34, DOOR);
    line([[-0.7, -0.4], [0.7, -0.4]], 0.06, INK);
  }
  // Where the light falls on it, and the seam that says it is full of air.
  line([[-0.86, 0.25], [-0.8, 0.55], [-0.66, 0.74]], 0.12, 0xffffff);
  const patch = new Mesh(fillGeometry(at([[0.62, -0.5], [0.74, -0.5], [0.74, -0.26], [0.62, -0.26]])), lineMaterial(0xffffff));
  put(patch, 0.03);
  return art;
}
