import { Group, Mesh, MeshBasicMaterial } from 'three';
import { containsPoint } from '../../ink/geometry.js';
import { skull } from '../../sea/ship.js';
import { brush, ring } from '../../sea/parts.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../lines.js';
import { page } from '../page.js';
import { APPLE, DOOR, GRASS, INK, WOOD } from '../palette.js';

/*
 * What the pages of Ocean adventure look like: a sea breeze, gulls over it and fish and seaweed in it.
 *
 * Settings: `sun: { x, y, r }`, and `palms: [{ x, y, h, lean }]` with their foot at (x, y). `gulls` is how many there are, 3 if it says nothing.
 * `boats: [{ x, y, w }]` are small sails far away that go to and fro over w metres. `fish: false` has an empty sea.
 * `cross: { x, y }` is where the treasure is, with a dotted line that leads there from `trail: [[x, y], ...]`.
 * `hold: { x, y, w, h }` is the inside of a ship, from its lower left corner, with `portholes: [{ x, y, r }]` and `lanterns: [{ x, y }]`.
 * `wreck: { x, y, w, h }` is the same after some years under water. `belly: { x, y, w, h }` is the inside of a whale.
 */

const [FAR, BACK, IN_WATER, NEAR] = [-7, -5, -2.4, -1.6];
const FISH = [0xf08a4b, 0xf2c14e, 0xe5688a, 0x7a6bd0, 0x4fae8f];
const WEED = [0x3f9d6a, 0x5bb06a, 0xc65b8a, 0xe58a5a];

const tint = (color, opacity) => new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
const xy = (points) => points.map(([x, y]) => ({ x, y }));
/** The same number between 0 and 1 for the same seed. */
const chance = (seed) => {
  const s = Math.sin(seed * 91.7 + 4.3) * 24634.6345;
  return s - Math.floor(s);
};
/** A sheet of one see-through color. */
function wash(parent, points, color, opacity, z = 0) {
  const mesh = new Mesh(fillGeometry(xy(points)), tint(color, opacity));
  mesh.position.z = z;
  parent.add(mesh);
}
const boxOf = ({ x, y, w, h }) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

function sunArt({ x, y, r = 1.6 }) {
  const group = new Group();
  const rays = new Group();
  const { line } = brush(rays);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    const [near, far] = [r * 1.25, r * (i % 2 ? 1.5 : 1.7)];
    line([[Math.cos(t) * near, Math.sin(t) * near], [Math.cos(t) * far, Math.sin(t) * far]], 0.17, INK, 0);
    line([[Math.cos(t) * near, Math.sin(t) * near], [Math.cos(t) * far, Math.sin(t) * far]], 0.08, DOOR, 0.01);
  }
  group.add(rays, outlinedShape(xy(ring(0, 0, r, r, 36)), DOOR, { movable: true, line: 0.13, inner: 0.05, gap: 0.14 }));
  group.position.set(x, y, FAR);
  return { group, render: (dt) => (rays.rotation.z += dt * 0.06) };
}

/** Two wings that beat, and glide for a while. */
function gullArt(k, { left, right, top, bottom }) {
  const group = new Group();
  const wings = [-1, 1].map((side) => {
    const wing = new Group();
    brush(wing, side).line([[0, 0], [0.28, 0.2], [0.55, 0.2], [0.85, 0.02]], 0.1, INK, 0);
    group.add(wing);
    return wing;
  });
  const wide = right - left + 8;
  const way = k % 2 ? 1 : -1;
  const high = top - 1.5 - chance(k + 0.4) * Math.min(5, (top - bottom) * 0.25);
  let time = chance(k) * 40;
  const render = (dt) => {
    time += dt;
    const at = (time * (1.3 + 0.5 * chance(k + 2)) + chance(k + 7) * wide) % wide;
    group.position.set(way > 0 ? left - 4 + at : right + 4 - at, high + 0.5 * Math.sin(time * 0.7 + k), FAR + 0.6);
    const beats = Math.max(0, Math.sin(time * 0.6 + k));
    for (const wing of wings) wing.scale.y = 0.75 + beats * 0.9 * Math.sin(time * 8);
  };
  const size = 0.55 + 0.35 * chance(k + 3);
  group.scale.setScalar(size);
  render(0);
  return { group, render };
}

