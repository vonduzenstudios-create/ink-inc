import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from './lines.js';
import { page } from './page.js';
import { INK } from './palette.js';

/*
 * What haunts a page: ghosts, bats, spiders and the monster. They are drawn over the dark (see darkness.js), so that they
 * can always be seen. Each is { group, render, still }: the group goes where the spook is, and `still` is what stays put.
 */

const DEPTH = 5.8;
const SHEET = 0xf4f0ff;
const NIGHT = 0x3b2a5c;
const EMBER = 0xffb52e;
const BLUSH = 0xff9db0;

const pts = (list, k = 1) => list.map(([x, y]) => ({ x: x * k, y: y * k }));
const mesh = (geometry, color, z) => {
  const one = new THREE.Mesh(geometry, lineMaterial(color));
  one.position.z = z;
  return one;
};
const line = (list, width, color, z, closed = false) => mesh(lineGeometry(list, width, { closed }), color, z);
const dot = (x, y, r, color, z) => line([{ x, y }, { x: x + 0.001, y }], r * 2, color, z);
const ease = (dt, speed) => 1 - Math.exp(-dt * speed);

/** Light around something, that nothing else needs to know of. */
function halo(r, color, strength) {
  const one = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color(color) }, drain: page.drain },
    vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 color; uniform float drain; varying vec2 at; void main() { float near = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(color, near * near * ${strength.toFixed(2)} * (1.0 - drain * 0.6));\n#include <colorspace_fragment>\n}`,
  }));
  one.position.z = -0.1;
  return one;
}

/** A bedsheet with eyes. When someone looks at a shy one, it holds its hands before them. */
function ghost(r) {
  const group = new THREE.Group();
  const top = Array.from({ length: 13 }, (_, i) => Math.PI * (i / 12)).map((t) => [Math.cos(t) * 0.8, 0.28 + Math.sin(t) * 0.75]);
  const hem = [[-0.92, -0.85], [-0.62, -0.66], [-0.34, -0.96], [0, -0.7], [0.32, -0.98], [0.6, -0.68], [0.9, -0.86]];
  const sheet = new THREE.Group();
  sheet.add(halo(r * 2.6, 0xcfd6ff, 0.5), outlinedShape(pts([...top, ...hem], r), 0xa9a4dc, { fill: SHEET, line: 0.11, inner: 0.04, gap: 0.11 }));
  const face = new THREE.Group();
  for (const side of [-1, 1]) face.add(dot(side * 0.26 * r, 0.42 * r, 0.115 * r, INK, 0));
  const mouth = line(pts([[0, 0.02], [0, 0.1]], r), 0.2 * r, INK, 0);
  face.add(mouth);
  face.position.z = 0.04;
  const hands = new THREE.Group();
  for (const side of [-1, 1]) {
    hands.add(dot(side * 0.27 * r, 0.4 * r, 0.23 * r, INK, 0), dot(side * 0.27 * r, 0.4 * r, 0.16 * r, SHEET, 0.01), dot(side * 0.52 * r, 0.05 * r, 0.09 * r, BLUSH, 0.005));
  }
  hands.position.z = 0.06;
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.add(line(pts([[0, 0], [0.42, 0.14]], r), 0.34 * r, INK, 0), line(pts([[0, 0], [0.42, 0.14]], r), 0.2 * r, SHEET, 0.01));
    arm.position.set(side * 0.62 * r, 0.1 * r, 0.03);
    arm.scale.x = side;
    return arm;
  });
  sheet.add(face, hands, ...arms);
  group.add(sheet);
  let time = Math.random() * 9;
  let turn = 0;
  let hides = 0;
  return {
    group,
    render(dt, { vx, isAwake, isHome, player }) {
      time += dt;
      turn += ((isAwake ? Math.sign(vx) : Math.sign(player.x)) * 0.16 - turn) * ease(dt, 6);
      hides += ((isAwake || isHome ? 0 : 1) - hides) * ease(dt, 12);
      sheet.position.y = Math.sin(time * 2.4) * 0.07;
      sheet.rotation.z = -turn * (isAwake ? 1.1 : 0.2);
      sheet.scale.set(1 + 0.03 * Math.sin(time * 3.1), 1 - 0.03 * Math.sin(time * 3.1), 1);
      face.position.x = turn * r;
      hands.visible = hides > 0.5;
      mouth.scale.y = isAwake ? 1.6 : 1;
      arms.forEach((arm, i) => {
        arm.visible = hides <= 0.5;
        arm.rotation.z = (i ? 1 : -1) * (isAwake ? 0.7 + 0.25 * Math.sin(time * 9) : 0.1);
      });
    },
  };
}

