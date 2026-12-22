import * as THREE from 'three';
import { DRAIN_GLSL, NOISE_GLSL, page, rgb } from '../art/page.js';
import { INK } from '../art/palette.js';
import { CELL, EDGE } from './paperFire.js';

const DEPTH = 4.6; // in front of everything that is on the page, because all of it burns

/**
 * burnAt(world position): how many metres the fire has gone past there, and how much it burns now, from
 * 0 to 1. The front is ragged, because paper never burns evenly.
 */
export const BURNT_GLSL = /* glsl */ `
  uniform sampler2D burnt;
  uniform vec2 paperCorner;
  uniform vec2 paperSize;
  vec4 squareAt(vec2 p) {
    return texture2D(burnt, (p - paperCorner) / paperSize);
  }
  vec2 burnAt(vec2 p) {
    vec2 away = max(paperCorner - p, p - paperCorner - paperSize);
    if (max(away.x, away.y) > 0.0) return vec2(-9.0, 0.0);
    vec4 s = squareAt(p);
    float ragged = (noise(p * 1.9) - 0.5) * 0.34 + (noise(p * 5.3 + 4.0) - 0.5) * 0.16 + (noise(p * 13.0) - 0.5) * 0.05;
    return vec2(s.r + ragged * smoothstep(-0.5, -0.2, s.r), s.g);
  }`;

/**
 * A page that burns. Ahead of the fire the paper turns brown, then it glows along a charred edge,
 * and behind that is a hole with the desk showing through.
 */