/** A sail on the horizon. */
function boatArt({ x, y, w = 6 }, k) {
  const group = new Group();
  const boat = new Group();
  const { line, fill } = brush(boat);
  const hull = [[-0.75, 0.05], [-0.5, -0.3], [0.5, -0.3], [0.85, 0.12]];
  fill(hull, WOOD, 0);
  line(hull, 0.07, INK, 0.01, true);
  line([[0, 0], [0, 1.5]], 0.07, INK, 0.01);
  for (const sail of [[[0.08, 0.25], [0.75, 0.3], [0.08, 1.4]], [[-0.08, 0.25], [-0.08, 1.15], [-0.55, 0.3]]]) {
    fill(sail, k % 2 ? 0xf6d7d9 : 0xffffff, 0);
    line(sail, 0.06, INK, 0.01, true);
  }
  group.add(boat);
  brush(group).line(Array.from({ length: 25 }, (_, i) => [-w / 2 - 1.2 + (i / 24) * (w + 2.4), -0.22 + 0.07 * Math.sin(i * 1.4)]), 0.07, 0x4f8fc8, 0.02);
  group.position.set(x, y, FAR + 0.2);
  let time = k * 7;
  const render = (dt) => {
    time += dt * 0.12;
    boat.position.set(Math.sin(time) * w * 0.5, 0.05 * Math.sin(time * 14), 0);
    boat.scale.x = Math.cos(time) < 0 ? -1 : 1;
    boat.rotation.z = 0.06 * Math.sin(time * 11);
  };
  render(0);
  return { group, render };
}

function palmArt({ x, y, h = 4.5, lean = 0.8 }, k) {
  const group = new Group();
  const { line } = brush(group);
  const bend = (t) => [lean * t * t, h * t];
  const trunk = Array.from({ length: 9 }, (_, i) => bend(i / 8));
  line(trunk, 0.42, INK, 0);
  line(trunk, 0.27, 0xb98a55, 0.01);
  for (let i = 1; i < 8; i++) line([[bend(i / 8)[0] - 0.15, bend(i / 8)[1]], [bend(i / 8)[0] + 0.15, bend(i / 8)[1] + 0.05]], 0.05, INK, 0.02);
  const crown = new Group();
  const leaves = [[-2.1, -0.5], [-1.7, 0.75], [-0.55, 1.35], [0.9, 1.2], [1.9, 0.6], [2, -0.65]].map(([dx, dy], i) => {
    const s = h / 5;
    const over = (t, off) => [dx * s * t + off * -dy * 0.3, dy * s * t + 0.75 * s * Math.sin(t * Math.PI) * (dy < 0 ? 1 : 0.35) + off * Math.abs(dx) * 0.2];
    const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
    const points = xy([...steps.map((t) => over(t, -0.7 * Math.sin(t * Math.PI) ** 0.7)), ...steps.slice(1, -1).reverse().map((t) => over(t, 0.7 * Math.sin(t * Math.PI) ** 0.7))]);
    const area = points.reduce((sum, p, n) => sum + p.x * points[(n + 1) % points.length].y - p.y * points[(n + 1) % points.length].x, 0);
    if (area < 0) points.reverse();
    const leaf = new Group();
    const green = new Mesh(fillGeometry(points), lineMaterial(i % 2 ? GRASS : 0x5bb06a));
    const edge = new Mesh(lineGeometry(points, 0.09, { closed: true }), lineMaterial(INK));
    edge.position.z = 0.01;
    leaf.add(green, edge);
    brush(leaf).line(steps.map((t) => over(t, 0)), 0.05, INK, 0.02);
    leaf.position.z = i * 0.03;
    crown.add(leaf);
    return leaf;
  });
  const nuts = brush(crown);
  for (const [nx, ny] of [[-0.14, -0.12], [0.2, -0.16]]) {
    nuts.line([[nx, ny]], 0.42, INK, 0.2);
    nuts.line([[nx, ny]], 0.28, 0x9a6a3c, 0.21);
  }
  crown.position.set(lean, h, 0.03);
  group.add(crown);
  group.position.set(x, y, NEAR);
  let time = k * 1.7;
  const render = (dt) => {
    time += dt;
    leaves.forEach((leaf, i) => (leaf.rotation.z = 0.05 * Math.sin(time * 1.3 + i * 0.9)));
  };
  return { group, render };
}

