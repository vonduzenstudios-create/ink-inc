import { Group, Mesh, MeshBasicMaterial } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../lines.js';
import { DOOR, GRASS, INK, WOOD } from '../palette.js';
import { eggArt, eggOutline, EGG_COLORS } from '../../core/easter/eggArt.js';

/*
 * What the pages of Easter egg hunt look like: a morning in spring, with hills, trees in blossom, tulips and butterflies.
 *
 * Settings: `horizon` is how high the hills in the background begin, 0 without one, and `horizon: null` has none.
 * `trees: [{ x, y, size }]` stand on the ground at (x, y). `burrows: [{ x, y, w, h }]` are rooms in the earth, with (x, y)
 * the lower left corner. `indoors: { x, y, w, h }` is the hall of a chocolate factory instead of all that.
 */

const [HILLS, WALLS, PIPES, TREES, PETALS] = [-7.6, -7, -6.4, -5, 4.6];
const PINK = 0xff8fc0;
const BLOSSOM = [0xffb3d3, 0xffc9df, 0xff9cc6];
const TULIPS = [0xe5484d, PINK, DOOR, 0xb06fd8, 0xf0843a];
const COCOA = 0x8a5a3c;
const EDGE = 12; // metres that the hills go on past the page

/** The same number between 0 and 1 for the same seed. */
const chance = (seed) => {
  const s = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const toPoint = (p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p);
const add = (parent, geometry, color, z = 0, opacity = 1) => {
  const mesh = new Mesh(geometry, opacity < 1 ? new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }) : lineMaterial(color));
  mesh.position.z = z;
  parent.add(mesh);
  return mesh;
};
const line = (parent, points, width, color, z, closed = false) => add(parent, lineGeometry(points.map(toPoint), width, { closed }), color, z);
const fill = (parent, points, color, z, opacity) => add(parent, fillGeometry(points.map(toPoint)), color, z, opacity);
const circle = (x, y, r, n = 24, squeeze = 1) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: x + Math.cos(t) * r, y: y + Math.sin(t) * r * squeeze }));
const box = ({ x, y, w, h }) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** Rolling hills behind everything, each row paler than the one before it. */
function hills({ left, right }, horizon) {
  const group = new Group();
  const rows = [
    { high: 6.4, wave: 2.1, long: 0.13, shift: 1.2, color: 0xa9d8c4, opacity: 0.34 },
    { high: 3.9, wave: 1.5, long: 0.2, shift: 4, color: 0x9ed48a, opacity: 0.36 },
    { high: 1.9, wave: 0.8, long: 0.31, shift: 2.4, color: 0x7fc46c, opacity: 0.36 },
  ];
  rows.forEach(({ high, wave, long, shift, color, opacity }, i) => {
    const from = left - EDGE;
    const n = Math.ceil((right - left + 2 * EDGE) / 0.8);
    const top = Array.from({ length: n + 1 }, (_, k) => from + k * 0.8).map((x) => [x, horizon + high + wave * (Math.sin(x * long + shift) * 0.7 + Math.sin(x * long * 2.3 + shift * 2) * 0.3)]);
    fill(group, [[from, horizon], [top.at(-1)[0], horizon], ...[...top].reverse()], color, i * 0.05, opacity);
    line(group, top, 0.05, color, i * 0.05 + 0.02);
  });
  group.position.z = HILLS;
  return group;
}

