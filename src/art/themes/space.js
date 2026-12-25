import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShapeGeometry, Shape, Vector2 } from 'three';
import { WAYS } from '../../core/gravity.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../lines.js';
import { containsPoint } from '../../ink/geometry.js';
import { APPLE, DOOR, INK } from '../palette.js';

/*
 * What the pages of Outer space look like: a violet sky, far worlds and shooting stars, and what grows on the near ones.
 *
 * Settings: `far: [{ x, y, r, kind, color }]` are worlds in the background, of the kind 'moon', 'ringed', 'earth' or 'sun'.
 * `rooms: [{ x, y, w, h }]` are the inside of a space station, with (x, y) the lower left corner, and `windows: [{ x, y, r }]` in them.
 * `shooting: 0` has no shooting stars, and `arrows: false` doesn't show which way things fall in the level's zones.
 */

const WAY_COLORS = { up: 0xff8fc0, down: 0x4f8fd8, left: 0x3f9d4a, right: 0xf2a032 };
const [FAR, ROOM, ARROWS] = [-7, -6, -3];

const add = (parent, geometry, color, z = 0) => {
  const mesh = new Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  parent.add(mesh);
  return mesh;
};
const circle = (x, y, r, n = 30, squeeze = 1) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: x + Math.cos(t) * r, y: y + Math.sin(t) * r * squeeze }));
const line = (parent, points, width, color, z, closed = false) => add(parent, lineGeometry(points.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p)), width, { closed }), color, z);
const tint = (color, opacity) => new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
/** The same number between 0 and 1 for the same seed. */
const chance = (seed) => {
  const s = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A world far away. */
function farWorld({ x, y, r, kind = 'moon', color }) {
  const group = new Group();
  const colors = { moon: 0xd5d8e6, ringed: 0xf2b46a, earth: 0x6db6ea, sun: DOOR };
  const own = color ?? colors[kind];
  const ringAt = (from, to, far) => Array.from({ length: 33 }, (_, i) => from + ((to - from) * i) / 32).map((t) => ({ x: Math.cos(t) * r * far, y: Math.sin(t) * r * far * 0.26 }));
  if (kind === 'ringed') for (const [far, wide, tone, z] of [[1.75, 0.34, INK, -0.02], [1.75, 0.25, 0xe88f8f, -0.01], [1.42, 0.2, INK, -0.02], [1.42, 0.12, own, -0.01]]) line(group, ringAt(0, Math.PI, far), wide * Math.sqrt(r) * 0.8, tone, z);
  if (kind === 'sun') {
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * Math.PI * 2;
      line(group, [[Math.cos(t) * r * 1.18, Math.sin(t) * r * 1.18], [Math.cos(t) * r * (1.38 + 0.14 * (i % 2)), Math.sin(t) * r * (1.38 + 0.14 * (i % 2))]], 0.16, INK, 0);
    }
  }
  const body = outlinedShape(circle(0, 0, r, 48), own, { movable: true, line: 0.14, inner: 0.05, gap: 0.16 });
  group.add(body);
  if (kind === 'moon') for (const [cx, cy, cr] of [[-0.35, 0.3, 0.2], [0.3, 0.45, 0.12], [0.25, -0.2, 0.26], [-0.4, -0.42, 0.13], [0.62, 0.1, 0.08]]) line(group, circle(cx * r, cy * r, cr * r, 20, 0.85), 0.07, INK, 0.03, true);
  if (kind === 'ringed') {
    for (const at of [-0.45, -0.1, 0.35]) line(group, [-1, -0.5, 0, 0.5, 1].map((k) => [k * r * 0.9 * Math.sqrt(1 - at * at), at * r - 0.12 * r * (1 - k * k)]), 0.06, INK, 0.03);
    for (const [far, wide, tone, z] of [[1.75, 0.34, INK, 0.04], [1.75, 0.25, 0xe88f8f, 0.05], [1.42, 0.2, INK, 0.04], [1.42, 0.12, own, 0.05]]) line(group, ringAt(Math.PI, Math.PI * 2, far), wide * Math.sqrt(r) * 0.8, tone, z);
    group.rotation.z = 0.3;
  }
  if (kind === 'earth') {
    const lands = [[[-0.62, 0.42], [-0.3, 0.72], [0.02, 0.6], [-0.12, 0.3], [-0.34, 0.16], [-0.28, -0.1], [-0.5, 0.05]], [[-0.2, -0.12], [0.06, -0.2], [0.02, -0.52], [-0.12, -0.74], [-0.24, -0.42]], [[0.32, 0.5], [0.62, 0.44], [0.74, 0.1], [0.56, -0.3], [0.38, -0.12], [0.24, 0.16]]];
    for (const land of lands) {
      const points = land.map(([px, py]) => ({ x: px * r, y: py * r })).reverse();
      add(group, fillGeometry(points), 0x74bf5c, 0.03);
      line(group, points, 0.07, INK, 0.04, true);
    }
  }
  group.position.set(x, y, FAR);
  return group;
}