function fishArt(k) {
  const group = new Group();
  const color = FISH[k % FISH.length];
  const size = 0.32 + 0.2 * chance(k + 0.2);
  const long = k % 3 === 0 ? 1.5 : 1.15;
  const body = ring(0, 0, size * long, size * (k % 3 === 0 ? 0.62 : 0.8), 18);
  const tail = new Group();
  const fin = [[0.05, 0], [-size * 0.7, -size * 0.6], [-size * 0.5, 0], [-size * 0.7, size * 0.6]].reverse();
  const onTail = brush(tail);
  onTail.fill(fin, color, 0);
  onTail.line(fin, 0.06, INK, 0.005, true);
  tail.position.x = -size * long * 0.9;
  group.add(tail);
  const { line, fill } = brush(group);
  fill(body, color, 0.01);
  line(body, 0.07, INK, 0.02, true);
  line([[size * long * 0.5, size * 0.2]], 0.16, 0xffffff, 0.03);
  line([[size * long * 0.55, size * 0.2]], 0.09, INK, 0.04);
  if (k % 2) for (const at of [-0.35, 0]) line([[size * at, -size * 0.45], [size * (at - 0.12), 0], [size * at, size * 0.45]], 0.09, 0xffffff, 0.025);
  return { group, tail };
}

/** Where the water of a pool is at first: whether there is open water at a place, and how deep the bed is under it. */
function seaOf(data) {
  const solids = data.solids ?? [];
  const isOpen = (x, y) => !solids.some(({ points }) => containsPoint(points, { x, y }));
  return { isOpen, bedAt(x, from) {
    for (let y = from; y > from - 24; y -= 0.1) if (!isOpen(x, y)) return y + 0.1;
    return null;
  } };
}

/** Fish that swim to and fro where there is room for them, away from the player. */
function fishIn(data) {
  const group = new Group();
  const { isOpen } = seaOf(data);
  const school = [];
  (data.water ?? []).forEach((pool, n) => {
    const most = Math.min(9, Math.ceil(pool.w / 4.5));
    for (let i = 0; i < most * 4 && school.length < (n + 1) * most; i++) {
      const k = n * 41 + i;
      const x = pool.x + 1 + chance(k) * (pool.w - 2);
      const y = pool.y - 1.2 - chance(k + 0.5) * 12;
      if (![[0, 0], [-1, 0], [1, 0], [0, -0.7], [0, 0.6]].every(([dx, dy]) => isOpen(x + dx, y + dy) && x + dx > pool.x && x + dx < pool.x + pool.w)) continue;
      let [left, right] = [x - 1, x + 1];
      while (left > x - 6 && left > pool.x + 1 && isOpen(left - 1, y)) left -= 0.5;
      while (right < x + 6 && right < pool.x + pool.w - 1 && isOpen(right + 1, y)) right += 0.5;
      const art = fishArt(k);
      group.add(art.group);
      school.push({ ...art, left, right, x, y, way: k % 2 ? 1 : -1, flip: 1, hurry: 0, k });
    }
  });
  group.position.z = IN_WATER;
  let time = 0;
  const render = (dt, player) => {
    time += dt;
    for (const fish of school) {
      const near = player && Math.hypot(player.x - fish.x, player.y - fish.y) < 2.4;
      if (near && !fish.hurry) fish.way = Math.sign(fish.x - player.x) || 1;
      fish.hurry = near ? 1 : Math.max(0, fish.hurry - dt);
      const speed = (0.5 + 0.5 * chance(fish.k + 0.9)) * (1 + 3 * fish.hurry);
      fish.x += fish.way * speed * dt;
      if (fish.x < fish.left) fish.way = 1;
      if (fish.x > fish.right) fish.way = -1;
      fish.x = Math.min(fish.right, Math.max(fish.left, fish.x));
      fish.flip += (fish.way - fish.flip) * Math.min(1, dt * 7);
      fish.group.position.set(fish.x, fish.y + 0.16 * Math.sin(time * 0.9 + fish.k), fish.k * 0.002);
      fish.group.scale.x = Math.abs(fish.flip) < 0.15 ? 0.15 : fish.flip;
      fish.tail.scale.x = 0.75 + 0.35 * Math.sin(time * (6 + 6 * fish.hurry) + fish.k);
    }
  };
  render(0, null);
  return { group, render };
}

