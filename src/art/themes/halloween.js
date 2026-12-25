import * as THREE from 'three';
import { creatureArt } from './creature.js';
import { darkness } from '../darkness.js';
import { carve, ribs } from '../lampArt.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../lines.js';
import { INK } from '../palette.js';
import { viewPlane } from '../viewPlane.js';
import { HAUNTED } from '../../visuals/hauntedDoodles.js';
import { DIRGE } from '../../sound/dirge.js';

/*
 * Pages for Halloween. A level can add:
 *   dark     how dark it is, from 0 to 1. Only what burns gives light, and a little of the page around the player shows
 *   lamps    [{ x, y, r }]  lights that are always on in the dark
 *   moon     { x, y, r }  a full moon
 *   mist     how high it lies over the ground at y = `mistAt` (0), in metres
 *   graves   [{ x, y }], trees: [{ x, y, h }], fences: [{ x, y, w }]  in the background, standing on y
 *   webs     [{ x, y, r, way }]  spider webs in a corner at (x, y): `way` is 1 if that is an upper left one, and -1 for an upper right one
 *   eyes     [{ x, y }]  that look at the player out of the dark
 *   creature { x, y }  a mad scientist's creature on its table, which wakes up when the exit opens
 *   bats     how many fly by in the background
 */
const BACK = { moon: -7.5, bats: -7, trees: -4, graves: -3, webs: -1.6, eyes: 5.6, mist: 4.6 };
const BARK = 0x6a5080;
const SLATE = 0x9d97ba;

const at = (list, k = 1) => list.map(([x, y]) => ({ x: x * k, y: y * k }));
const add = (group, geometry, color, z) => {
  const mesh = new THREE.Mesh(geometry, typeof color === 'number' ? lineMaterial(color) : color);
  mesh.position.z = z;
  group.add(mesh);
  return mesh;
};
const stroke = (group, list, width, color, z = 0) => add(group, lineGeometry(at(list), width), color, z);
const circle = (r, n = 40) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r }));

function moonArt({ x, y, r = 2 }) {
  const group = new THREE.Group();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(r * 7, r * 7), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; void main() { float near = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(1.0, 0.82, 0.42, near * near * 0.8);\n#include <colorspace_fragment>\n}',
  }));
  glow.position.z = -0.1;
  group.add(glow, outlinedShape(circle(r), 0xe9a63c, { fill: 0xffe9a8, line: 0.13, inner: 0.05, gap: 0.16 }));
  for (const [cx, cy, cr] of [[-0.4, 0.3, 0.22], [0.25, -0.35, 0.3], [0.45, 0.4, 0.12], [-0.2, -0.55, 0.1], [0.05, 0.62, 0.09]]) {
    const dent = add(group, lineGeometry(circle(cr * r, 20), 0.06, { closed: true }), 0xe0b45c, 0.03);
    dent.position.set(cx * r, cy * r, 0.03);
  }
  group.position.set(x, y, BACK.moon);
  return group;
}

/** A bare tree with a face in its trunk, h high. */
function treeArt({ x, y, h = 6, way = 1 }) {
  const group = new THREE.Group();
  const branch = (list, width) => {
    stroke(group, list, width + 0.16, INK, 0);
    stroke(group, list, width, BARK, 0.02);
  };
  const parts = [
    [[[0, 0], [0.03, 0.25], [-0.03, 0.45], [0.02, 0.62]], 0.085],
    [[[0.02, 0.45], [-0.16, 0.6], [-0.2, 0.74], [-0.33, 0.8]], 0.04], [[[-0.2, 0.74], [-0.13, 0.88]], 0.022],
    [[[0.02, 0.6], [0.15, 0.7], [0.17, 0.85], [0.3, 0.95]], 0.045], [[[0.16, 0.76], [0.32, 0.74], [0.38, 0.8]], 0.024],
    [[[0.02, 0.6], [-0.04, 0.78], [0.03, 0.98]], 0.032], [[[0.03, 0.35], [0.2, 0.42], [0.26, 0.38]], 0.03],
    [[[-0.12, 0], [-0.02, 0.1]], 0.04], [[[0.13, 0], [0.03, 0.09]], 0.04],
  ];
  for (const [list, width] of parts) branch(list.map(([px, py]) => [px * h * way, py * h]), width * h);
  const eye = h * 0.028;
  for (const side of [-1, 1]) stroke(group, [[side * h * 0.022, h * 0.29], [side * h * 0.022, h * 0.29 + eye]], eye, INK, 0.04);
  stroke(group, [[-h * 0.02, h * 0.21], [0, h * 0.235], [h * 0.02, h * 0.21]], h * 0.014, INK, 0.04);
  group.position.set(x, y - 0.1, BACK.trees);
  return group;
}