/** A tree in blossom, which sways a little. */
function tree({ x, y, size = 1 }, k) {
  const group = new Group();
  const trunk = [[-0.24, 0], [0.24, 0], [0.16, 0.9], [0.14, 1.9], [-0.12, 1.9], [-0.14, 0.9]];
  fill(group, trunk, WOOD, 0);
  line(group, trunk, 0.09, INK, 0.01, true);
  const crown = new Group();
  crown.position.y = 1.7;
  group.add(crown);
  const puffs = [[-0.95, 0.5, 0.78], [0.95, 0.55, 0.8], [0, 0.35, 0.85], [-0.55, 1.25, 0.8], [0.6, 1.3, 0.78], [0, 1.85, 0.72]];
  for (const [px, py, r] of puffs) line(crown, circle(px, py, r), 0.17, INK, 0.02, true);
  puffs.forEach(([px, py, r], i) => fill(crown, circle(px, py, r), BLOSSOM[(i + k) % BLOSSOM.length], 0.03 + i * 0.001));
  for (let i = 0; i < 16; i++) {
    const [px, py, r] = puffs[i % puffs.length];
    const t = chance(k * 13 + i) * 6.3;
    const far = r * 0.75 * Math.sqrt(chance(k * 7 + i + 0.5));
    line(crown, [[px + Math.cos(t) * far, py + Math.sin(t) * far]], 0.1 + 0.06 * (i % 3), i % 4 ? 0xffffff : 0xe8619c, 0.05);
  }
  group.position.set(x, y, TREES);
  group.scale.setScalar(size);
  let time = k * 2;
  return { group, render: (dt) => { time += dt; crown.rotation.z = 0.025 * Math.sin(time * 0.9); } };
}

/** Petals that the wind carries over the part of the page where the player is. */
function petals() {
  const group = new Group();
  const [wide, high] = [34, 18];
  const all = Array.from({ length: 20 }, (_, i) => {
    const mesh = fill(group, [[-0.13, 0], [0, -0.07], [0.15, 0], [0, 0.08]], BLOSSOM[i % BLOSSOM.length], 0);
    return { mesh, x: chance(i) * wide, y: chance(i + 0.4) * high, fast: 0.6 + 0.7 * chance(i + 0.8) };
  });
  group.position.z = PETALS;
  let time = 0;
  const around = (v, size) => ((v % size) + size) % size;
  const render = (dt, { x, y }) => {
    time += dt;
    for (const { mesh, x: px, y: py, fast } of all) {
      mesh.position.x = x - wide / 2 + around(px + time * fast * 1.3 - x, wide);
      mesh.position.y = y - high / 2 + around(py - time * fast * 0.8 - y, high) + 0.3 * Math.sin(time * 1.4 * fast + px);
      mesh.rotation.z = time * fast * 1.6 + px;
      mesh.scale.y = Math.cos(time * 2.1 * fast + py);
    }
  };
  return { group, render };
}

/** Butterflies that flutter about, and away from whoever comes near. */
function butterfly(home, color, k) {
  const group = new Group();
  const wings = [-1, 1].map((side) => {
    const wing = new Group();
    for (const [px, py, r] of [[0.17, 0.12, 0.17], [0.13, -0.11, 0.12]]) {
      line(wing, circle(side * px, py, r, 14), 0.06, INK, 0, true);
      fill(wing, circle(side * px, py, r, 14), color, 0.01);
      line(wing, [[side * (px + 0.02), py]], r * 0.6, 0xffffff, 0.02);
    }
    group.add(wing);
    return wing;
  });
  line(group, [[0, -0.17], [0, 0.15]], 0.07, INK, 0.03);
  for (const side of [-1, 1]) line(group, [[0, 0.15], [side * 0.06, 0.27]], 0.03, INK, 0.03);
  const at = { ...home };
  let time = k * 5;
  let scared = 0;
  const render = (dt, player) => {
    time += dt;
    if (Math.hypot(player.x - at.x, player.y - at.y) < 2) scared = 2.5;
    scared = Math.max(0, scared - dt);
    const goal = { x: home.x + 2.2 * Math.sin(time * 0.43), y: home.y + 0.6 * Math.sin(time * 0.9 + k) + (scared ? 3 : 0) };
    const share = 1 - Math.exp(-dt * (scared ? 2.4 : 0.9));
    at.x += (goal.x - at.x) * share;
    at.y += (goal.y - at.y) * share;
    group.position.set(at.x, at.y + 0.08 * Math.sin(time * 9), -2.6);
    group.rotation.z = 0.25 * Math.sin(time * 1.1);
    for (const wing of wings) wing.scale.x = 0.25 + 0.75 * Math.abs(Math.cos(time * (scared ? 14 : 8)));
  };
  return { group, render };
}

