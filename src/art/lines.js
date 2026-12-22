import * as THREE from 'three';
import { INK } from './palette.js';

const DISC_SIDES = 14;
const clock = { value: 0 };

/** Advance the hand-drawn shimmer. Runs on real time, so it carries on in slow motion. */
export function tickLines(realDt) {
  clock.value += realDt;
}

/**
 * Flat colour whose edges shift very slightly a few times a second, as if redrawn by hand.
 * The shift depends on local position, so moving objects don't swim.
 */
export function lineMaterial(color, { shimmer = 0.012 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, time: clock, shimmer: { value: shimmer } },
    vertexShader: /* glsl */ `
      uniform float time;
      uniform float shimmer;
      void main() {
        float beat = floor(time * 6.0);
        vec3 p = position;
        p.x += shimmer * sin(p.y * 5.3 + p.x * 2.1 + beat * 2.4);
        p.y += shimmer * sin(p.x * 4.7 - p.y * 1.7 + beat * 4.1);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** A line of even width with round joins and ends. Points are {x, y}. */
export function lineGeometry(points, width, { closed = false } = {}) {
  const r = width / 2;
  const position = [];
  const index = [];
  const count = points.length;

  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const a = points[i];
    const b = points[(i + 1) % count];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length === 0) continue;
    const nx = (-(b.y - a.y) / length) * r;
    const ny = ((b.x - a.x) / length) * r;
    const o = position.length / 3;
    position.push(a.x + nx, a.y + ny, 0, a.x - nx, a.y - ny, 0);
    position.push(b.x - nx, b.y - ny, 0, b.x + nx, b.y + ny, 0);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  for (const p of points) {
    const o = position.length / 3;
    position.push(p.x, p.y, 0);
    for (let s = 0; s < DISC_SIDES; s++) {
      const t = (s / DISC_SIDES) * Math.PI * 2;
      position.push(p.x + Math.cos(t) * r, p.y + Math.sin(t) * r, 0);
      index.push(o, o + 1 + s, o + 1 + ((s + 1) % DISC_SIDES));
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

/** The filled inside of a polygon. */
export function fillGeometry(points) {
  return new THREE.ShapeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.y))));
}

/** Break long straight edges into short ones, so the shimmer bends them too. */
export function subdivide(points, spacing, closed = true) {
  const out = [];
  for (let i = 0; i < (closed ? points.length : points.length - 1); i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / spacing));
    for (let k = 0; k < n; k++) {
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    }
  }
  if (!closed) out.push(points.at(-1));
  return out;
}

/** Shrink a counter-clockwise polygon by an even distance. */
export function inset(points, distance) {
  const n = points.length;
  return points.map((p, i) => {
    const a = points[(i + n - 1) % n];
    const b = points[(i + 1) % n];
    const n1 = leftNormal(a, p);
    const n2 = leftNormal(p, b);
    const scale = distance / Math.max(0.3, 1 + n1.x * n2.x + n1.y * n2.y);
    return { x: p.x + (n1.x + n2.x) * scale, y: p.y + (n1.y + n2.y) * scale };
  });
}

function leftNormal(a, b) {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
}

/**
 * The house style for solid things: paper fill, bold black outline, thin coloured inner stroke.
 * Points run counter-clockwise.
 */
export function outlinedShape(points, color, { fill = 0xffffff, line = 0.16, inner = 0.055, gap = 0.17 } = {}) {
  const group = new THREE.Group();
  const add = (geometry, c, z) => {
    const mesh = new THREE.Mesh(geometry, lineMaterial(c));
    mesh.position.z = z;
    group.add(mesh);
  };
  add(fillGeometry(points), fill, 0);
  add(lineGeometry(subdivide(inset(points, gap), 0.4), inner, { closed: true }), color, 0.01);
  add(lineGeometry(subdivide(points, 0.4), line, { closed: true }), INK, 0.02);
  return group;
}