/** Stars that shoot over the page now and then. */
function shootingStars({ left, right, bottom, top }) {
  const group = new Group();
  const star = new Group();
  line(star, [[0, 0], [2.8, 0.9]], 0.16, 0xfff3c4, 0);
  line(star, [[0, 0], [1.4, 0.45]], 0.24, 0xffffff, 0.01);
  star.visible = false;
  star.position.z = FAR + 0.4;
  group.add(star);
  let time = 0;
  const render = (dt, player) => {
    time += dt;
    const turn = Math.floor(time / 5.5);
    const age = time - turn * 5.5;
    star.visible = age < 1.1 && turn > 0;
    if (!star.visible) return;
    const x = Math.min(right - 2, Math.max(left + 2, player.x + (chance(turn) - 0.3) * 18));
    const y = Math.min(top - 1, Math.max(bottom + 6, player.y + 3 + chance(turn + 0.5) * 5));
    star.position.x = x + 6 - age * 15;
    star.position.y = y + 2 - age * 4.8;
    star.scale.setScalar(Math.sin(Math.min(1, age / 1.1) * Math.PI) * 0.9 + 0.1);
  };
  return { group, render };
}

/** What is on a near world: craters in its ground, and something that stands on it all the way around. */
function nearWorld({ x, y, r }, { color, points }, others, k) {
  const group = new Group();
  add(group, fillGeometry(points.map((p) => ({ x: p.x - x, y: p.y - y }))), color, 0.01).material = tint(color, 0.34);
  /** Whether something of this size lies on it, and not in a ravine or over a pit. */
  const isOn = (px, py, room) => [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].every(([dx, dy]) => containsPoint(points, { x: x + px + dx, y: y + py + dy }) && !others.some((solid) => containsPoint(solid.points, { x: x + px + dx, y: y + py + dy })));
  const dark = 0x000000;
  const craters = Math.max(4, Math.round(r * 1.6));
  for (let i = 0; i < craters; i++) {
    const t = ((i + chance(k * 9 + i) * 0.7) / craters) * Math.PI * 2;
    const size = 0.28 + 0.5 * chance(k * 5 + i + 0.3) * Math.min(1.3, r / 5);
    const far = (r - size - 0.55) * Math.sqrt(0.3 + 0.7 * chance(k + i * 3.1));
    if (!isOn(Math.cos(t) * far, Math.sin(t) * far, size + 0.3)) continue;
    const ring = new Mesh(new ShapeGeometry(new Shape(circle(0, 0, size, 20, 0.7).map((p) => new Vector2(p.x, p.y)))), tint(dark, 0.09));
    ring.position.set(Math.cos(t) * far, Math.sin(t) * far, 0.02);
    ring.rotation.z = t - Math.PI / 2;
    const edge = line(group, circle(0, 0, size, 20, 0.7), 0.07, INK, 0.03, true);
    edge.position.set(Math.cos(t) * far, Math.sin(t) * far, 0.03);
    edge.rotation.z = t - Math.PI / 2;
    group.add(ring);
  }
  const count = Math.round(r * 2.6);
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.6 * chance(k * 3 + i * 1.7)) / count) * Math.PI * 2;
    if (!isOn(Math.cos(t) * (r - 0.3), Math.sin(t) * (r - 0.3), 0.1)) continue;
    const plant = new Group();
    const kind = Math.floor(chance(k * 2.3 + i) * 4);
    if (k % 3 === 0) pebble(plant, 0.12 + 0.12 * chance(i));
    else if (k % 3 === 1) (kind ? sprout : pebble)(plant, 0.16 + 0.1 * chance(i + 4), color);
    else (kind > 1 ? crystal : pebble)(plant, 0.17 + 0.1 * chance(i + 7), color);
    plant.position.set(Math.cos(t) * r, Math.sin(t) * r, -0.5);
    plant.rotation.z = t - Math.PI / 2;
    group.add(plant);
  }
  group.position.set(x, y, 0);
  return group;
}