/** Seaweed that sways, corals and bubbles on the bed of the sea. */
function weedsIn(data) {
  const group = new Group();
  const { bedAt, isOpen } = seaOf(data);
  const weeds = [];
  (data.water ?? []).forEach((pool, n) => {
    for (let x = pool.x + 1.2, i = 0; x < pool.x + pool.w - 1; x += 1.5 + 1.9 * chance(n * 13 + i), i++) {
      const top = pool.y - 0.4;
      const y = isOpen(x, top) ? bedAt(x, top) : null;
      if (y === null || pool.y - y < 2) continue;
      const k = n * 31 + i;
      const plant = new Group();
      const { line } = brush(plant);
      const color = WEED[k % WEED.length];
      const high = Math.min(2.4, (pool.y - y) * 0.45) * (0.6 + 0.4 * chance(k + 0.1));
      if (k % 4 < 2) for (const [dx, share] of [[-0.18, 0.7], [0.05, 1], [0.26, 0.55]]) {
        const stalk = Array.from({ length: 9 }, (_, j) => [dx + 0.13 * Math.sin(j * 1.1 + dx * 9), (j / 8) * high * share]);
        line(stalk, 0.2, INK, 0);
        line(stalk, 0.1, color, 0.01);
      }
      else {
        const s = high * 0.5;
        for (const [width, tone, z] of [[0.3, INK, 0], [0.18, color, 0.01]]) for (const branch of [[[0, 0], [0, s]], [[0, s * 0.35], [-s * 0.45, s * 0.7], [-s * 0.45, s * 1.15]], [[0, s * 0.5], [s * 0.5, s * 0.8], [s * 0.45, s * 1.3]], [[0, s], [-s * 0.12, s * 1.45]]]) line(branch, width, tone, z);
      }
      plant.position.set(x, y - 0.08, k * 0.002);
      group.add(plant);
      if (k % 4 < 2) weeds.push({ plant, k });
    }
  });
  group.position.z = IN_WATER - 0.4;
  let time = 0;
  const render = (dt) => {
    time += dt;
    for (const { plant, k } of weeds) plant.rotation.z = 0.1 * Math.sin(time * 0.9 + k * 1.3);
  };
  return { group, render };
}