function bat(r) {
  const group = new THREE.Group();
  const wing = pts([[0.2, 0.3], [0.9, 1.0], [1.35, 0.95], [2.0, 0.35], [1.6, 0.35], [1.4, -0.1], [1.05, 0.12], [0.7, -0.35], [0.25, -0.25]], r);
  const wings = [-1, 1].map((side) => {
    const one = new THREE.Group();
    one.add(outlinedShape(wing.toReversed(), 0x9a7ad0, { fill: NIGHT, line: 0.09, inner: 0.035, gap: 0.08 }));
    one.scale.x = side;
    one.position.z = -0.03;
    return one;
  });
  const body = outlinedShape(pts([[0.42, -0.1], [0.4, 0.35], [0.42, 0.85], [0.18, 0.55], [-0.18, 0.55], [-0.42, 0.85], [-0.4, 0.35], [-0.42, -0.1], [-0.2, -0.5], [0.2, -0.5]], r), 0x9a7ad0, { fill: NIGHT, line: 0.09, inner: 0.03, gap: 0.08 });
  group.add(halo(r * 3, EMBER, 0.3), ...wings, body);
  for (const side of [-1, 1]) {
    group.add(dot(side * 0.17 * r, 0.22 * r, 0.12 * r, EMBER, 0.05));
    group.add(mesh(fillGeometry(pts([[side * 0.06, -0.08], [side * 0.18, -0.08], [side * 0.12, -0.27]].sort((a, b) => a[0] - b[0]), r)), 0xffffff, 0.05));
  }
  let time = Math.random() * 9;
  return {
    group,
    render(dt) {
      time += dt;
      const flap = Math.sin(time * 17);
      for (const one of wings) one.scale.y = 0.55 + 0.6 * flap;
      body.position.y = -0.1 * r * flap;
    },
  };
}

/** It hangs on a thread from (x, hang). */
function spider(r, { x, y, hang = y + 3 }) {
  const group = new THREE.Group();
  const legs = [];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const up = 0.55 - i * 0.36;
    const leg = line(pts([[side * 0.5, up * 0.5], [side * 1.05, up + 0.5], [side * (1.45 - 0.06 * i), up - 0.45]], r), 0.1, INK, -0.02);
    legs.push(leg);
    group.add(leg);
  }
  const round = Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r * 0.8, y: Math.sin(t) * r * 0.78 }));
  group.add(halo(r * 2.4, 0xff5a5a, 0.3), outlinedShape(round, 0x9a7ad0, { fill: NIGHT, line: 0.1, inner: 0.04, gap: 0.1 }));
  for (const [ex, ey, er] of [[-0.24, -0.12, 0.2], [0.24, -0.12, 0.2], [-0.5, 0.12, 0.1], [0.5, 0.12, 0.1]]) group.add(dot(ex * r, ey * r, er * r, 0xffffff, 0.04), dot(ex * r, (ey - 0.04) * r, er * r * 0.5, 0xc22b3a, 0.05));
  group.add(line(pts([[-0.3, -0.42], [-0.15, -0.5], [0, -0.44], [0.15, -0.5], [0.3, -0.42]], r), 0.06, 0xffffff, 0.05));
  const still = new THREE.Group();
  const thread = line([{ x: 0, y: 0 }, { x: 0, y: -1 }], 0.05, 0xe9e4f6, 0);
  still.add(thread);
  still.position.set(x, hang, DEPTH - 0.1);
  let time = Math.random() * 9;
  const stretch = () => {
    thread.scale.y = Math.max(0.01, hang - group.position.y - r * 0.6);
    still.position.x = group.position.x;
  };
  group.position.set(x, y, 0);
  stretch();
  return {
    group,
    still,
    render(dt, { vx }) {
      time += dt;
      legs.forEach((leg, i) => (leg.rotation.z = 0.07 * Math.sin(time * 7 + i * 1.9)));
      stretch();
      still.rotation.z = Math.max(-0.2, Math.min(0.2, vx * 0.02));
    },
  };
}