/** A room in the earth, with roots that hang into it and a lantern. */
function burrowRoom(room, k) {
  const group = new Group();
  const { x, y, w, h } = room;
  fill(group, box(room), 0x8f6747, 0, 0.3);
  for (let i = 0; i < w / 1.6; i++) {
    const at = x + 0.6 + i * 1.6 + 0.7 * chance(k * 5 + i);
    const long = 0.3 + 0.9 * chance(k * 3 + i);
    line(group, [[at, y + h], [at + 0.12, y + h - long * 0.5], [at - 0.06 + 0.2 * chance(i), y + h - long]], 0.07, 0x7a5638, 0.02);
  }
  for (let i = 0; i < w * 0.7; i++) line(group, [[x + 0.4 + (w - 0.8) * chance(k * 9 + i), y + 0.4 + (h - 0.8) * chance(k * 11 + i)]], 0.1 + 0.12 * chance(i), 0xb08a6c, 0.01);
  const lamp = { x: x + w * 0.5, y: y + h - 1.15 };
  for (const [r, opacity] of [[2.6, 0.1], [1.7, 0.14], [0.95, 0.2]]) fill(group, circle(lamp.x, lamp.y, r, 30), 0xffe08a, 0.03, opacity);
  line(group, [[lamp.x, y + h], [lamp.x, lamp.y + 0.3]], 0.05, INK, 0.05);
  fill(group, circle(lamp.x, lamp.y, 0.22, 16, 1.2), 0xffd45c, 0.05);
  line(group, circle(lamp.x, lamp.y, 0.22, 16, 1.2), 0.07, INK, 0.06, true);
  for (const dy of [0.29, -0.29]) line(group, [[lamp.x - 0.14, lamp.y + dy], [lamp.x + 0.14, lamp.y + dy]], 0.12, INK, 0.07);
  group.position.z = WALLS;
  return group;
}

/** A cogwheel on the wall of the factory. */
function cog(x, y, r, color, way) {
  const teeth = Math.round(r * 9);
  const points = Array.from({ length: teeth * 4 }, (_, i) => {
    const t = (i / (teeth * 4)) * Math.PI * 2;
    const far = i % 4 < 2 ? r : r * 0.82;
    return { x: Math.cos(t) * far, y: Math.sin(t) * far };
  });
  const art = new Group();
  fill(art, points, color, 0);
  line(art, points, 0.08, INK, 0.01, true);
  line(art, circle(0, 0, r * 0.3, 18), 0.08, INK, 0.02, true);
  for (let i = 0; i < 5; i++) line(art, [[Math.cos(i * 1.257) * r * 0.42, Math.sin(i * 1.257) * r * 0.42], [Math.cos(i * 1.257) * r * 0.68, Math.sin(i * 1.257) * r * 0.68]], 0.08, INK, 0.02);
  art.position.set(x, y, 0);
  return { group: art, render: (dt) => { art.rotation.z += (way * dt * 0.9) / r; } };
}

