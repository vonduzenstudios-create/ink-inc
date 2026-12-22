import * as THREE from 'three';
import { NOISE_GLSL, page } from '../art/page.js';
import { fieldAt } from './poles.js';

const GRID = 0.3; // metres between two filings
const AROUND = 1.15; // how far from a magnet they lie
const LENGTH = 0.2; // metres
const WIDTH = 0.038;
const STRONG = 2.2; // where the field is this strong they are at their longest
const MOST = 6000;
const FELT = 3; // metres; magnets further away than this don't turn a filing
const MOVED = 0.01; // metres that a magnet moves before they are laid out again
const DEPTH = -0.4; // under everything that is drawn, but on the paper

/**
 * Iron filings around magnets, like in a school experiment. They point along the field, so they show how
 * far a magnet reaches, and whether two of them pull together or push apart.
 */
export class FilingsArt {
  #mesh;
  #last = [];

  constructor(scene) {
    const material = new THREE.ShaderMaterial({
      uniforms: { time: page.time },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float time;
        ${NOISE_GLSL}
        void main() {
          vec4 place = instanceMatrix * vec4(position, 1.0);
          // Every few beats each one is drawn again, a little off.
          float beat = mod(floor(time * 7.0), 64.0);
          vec2 middle = instanceMatrix[3].xy;
          place.xy += 0.02 * (vec2(hash(middle + beat), hash(middle.yx - beat)) - 0.5);
          gl_Position = projectionMatrix * modelViewMatrix * place;
        }`,
      fragmentShader: /* glsl */ `
        void main() {
          gl_FragColor = vec4(vec3(0.25, 0.27, 0.32), 0.8);
          #include <colorspace_fragment>
        }`,
    });
    this.#mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, MOST);
    this.#mesh.count = 0;
    this.#mesh.frustumCulled = false;
    this.#mesh.position.z = DEPTH;
    scene.add(this.#mesh);
  }

  /** @param spots of every magnet, in the world: { x, y, pole } */
  show(spots) {
    const last = this.#last;
    const isSame = spots.length === last.length && spots.every((s, i) => Math.abs(s.x - last[i].x) + Math.abs(s.y - last[i].y) < MOVED && s.pole === last[i].pole);
    if (isSame) return;
    this.#last = spots;
    // Sorted into squares, so that a filing only looks at the magnets around it.
    const squares = new Map();
    const cells = new Map();
    const reach = Math.ceil(AROUND / GRID);
    for (const spot of spots) {
      const key = squareOf(spot.x, spot.y);
      if (!squares.has(key)) squares.set(key, []);
      squares.get(key).push(spot);
      const [i, j] = [Math.round(spot.x / GRID), Math.round(spot.y / GRID)];
      for (let di = -reach; di <= reach; di++) for (let dj = -reach; dj <= reach; dj++) cells.set(`${i + di},${j + dj}`, [i + di, j + dj]);
    }
    let count = 0;
    const { array } = this.#mesh.instanceMatrix;
    for (const [i, j] of cells.values()) {
      if (count === MOST) break;
      // Always at the same place on the page, scattered a little.
      const p = { x: (i + 0.7 * (scatter(i, j) - 0.5)) * GRID, y: (j + 0.7 * (scatter(j + 31, i) - 0.5)) * GRID };
      const near = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) near.push(...(squares.get(squareOf(p.x + a * FELT, p.y + b * FELT)) ?? []));
      const gap = Math.sqrt(near.reduce((least, s) => Math.min(least, (s.x - p.x) ** 2 + (s.y - p.y) ** 2), Infinity));
      if (gap > AROUND) continue;
      const { x, y } = fieldAt(p, near);
      const strength = Math.hypot(x, y);
      const size = Math.min(1, strength / STRONG) ** 0.5 * Math.min(1, (AROUND - gap) / 0.35);
      if (size < 0.15) continue;
      const [cos, sin] = [x / strength, y / strength];
      const length = LENGTH * size;
      const width = WIDTH * (0.5 + 0.5 * size);
      array.set([cos * length, sin * length, 0, 0, -sin * width, cos * width, 0, 0, 0, 0, 1, 0, p.x, p.y, 0, 1], count * 16);
      count++;
    }
    this.#mesh.count = count;
    this.#mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.#mesh.removeFromParent();
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
    this.#mesh.dispose();
  }
}

const squareOf = (x, y) => `${Math.floor(x / FELT)},${Math.floor(y / FELT)}`;

/** A number from 0 to 1 that is always the same for a place. */
function scatter(i, j) {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