function pebble(parent, r) {
  const points = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI).map((t) => ({ x: Math.cos(t) * r * 1.3, y: Math.sin(t) * r * (0.9 + 0.15 * Math.sin(t * 5)) }));
  add(parent, fillGeometry(points), 0xd9dbe6, 0);
  line(parent, points, 0.06, INK, 0.01);
}

/** A stalk with a ball on it. */
function sprout(parent, r, color) {
  const high = r * 2.6;
  line(parent, [[0, 0], [r * 0.3, high * 0.5], [0.02, high]], 0.06, INK, 0);
  add(parent, fillGeometry(circle(0.02, high + r * 0.5, r * 0.62, 14)), color, 0.01);
  line(parent, circle(0.02, high + r * 0.5, r * 0.62, 14), 0.05, INK, 0.02, true);
}

function crystal(parent, r, color) {
  for (const [at, high, lean] of [[-r * 0.6, 1.5, -0.25], [r * 0.5, 1.2, 0.3], [0, 2.5, 0.02]]) {
    const points = [{ x: at - r * 0.4, y: 0 }, { x: at + r * 0.4, y: 0 }, { x: at + r * 0.4 + lean * r, y: high * r * 0.75 }, { x: at + lean * r * 1.6, y: high * r }, { x: at - r * 0.4 + lean * r, y: high * r * 0.7 }];
    add(parent, fillGeometry(points), color, 0.01);
    line(parent, points, 0.05, INK, 0.02, true);
  }
}

/** The inside of a station: panels, and what is behind the windows. */
function room({ x, y, w, h }) {
  const group = new Group();
  const wall = new Mesh(new PlaneGeometry(w, h), tint(0xe9ecf6, 0.82));
  wall.position.set(x + w / 2, y + h / 2, 0);
  group.add(wall);
  const faint = 0xb4bdd6;
  const columns = Math.max(1, Math.round(w / 3.4));
  const rows = Math.max(1, Math.round(h / 3));
  for (let i = 1; i < columns; i++) line(group, [[x + (w * i) / columns, y], [x + (w * i) / columns, y + h]], 0.05, faint, 0.01);
  for (let i = 1; i < rows; i++) line(group, [[x, y + (h * i) / rows], [x + w, y + (h * i) / rows]], 0.05, faint, 0.01);
  for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) for (const [a, b] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
    line(group, [[x + (w * (i + (a < 0 ? 1 : 0))) / columns + a, y + (h * (k + (b < 0 ? 1 : 0))) / rows + b]], 0.1, faint, 0.01);
  }
  group.position.z = ROOM;
  return group;
}

function porthole({ x, y, r = 1.1 }, k) {
  const group = new Group();
  add(group, fillGeometry(circle(0, 0, r, 36)), 0x4a4f94, 0);
  for (let i = 0; i < 9; i++) {
    const t = chance(k * 7 + i) * 6.3;
    const far = r * 0.8 * Math.sqrt(chance(k * 3 + i + 0.4));
    line(group, [[Math.cos(t) * far, Math.sin(t) * far]], 0.06 + 0.07 * chance(i + k), 0xfff3c4, 0.01);
  }
  line(group, circle(0, 0, r, 36), 0.3, INK, 0.02, true);
  line(group, circle(0, 0, r, 36), 0.17, 0x9fb2c8, 0.03, true);
  line(group, [[-r * 0.55, r * 0.2], [-r * 0.2, r * 0.55]], 0.08, 0xffffff, 0.02);
  group.position.set(x, y, ROOM + 0.3);
  return group;
}

/** Arrows that drift the way that things fall in a zone. */
function zoneArt({ x, y, w, h, way }) {
  const group = new Group();
  const color = WAY_COLORS[way];
  const sheet = new Mesh(new PlaneGeometry(w, h), tint(color, 0.13));
  sheet.position.set(x + w / 2, y + h / 2, -0.1);
  group.add(sheet);
  const { x: dx, y: dy } = WAYS[way];
  const [long, wide] = dx ? [w, h] : [h, w];
  const step = 2.6;
  const [n, m] = [Math.max(1, Math.round(long / step)), Math.max(1, Math.round(wide / step))];
  const arrows = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
    const mesh = new Mesh(lineGeometry([[-0.34, 0.24], [0, -0.12], [0.34, 0.24]].map(([px, py]) => ({ x: px, y: py })), 0.13), tint(color, 0.6));
    mesh.rotation.z = Math.atan2(dx, -dy);
    group.add(mesh);
    arrows.push({ mesh, along: ((i + (k % 2) * 0.5) / n) * long, across: ((k + 0.5) / m) * wide });
  }
  group.position.z = ARROWS;
  let time = 0;
  const render = (dt) => {
    time += dt;
    for (const { mesh, along, across } of arrows) {
      const at = (along + time * 1.1) % long;
      const edge = Math.min(1, Math.min(at, long - at) / 0.8);
      mesh.material.opacity = 0.62 * edge;
      if (dx) mesh.position.set(dx > 0 ? x + at : x + w - at, y + across, 0);
      else mesh.position.set(x + across, dy > 0 ? y + at : y + h - at, 0);
    }
  };
  render(0);
  return { group, render };
}