function graveArt({ x, y, h = 1.3 }, i) {
  const group = new THREE.Group();
  if (i % 3 === 2) {
    const cross = [[-0.13, 0], [0.13, 0], [0.13, 0.58], [0.42, 0.58], [0.42, 0.82], [0.13, 0.82], [0.13, 1.12], [-0.13, 1.12], [-0.13, 0.82], [-0.42, 0.82], [-0.42, 0.58], [-0.13, 0.58]];
    group.add(outlinedShape(at(cross, h), SLATE, { fill: 0xc6c0dc, line: 0.1, inner: 0.03, gap: 0.08 }));
  } else {
    const round = Array.from({ length: 11 }, (_, k) => (k / 10) * Math.PI).map((t) => [Math.cos(t) * 0.42, 0.68 + Math.sin(t) * 0.36]);
    group.add(outlinedShape(at([[-0.42, 0], [0.42, 0], ...round], h), SLATE, { fill: 0xc6c0dc, line: 0.1, inner: 0.03, gap: 0.09 }));
    if (i % 2) for (const [py, wide] of [[0.78, 0.2], [0.58, 0.26], [0.4, 0.18]]) stroke(group, [[-wide * h, py * h], [wide * h, py * h]], 0.055, 0x7f789f, 0.03);
    else for (const list of [[[-0.05, 1.02], [0.03, 0.82], [-0.07, 0.68], [0.04, 0.5]], [[0.03, 0.82], [0.16, 0.74]]]) stroke(group, list.map(([px, py]) => [px * h, py * h]), 0.05, 0x7f789f, 0.03);
  }
  group.position.set(x, y - 0.05, BACK.graves);
  group.rotation.z = 0.1 * Math.sin(x * 3.3);
  return group;
}

function fenceArt({ x, y, w }) {
  const group = new THREE.Group();
  for (const up of [0.35, 1.05]) stroke(group, [[0, up], [w, up]], 0.09, BARK);
  const count = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i <= count; i++) {
    const px = (i / count) * w;
    stroke(group, [[px, 0], [px, 1.3]], 0.09, BARK);
    add(group, fillGeometry(at([[px - 0.11, 1.28], [px + 0.11, 1.28], [px, 1.56]])), BARK, 0.01);
  }
  group.position.set(x, y, BACK.graves - 0.3);
  return group;
}

function webArt({ x, y, r = 2, way = 1 }) {
  const group = new THREE.Group();
  const spokes = Array.from({ length: 5 }, (_, i) => (-i / 4) * (Math.PI / 2));
  for (const t of spokes) stroke(group, [[0, 0], [Math.cos(t) * r, Math.sin(t) * r]], 0.035, 0xd9d2f0);
  for (const far of [0.3, 0.5, 0.7, 0.9]) {
    const line = spokes.flatMap((t, i) => {
      const next = spokes[i + 1];
      const here = [Math.cos(t) * r * far, Math.sin(t) * r * far];
      if (next === undefined) return [here];
      const mid = (t + next) / 2;
      return [here, [Math.cos(mid) * r * far * 0.86, Math.sin(mid) * r * far * 0.86]];
    });
    stroke(group, line, 0.03, 0xd9d2f0, 0.01);
  }
  group.scale.x = way;
  group.position.set(x, y, BACK.webs);
  return group;
}

