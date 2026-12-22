import * as THREE from 'three';
import { DRAIN_GLSL, NOISE_GLSL, page, rgb } from '../art/page.js';
import { INK } from '../art/palette.js';
import { BURNT_GLSL } from './burntArt.js';

const TEXEL = 0.075; // metres
const MARGIN = 1.5; // metres around the view where flames go on
const STEP = 1 / 40; // seconds
const MOST_STEPS = 4; // in one drawn frame
const MOST_FLAMES = 900;
const DEPTH = 6; // in front of everything but who burns in them

const FULL_VERTEX = /* glsl */ `
  varying vec2 at;
  void main() {
    at = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/**
 * Flames as a fluid. Heat comes from whatever burns, rises, swirls and cools on a grid that lies
 * over the view. Where it is hot enough there is flame, with an ink line around it like everything
 * else on the page. So flames that are near each other melt together, and tongues tear off and vanish.
 * Red is heat, and green is smoke.
 */
export class FlamesArt {
  #now = null; // three grids: the newest, the one before, and a spare
  #before = null;
  #spare = null;
  #corner = new THREE.Vector2(); // the place in the world of the grid's lower left
  #waited = 0;
  #size = new THREE.Vector2(0, 0); // in squares
  #scene = new THREE.Scene();
  #sources = new THREE.Scene();
  #camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /** @param burnt the uniforms of the burning page, or null if the page can't burn */
  constructor(root, burnt) {
    this.root = root;
    const grid = { corner: { value: new THREE.Vector2() }, extent: { value: new THREE.Vector2(1, 1) } };
    this.flow = new THREE.ShaderMaterial({
      uniforms: { ...grid, ...burnt, last: { value: null }, lastCorner: { value: new THREE.Vector2() }, time: { value: 0 }, wind: { value: 0 }, down: page.down },
      defines: burnt ? { PAGE: 1 } : {},
      depthTest: false, depthWrite: false,
      vertexShader: FULL_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D last;
        uniform vec2 corner;
        uniform vec2 lastCorner;
        uniform vec2 extent;
        uniform float time;
        uniform float wind;
        uniform vec2 down;
        varying vec2 at;
        ${NOISE_GLSL}
        ${burnt ? BURNT_GLSL : ''}
        const float DT = ${STEP.toFixed(5)};

        vec2 swirl(vec2 p) {
          // The curl of some noise, which moves things around without squeezing them.
          const float e = 0.12;
          float a = noise(p + vec2(0.0, e)) - noise(p - vec2(0.0, e));
          float b = noise(p + vec2(e, 0.0)) - noise(p - vec2(e, 0.0));
          return vec2(a, -b) / (2.0 * e);
        }

        void main() {
          vec2 p = corner + at * extent;
          float here = texture2D(last, (p - lastCorner) / extent).r;
          vec2 v = vec2(wind * 0.35, 0.0) - down * (1.6 + 2.6 * here);
          v += swirl(p * 1.5 - vec2(0.0, time * 2.6)) * 1.2 + swirl(p * 3.6 - vec2(3.0, time * 5.0)) * 0.75;
          vec2 from = (p - v * DT - lastCorner) / extent;
          float heat = texture2D(last, from).r;
          // It cools faster in some places, which tears the tips into tongues.
          float gusts = noise(p * vec2(4.2, 2.6) - vec2(0.0, time * 4.6));
          heat = max(0.0, heat - DT * (0.45 + 3.4 * gusts * gusts + 0.55 * heat));

          vec2 slow = (p - (vec2(wind * 0.5, 0.0) - down * 1.1 + swirl(p * 0.9 - vec2(0.0, time * 0.7)) * 0.9) * DT - lastCorner) / extent;
          float smoke = texture2D(last, slow).g;
          smoke = smoke * (1.0 - DT * 1.1) + DT * 1.5 * smoothstep(0.08, 0.3, heat) * (1.0 - smoothstep(0.3, 0.55, heat));
          if (any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0)))) { heat = 0.0; smoke = 0.0; }

          #ifdef PAGE
            // The edge of the burning paper.
            vec2 burn = burnAt(p);
            float edge = smoothstep(-0.02, 0.1, burn.x) * (1.0 - smoothstep(0.3, 0.75, burn.x));
            float licks = smoothstep(0.2, 0.62, noise(vec2(p.x * 1.7, p.y * 1.7 - time * 1.1)));
            heat = max(heat, edge * burn.y * (0.32 + 0.75 * licks));
          #endif
          gl_FragColor = vec4(heat, min(smoke, 1.0), 0.0, 1.0);
        }`,
    });
    this.#scene.add(fullMesh(this.flow));

    this.places = new THREE.BufferAttribute(new Float32Array(MOST_FLAMES * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const spots = new THREE.BufferGeometry().setAttribute('position', this.places);
    this.points = new THREE.Points(spots, new THREE.ShaderMaterial({
      uniforms: { ...grid, time: this.flow.uniforms.time },
      depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      // The place, and the size of the flame as z.
      vertexShader: /* glsl */ `
        uniform vec2 corner;
        uniform vec2 extent;
        uniform float time;
        varying float hot;
        void main() {
          float flicker = 0.5 + 0.5 * sin(time * 9.0 + position.x * 13.0 + position.y * 7.0) * sin(time * 5.3 + position.x * 5.0);
          hot = min(1.15, position.z * (0.72 + 0.38 * flicker));
          gl_Position = vec4((position.xy - corner) / extent * 2.0 - 1.0, 0.0, 1.0);
          gl_PointSize = (0.17 + 0.17 * position.z) * 2.0 / ${TEXEL.toFixed(4)};
        }`,
      fragmentShader: /* glsl */ `
        varying float hot;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(hot * (1.0 - smoothstep(0.15, 1.0, d)), 0.0, 0.0, 1.0);
        }`,
    }));
    this.points.frustumCulled = false;
    this.#sources.add(this.points);

    this.material = new THREE.ShaderMaterial({
      uniforms: { ...grid, now: { value: null }, before: { value: null }, nowCorner: { value: new THREE.Vector2() }, beforeCorner: { value: new THREE.Vector2() }, blend: { value: 1 }, drain: page.drain },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 world;
        void main() {
          vec4 p = inverse(viewMatrix) * inverse(projectionMatrix) * vec4(position.xy, 0.0, 1.0);
          world = p.xy;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.xy, ${DEPTH.toFixed(1)}, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D now;
        uniform sampler2D before;
        uniform vec2 nowCorner;
        uniform vec2 beforeCorner;
        uniform vec2 extent;
        uniform float blend;
        varying vec2 world;
        const float TEXEL = ${TEXEL.toFixed(4)};
        ${DRAIN_GLSL}

        /** Four looks that make the grid smooth, so that the lines have no corners. */
        vec2 smoothly(sampler2D map, vec2 p) {
          vec2 count = extent / TEXEL;
          vec2 q = p / TEXEL - 0.5;
          vec2 f = fract(q);
          q -= f;
          vec2 f2 = f * f;
          vec2 f3 = f2 * f;
          vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
          vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
          vec2 w3 = f3 / 6.0;
          vec2 w2 = 1.0 - w0 - w1 - w3;
          vec2 a = w0 + w1;
          vec2 b = w2 + w3;
          vec2 near = (q - 0.5 + w1 / a) / count;
          vec2 far = (q + 1.5 + w3 / b) / count;
          return a.y * (a.x * texture2D(map, near).rg + b.x * texture2D(map, vec2(far.x, near.y)).rg)
               + b.y * (a.x * texture2D(map, vec2(near.x, far.y)).rg + b.x * texture2D(map, far).rg);
        }

        vec2 fireAt(vec2 p) {
          return mix(smoothly(before, p - beforeCorner), smoothly(now, p - nowCorner), blend);
        }

        void main() {
          const float e = 0.05;
          vec2 c = fireAt(world);
          if (c.r < 0.01 && c.g < 0.02) discard;
          vec2 slope = vec2(fireAt(world + vec2(e, 0.0)).r - fireAt(world - vec2(e, 0.0)).r, fireAt(world + vec2(0.0, e)).r - fireAt(world - vec2(0.0, e)).r) / (2.0 * e);
          // About how many metres inside of the edge of the flame this is.
          float steep = max(length(slope), 0.55);
          float inside = (c.r - 0.3) / steep;
          float w = fwidth(world.y);

          float smoke = smoothstep(0.1, 0.42, c.g) * 0.2;
          vec4 color = vec4(${rgb(0x6b6660)}, smoke);

          vec3 fire = mix(${rgb(0xff7a1f)}, ${rgb(0xffc23c)}, smoothstep(0.5, 0.57, c.r));
          fire = mix(fire, ${rgb(0xfff3c4)}, smoothstep(0.8, 0.87, c.r));
          color = mix(color, vec4(fire, 1.0), smoothstep(-w, w, inside));
          float line = 1.0 - smoothstep(0.04, 0.04 + w * 1.5, abs(inside));
          color = mix(color, vec4(${rgb(INK)}, 1.0), line);
          gl_FragColor = vec4(drained(color.rgb), color.a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = fullMesh(this.material);
    this.mesh.renderOrder = DEPTH;
    root.add(this.mesh);
  }

  /** Nothing burns, and nothing is left in the air. */
  clear() {
    this.#before?.dispose();
    this.#now?.dispose();
    this.#spare?.dispose();
    this.#now = this.#before = this.#spare = null;
  }

  /**
   * @param flames [{ x, y, size }]
   * @param wind metres per second, to the right
   */
  render({ renderer, camera, width: across, height: high }, flames, dt, wind = 0) {
    // The box around what can be seen, which is bigger than the view on a tipped page.
    const [c, s] = [Math.cos(camera.rotation.z), Math.abs(Math.sin(camera.rotation.z))];
    const width = (across * c + high * s) / camera.zoom;
    const height = (high * c + across * s) / camera.zoom;
    const left = camera.position.x - width / 2 - MARGIN;
    const bottom = camera.position.y - height / 2 - MARGIN;
    this.#fit(width, height);
    this.#corner.set(Math.floor(left / TEXEL) * TEXEL, Math.floor(bottom / TEXEL) * TEXEL);
    this.#waited = Math.min(this.#waited + dt, STEP * (MOST_STEPS + 1));
    if (this.#waited >= STEP) {
      this.#place(flames);
      const old = { target: renderer.getRenderTarget(), autoClear: renderer.autoClear };
      renderer.autoClear = false;
      for (; this.#waited >= STEP; this.#waited -= STEP) this.#step(renderer, wind);
      renderer.setRenderTarget(old.target);
      renderer.autoClear = old.autoClear;
    }
    const { uniforms } = this.material;
    uniforms.now.value = this.#now.texture;
    uniforms.before.value = this.#before.texture;
    uniforms.nowCorner.value.copy(this.#now.corner);
    uniforms.beforeCorner.value.copy(this.#before.corner);
    uniforms.blend.value = this.#waited / STEP;
  }

  #step(renderer, wind) {
    const [last, next] = [this.#now, this.#spare];
    next.corner = this.#corner.clone();
    const { uniforms } = this.flow;
    uniforms.last.value = last.texture;
    uniforms.lastCorner.value.copy(last.corner);
    uniforms.corner.value.copy(next.corner);
    uniforms.time.value += STEP;
    uniforms.wind.value = wind;
    renderer.setRenderTarget(next);
    renderer.render(this.#scene, this.#camera);
    renderer.render(this.#sources, this.#camera);
    [this.#now, this.#before, this.#spare] = [next, last, this.#before];
  }

  #place(flames) {
    const count = Math.min(flames.length, MOST_FLAMES);
    for (let i = 0; i < count; i++) this.places.setXYZ(i, flames[i].x, flames[i].y, flames[i].size);
    this.places.needsUpdate = true;
    this.points.geometry.setDrawRange(0, count);
    this.points.visible = count > 0;
  }

  /** Make the grids as big as what can be seen now. */
  #fit(width, height) {
    // In big steps, so that zooming doesn't make new ones all the time.
    const squares = (metres) => Math.ceil((metres + 2 * MARGIN) / TEXEL / 64) * 64;
    const [cols, rows] = [squares(width), squares(height)];
    if (this.#now && cols <= this.#size.x && rows <= this.#size.y) return;
    this.clear();
    this.#size.set(Math.max(cols, this.#size.x), Math.max(rows, this.#size.y));
    const grid = () => {
      const target = new THREE.WebGLRenderTarget(this.#size.x, this.#size.y, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
      target.corner = new THREE.Vector2(1e6, 1e6);
      return target;
    };
    this.#now = grid();
    this.#before = grid();
    this.#spare = grid();
    this.flow.uniforms.extent.value.copy(this.#size).multiplyScalar(TEXEL);
  }

  dispose() {
    this.clear();
    this.mesh.removeFromParent();
    for (const { geometry, material } of [this.mesh, this.points, this.#scene.children[0]]) {
      geometry.dispose();
      material.dispose();
    }
  }
}

function fullMesh(material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return mesh;
}