/** The hall of the factory: tiles, pipes full of chocolate that drip, cogwheels, and moulds for eggs on a shelf. */
function factory(room) {
  const group = new Group();
  const { x, y, w, h } = room;
  const wall = new Group();
  fill(wall, box(room), 0xffe9d6, 0, 0.75);
  const low = 1.5; // the tiles go up to there
  fill(wall, box({ x, y, w, h: low }), 0xffc4d9, 0.01, 0.55);
  line(wall, [[x, y + low], [x + w, y + low]], 0.09, 0xd98fae, 0.02);
  for (let i = 1; i < w / 1.5; i++) line(wall, [[x + i * 1.5, y], [x + i * 1.5, y + low]], 0.04, 0xe8a9c2, 0.02);
  line(wall, [[x, y + low / 2], [x + w, y + low / 2]], 0.04, 0xe8a9c2, 0.02);
  wall.position.z = WALLS;
  group.add(wall);
  const works = new Group();
  works.position.z = PIPES;
  group.add(works);
  const renders = [];
  const drops = [];
  const pipe = y + h - 0.9;
  const ends = [x + w * 0.07, x + w * 0.46, x + w * 0.62, x + w * 0.93];
  for (const [wide, color, z] of [[0.62, INK, 0.1], [0.46, COCOA, 0.11]]) {
    line(works, [[x, pipe], [x + w, pipe]], wide, color, z);
    for (const at of ends) line(works, [[at, pipe], [at, pipe - 1.3]], wide, color, z);
  }
  line(works, [[x, pipe + 0.11], [x + w, pipe + 0.11]], 0.07, 0xb98563, 0.12);
  ends.forEach((at, i) => {
    line(works, [[at - 0.34, pipe - 1.3], [at + 0.34, pipe - 1.3]], 0.22, INK, 0.13);
    const drop = new Group();
    line(drop, [[0, 0], [0, 0.16]], 0.2, COCOA, 0);
    drop.position.set(at, 0, 0.09);
    works.add(drop);
    drops.push({ drop, i });
  });
  for (const [u, v, r, color, way] of [[0.485, 0.52, 1.15, 0xf6c34f, 1], [0.528, 0.63, 0.8, 0x9fd4c4, -1.02], [0.78, 0.56, 1, 0xff9fc4, -1], [0.822, 0.47, 0.72, 0x9fc6ee, 1.03]]) {
    const wheel = cog(x + u * w, y + v * h, r, color, way);
    works.add(wheel.group);
    renders.push(wheel.render);
  }
  const shelf = { x: x + w * 0.63, y: y + h * 0.42 };
  line(works, [[shelf.x - 0.4, shelf.y], [shelf.x + 4.4, shelf.y]], 0.16, INK, 0.1);
  for (let i = 0; i < 5; i++) {
    const egg = eggArt(0.32, { color: i % 2 ? COCOA : EGG_COLORS[i], kind: i, line: 0.07 });
    egg.position.set(shelf.x + i, shelf.y + 0.48, 0.1);
    works.add(egg);
  }
  let time = 0;
  renders.push((dt) => {
    time += dt;
    for (const { drop, i } of drops) {
      const age = (time + i * 0.9) % 3.4;
      const top = pipe - 1.6;
      drop.visible = age < 2;
      drop.position.y = age < 0.9 ? top + 0.15 * (0.9 - age) : top - 9 * (age - 0.9) ** 2;
      drop.scale.setScalar(Math.min(1, age / 0.9));
      if (drop.position.y < y + 0.1) drop.visible = false;
    }
  });
  return { group, render: (dt) => renders.forEach((render) => render(dt)) };
}

/** Places on level ground where trees have room, for pages that don't say where they stand. */
function placesFor([ground]) {
  const places = [];
  ground?.points.forEach((b, i, points) => {
    const a = points[(i + 1) % points.length];
    if (b.x - a.x < 6 || Math.abs(a.y - b.y) > 0.01) return;
    const n = Math.max(1, Math.floor((b.x - a.x) / 13));
    for (let k = 0; k < n; k++) places.push({ x: a.x + ((k + 0.32 + 0.36 * chance(a.x + k)) / n) * (b.x - a.x), y: a.y, size: 1.15 + 0.5 * chance(b.x + k * 3) });
  });
  return places;
}

/** Tulips, daisies and grass. What isn't a meadow only has a blade here and there. */
function tuft(k, color) {
  const group = new Group();
  const isMeadow = color === GRASS || color === 0x3f9360;
  const kind = isMeadow ? k % 4 : 3;
  if (!isMeadow && k % 3) return group;
  if (kind === 0) {
    const tint = TULIPS[(k >> 2) % TULIPS.length];
    line(group, [[0, 0], [0.03, 0.22], [0, 0.44]], 0.06, 0x3f8f3c, 0);
    line(group, [[0, 0.02], [0.16, 0.14], [0.2, 0.3]], 0.07, 0x3f8f3c, 0);
    const cup = [[-0.09, 0.42], [0.09, 0.42], [0.16, 0.56], [0.13, 0.74], [0.05, 0.62], [0, 0.76], [-0.05, 0.62], [-0.13, 0.74], [-0.16, 0.56]];
    fill(group, cup, tint, 0.01);
    line(group, cup, 0.05, INK, 0.02, true);
    return group;
  }
  if (kind === 2) {
    line(group, [[0, 0], [-0.03, 0.26]], 0.05, 0x3f8f3c, 0);
    for (let i = 0; i < 6; i++) line(group, [[-0.03 + Math.cos(i * 1.047) * 0.09, 0.32 + Math.sin(i * 1.047) * 0.09]], 0.13, INK, 0.01);
    for (let i = 0; i < 6; i++) line(group, [[-0.03 + Math.cos(i * 1.047) * 0.09, 0.32 + Math.sin(i * 1.047) * 0.09]], 0.09, 0xffffff, 0.02);
    line(group, [[-0.03, 0.32]], 0.1, DOOR, 0.03);
    return group;
  }
  for (const lean of [-0.16, 0, 0.15]) line(group, [[lean * 0.4, 0], [lean * 0.7, 0.18 - Math.abs(lean) * 0.4], [lean * 1.4, 0.3 - Math.abs(lean) * 0.7]], 0.05, lean ? INK : color, 0);
  return group;
}

