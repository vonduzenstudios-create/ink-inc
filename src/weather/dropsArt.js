import * as THREE from 'three';
import { fillGeometry } from '../art/lines.js';
import { DRAIN_GLSL, drainWithPage, page } from '../art/page.js';
import { CLOUD, INK } from '../art/palette.js';

const MOST = 160; // drops in the air at once
const DEPTH = 4.2;

const RAIN_AREA = { width: 40, height: 22 }; // enough to fill the view when zoomed out
const RAIN_SPEED = 21;
const RAIN_DEPTH = -6;

/** Drops that fly up from splashes: ink outlines with a blue heart, stretched along their way. */
export class DropsArt {
  #drops = [];

  constructor(root, gravity) {
    this.gravity = gravity;
    const make = (r, color, z) => {
      const mesh = new THREE.InstancedMesh(dropGeometry(r), drainWithPage(new THREE.MeshBasicMaterial({ color })), MOST);
      mesh.position.z = z;
      mesh.count = 0;
      mesh.frustumCulled = false;
      root.add(mesh);
      return mesh;
    };
    this.meshes = [make(1, INK, DEPTH), make(0.62, CLOUD, DEPTH + 0.01)];
    this.meshes[1].material.color = page.water.line.value;
  }

  /** Something hit the water here. */
  splash({ x, y, speed, size }) {
    const count = Math.min(26, Math.round(Math.min(3, size * 8) + size * speed * 2.2));
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const up = speed * (0.45 + 0.75 * Math.random());
      this.#add({
        x: x + side * size * 0.4 * Math.random(),
        y: y + 0.05,
        vx: side * (0.3 + 0.6 * Math.random()) * Math.min(speed, 7) * 0.5,
        vy: Math.min(up, 9),
        r: 0.045 + 0.06 * Math.random() * Math.min(1, speed / 5),
      });
    }
  }

  /** A raindrop bounces off the surface. */
  patter(x, y) {
    for (const side of [-1, 1]) this.#add({ x, y, vx: side * 0.9, vy: 1.6 + Math.random(), r: 0.032 });
  }

  #add(drop) {
    if (this.#drops.length < MOST) this.#drops.push(drop);
  }

  /** isDry tells if a point is inside something that keeps water out: drops don't show in there. */
  render(dt, waterAt, isDry) {
    this.#drops = this.#drops.filter((d) => {
      d.vx += page.down.value.x * this.gravity * dt;
      d.vy += page.down.value.y * this.gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (isDry(d.x, d.y)) return false;
      const surface = waterAt(d.x, d.y);
      return d.vy > 0 || (surface > -Infinity ? d.y > surface : d.vy > -14);
    });
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 0, 1);
    this.#drops.forEach((d, i) => {
      const long = 1 + Math.min(1.2, Math.hypot(d.vx, d.vy) * 0.12);
      turn.setFromAxisAngle(axis, Math.atan2(d.vy, d.vx));
      matrix.compose(new THREE.Vector3(d.x, d.y, 0), turn, new THREE.Vector3(d.r * long, d.r / Math.sqrt(long), 1));
      for (const mesh of this.meshes) mesh.setMatrixAt(i, matrix);
    });
    for (const mesh of this.meshes) {
      mesh.count = this.#drops.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  reset() {
    this.#drops = [];
  }
}

/** Slanted pencil strokes that fall behind everything. amount runs from 0 to 1. */
export class RainArt {
  constructor(amount, slant, root) {
    const count = Math.round(0.31 * RAIN_AREA.width * RAIN_AREA.height * amount);
    const position = [];
    const seed = [];
    const index = [];
    for (let i = 0; i < count; i++) {
      const at = [((i * 0.61803) % 1) * RAIN_AREA.width, ((i * 0.75488) % 1) * RAIN_AREA.height, 0.6 + 0.5 * ((i * 0.569) % 1)];
      for (const corner of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
        position.push(...corner, 0);
        seed.push(...at);
      }
      const o = i * 4;
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3));
    geometry.setIndex(index);
    this.slant = slant;
    this.uniforms = { fallen: { value: new THREE.Vector2() }, middle: { value: new THREE.Vector2() }, way: { value: new THREE.Vector2() }, drain: page.drain };
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 seed;
        uniform vec2 fallen;
        uniform vec2 middle;
        uniform vec2 way;
        varying float up;
        void main() {
          vec2 area = vec2(${RAIN_AREA.width.toFixed(1)}, ${RAIN_AREA.height.toFixed(1)});
          vec2 p = seed.xy + fallen * seed.z;
          p = middle + mod(p - middle, area) - area / 2.0; // the same rain, wherever the view goes
          p += way * position.y * 0.85 * seed.z + vec2(way.y, -way.x) * position.x * 0.035;
          up = position.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, ${RAIN_DEPTH.toFixed(1)}, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float up;
        ${DRAIN_GLSL}
        void main() {
          gl_FragColor = vec4(drained(vec3(0.2, 0.36, 0.62)), 0.42 * (1.0 - up));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    root.add(this.mesh);
  }

  render(dt, { x, y }) {
    const { fallen, way } = this.uniforms;
    // The slant turns along with the way down.
    const { x: dx, y: dy } = page.down.value;
    way.value.set(this.slant * dy - dx, -dy - this.slant * dx); // back up along its path
    fallen.value.addScaledVector(way.value, -RAIN_SPEED * dt);
    way.value.normalize();
    this.uniforms.middle.value.set(x, y);
  }
}

function dropGeometry(r) {
  return fillGeometry(Array.from({ length: 14 }, (_, i) => {
    const t = (i / 14) * Math.PI * 2;
    return { x: Math.cos(t) * r, y: Math.sin(t) * r };
  }));
}