/** The wooden wall of a ship, seen from the inside. */
function planksArt(room, { old = false, portholes = [], lanterns = [] } = {}) {
  const group = new Group();
  const { x, y, w, h } = room;
  wash(group, boxOf(room), old ? 0x6f7f6a : 0xc79a63, old ? 0.3 : 0.42);
  const { line } = brush(group);
  const faint = old ? 0x5d6b59 : 0x9a7040;
  const rows = Math.max(2, Math.round(h / 1.3));
  for (let i = 1; i < rows; i++) {
    const at = y + (h * i) / rows;
    line([[x, at], [x + w * 0.33, at + 0.06], [x + w * 0.66, at - 0.05], [x + w, at]], 0.05, faint, 0.01);
  }
  for (let i = 0; i < rows; i++) for (let at = x + 1.5 + 3 * chance(i + 3); at < x + w - 0.5; at += 4 + 3 * chance(i * 7 + at)) {
    const [low, high] = [y + (h * i) / rows, y + (h * (i + 1)) / rows];
    line([[at, low], [at, high]], 0.05, faint, 0.01);
    for (const dx of [-0.22, 0.22]) line([[at + dx, (low + high) / 2]], 0.1, faint, 0.01);
  }
  const renders = [];
  for (const { x: px, y: py, r = 1 } of portholes) {
    const hole = new Group();
    const disc = (color, width, z) => brush(hole).line([[0, 0]], width, color, z);
    disc(0x8fa9c4, r * 2, 0);
    // The sea outside goes up and down in it. The frame covers what sticks out.
    const sea = new Mesh(fillGeometry(xy(Array.from({ length: 13 }, (_, i) => Math.PI + (i / 12) * Math.PI).map((t) => [Math.cos(t) * r * 0.98, Math.sin(t) * r * 0.98]))), lineMaterial(0x3f7fb5));
    sea.position.z = 0.01;
    hole.add(sea);
    const { line: draw } = brush(hole);
    draw(ring(0, 0, r, r, 32), 0.36, INK, 0.03, true);
    draw(ring(0, 0, r, r, 32), 0.22, DOOR, 0.04, true);
    for (let i = 0; i < 6; i++) draw([[Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r]], 0.1, INK, 0.05);
    draw([[-r * 0.5, r * 0.3], [-r * 0.2, r * 0.58]], 0.09, 0xffffff, 0.02);
    hole.position.set(px, py, 0.1);
    group.add(hole);
    let time = px;
    renders.push((dt) => {
      time += dt;
      sea.rotation.z = Math.atan2(page.down.value.x, -page.down.value.y) + 0.22 * Math.sin(time * 1.1);
    });
  }
  for (const { x: px, y: py } of lanterns) {
    const lantern = new Group();
    const { line: draw, fill } = brush(lantern);
    draw([[0, 0], [0, -0.75]], 0.07, INK, 0);
    const glass = [[-0.24, -1.4], [0.24, -1.4], [0.3, -0.85], [-0.3, -0.85]];
    const glow = new Mesh(fillGeometry(xy(ring(0, -1.1, 1.5, 1.5, 28))), tint(0xffdf8a, 0.28));
    glow.position.z = -0.01;
    lantern.add(glow);
    fill(glass, 0xffd968, 0.01);
    draw(glass, 0.09, INK, 0.02, true);
    draw([[-0.34, -0.8], [0.34, -0.8]], 0.12, INK, 0.02);
    draw([[-0.3, -1.44], [0.3, -1.44]], 0.12, INK, 0.02);
    draw([[0, -1.25], [0, -1.05]], 0.13, 0xe5684a, 0.02);
    lantern.position.set(px, py, 0.2);
    group.add(lantern);
    let time = py + px;
    let swing = 0;
    renders.push((dt) => {
      time += dt;
      const hangs = Math.atan2(page.down.value.x, -page.down.value.y);
      swing += (hangs - swing) * Math.min(1, dt * 3);
      lantern.rotation.z = swing + 0.07 * Math.sin(time * 1.6);
    });
  }
  group.position.z = BACK;
  return { group, render: (dt) => renders.forEach((render) => render(dt)) };
}