const closed = (points) => [...points, points[0]].map(({ x, y }) => [x, y]);
const zigzag = (y, wide) => Array.from({ length: 7 }, (_, i) => [((i / 6) * 2 - 1) * wide, y + (i % 2 ? 0.07 : -0.07)]);

/** Scribbles, as in src/visuals/doodles.js. */
const DOODLES = [
  // a painted egg
  { move: 'spin', color: 0xc95f92, lines: [closed(eggOutline(0.46)), zigzag(0.02, 0.44), zigzag(0.28, 0.34), zigzag(-0.24, 0.38)] },
  // a bunny
  {
    move: 'hop', color: 0x8a6a9f,
    lines: [
      closed(circle(0, -0.1, 0.36, 20)),
      [[-0.22, 0.18], [-0.32, 0.6], [-0.2, 0.8], [-0.08, 0.6], [-0.06, 0.25]], [[0.22, 0.18], [0.32, 0.6], [0.2, 0.8], [0.08, 0.6], [0.06, 0.25]],
      [[-0.06, -0.12], [0.06, -0.12], [0, -0.19], [-0.06, -0.12]], [[-0.12, -0.27], [0, -0.21], [0.12, -0.27]],
      [[0.14, -0.14], [0.5, -0.06]], [[0.14, -0.2], [0.5, -0.24]], [[-0.14, -0.14], [-0.5, -0.06]], [[-0.14, -0.2], [-0.5, -0.24]],
    ],
    eyes: [[-0.14, 0], [0.14, 0]],
  },
  // a chick
  {
    move: 'hop', color: 0xc98a1c,
    lines: [closed(circle(0, 0, 0.42, 22)), [[-0.07, -0.02], [0, -0.14], [0.07, -0.02], [-0.07, -0.02]], [[-0.42, 0.02], [-0.66, 0.16], [-0.38, -0.16]], [[0.42, 0.02], [0.66, 0.16], [0.38, -0.16]], [[-0.12, -0.42], [-0.14, -0.62], [-0.26, -0.66]], [[0.12, -0.42], [0.14, -0.62], [0.26, -0.66]], [[0, 0.42], [-0.06, 0.58]], [[0, 0.42], [0.08, 0.57]]],
    eyes: [[-0.15, 0.1], [0.15, 0.1]],
  },
  // a tulip
  { move: 'sway', color: 0xc95f92, lines: [[[0, -0.75], [0.04, -0.3], [0, 0.05]], [[-0.24, 0.5], [-0.28, 0.2], [0, 0.03], [0.28, 0.2], [0.24, 0.5], [0.1, 0.3], [0, 0.55], [-0.1, 0.3], [-0.24, 0.5]], [[0.02, -0.7], [0.3, -0.4], [0.34, -0.12], [0.03, -0.5]]] },
  // a carrot
  { move: 'sway', color: 0xd07a35, lines: [[[-0.2, 0.2], [0, 0.28], [0.2, 0.2], [0.02, -0.65], [-0.2, 0.2]], [[-0.12, 0], [0.02, -0.02]], [[0.02, -0.24], [0.1, -0.22]], [[0, 0.28], [-0.16, 0.6]], [[0, 0.28], [0, 0.68]], [[0, 0.28], [0.17, 0.58]]] },
];

