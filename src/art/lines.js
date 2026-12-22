import * as THREE from 'three';
import { DRAIN_GLSL, NOISE_GLSL, page, soakedPaper } from './page.js';
import { INK } from './palette.js';

const DISC_SIDES = 14;
const EVERYTHING = 1e9;

/** Advance the hand-drawn wobble. Runs on real time, so it carries on in slow motion. */
export function tickLines(realDt) {
  page.time.value += realDt;
}

/**
 * Flat colour whose edges boil: they shift a few times a second, as if every frame
 * were drawn again by hand. The shift depends on local position, so moving objects don't swim.
 *
 * vivid lines keep their colour while the rest of the page drains to gray.
 * The wet uniform (0 to 1) gives a line from lineGeometry a gloss, which dries in patches.
 * The start, direction, extent and drawn uniforms show only part of a line, for sketching it in.
 */
export function lineMaterial(color, { shimmer = 0.022, vivid = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) },
      time: page.time,
      drain: vivid ? { value: 0 } : page.drain,
      shimmer: { value: shimmer },
      seed: { value: Math.random() * 40 },
      wet: { value: 0 },
      start: { value: 0 },
      direction: { value: 1 },
      extent: { value: EVERYTHING },
      drawn: { value: EVERYTHING },
    },
    vertexShader: /* glsl */ `
      attribute float along;
      attribute vec2 offset;
      uniform float time;
      uniform float shimmer;
      uniform float seed;
      varying float vAlong;
      varying vec2 vOffset;
      varying vec2 vLocal;
      void main() {
        float beat = mod(floor(time * 7.0), 64.0) * 2.4 + seed;
        vec3 p = position;
        p.x += shimmer * (0.65 * sin(p.y * 4.3 + p.x * 2.1 + beat) + 0.35 * sin(p.y * 9.7 - p.x * 3.0 + beat * 1.7));
        p.y += shimmer * (0.65 * sin(p.x * 3.9 - p.y * 1.7 + beat * 1.3) + 0.35 * sin(p.x * 8.9 + p.y * 4.0 - beat * 2.1));
        // The pen presses harder in some places than in others.
        if (along >= 0.0) p.xy += offset * (0.11 * sin(along * 3.1 + beat * 0.9) + 0.07 * sin(along * 7.3 - beat * 1.9));
        vAlong = along;
        vOffset = mat2(modelMatrix) * offset / (along < 0.0 ? length(modelMatrix[0].xy) : 1.0);
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float wet;
      uniform float start;
      uniform float direction;
      uniform float extent;
      uniform float drawn;
      varying float vAlong;
      varying vec2 vOffset;
      varying vec2 vLocal;
      ${NOISE_GLSL}
      ${DRAIN_GLSL}
      void main() {
        if (drawn < extent && mod((vAlong - start) * direction, extent) > drawn) discard;
        vec3 c = drained(color);
        // Pencil catches on the grain of the paper.
        c += drain * 0.22 * smoothstep(0.45, 0.75, noise(vLocal * 34.0));
        if (wet > 0.0) {
          float patches = noise(vLocal * 5.0) * 0.7 + noise(vLocal * 17.0) * 0.3;
          float still = smoothstep(patches - 0.12, patches + 0.12, wet * 1.24 - 0.12);
          float lit = dot(vOffset, vec2(-0.45, 0.89)) / 0.09;
          float gloss = smoothstep(0.28, 0.42, lit) * (1.0 - smoothstep(0.58, 0.74, lit));
          float broken = smoothstep(0.3, 0.42, noise(vec2(vAlong * 2.6, 4.0)));
          if (vAlong < -0.5) {
            // A blob is domed, so it catches the light in a curved sliver near its upper left.
            float far = length(vOffset);
            lit = dot(vOffset, vec2(-0.45, 0.89));
            gloss = smoothstep(0.52, 0.58, far) * (1.0 - smoothstep(0.7, 0.76, far));
            broken = smoothstep(0.78, 0.86, lit / max(far, 0.01));
          }
          float sheen = smoothstep(-1.0, 0.9, lit) * 0.07;
          c += still * (vec3(0.8, 0.88, 1.0) * gloss * broken + vec3(0.35, 0.5, 1.0) * sheen);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * A line of even width with round joins and ends. Points are {x, y}.
 * sides is how many corners the round ends have.
 * Each vertex knows how far along the line it is, and its offset from the middle.
 * userData.path keeps the points, the distance along at each, and the full length.
 */
export function lineGeometry(points, width, { closed = false, sides = DISC_SIDES } = {}) {
  const r = width / 2;
  const position = [];
  const alongs = [];
  const offsets = [];
  const index = [];
  const count = points.length;
  const vertex = (p, x, y, along, ox = x, oy = y) => {
    position.push(p.x + x, p.y + y, 0);
    alongs.push(along);
    offsets.push(ox, oy);
  };

  const distances = [];
  let along = 0;
  for (let i = 0; i < count; i++) {
    distances.push(along);
    if (!closed && i === count - 1) break;
    const a = points[i];
    const b = points[(i + 1) % count];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length === 0) continue;
    const nx = (-(b.y - a.y) / length) * r;
    const ny = ((b.x - a.x) / length) * r;
    const o = position.length / 3;
    vertex(a, nx, ny, along);
    vertex(a, -nx, -ny, along);
    along += length;
    vertex(b, -nx, -ny, along);
    vertex(b, nx, ny, along);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  points.forEach((p, i) => {
    const a = points[closed ? (i + count - 1) % count : Math.max(0, i - 1)];
    const b = points[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / l;
    const ny = (b.x - a.x) / l;
    const o = position.length / 3;
    vertex(p, 0, 0, distances[i]);
    for (let s = 0; s < sides; s++) {
      const t = (s / sides) * Math.PI * 2;
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r;
      // Only the part across the line, to match the straight pieces the disc overlaps.
      const across = x * nx + y * ny;
      vertex(p, x, y, distances[i], across * nx, across * ny);
      index.push(o, o + 1 + s, o + 1 + ((s + 1) % sides));
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(alongs, 1));
  geometry.setAttribute('offset', new THREE.Float32BufferAttribute(offsets, 2));
  geometry.setIndex(index);
  geometry.userData.path = { points, distances, length: along, closed };
  return geometry;
}

/** The filled inside of a polygon, apart from any holes. */
export function fillGeometry(points, holes = []) {
  const corners = (ring) => ring.map((p) => new THREE.Vector2(p.x, p.y));
  const shape = new THREE.Shape(corners(points));
  shape.holes = holes.map((hole) => new THREE.Path(corners(hole)));
  return new THREE.ShapeGeometry(shape);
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
 * The house style for solid things: paper soaked with colour, bold black outline, thin coloured
 * inner stroke. Points run counter-clockwise. Pass a fill for one flat colour instead of paper,
 * and movable for things that don't stay put on the page.
 */
export function outlinedShape(
  points,
  color,
  { fill = null, movable = false, line = 0.16, inner = 0.055, gap = 0.17 } = {},
) {
  const group = new THREE.Group();
  const add = (geometry, material, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    group.add(mesh);
  };
  add(fillGeometry(points), fill === null ? soakedPaper(points, color, { movable }) : lineMaterial(fill), 0);
  const innerLine = subdivide(inset(points, gap), 0.4);
  add(lineGeometry(innerLine, inner, { closed: true }), lineMaterial(color), 0.01);
  add(lineGeometry(subdivide(points, 0.4), line, { closed: true }), lineMaterial(INK), 0.02);
  return group;
}