/** A pair of eyes that follows the player and blinks now and then. */
function eyesArt({ x, y, r = 0.16 }, i) {
  const group = new THREE.Group();
  const pupils = [-1, 1].map((side) => {
    stroke(group, [[side * r * 1.5, 0], [side * r * 1.5 + 0.001, 0]], r * 2, 0xffd84a);
    return stroke(group, [[0, -r * 0.35], [0, r * 0.35]], r * 0.55, INK, 0.02);
  });
  group.position.set(x, y, BACK.eyes);
  let time = i * 1.7;
  return {
    group,
    render(dt, player) {
      time += dt;
      const [dx, dy] = [player.x - x, player.y - y];
      const far = Math.hypot(dx, dy) || 1;
      pupils.forEach((pupil, k) => pupil.position.set((k ? 1 : -1) * r * 1.5 + (dx / far) * r * 0.45, (dy / far) * r * 0.45, 0.02));
      const blink = Math.abs(((time * 0.23) % 1) - 0.5) < 0.012;
      group.scale.y = blink ? 0.08 : 1;
      group.visible = far > 2.4; // whoever comes closer finds nothing there
    },
  };
}

/** Bats that cross the sky far behind everything. */
function flyBy(count, { left, right, bottom, top }) {
  const group = new THREE.Group();
  const wing = at([[0, 0], [0.35, 0.22], [0.75, 0.05], [0.6, 0], [0.5, -0.12], [0.35, -0.02], [0.2, -0.16], [0, -0.12]]).toReversed();
  const flock = Array.from({ length: count }, (_, i) => {
    const one = new THREE.Group();
    const wings = [-1, 1].map((side) => {
      const half = add(one, fillGeometry(wing), 0x55406f, 0);
      half.material.side = THREE.DoubleSide;
      half.scale.x = side;
      return half;
    });
    group.add(one);
    return { one, wings, size: 0.6 + 0.5 * ((i * 0.618) % 1), pace: 1.6 + 1.5 * ((i * 0.37) % 1), at: (i * 0.618) % 1, high: 0.45 + 0.5 * ((i * 0.41) % 1) };
  });
  group.position.z = BACK.bats;
  let time = 0;
  return {
    group,
    render(dt) {
      time += dt;
      flock.forEach(({ one, wings, size, pace, at: start, high }, i) => {
        const wide = right - left + 6;
        const way = i % 2 ? 1 : -1;
        const gone = (start * wide + time * pace) % wide;
        one.position.set(way > 0 ? left - 3 + gone : right + 3 - gone, bottom + (top - bottom) * high + Math.sin(time * 1.3 + i * 2) * 0.8, 0);
        one.scale.setScalar(size);
        for (const half of wings) half.scale.y = 0.6 + 0.9 * Math.sin(time * 13 + i);
      });
    },
  };
}

const mistOver = (level, high) => viewPlane({
  z: BACK.mist,
  body: /* glsl */ `
    float up = world.y - ${level.toFixed(2)};
    vec2 p = vec2(world.x * 0.22 - time * 0.12, world.y * 0.6);
    float wisps = cloudy(p) * 0.6 + cloudy(p * 1.9 + vec2(time * 0.17, 4.0)) * 0.4;
    float thick = smoothstep(-0.6, 0.1, up) * (1.0 - smoothstep(0.0, ${high.toFixed(2)}, up + (wisps - 0.5) * ${(high * 0.9).toFixed(2)}));
    color = vec4(0.72, 0.68, 0.9, thick * wisps * 0.62);`,
});