/** Ribs all along, and whatever hangs over a hidden cannon's fuse, which is the part that tickles. */
function bellyArt(room, cannons) {
  const group = new Group();
  const { x, y, w, h } = room;
  wash(group, boxOf(room), 0xc8455f, 0.2);
  const { line } = brush(group);
  for (let at = x + 2.4; at < x + w - 1; at += 3.6) {
    const rib = Array.from({ length: 13 }, (_, i) => i / 12).map((t) => [at + 0.9 * Math.sin(t * Math.PI), y + h * t]);
    line(rib, 0.62, INK, 0);
    line(rib, 0.46, 0xf7ead6, 0.01);
    line(rib.map(([px, py]) => [px - 0.09, py]), 0.07, 0xd9b9a5, 0.02);
  }
  const danglers = (cannons ?? []).filter(({ hidden, fuse }) => hidden && fuse).map(({ fuse }, i) => {
    const dangler = new Group();
    const long = y + h - fuse.y;
    const draw = brush(dangler);
    for (const [extra, tone, z] of [[0.16, INK, 0], [0, 0xe0425f, 0.02]]) {
      draw.line([[-0.1, 0], [0.04, -long * 0.5], [0, -long + 0.2]], 0.42 + extra, tone, z);
      draw.line([[0, -long + 0.15]], 0.85 + extra, tone, z);
    }
    draw.line([[-0.2, -long + 0.32], [-0.08, -long + 0.42]], 0.1, 0xffffff, 0.03);
    dangler.position.set(fuse.x, y + h, 3.6 + i * 0.1);
    group.add(dangler);
    return dangler;
  });
  let time = 0;
  const render = (dt) => {
    time += dt;
    for (const dangler of danglers) dangler.rotation.z = 0.05 * Math.sin(time * 2.1);
  };
  for (const child of group.children) if (!danglers.includes(child)) child.position.z += BACK;
  return { group, render };
}

/** A red cross in the sand, and the dots on the map that lead to it. */
function mapArt({ x, y }, trail) {
  const group = new Group();
  const { line } = brush(group);
  for (const [width, tone, z] of [[0.5, INK, 0], [0.32, APPLE, 0.02]]) for (const s of [-1, 1]) line([[x - s * 0.8, y - 0.62], [x + s * 0.8, y + 0.62]], width, tone, z);
  group.position.z = 2.5;
  let rest = 0;
  trail.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = trail[i];
    const long = Math.hypot(bx - ax, by - ay);
    for (let at = rest; at < long; at += 1.3) {
      const [dx, dy] = [(bx - ax) / long, (by - ay) / long];
      line([[ax + dx * at, ay + dy * at], [ax + dx * Math.min(long, at + 0.55), ay + dy * Math.min(long, at + 0.55)]], 0.13, 0xd8727a, -8);
      rest = at + 1.3 - long;
    }
  });
  return { group };
}

/** Something that the tide left behind. */
function tuft(k, color) {
  const group = new Group();
  const { line, fill } = brush(group);
  const kind = (k * 7 + 3) % 11;
  if (kind === 0) {
    const arms = Array.from({ length: 10 }, (_, i) => [Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 0.1 : 0.24]).map(([t, r]) => [Math.cos(t) * r, 0.17 + Math.sin(t) * r]);
    fill(arms, 0xf08a4b, 0);
    line(arms, 0.06, INK, 0.01, true);
  } else if (kind === 4) {
    const shell = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI).map((t) => [Math.cos(t) * 0.24, Math.sin(t) * 0.24]);
    fill(shell, 0xffd9e2, 0);
    line(shell, 0.06, INK, 0.01, true);
    for (const t of [0.9, 1.57, 2.24]) line([[0, 0.03], [Math.cos(t) * 0.2, Math.sin(t) * 0.2]], 0.04, INK, 0.01);
  } else if (kind % 3 === 1) {
    line([[-0.1, 0.05], [0.1, 0.05]], 0.17, INK, 0);
    line([[-0.1, 0.05], [0.1, 0.05]], 0.08, 0xd9dbe6, 0.01);
  } else for (const [dx, lean, high] of [[-0.1, -0.16, 0.26], [0, 0.03, 0.4], [0.1, 0.17, 0.3]]) line([[dx, 0], [dx + lean * 0.4, high * 0.6], [dx + lean, high]], 0.06, k % 2 ? 0x7f9a4a : color, 0);
  return group;
}

