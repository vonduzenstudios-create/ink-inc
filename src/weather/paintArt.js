import * as THREE from 'three';
import { NOISE_GLSL, page } from '../art/page.js';
import { washUniforms, WASH_GLSL, outsidePools } from './waterArt.js';
import { POND } from './gates.js';
import { DROP, MOST_DROPS } from './paint.js';

const ORDER = 14; // over the pools, which end at 13
const SPREAD = DROP * 2.1; // metres around a drop that it wets
const COARSE = 3; // pixels of the screen for each one that drops are gathered on
const STAIN_DETAIL = 9; // the same for the damp paper, in dots per metre
const DRYING = 14; // seconds until damp paper is mostly dry
const SOAKING = 1.6; // share that soaks in per second

/**
 * Draws painted water as watercolor. Every drop is a soft round patch. Where enough of them add up
 * the page is wet, with an uneven edge where the pigment gathers, as it does on real paper. The
 * paper stays a little stained where water has been. It only watches Paint.
 */
export class PaintArt {
  #scene = new THREE.Scene();
  #size = new THREE.Vector2();
  #clear = new THREE.Color();
  #dt = 0;
  #blank = true; // the stains need to be wiped

  constructor({ paint, pools }, root, { left, right, bottom, top }) {
    this.paint = paint;
    this.pools = pools;
    this.level = { value: 0 };
    this.root = root;
    const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.field = target(4, 4);
    const [w, h] = [right - left + 8, top - bottom + 8];
    const detail = Math.min(STAIN_DETAIL, 2048 / w);
    this.stains = target(Math.ceil(w * detail), Math.ceil(h * detail));
    this.stainCamera = new THREE.OrthographicCamera(left - 4, right + 4, top + 4, bottom - 4, 0.1, 100);
    this.stainCamera.position.z = 50;
    this.stainCamera.updateMatrixWorld();

    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.places = new THREE.InstancedBufferAttribute(new Float32Array((MOST_DROPS + 200) * 4), 4);
    this.places.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('drop', this.places); // x, y, speed and tint
    this.strength = { value: 1 };
    this.sorting = { value: 0 }; // 1 when alpha tells how much of the water came out of a pool
    this.drops = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { strength: this.strength, sorting: this.sorting },
      vertexShader: /* glsl */ `
        attribute vec4 drop;
        varying vec2 at;
        varying vec2 kind;
        void main() {
          at = position.xy;
          kind = drop.zw;
          gl_Position = projectionMatrix * viewMatrix * vec4(drop.xy + at * ${SPREAD.toFixed(4)}, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float strength;
        uniform float sorting;
        varying vec2 at;
        varying vec2 kind;
        void main() {
          float near = max(0.0, 1.0 - dot(at, at));
          float w = near * near * strength;
          gl_FragColor = vec4(w, w * kind.x, w * max(kind.y, 0.0), w * mix(1.0, step(kind.y, -0.5), sorting));
        }`,
    }));
    this.drops.frustumCulled = false;
    this.#scene.add(this.drops);

    // Fades the stains: what is there is multiplied by the alpha of this.
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor,
      uniforms: { keep: { value: 1 } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform float keep; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, keep); }',
    }));
    this.fade.frustumCulled = false;
    this.fade.renderOrder = -1;
    this.#scene.add(this.fade);

    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...outsidePools,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
      uniforms: {
        field: { value: this.field.texture },
        stains: { value: this.stains.texture },
        area: { value: new THREE.Vector4(left - 4, bottom - 4, w, h) },
        level: this.level,
        ...washUniforms(),
      },
      vertexShader: /* glsl */ `
        varying vec2 at;
        varying vec2 screen;
        varying float metre;
        void main() {
          metre = projectionMatrix[1][1] * 0.5;
          at = (inverse(viewMatrix) * inverse(projectionMatrix) * vec4(position.xy, 0.0, 1.0)).xy;
          screen = position.xy * 0.5 + 0.5;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D field;
        uniform sampler2D stains;
        uniform vec4 area;
        uniform float level;
        varying vec2 at;
        varying vec2 screen;
        varying float metre;
        ${NOISE_GLSL}
        ${WASH_GLSL}

        // Three pigments that sit next to each other in the paint box.
        vec3 pigment(float tint) {
          vec3 blue = vec3(0.16, 0.50, 0.86);
          vec3 teal = vec3(0.10, 0.66, 0.74);
          vec3 violet = vec3(0.38, 0.40, 0.84);
          return tint < 0.5 ? mix(teal, blue, tint * 2.0) : mix(blue, violet, tint * 2.0 - 1.0);
        }

        void main() {
          // The paper pulls the edge about, a little differently a few times each second.
          float beat = mod(floor(time * 5.0), 16.0) * 0.21;
          float fibres = cloudy(at * 4.5) - 0.5;
          float grain = noise(at * 24.0);
          vec4 wet = texture2D(field, screen + (vec2(noise(at * 3.0 + beat), noise(at * 3.0 + 9.0 - beat)) - 0.5) * 0.004);
          float deep = wet.r * (1.0 + 0.28 * fibres);
          float aa = max(fwidth(deep), 0.02);
          float inside = smoothstep(0.62 - aa, 0.62 + aa, deep);
          float speed = wet.g / max(wet.r, 1e-3);
          float tint = clamp(wet.b / max(wet.r, 1e-3) + 0.5 * (cloudy(at * 1.3 + 4.0) - 0.5), 0.0, 1.0);

          // Pigment gathers at the edge and settles in the dips of the paper.
          float rim = 1.0 - smoothstep(0.62, 1.35, deep);
          float line = 1.0 - smoothstep(0.62, 0.62 + 0.24 + aa, deep);
          float base = 0.44 + 0.22 * (cloudy(at * vec2(1.1, 1.8)) - 0.5) + 0.10 * (grain - 0.5);
          float amount = inside * (base + 0.2 * rim + 0.34 * line);
          amount *= 1.0 - 0.45 * smoothstep(3.0, 11.0, speed) * (0.4 + 0.6 * grain);
          vec3 c = mix(vec3(1.0), pigment(tint), clamp(amount, 0.0, 1.0));
          // The edge line is darker than the pigment itself.
          c *= 1.0 - inside * line * 0.32;

          // Damp paper around and behind it.
          float damp = texture2D(stains, (at - area.xy) / area.zw).r * (0.75 + 0.9 * fibres);
          float stain = smoothstep(0.10, 0.22, damp) * (0.10 + 0.05 * grain) + (1.0 - smoothstep(0.0, 0.09, abs(damp - 0.18))) * 0.07;
          c *= mix(vec3(1.0), vec3(0.42, 0.68, 0.93), stain * (1.0 - inside));

          c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), drain);

          // Water out of a pool keeps the pool's look, with its bold line along the top.
          float pond = smoothstep(0.35, 0.65, wet.a / max(wet.r, 1e-3));
          if (pond > 0.0) {
            float above = texture2D(field, screen + vec2(0.0, 0.11 * metre)).r;
            vec3 blue = wash(at, max(level - at.y, 0.6), 0.0);
            blue = mix(blue, vec3(0.08), 1.0 - smoothstep(0.55 - aa, 0.55 + aa, above));
            c = mix(c, mix(vec3(1.0), blue, inside), pond);
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    this.sheet.renderOrder = ORDER;
    this.sheet.frustumCulled = false;
    this.sheet.visible = false;
    // Drops are gathered just before the sheet is drawn, when the camera is where it will be.
    this.sheet.onBeforeRender = (renderer, scene, camera) => this.#gather(renderer, camera);
    root.add(this.sheet);
  }

  /** alpha lies between the last two steps, and dt is game time. */
  render(alpha, dt) {
    const { paint, places } = this;
    const { array } = places;
    for (let i = 0; i < paint.count; i++) {
      array[i * 4] = paint.beforeX[i] + (paint.x[i] - paint.beforeX[i]) * alpha;
      array[i * 4 + 1] = paint.beforeY[i] + (paint.y[i] - paint.beforeY[i]) * alpha;
      array[i * 4 + 2] = Math.sqrt(paint.vx[i] ** 2 + paint.vy[i] ** 2);
      array[i * 4 + 3] = paint.tint[i];
    }
    let { count } = paint;
    for (const { x, y, tint } of paint.hanging) array.set([x, y, 0, tint], count++ * 4);
    // Water in a hole goes on into the pool that filled it. The part over the pool itself isn't drawn.
    for (const { x, side, low, top, cells } of paint.gates) {
      if (!cells.size || !paint.count) continue;
      for (let y = low + DROP / 2; y < top; y += DROP) {
        if (paint.nearest(x + side * DROP, y, DROP * 1.5) < 0) continue;
        for (const back of [0.5, 1.5]) if (count < places.count) array.set([x - side * back * DROP, y, 0, POND], count++ * 4);
      }
    }
    places.clearUpdateRanges();
    places.addUpdateRange(0, count * 4);
    places.needsUpdate = true;
    this.drops.geometry.instanceCount = count;
    this.#dt += dt;
    this.damp = count ? DRYING * 1.5 : Math.max(0, (this.damp ?? 0) - dt);
    this.sheet.visible = this.damp > 0;
  }

  #gather(renderer, camera) {
    const before = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    const { autoClear } = renderer;
    renderer.getClearColor(this.#clear);
    renderer.getDrawingBufferSize(this.#size);
    const [w, h] = [Math.ceil(this.#size.x / COARSE), Math.ceil(this.#size.y / COARSE)];
    if (this.field.width !== w || this.field.height !== h) this.field.setSize(w, h);
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);

    this.drops.visible = this.drops.geometry.instanceCount > 0;
    this.fade.visible = false;
    this.strength.value = 1;
    this.sorting.value = 1;
    this.drops.material.blendDst = THREE.OneFactor;
    renderer.setRenderTarget(this.field);
    renderer.clear();
    if (this.drops.visible) renderer.render(this.#scene, camera);

    this.sorting.value = 0;
    const far = ({ x, right }) => Math.max(x - camera.position.x, camera.position.x - right);
    this.level.value = this.pools.reduce((best, pool) => (!best || far(pool) < far(best) ? pool : best), null)?.mean ?? 0;

    const dt = Math.min(0.1, this.#dt);
    this.#dt = 0;
    renderer.setRenderTarget(this.stains);
    if (this.#blank) renderer.clear();
    this.#blank = false;
    if (dt > 0) {
      // The longer it is wet, the more soaks in, up to a limit.
      this.fade.visible = true;
      this.fade.material.uniforms.keep.value = Math.exp((-2.3 * dt) / DRYING);
      this.strength.value = Math.min(1, dt * SOAKING);
      this.drops.material.blendDst = THREE.OneMinusSrcAlphaFactor; // never more than fully soaked
      renderer.render(this.#scene, this.stainCamera);
    }
    renderer.setRenderTarget(before);
    renderer.setClearColor(this.#clear, alpha);
    renderer.autoClear = autoClear;
  }

  reset() {
    this.#blank = true;
    this.damp = 0;
  }

  dispose() {
    this.field.dispose();
    this.stains.dispose();
    for (const mesh of [this.drops, this.fade, this.sheet]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.sheet.removeFromParent();
  }
}
