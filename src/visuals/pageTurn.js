import * as THREE from 'three';
import { PAPER } from '../art/palette.js';
import { emit } from '../core/events.js';

const SECONDS = 1.05;
const RADIUS = 0.16; // of the curl, where the page is 1 high

// The fold is a line that sweeps from right to left. It starts tilted, as if the
// page were picked up by its bottom corner, and straightens as it goes.
const FOLD_GLSL = /* glsl */ `
  uniform float fold;
  uniform vec2 across;
  const float R = ${RADIUS.toFixed(3)};`;

/** Peels a picture of the old page off the screen, with the new one underneath. */
export class PageTurn {
  #view;
  #scene = new THREE.Scene();
  #camera = new THREE.OrthographicCamera(0, 1, 1, 0, -2, 2);
  #uniforms = {
    picture: { value: null },
    fold: { value: 0 },
    across: { value: new THREE.Vector2(1, 0) },
    aspect: { value: 1 },
  };
  #age = null;
  #finish = null;

  constructor(view) {
    this.#view = view;
    const uniforms = this.#uniforms;
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0),
      new THREE.ShaderMaterial({
        uniforms, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: /* glsl */ `
          uniform float aspect;
          varying vec2 at;
          void main() {
            at = position.xy * vec2(aspect, 1.0);
            gl_Position = projectionMatrix * vec4(position.xy, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 at;
          ${FOLD_GLSL}
          void main() {
            float past = dot(at, across) - fold;
            gl_FragColor = vec4(0.08, 0.07, 0.1, 0.42 * exp(-max(past, 0.0) / (R * 1.5)));
          }`,
      }),
    );
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, 120, 24).translate(0.5, 0.5, 0),
      new THREE.ShaderMaterial({
        uniforms, side: THREE.DoubleSide, transparent: true, // so it draws after the shadow
        vertexShader: /* glsl */ `
          uniform float aspect;
          varying vec2 place;
          varying float bend;
          ${FOLD_GLSL}
          void main() {
            place = position.xy;
            vec2 p = position.xy * vec2(aspect, 1.0);
            float past = dot(p, across) - fold;
            float height = 0.0;
            bend = clamp(past / R, 0.0, 3.14159);
            if (past > 0.0) {
              // Up and over a roller, then flat again on its back.
              float moved = past < R * 3.14159 ? R * sin(bend) : R * 3.14159 - past;
              height = R * (1.0 - cos(bend));
              p += across * (moved - past);
            }
            gl_Position = projectionMatrix * vec4(p.x / aspect, p.y, height, 1.0);
          }`,
        // The picture holds finished screen colours, so nothing here is converted.
        fragmentShader: /* glsl */ `
          uniform sampler2D picture;
          varying vec2 place;
          varying float bend;
          const vec3 PAPER = vec3(${[16, 8, 0].map((s) => (((PAPER >> s) & 255) / 255).toFixed(4)).join(', ')});
          void main() {
            vec3 c = texture2D(picture, place).rgb;
            if (bend > 1.5708) {
              // The back of the sheet, with the ink just showing through.
              c = mix(PAPER * 0.97, c, 0.13);
              c *= 0.86 + 0.14 * smoothstep(1.5708, 2.9, bend);
            } else {
              c *= 1.0 - 0.3 * smoothstep(0.2, 1.5708, bend);
            }
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    shadow.renderOrder = 0;
    sheet.renderOrder = 1;
    shadow.frustumCulled = sheet.frustumCulled = false;
    this.#scene.add(shadow, sheet);
  }

  /** Take a picture of what is on screen and start peeling it off. Resolves once it is gone. */
  start() {
    this.#end();
    emit('page');
    const { renderer } = this.#view;
    this.#view.render();
    const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
    const picture = new THREE.FramebufferTexture(x, y);
    picture.minFilter = picture.magFilter = THREE.LinearFilter;
    renderer.copyFramebufferToTexture(picture);
    this.#uniforms.picture.value = picture;
    this.#uniforms.aspect.value = x / y;
    this.#age = 0;
    this.#place();
    this.#view.overlay = () => this.#draw();
    return new Promise((resolve) => (this.#finish = resolve));
  }

  update(realDt) {
    if (this.#age === null) return;
    this.#age += realDt;
    if (this.#age >= SECONDS) this.#end();
    else this.#place();
  }

  #place() {
    const t = this.#age / SECONDS;
    const eased = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
    const tilt = -0.42 * (1 - eased) ** 1.5;
    const { across, aspect, fold } = this.#uniforms;
    across.value.set(Math.cos(tilt), Math.sin(tilt));
    // From the bottom right corner to far enough left that the sheet's back has left too.
    const from = Math.cos(tilt) * aspect.value;
    fold.value = from + (-RADIUS * Math.PI - from) * eased;
  }

  #draw() {
    const { renderer } = this.#view;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.#scene, this.#camera);
    renderer.autoClear = true;
  }

  #end() {
    if (this.#age === null) return;
    this.#age = null;
    this.#view.overlay = null;
    this.#uniforms.picture.value.dispose();
    this.#finish();
  }
}
