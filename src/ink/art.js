import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../art/lines.js';
import { MAX_BLOTS } from './fill.js';
import { hatch } from './geometry.js';
import { LINE_WIDTH } from './inks.js';

const CORE_WIDTH = 0.055;
const DRY_SECONDS = 1.2;
const WET = new THREE.Color(0xffffff);
const STRAINED = new THREE.Color(0xe0392b);

/** Flat colour that only shows inside a set of round, slightly ragged blots. */
function blotMaterial(color, blots) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, blots },
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        at = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform vec3 blots[${MAX_BLOTS}];
      varying vec2 at;
      void main() {
        bool inked = false;
        for (int i = 0; i < ${MAX_BLOTS}; i++) {
          vec2 d = at - blots[i].xy;
          float angle = atan(d.y, d.x);
          float ragged = 1.0 + 0.05 * sin(angle * 7.0) + 0.04 * sin(angle * 12.0 + 1.0);
          if (blots[i].z > 0.0 && length(d) < blots[i].z * ragged) inked = true;
        }
        if (!inked) discard;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Artwork for drawn ink: a bold black line with a thin core that shows the kind of ink. */
export class StrokeArt {
  group = new THREE.Group();
  #age = 0;
  #hubs = [];
  #blots = { value: Array.from({ length: MAX_BLOTS }, () => new THREE.Vector3()) };

  constructor(ink) {
    this.ink = ink;
    this.dryColor = new THREE.Color(ink.core);
    this.coreMaterial = lineMaterial(ink.core);
    this.lineMaterial = lineMaterial(ink.line);
    this.group.position.z = 2;
  }

  setShape({ points, closed }) {
    this.#clear();
    if (closed) {
      // Both of these only show where ink has been poured in.
      this.#add(fillGeometry(points), blotMaterial(this.ink.line, this.#blots), 0);
      const shading = blotMaterial(this.ink.core, this.#blots);
      for (const line of hatch(points, 0.26)) this.#add(lineGeometry(line, 0.03), shading, 0.01);
    }
    this.#add(lineGeometry(points, LINE_WIDTH, { closed }), this.lineMaterial, 0.02);
    this.#add(lineGeometry(points, CORE_WIDTH, { closed }), this.coreMaterial, 0.03);
  }

  /** Draw an axle at a point on the line, and bring the line in front of its wheels. */
  addHub(at) {
    const dot = [at];
    this.group.position.z = 2.1;
    this.#hubs.push(
      this.#add(lineGeometry(dot, 0.34), this.lineMaterial, 0.04),
      this.#add(lineGeometry(dot, 0.14), this.coreMaterial, 0.05),
    );
  }

  showFill({ blots }) {
    blots.forEach((b, i) => this.#blots.value[i].set(b.x, b.y, b.r));
  }

  /** Fresh ink glistens, then dries. Returns false once it is dry. */
  dry(dt) {
    this.#age += dt;
    const t = Math.min(1, this.#age / DRY_SECONDS);
    this.coreMaterial.uniforms.color.value.lerpColors(WET, this.dryColor, t * t);
    return t < 1;
  }

  /** Redden the core of a bendy line as it gets close to snapping. */
  showStrain(strain) {
    const t = Math.min(1, Math.max(0, strain * 1.4 - 0.4));
    this.coreMaterial.uniforms.color.value.lerpColors(this.dryColor, STRAINED, t);
  }

  dispose() {
    this.#hubs = [];
    this.#clear();
    this.group.removeFromParent();
    this.lineMaterial.dispose();
    this.coreMaterial.dispose();
  }

  #add(geometry, material, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    this.group.add(mesh);
    return mesh;
  }

  #clear() {
    for (const mesh of [...this.group.children]) {
      if (this.#hubs.includes(mesh)) continue;
      const { geometry, material } = mesh;
      mesh.removeFromParent();
      geometry.dispose();
      if (material !== this.lineMaterial && material !== this.coreMaterial) material.dispose();
    }
  }
}