export class BurntArt {
  /** @param paper what to show, with cols, rows, left, bottom, and past(i), glow(i) and scorch(i) for each square */
  constructor(root, paper) {
    this.paper = paper;
    const { cols, rows, left, bottom } = paper;
    this.data = new Uint16Array(cols * rows * 4);
    this.texture = new THREE.DataTexture(this.data, cols, rows, THREE.RGBAFormat, THREE.HalfFloatType);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
    this.uniforms = {
      burnt: { value: this.texture },
      paperCorner: { value: new THREE.Vector2(left, bottom) },
      paperSize: { value: new THREE.Vector2(cols * CELL, rows * CELL) },
    };
    const { x: w, y: h } = this.uniforms.paperSize.value;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h).translate(left + w / 2, bottom + h / 2, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, time: page.time, drain: page.drain },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec2 world;
          void main() {
            world = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float time;
          varying vec2 world;
          ${NOISE_GLSL}
          ${DRAIN_GLSL}
          ${BURNT_GLSL}
          const float EDGE = ${EDGE.toFixed(3)};

          /** The desk under the notebook, with its grain inked in. */
          vec3 desk(vec2 p) {
            float board = floor(p.y / 1.9);
            vec2 q = vec2(p.x * 0.35 + board * 7.3, p.y);
            float grain = q.y * 3.4 + 1.5 * noise(q * vec2(1.0, 0.8)) + 0.4 * noise(q * vec2(5.0, 2.0));
            float line = 1.0 - smoothstep(0.03, 0.08, abs(fract(grain) - 0.5));
            vec3 c = mix(${rgb(0x5a4a3f)}, ${rgb(0x4d4139)}, noise(q * vec2(2.0, 6.0)));
            c = mix(c, ${rgb(0x2e2621)}, line * 0.55);
            float gap = abs(fract(p.y / 1.9 + 0.5) - 0.5) * 1.9;
            return mix(${rgb(0x1f1a17)}, c, smoothstep(0.02, 0.05, gap));
          }

          void main() {
            vec4 square = squareAt(world);
            vec2 burn = burnAt(world);
            float d = burn.x;
            float beat = mod(floor(time * 7.0), 64.0) * 2.4;
            d += 0.012 * sin(world.x * 9.0 + beat) + 0.012 * sin(world.y * 8.0 - beat);
            float w = fwidth(world.x);

            // Brown, darker toward the fire. Paper that was put out stays that way.
            float blotch = cloudy(world * 2.4);
            float heat = max(smoothstep(-0.46, 0.14, burn.x + (blotch - 0.5) * 0.4 * smoothstep(-0.5, -0.35, burn.x)), square.b * (0.55 + 0.5 * blotch));
            float toasted = smoothstep(0.02, 0.6, heat);
            vec3 brown = mix(${rgb(0xe8b26a)}, ${rgb(0x6b3d1c)}, smoothstep(0.35, 1.0, heat));
            vec4 color = vec4(brown, toasted * 0.85);

            // The charred rim, and embers that creep along it.
            float rim = smoothstep(EDGE - 0.2, EDGE - 0.2 + w, d);
            color = mix(color, vec4(${rgb(INK)}, 1.0), rim);
            float creep = smoothstep(0.35, 0.7, noise(world * 4.0 + vec2(time * 0.7, -time * 0.9)));
            float ember = (1.0 - smoothstep(0.025, 0.025 + w * 1.5, abs(d - EDGE + 0.085))) * step(0.12, burn.y) * creep;
            color.rgb = mix(color.rgb, ${rgb(0xff6a1f)}, ember);

            // The hole. The page is a little above the desk, so it throws a shadow on it from the upper left.
            float hole = smoothstep(EDGE, EDGE + w, d);
            if (hole > 0.0) {
              float shade = smoothstep(EDGE + 0.05, EDGE + 0.75, burnAt(world + vec2(-0.28, 0.4)).x);
              vec3 c = desk(world) * mix(0.42, 1.0, shade);
              // Bits of ash.
              vec2 bit = floor(world / 0.55);
              vec2 off = fract(world / 0.55) - 0.25 - 0.5 * vec2(hash(bit + 0.5), hash(bit + 9.5));
              float ash = step(0.72, hash(bit + 3.5)) * (1.0 - smoothstep(0.05, 0.06, length(off * vec2(1.0, 1.7))));
              float glow = burn.y * smoothstep(0.35, 0.8, sin(time * 3.0 + hash(bit) * 40.0));
              c = mix(c, mix(${rgb(0x1a1715)}, ${rgb(0xff6a1f)}, glow), ash);
              color = mix(color, vec4(c, 1.0), hole);
            }
            if (color.a < 0.01) discard;
            gl_FragColor = vec4(drained(color.rgb), color.a);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.position.z = DEPTH;
    this.mesh.frustumCulled = false;
    root.add(this.mesh);
    this.update();
  }

  /** Show how it is now. */
  update() {
    const { paper, data } = this;
    if (this.shown === paper.revision) return;
    this.shown = paper.revision;
    const half = THREE.DataUtils.toHalfFloat;
    const count = paper.cols * paper.rows;
    let any = false;
    for (let i = 0; i < count; i++) {
      const past = this.#smooth(i);
      const scorch = paper.scorch(i);
      any ||= past > -CELL || scorch;
      data[i * 4] = half(past);
      data[i * 4 + 1] = half(paper.glow(i));
      data[i * 4 + 2] = half(scorch);
    }
    this.mesh.visible = any;
    this.texture.needsUpdate = true;
  }

  /** Each square together with those around it, so that the front has no steps. */
  #smooth(i) {
    const { paper } = this;
    const { cols, rows } = paper;
    const c = i % cols;
    const r = (i - c) / cols;
    const own = paper.past(i);
    let sum = own * 4;
    let weight = 4;
    if (c > 0) [sum, weight] = [sum + paper.past(i - 1), weight + 1];
    if (c < cols - 1) [sum, weight] = [sum + paper.past(i + 1), weight + 1];
    if (r > 0) [sum, weight] = [sum + paper.past(i - cols), weight + 1];
    if (r < rows - 1) [sum, weight] = [sum + paper.past(i + cols), weight + 1];
    return sum / weight;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