/** A glass bubble around the player's head, with an antenna. */
function helmet() {
  const group = new Group();
  const glass = new Mesh(new ShapeGeometry(new Shape(circle(0, 0, 0.36, 28).map((p) => new Vector2(p.x, p.y)))), tint(0xbfe6fb, 0.32));
  group.add(glass);
  line(group, circle(0, 0, 0.36, 28), 0.075, INK, 0.01, true);
  line(group, circle(0, 0, 0.36, 28), 0.03, 0xffffff, 0.02, true);
  line(group, [[-0.22, 0.12], [-0.12, 0.23]], 0.05, 0xffffff, 0.02);
  line(group, [[0.13, 0.33], [0.2, 0.52]], 0.05, INK, 0.01);
  line(group, [[0.2, 0.55]], 0.13, INK, 0.01);
  line(group, [[0.2, 0.55]], 0.075, APPLE, 0.02);
  group.position.z = 3.6;
  const render = (_dt, { x, y, turn = 0, head = null }) => {
    group.visible = Boolean(head);
    if (!head) return;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    group.position.x = x + head.x * cos - head.y * sin;
    group.position.y = y + head.x * sin + head.y * cos;
    group.rotation.z = turn;
  };
  return { group, render };
}

const ring = (x, y, r, n = 20, squeeze = 1) => Array.from({ length: n + 1 }, (_, i) => (i / n) * Math.PI * 2 + 0.4).map((t) => [x + Math.cos(t) * r, y + Math.sin(t) * r * squeeze]);
const star = Array.from({ length: 6 }, (_, i) => Math.PI / 2 + (i * Math.PI * 4) / 5).map((t) => [Math.cos(t) * 0.52, Math.sin(t) * 0.52]);

/** Scribbles, as in src/visuals/doodles.js. */
const DOODLES = [
  // a flying saucer
  { move: 'fly', color: 0x5b4fae, lines: [ring(0, -0.05, 0.62, 24, 0.3), [[-0.3, 0.08], [-0.22, 0.34], [0, 0.44], [0.22, 0.34], [0.3, 0.08]], [[-0.3, -0.24], [-0.4, -0.5]], [[0, -0.26], [0, -0.55]], [[0.3, -0.24], [0.4, -0.5]]], eyes: [[-0.09, 0.2], [0.09, 0.2]] },
  { move: 'spin', color: 0x5b4fae, lines: [star] },
  // somebody green
  { move: 'hop', color: 0x2f8a50, lines: [[[-0.42, 0.2], [-0.3, 0.46], [0, 0.54], [0.3, 0.46], [0.42, 0.2], [0.2, -0.2], [0, -0.3], [-0.2, -0.2], [-0.42, 0.2]], [[-0.12, 0.52], [-0.24, 0.76]], [[0.12, 0.52], [0.24, 0.76]], [[-0.1, -0.08], [0, -0.13], [0.1, -0.08]], [[-0.1, -0.28], [-0.14, -0.62]], [[0.1, -0.28], [0.14, -0.62]]], eyes: [[-0.16, 0.14], [0.16, 0.14]] },
  // a rocket
  { move: 'sway', color: 0xc24a62, lines: [[[-0.2, -0.4], [-0.24, 0.15], [0, 0.65], [0.24, 0.15], [0.2, -0.4], [-0.2, -0.4]], [[-0.22, -0.1], [-0.44, -0.5], [-0.2, -0.4]], [[0.22, -0.1], [0.44, -0.5], [0.2, -0.4]], ring(0, 0.14, 0.1, 10), [[-0.1, -0.42], [0, -0.72], [0.1, -0.42]]] },
  // a planet with a ring
  { move: 'spin', color: 0x5b4fae, lines: [ring(0, 0, 0.34), ring(0, 0, 0.62, 26, 0.24)] },
];