/** A scribble of darkness with far too many teeth. */
function monster(r) {
  const group = new THREE.Group();
  const shaggy = (k, wild) => Array.from({ length: 44 }, (_, i) => {
    const t = (i / 44) * Math.PI * 2;
    const far = r * k * (i % 2 ? 1 + wild * (0.6 + 0.4 * Math.sin(i * 5.3)) : 0.94);
    return { x: Math.cos(t) * far * 1.02, y: Math.sin(t) * far };
  });
  const fur = [mesh(fillGeometry(shaggy(1, 0.16)), INK, -0.1), mesh(fillGeometry(shaggy(0.97, 0.12)), 0x2c1c49, -0.08)];
  group.add(halo(r * 1.9, 0x7a3cff, 0.5), ...fur);
  for (let i = 0; i < 26; i++) {
    const t = i * 2.39996;
    const far = r * Math.sqrt(0.1 + 0.8 * ((i * 0.618) % 1));
    const [cx, cy] = [Math.cos(t) * far, Math.sin(t) * far];
    group.add(line([{ x: cx, y: cy }, { x: cx + 0.16 * r * Math.cos(t + 1), y: cy + 0.16 * r * Math.sin(t + 1) }], 0.07, i % 2 ? 0x54398a : INK, -0.05));
  }
  const jaw = (up) => {
    const half = new THREE.Group();
    const n = 7;
    const rim = Array.from({ length: n * 2 + 1 }, (_, i) => {
      const x = -0.12 + (i / (n * 2)) * 1.02;
      return { x: x * r, y: up * (i % 2 ? -0.19 : 0.02 + 0.05 * Math.sin((i / (n * 2)) * Math.PI)) * r };
    });
    const gum = [{ x: 0.95 * r, y: up * 0.16 * r }, { x: 0.4 * r, y: up * 0.24 * r }, { x: -0.16 * r, y: up * 0.14 * r }];
    const teeth = [...rim, ...gum];
    half.add(mesh(fillGeometry(up > 0 ? teeth : teeth.toReversed()), 0xfff8e4, 0.05), line(rim, 0.08, INK, 0.06));
    half.position.y = -0.18 * r;
    return half;
  };
  const throat = mesh(fillGeometry(Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((t) => ({ x: r * (0.4 + 0.53 * Math.cos(t)), y: r * (0.34 * Math.sin(t)) }))), 0xb3203c, 0.03);
  throat.position.y = -0.18 * r;
  const jaws = [jaw(1), jaw(-1)];
  group.add(throat, ...jaws);
  const eyes = [[0.08, 0.5, 0.2], [0.55, 0.56, 0.25], [0.32, 0.8, 0.1]].map(([ex, ey, er]) => {
    const eye = new THREE.Group();
    eye.add(dot(0, 0, er * r + 0.06, INK, 0.05), dot(0, 0, er * r, 0xfff3b0, 0.06));
    const pupil = dot(0, 0, er * r * 0.42, 0xb3203c, 0.07);
    eye.add(pupil);
    eye.position.set(ex * r, ey * r, 0);
    group.add(eye);
    return { eye, pupil, er };
  });
  const arms = [0.3, -0.55].map((at, i) => {
    const arm = new THREE.Group();
    const reach = pts([[0, 0], [0.5, 0.24], [0.95, -0.06]], r);
    arm.add(line(reach, 0.24 * r, INK, 0), line(reach, 0.15 * r, 0x2c1c49, 0.01));
    for (const claw of [-0.5, 0, 0.5]) arm.add(line([{ x: 0.95 * r, y: -0.06 * r }, { x: (0.95 + 0.3 * Math.cos(claw)) * r, y: (-0.12 + 0.3 * Math.sin(claw - 0.3)) * r }], 0.1, 0xfff8e4, 0.02));
    arm.position.set(0.5 * r, at * r, -0.15 + 0.3 * i);
    group.add(arm);
    return arm;
  });
  let time = 0;
  return {
    group,
    render(dt, { vx, isAwake, player: { x: ahead, y: over } }) {
      time += dt;
      if (Math.abs(vx) > 0.5) group.scale.x = Math.sign(vx);
      const player = { x: ahead * group.scale.x, y: over };
      const bite = isAwake ? 0.5 + 0.5 * Math.sin(time * 11) : 0.12;
      jaws[0].position.y = (-0.18 + 0.26 * bite) * r;
      jaws[1].position.y = (-0.18 - 0.26 * bite) * r;
      throat.scale.y = 0.25 + bite;
      fur.forEach((one, i) => (one.rotation.z = Math.sin(time * 5) * 0.05 + (i ? 0.04 : 0)));
      const far = Math.hypot(player.x, player.y) || 1;
      for (const { eye, pupil, er } of eyes) {
        pupil.position.set((player.x / far) * er * r * 0.45, (player.y / far) * er * r * 0.45, 0.07);
        eye.scale.y = isAwake ? 1 : 0.28;
      }
      arms.forEach((arm, i) => (arm.rotation.z = isAwake ? 0.5 * Math.sin(time * 11 + i * 2.4) : -0.7));
    },
  };
}

const KINDS = { ghost, bat, spider, monster };

export function spookArt(kind, r, spec) {
  const art = KINDS[kind](r, spec);
  art.group.position.z = DEPTH;
  return art;
}