/** Pumpkins, bones and body parts to dress things up as. */
const costumes = {
  pumpkin(art, { r, w, h }) {
    const [a, b] = [w / 2 - 0.07, h / 2 - 0.07];
    ribs(art, a, b);
    if (r) carve(art, a * 0.95, b * 0.95, 0.03, 0x4a2417);
    stroke(art, [[-0.02, b * 0.98], [0.06, b + 0.2 * Math.min(1.4, a)]], 0.2 * Math.min(1.4, a) + 0.08, INK, 0.021);
    stroke(art, [[-0.02, b * 0.98], [0.05, b + 0.17 * Math.min(1.4, a)]], 0.2 * Math.min(1.4, a), 0x5f8a3a, 0.024);
  },
  /** One with a candle inside, so its face is always lit. */
  lantern(art, { w, h }) {
    const [a, b] = [w / 2 - 0.07, h / 2 - 0.07];
    ribs(art, a, b);
    carve(art, a * 0.95, b * 0.95);
  },
  skull(art, { w }) {
    const r = w / 2;
    for (const side of [-1, 1]) stroke(art, [[side * r * 0.36, r * 0.12], [side * r * 0.36, r * 0.02]], r * 0.42, INK, 0.03);
    stroke(art, [[0, -r * 0.2], [0, -r * 0.28]], r * 0.14, INK, 0.03);
    for (const x of [-0.36, -0.12, 0.12, 0.36]) stroke(art, [[x * r, -r * 0.5], [x * r, -r * 0.74]], 0.05, INK, 0.03);
    stroke(art, [[-r * 0.5, -r * 0.6], [r * 0.5, -r * 0.6]], 0.05, INK, 0.03);
  },
  brain(art, { w }) {
    const r = w / 2 - 0.06;
    const folds = [[[0, 0.95], [0.08, 0.5], [-0.06, 0.1], [0.06, -0.4], [0, -0.92]], [[-0.8, 0.3], [-0.5, 0.55], [-0.3, 0.25], [-0.55, 0.05], [-0.3, -0.15]], [[0.8, 0.3], [0.5, 0.6], [0.3, 0.3], [0.6, 0.05], [0.35, -0.2]], [[-0.85, -0.2], [-0.6, -0.4], [-0.35, -0.35], [-0.4, -0.65]], [[0.8, -0.25], [0.55, -0.45], [0.3, -0.55]]];
    for (const fold of folds) stroke(art, fold.map(([x, y]) => [x * r, y * r]), Math.max(0.05, r * 0.11), 0xc25a86, 0.015);
  },
  heart(art, { w }) {
    const r = w / 2 - 0.04;
    const shape = Array.from({ length: 30 }, (_, i) => (i / 30) * Math.PI * 2).map((t) => [0.8 * Math.sin(t) ** 3, 0.08 + 0.65 * Math.cos(t) - 0.25 * Math.cos(2 * t) - 0.1 * Math.cos(3 * t) - 0.05 * Math.cos(4 * t)]);
    const inside = shape.map(([x, y]) => ({ x: x * r, y: y * r })).toReversed();
    const heart = new THREE.Group();
    add(heart, fillGeometry(inside), 0xd8324f, 0);
    add(heart, lineGeometry(inside, 0.07, { closed: true }), INK, 0.004);
    stroke(heart, [[-0.45 * r, 0.3 * r], [-0.3 * r, 0.46 * r]], 0.09, 0xffffff, 0.005);
    heart.position.z = 0.03;
    art.add(heart);
    let time = 0;
    return (dt) => {
      time += dt;
      const beat = Math.max(0, Math.sin(time * 7)) ** 6 + 0.6 * Math.max(0, Math.sin(time * 7 - 0.9)) ** 6;
      heart.scale.setScalar(1 + 0.13 * beat);
    };
  },
  tombstone(art, { w, h }) {
    const words = (y, wide) => stroke(art, [[-wide * w, y * h], [wide * w, y * h]], 0.07, 0x6e678f, 0.015);
    words(0.26, 0.22);
    words(0.12, 0.3);
    words(-0.02, 0.18);
    stroke(art, [[-w * 0.3, -h * 0.5], [-w * 0.16, -h * 0.3], [-w * 0.22, -h * 0.18]], 0.05, INK, 0.016);
  },
  /** A coffin that stands up: the lid has six sides, whatever the box around it. */
  coffin(art, { w, h }) {
    const [a, b] = [w / 2 - 0.17, h / 2 - 0.17];
    const lid = h >= w ? [[-a * 0.6, -b], [a * 0.6, -b], [a, b * 0.45], [a * 0.55, b], [-a * 0.55, b], [-a, b * 0.45]] : [[-b * 0 - a, -b * 0.6], [a * 0.45, -b], [a, -b * 0.55], [a, b * 0.55], [a * 0.45, b], [-a, b * 0.6]];
    add(art, lineGeometry(at(lid), 0.07, { closed: true }), INK, 0.015);
    const s = Math.min(a, b);
    const [cx, cy] = h >= w ? [0, b * 0.35] : [a * 0.35, 0];
    const [ux, uy] = h >= w ? [0, 1] : [1, 0];
    stroke(art, [[cx - ux * s * 0.6, cy - uy * s * 0.6], [cx + ux * s * 0.35, cy + uy * s * 0.35]], 0.1, 0xf2d58a, 0.016);
    stroke(art, [[cx - uy * s * 0.3, cy - ux * s * 0.3], [cx + uy * s * 0.3, cy + ux * s * 0.3]], 0.1, 0xf2d58a, 0.016);
  },
  /** Bricks with glowing windows, for a haunted tower. */
  haunted(art, { w, h, spec }) {
    const s = Math.min(w, h) * 0.24;
    if (Math.round(spec.x * 7 + spec.y * 3) % 3 && w < h * 2.2) {
      const window = at([[-s, -s], [s, -s], [s, s * 0.5], [0, s * 1.3], [-s, s * 0.5]]);
      add(art, fillGeometry(window), 0xffc94a, 0.014);
      add(art, lineGeometry(window, 0.06, { closed: true }), INK, 0.016);
      stroke(art, [[0, -s], [0, s * 1.2]], 0.045, INK, 0.017);
    } else for (const y of [-0.17, 0.17]) stroke(art, [[-w * 0.3, y * h], [w * 0.22, y * h]], 0.05, INK, 0.014);
  },
};