/** A porthole in the door and a rope with a life belt over it, or with a skull while it is locked. */
function door({ width, height, locked }) {
  const leaf = new Group();
  const round = brush(leaf);
  const at = [width * 0.5, height * 0.68];
  round.line([at], width * 0.52, INK, 0.05);
  round.line([at], width * 0.42, DOOR, 0.06);
  round.line([at], width * 0.28, INK, 0.07);
  round.line([at], width * 0.22, 0x8cc6f2, 0.08);
  const frame = new Group();
  const { line, fill } = brush(frame);
  const top = height + 0.62;
  if (locked) {
    const flag = [[-0.5, top - 0.38], [0.5, top - 0.38], [0.5, top + 0.32], [-0.5, top + 0.32]];
    fill(flag, 0x2c3140, 0);
    line(flag, 0.08, INK, 0.01, true);
    skull({ line, fill }, 0, top, 0.02, 0.95);
  } else {
    line(ring(0, top, 0.33, 0.33, 20), 0.3, INK, 0, true);
    line(ring(0, top, 0.33, 0.33, 20), 0.18, 0xffffff, 0.01, true);
    for (let i = 0; i < 4; i++) {
      const t = i * 1.571 + 0.78;
      line([t - 0.3, t, t + 0.3].map((a) => [Math.cos(a) * 0.33, top + Math.sin(a) * 0.33]), 0.18, APPLE, 0.02);
    }
  }
  return { leaf: locked ? null : leaf, frame };
}

const PEN = 0x5f9fc9;
const curl = (x, y, r, n = 20, squeeze = 1) => ring(x, y, r, r * squeeze, n).concat([[x + r, y]]);

/** Scribbles, as in src/visuals/doodles.js. */
const DOODLES = [
  // a fish
  { move: 'fly', color: PEN, lines: [[[-0.35, 0], [-0.1, 0.27], [0.25, 0.25], [0.55, 0], [0.25, -0.25], [-0.1, -0.27], [-0.35, 0], [-0.65, 0.25], [-0.65, -0.25], [-0.35, 0]], [[0, 0.12], [0.06, 0], [0, -0.12]]], eyes: [[0.3, 0.07]] },
  // an anchor
  { move: 'sway', color: PEN, lines: [curl(0, 0.55, 0.12, 12), [[0, 0.43], [0, -0.6]], [[-0.25, 0.25], [0.25, 0.25]], [[-0.5, -0.2], [-0.42, -0.45], [0, -0.62], [0.42, -0.45], [0.5, -0.2]], [[-0.6, -0.32], [-0.5, -0.18], [-0.38, -0.3]], [[0.6, -0.32], [0.5, -0.18], [0.38, -0.3]]] },
  // an octopus
  { move: 'hop', color: 0xc97aa4, lines: [[[-0.4, -0.1], [-0.42, 0.25], [-0.2, 0.55], [0.2, 0.55], [0.42, 0.25], [0.4, -0.1]], ...[-0.36, -0.12, 0.12, 0.36].map((x, i) => [[x, -0.1], [x * 1.3, -0.35], [x * 1.6 + (i % 2 ? 0.1 : -0.1), -0.45], [x * 1.4, -0.62]]), [[-0.1, 0.06], [0, 0], [0.1, 0.06]]], eyes: [[-0.15, 0.24], [0.15, 0.24]] },
  // a crab
  { move: 'hop', color: 0xdc7f6a, lines: [curl(0, -0.15, 0.4, 20, 0.62), [[-0.38, -0.05], [-0.6, 0.15], [-0.5, 0.38], [-0.68, 0.45]], [[-0.5, 0.38], [-0.38, 0.5]], [[0.38, -0.05], [0.6, 0.15], [0.5, 0.38], [0.68, 0.45]], [[0.5, 0.38], [0.38, 0.5]], ...[-1, 1].flatMap((s) => [[[s * 0.3, -0.32], [s * 0.5, -0.55]], [[s * 0.15, -0.38], [s * 0.25, -0.62]]])], eyes: [[-0.13, 0], [0.13, 0]] },
  // a wheel
  { move: 'spin', color: 0xb58a55, lines: [curl(0, 0, 0.42), curl(0, 0, 0.12, 10), ...[0, 1, 2, 3].map((i) => [[Math.cos(i * 0.785) * -0.62, Math.sin(i * 0.785) * -0.62], [Math.cos(i * 0.785) * 0.62, Math.sin(i * 0.785) * 0.62]])] },
];