/** A bouncy tune in three keys, faster and lighter than the usual one. */
const music = {
  tempo: 112, swing: 0.06, keys: [0, 7, 2],
  chords: {
    C: { bass: 36, notes: [60, 64, 67, 72] }, F: { bass: 41, notes: [60, 65, 69, 72] }, G: { bass: 43, notes: [59, 62, 67, 74] },
    Am: { bass: 45, notes: [60, 64, 69, 72] }, D: { bass: 38, notes: [62, 66, 69, 74] },
  },
  parts: {
    hop: [
      ['C', 72, 0, 76, 0, 79, 0, 76, 79], ['F', 81, 0, 0, 79, 77, 0, 0, 0], ['C', 76, 0, 79, 0, 76, 0, 72, 0], ['G', 74, 0, 0, 71, 74, 0, 0, 0],
      ['C', 72, 0, 76, 0, 79, 0, 76, 79], ['Am', 81, 0, 84, 0, 81, 0, 79, 0], ['G', 77, 0, 74, 0, 71, 0, 74, 0], ['C', 72, 0, 0, 79, 72, 0, 0, 0],
    ],
    run: [
      ['Am', 76, 76, 0, 81, 0, 79, 76, 0], ['D', 74, 74, 0, 78, 0, 81, 0, 0], ['G', 79, 0, 74, 0, 71, 0, 74, 0], ['C', 76, 0, 0, 74, 72, 0, 0, 0],
      ['F', 77, 77, 0, 81, 0, 84, 81, 0], ['C', 79, 0, 76, 0, 72, 0, 76, 0], ['G', 74, 0, 71, 74, 79, 0, 0, 0], ['C', 72, 0, 0, 0, 0, 0, 0, 0],
    ],
    breather: [['C'], ['F'], ['Am'], ['G']],
    rest: [[], [], []],
  },
  round: [['breather', 0, 0.4], ['hop', 1, 0.6], ['run', 0.9, 0.8], ['hop', 0.8, 1], ['breather', 0, 0.3], ['run', 0.8, 0.6], ['hop', 1, 0.9], ['rest', 0, 0]],
  instruments: { melody: 'kalimba', chords: 'ukulele', bass: 'bass', tap: 'tap', brush: 'brush' },
};

export const easter = {
  sky: { amount: 0.62, low: 0xffe3ea, high: 0xa9dcf6 },
  doodles: DOODLES,
  tuft,
  music,
  door({ width, height, locked }) {
    const leaf = new Group();
    if (!locked) {
      const egg = eggArt(0.24, { color: PINK, line: 0.07 });
      egg.position.set(width / 2, height * 0.68, 0.05);
      leaf.add(egg);
    }
    // The ears of a bunny.
    const frame = new Group();
    for (const side of [-1, 1]) {
      const ear = new Group();
      ear.add(outlinedShape(circle(0, 0.36, 0.19, 24, 2.3), 0xffffff, { fill: 0xffffff, movable: true, line: 0.09, inner: 0.02, gap: 0.05 }));
      fill(ear, circle(0, 0.34, 0.08, 18, 3), PINK, 0.03);
      ear.position.set(side * 0.3, height + 0.05, -0.1);
      ear.rotation.z = -side * 0.22;
      frame.add(ear);
    }
    return { leaf, frame };
  },
  scene(settings, data) {
    const group = new Group();
    const renders = [];
    const live = ({ group: art, render }) => {
      group.add(art);
      renders.push(render);
    };
    const finish = () => ({ group, render: (dt, player) => renders.forEach((render) => render(dt, player)) });
    if (settings.indoors) {
      live(factory(settings.indoors));
      return finish();
    }
    const bounds = data.bounds ?? { left: -10, right: 50 };
    if (settings.horizon !== null) group.add(hills(bounds, settings.horizon ?? 0));
    (settings.burrows ?? []).forEach((room, k) => group.add(burrowRoom(room, k)));
    const trees = settings.trees ?? placesFor(data.solids);
    trees.forEach((spec, k) => live(tree(spec, k)));
    trees.filter((_, k) => k % 2 === 0).forEach(({ x, y }, k) => live(butterfly({ x: x + 3, y: y + 1.9 }, TULIPS[(k * 2 + 1) % TULIPS.length], k)));
    live(petals());
    return finish();
  },
};