/** What grows on graves: bent dry grass, and now and then a toadstool or a small pumpkin. */
function tuft(k) {
  const group = new THREE.Group();
  if (k % 7 === 3) {
    const pumpkin = outlinedShape(circle(0.2, 18).map(({ x, y }) => ({ x, y: y * 0.8 + 0.15 })), 0xf08a24, { fill: 0xf5a04a, line: 0.06, inner: 0.025, gap: 0.07 });
    group.add(pumpkin);
    stroke(group, [[0, 0.3], [0.04, 0.4]], 0.06, 0x5f8a3a, 0.03);
    return group;
  }
  if (k % 7 === 5) {
    stroke(group, [[0, 0], [0.02, 0.2]], 0.09, INK);
    add(group, fillGeometry(at([[-0.2, 0.18], [0.2, 0.18], [0.13, 0.33], [0, 0.4], [-0.13, 0.33]])), 0xb0467a, 0.01);
    return group;
  }
  for (const lean of [-0.2, -0.05, 0.17]) stroke(group, [[lean * 0.4, 0], [lean * 0.8, 0.2], [lean * 2, 0.3 - Math.abs(lean) * 0.5]], 0.045, lean > 0 ? 0x8a7a4a : INK);
  return group;
}

export const halloween = {
  sky: { amount: 0.85, low: 0xffb98a, high: 0x8068b4, stars: 0xfff3c4 },
  water: 0x86d24a, // slime
  doodles: HAUNTED,
  tuft,
  music: DIRGE,
  door({ width, height, locked }) {
    const group = new THREE.Group();
    if (!locked) {
      const face = new THREE.Group();
      const shell = outlinedShape(circle(0.34, 26).map(({ x, y }) => ({ x, y: y * 0.84 })), 0xf08a24, { movable: true, line: 0.09, inner: 0.03, gap: 0.09 });
      ribs(shell, 0.34, 0.29);
      carve(shell, 0.32, 0.29);
      face.add(shell);
      face.position.set(width / 2, height * 0.68, 0.05);
      group.add(face);
    }
    const web = webArt({ x: -width / 2, y: height, r: 0.8 });
    web.position.z = 0.2;
    return { leaf: group, frame: web };
  },
  costumes,
  scene({ dark = 0, own, lamps, moon, mist = 0, mistAt = 0, graves = [], trees = [], fences = [], webs = [], eyes = [], creature = null, bats = 4 }, { bounds }) {
    const group = new THREE.Group();
    if (moon) group.add(moonArt(moon));
    for (const spec of trees) group.add(treeArt(spec));
    for (const spec of fences) group.add(fenceArt(spec));
    graves.forEach((spec, i) => group.add(graveArt(spec, i)));
    for (const spec of webs) group.add(webArt(spec));
    if (mist) group.add(mistOver(mistAt, mist));
    const moving = [...(creature ? [creatureArt(creature)] : []), ...eyes.map(eyesArt), ...(bats && bounds ? [flyBy(bats, bounds)] : [])];
    for (const thing of moving) group.add(thing.group);
    const night = dark ? darkness({ amount: dark, own, lamps }) : null;
    if (night) group.add(night.mesh);
    return {
      group,
      render(dt, player, lights, isOpen) {
        for (const thing of moving) thing.render(dt, player, isOpen);
        night?.render(player, lights);
      },
    };
  },
};