/** Bare rock with a stone here and there. */
function rubble(k) {
  const group = new Group();
  if (k % 3 === 0) pebble(group, 0.13 + 0.03 * (k % 4));
  return group;
}

/** A ball from the golf course on the moon. */
function golfBall(art, { r }) {
  for (const child of art.children) child.visible = false;
  add(art, fillGeometry(circle(0, 0, r - 0.05, 40)), 0xffffff, 0.02);
  line(art, circle(0, 0, r - 0.06, 40), 0.13, INK, 0.05, true);
  for (let row = -3; row <= 3; row++) for (let k = -3; k <= 3; k++) {
    const [x, y] = [(k + (row % 2 ? 0.5 : 0)) * r * 0.36, row * r * 0.3];
    if (Math.hypot(x, y) < r * 0.78) line(art, [[x, y]], r * 0.13, 0xb9bed0, 0.03);
  }
}

/** A small moon of cheese-coloured rock, with craters. */
function moonlet(art, { r }) {
  for (const child of art.children) child.visible = false;
  add(art, fillGeometry(circle(0, 0, r - 0.05, 40)), 0xf3dc8c, 0.02);
  line(art, circle(0, 0, r - 0.06, 40), 0.14, INK, 0.05, true);
  for (const [x, y, size] of [[-0.3, 0.35, 0.24], [0.4, 0.1, 0.18], [-0.1, -0.45, 0.2], [0.3, 0.6, 0.1], [-0.65, -0.1, 0.1]]) {
    add(art, fillGeometry(circle(x * r, y * r, size * r, 18)), 0xdcbd62, 0.03);
    line(art, circle(x * r, y * r, size * r, 18), 0.06, INK, 0.04, true);
  }
}

export const space = {
  costumes: { golfBall, moonlet },
  sky: { amount: 0.95, low: 0xd9b8ec, high: 0x6a68b8, stars: 0xfff3c4 },
  doodles: DOODLES,
  tuft: rubble,
  door({ width, height, locked }) {
    const leaf = new Group();
    if (!locked) {
      add(leaf, fillGeometry(circle(width / 2, height * 0.7, 0.27, 24)), 0x8fd0f2, 0.04);
      line(leaf, circle(width / 2, height * 0.7, 0.27, 24), 0.1, INK, 0.05, true);
      line(leaf, [[width / 2 - 0.14, height * 0.7 + 0.03], [width / 2 - 0.05, height * 0.7 + 0.13]], 0.05, 0xffffff, 0.05);
    }
    const frame = new Group();
    line(frame, [[0, height + 0.05], [0, height + 0.55]], 0.08, INK, 0);
    for (const [width2, color, z] of [[0.3, INK, 0.01], [0.19, APPLE, 0.02]]) line(frame, [[0, height + 0.62]], width2, color, z);
    for (const side of [-1, 1]) line(frame, [0.5, 0.2, -0.2, -0.5].map((t) => [side * (0.18 + 0.12 * Math.cos(t * 2)), height + 0.62 + 0.4 * t]), 0.05, INK, 0.01);
    return { leaf, frame };
  },
  scene(settings, data) {
    const group = new Group();
    const renders = [];
    const live = ({ group: art, render }) => {
      group.add(art);
      renders.push(render);
    };
    for (const spec of settings.far ?? []) group.add(farWorld(spec));
    for (const spec of settings.rooms ?? []) group.add(room(spec));
    (settings.windows ?? []).forEach((spec, k) => group.add(porthole(spec, k + 1)));
    if (settings.shooting !== 0) live(shootingStars(data.bounds ?? { left: -20, right: 40, bottom: -5, top: 25 }));
    if (settings.arrows !== false) for (const zone of data.zones ?? []) live(zoneArt(zone));
    // Worlds come in the level's order of solids, and each has the color of its own.
    (data.planets ?? []).forEach((planet, k) => {
      const solid = data.solids.find(({ points }) => points.length > 20 && Math.abs(Math.hypot(points[0].x - planet.x, points[0].y - planet.y) - planet.r) < 0.6 && Math.abs(Math.hypot(points[8].x - planet.x, points[8].y - planet.y) - planet.r) < 0.6);
      if (solid) group.add(nearWorld(planet, solid, data.solids.filter((one) => one !== solid), k));
    });
    live(helmet());
    return { group, render: (dt, player) => renders.forEach((render) => render(dt, player)) };
  },
};