/** A box out of planks, such as the parts of a wooden ship. */
function boards(art, { w, h }) {
  const { line } = brush(art);
  line([[-w / 2 + 0.16, 0.02], [w / 2 - 0.16, -0.02]], 0.045, INK, 0.012);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) line([[sx * (w / 2 - 0.2), sy * (h / 4)]], 0.075, INK, 0.013);
}

/** A shanty. */
const MUSIC = {
  tempo: 104,
  swing: 0.14,
  chords: {
    Dm: { bass: 38, notes: [57, 62, 65, 69] }, C: { bass: 36, notes: [55, 60, 64, 67] }, F: { bass: 41, notes: [57, 60, 65, 69] },
    Am: { bass: 45, notes: [57, 60, 64, 69] }, Bb: { bass: 34, notes: [58, 62, 65, 70] }, Gm: { bass: 43, notes: [55, 58, 62, 67] },
  },
  parts: {
    tune: [['Dm', 74, 0, 74, 77, 74, 0, 69, 0], ['C', 72, 0, 72, 76, 72, 0, 67, 0], ['Dm', 74, 0, 77, 0, 81, 0, 79, 77], ['Am', 76, 0, 0, 72, 69, 0, 0, 0], ['Dm', 74, 0, 74, 77, 74, 0, 69, 0], ['F', 77, 0, 77, 79, 81, 0, 77, 0], ['C', 79, 0, 76, 0, 72, 0, 73, 0], ['Dm', 74, 0, 0, 0, 0, 0, 0, 0]],
    chorus: [['F', 81, 0, 0, 81, 77, 0, 72, 0], ['C', 79, 0, 0, 76, 72, 0, 0, 0], ['Gm', 82, 0, 81, 0, 79, 0, 77, 0], ['Dm', 74, 0, 77, 0, 81, 0, 0, 0], ['Bb', 82, 0, 0, 81, 79, 0, 77, 0], ['C', 76, 0, 79, 0, 76, 0, 72, 0], ['Am', 69, 0, 72, 0, 76, 0, 73, 0], ['Dm', 74, 0, 0, 0, 0, 0, 0, 0]],
    waves: [['Dm'], ['C'], ['Bb'], ['Am']],
    rest: [[], [], [], []],
  },
  round: [['waves', 0, 0.3], ['tune', 1, 0.4], ['tune', 0.85, 0.85], ['chorus', 1, 0.8], ['waves', 0, 0.5], ['chorus', 0.9, 1], ['tune', 0.9, 0.7], ['waves', 0, 0.2], ['rest', 0, 0]],
  keys: [0, -2, 3],
  instruments: { melody: 'kalimba', chords: 'ukulele', bass: 'bass', tap: 'tap', brush: 'brush' },
};

/** What the pages of Ocean adventure look like. index.js says what can be in here. */
export const ocean = {
  sky: { amount: 0.75, low: 0xd3f0ee, high: 0x8accec },
  water: 0x3fb2cf,
  doodles: DOODLES,
  tuft,
  door,
  scene(settings, data) {
    const { sun, palms = [], boats = [], gulls = 3, fish = true, cross, trail = [], hold, portholes, lanterns, wreck, belly } = settings;
    const parts = [
      ...(sun ? [sunArt(sun)] : []),
      ...boats.map(boatArt),
      ...(data.bounds ? Array.from({ length: gulls }, (_, k) => gullArt(k, data.bounds)) : []),
      ...palms.map(palmArt),
      ...(fish && data.water?.length ? [weedsIn(data), fishIn(data)] : []),
      ...(hold ? [planksArt(hold, { portholes, lanterns })] : []),
      ...(wreck ? [planksArt(wreck, { old: true })] : []),
      ...(belly ? [bellyArt(belly, data.cannons)] : []),
      ...(cross ? [mapArt(cross, trail)] : []),
    ];
    const group = new Group();
    for (const part of parts) group.add(part.group);
    return { group, render: (dt, player) => parts.forEach((part) => part.render?.(dt, player)) };
  },
  costumes: { boards },
  music: MUSIC,
};
