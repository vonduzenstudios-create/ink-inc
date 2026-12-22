import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { page } from '../art/page.js';
import { INK } from '../art/palette.js';
import { FIGURE, PRINTED } from '../core/view.js';
import { bandsOf } from './crease.js';

const LOOSE = 0;
const REACH = 3; // metres to each side of a crease that its shadow may fall on
const LINE = 0.16;

/**
 * Shows a folded page. What is printed on it is drawn once for each side of the crease, each time
 * only on its own part of the screen, so the artwork itself never has to change. What is loose is drawn
 * where it is. While the page moves, everything goes with the paper.
 */
export class FoldArt {
  #view;
  #camera = new THREE.OrthographicCamera();
  #moving = null; // see show()
  #crease = null;
  #scene = new THREE.Scene(); // what lies over the page
  #shade;
  #clip = paperClip();
  #ends = new THREE.Group();
  #material = lineMaterial(INK);

  constructor(view) {
    this.#view = view;
    this.#camera.position.z = view.camera.position.z;
    this.#shade = shadeArt();
    this.#scene.add(this.#shade, this.#clip);
    view.scene.add(this.#ends);
    view.painter = () => this.#paint();
  }

  /** Something is printed on the page, and folds with it. */
  print(object) {
    object.traverse((o) => o.layers.set(PRINTED));
  }

  /**
   * Show the page while it moves, or with null as it is.
   * @param bands see bandsOf in crease.js
   * @param shift metres that the view is moved over along the axis, to hold one side still
   * @param isPlayerHigh whether the player is on the side to the right of the fold, or above it
   * @param ridge { from, to, height, isWrong }: where the paper stands up, and how much, up to 1
   */
  show(moving) {
    this.#moving = moving;
  }

  /** The fold that is in the page, or null. */
  setCrease(crease) {
    this.#crease = crease;
  }

  /** Flash the crease, because it can't be opened. From 0 to 1. */
  setWarning(amount) {
    this.#shade.material.uniforms.warning.value = amount;
  }

  /** Draw a bold line where ground ends at the crease. */
  setEnds(crease, ends) {
    for (const { geometry } of this.#ends.children) geometry.dispose();
    this.#ends.clear();
    for (const { from, to, side } of ends) {
      const at = crease.a + (side * LINE) / 2;
      const points = [from + LINE / 2, to - LINE / 2].map((k) => (crease.axis === 'x' ? { x: at, y: k } : { x: k, y: at }));
      const mesh = new THREE.Mesh(lineGeometry(points, LINE), this.#material);
      mesh.position.z = 0.02;
      this.#ends.add(mesh);
    }
  }

  dispose() {
    this.setEnds(null, []);
    this.#ends.removeFromParent();
    this.#material.dispose();
    for (const mesh of [this.#shade, ...this.#clip.children]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.#view.painter = null;
  }

  #paint() {
    const { renderer, camera } = this.#view;
    const moving = this.#moving;
    const crease = this.#crease;
    if (!moving && !crease) {
      renderer.render(this.#view.scene, camera);
      return;
    }
    const axis = moving?.axis ?? crease.axis;
    const middle = { x: camera.position.x, y: camera.position.y };
    middle[axis] += moving?.shift ?? 0;
    const bands = moving?.bands ?? bandsOf({ from: crease.a, to: crease.a }, { from: crease.a, to: crease.b });
    const { scene } = this.#view;
    const { background } = scene;
    renderer.autoClear = false;
    renderer.setClearColor(background);
    renderer.clear();
    scene.background = null; // or it would be cleared again each time
    renderer.setScissorTest(true);
    for (const band of bands) this.#paintBand(axis, band, middle, moving ? [LOOSE, PRINTED] : [PRINTED]);
    renderer.setScissorTest(false);
    // The player goes with the side they are on.
    const stands = moving ? bands.at(moving.isPlayerHigh ? -1 : 0) : { base: 0, at: 0, scale: 1 };
    this.#frame(axis, stands, middle, moving ? [FIGURE] : [LOOSE, FIGURE]);
    renderer.render(scene, this.#camera);
    scene.background = background;
    this.#placeOver(axis, middle);
    this.#camera.layers.enableAll();
    renderer.render(this.#scene, this.#camera);
    renderer.autoClear = true;
  }

  /** Point the camera at a band of the page. */
  #frame(axis, { base, at, scale }, middle, layers) {
    const { width, height } = this.#view;
    const half = { x: width / 2, y: height / 2 };
    half[axis] *= scale;
    const camera = this.#camera;
    Object.assign(camera, { left: -half.x, right: half.x, bottom: -half.y, top: half.y, near: 0.1, far: 100 });
    camera.position.x = middle.x;
    camera.position.y = middle.y;
    camera.position[axis] = at + (middle[axis] - base) * scale;
    camera.updateProjectionMatrix();
    camera.layers.disableAll();
    for (const layer of layers) camera.layers.enable(layer);
  }

  #paintBand(axis, band, middle, layers) {
    const { renderer, scene, width, height } = this.#view;
    const size = renderer.getSize(new THREE.Vector2());
    const [metres, pixels] = axis === 'x' ? [width, size.x] : [height, size.y];
    const ratio = renderer.getPixelRatio();
    const toPixel = (at) => Math.round(Math.min(1, Math.max(0, (at - middle[axis]) / metres + 0.5)) * pixels * ratio) / ratio;
    const [from, to] = [toPixel(band.from), toPixel(band.to)];
    if (to <= from) return;
    if (axis === 'x') renderer.setScissor(from, 0, to - from, size.y);
    else renderer.setScissor(0, from, size.x, to - from);
    this.#frame(axis, band, middle, layers);
    // Knocks that make the colour spread are where they are now, and not where the page was printed.
    const shift = this.#moving ? 0 : band.at - band.base;
    for (const knock of page.impacts.value) knock[axis] += shift;
    renderer.render(scene, this.#camera);
    for (const knock of page.impacts.value) knock[axis] -= shift;
  }

  /** The shadows, and the paper clip that holds the fold. */
  #placeOver(axis, middle) {
    const ridge = this.#moving?.ridge ?? { from: this.#crease.a, to: this.#crease.a, height: 0 };
    const { uniforms } = this.#shade.material;
    uniforms.ridge.value.set(ridge.from, ridge.to);
    uniforms.height.value = ridge.height;
    uniforms.wrong.value = ridge.isWrong ? 1 : 0;
    uniforms.upright.value = axis === 'x' ? 1 : 0;
    uniforms.folded.value = this.#moving ? 0 : 1;
    const { width, height } = this.#view;
    const long = (axis === 'x' ? height : width) + 2;
    const wide = ridge.to - ridge.from + REACH * 2;
    const at = (ridge.from + ridge.to) / 2;
    this.#shade.scale.set(axis === 'x' ? wide : long, axis === 'x' ? long : wide, 1);
    this.#shade.position.set(axis === 'x' ? at : middle.x, axis === 'x' ? middle.y : at, 10);
    this.#clip.visible = !this.#moving;
    this.#clip.rotation.z = axis === 'x' ? 0 : Math.PI / 2;
    this.#clip.position.set(axis === 'x' ? at : middle.x - width / 2, axis === 'x' ? middle.y + height / 2 : at, 11);
  }
}

/** Light and shadow on the paper that stands up, and beside it. */
function shadeArt() {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        ridge: { value: new THREE.Vector2() },
        height: { value: 0 },
        wrong: { value: 0 },
        warning: { value: 0 },
        upright: { value: 1 },
        folded: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float upright;
        varying float at;
        void main() {
          vec4 p = modelMatrix * vec4(position, 1.0);
          at = mix(p.y, p.x, upright);
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      // Finished screen colours, so nothing here is converted. Light comes from the upper left.
      fragmentShader: /* glsl */ `
        uniform vec2 ridge;
        uniform float height;
        uniform float wrong;
        uniform float warning;
        uniform float upright;
        uniform float folded;
        varying float at;
        const vec3 SHADOW = vec3(0.09, 0.08, 0.14);
        const vec3 RED = vec3(0.88, 0.16, 0.22);
        void main() {
          float below = ridge.x - at;
          float above = at - ridge.y;
          // Which side is in the shade: the right one, and the lower one.
          float shaded = mix(below, above, upright);
          float lit = mix(above, below, upright);
          float dark = 0.0;
          float light = 0.0;
          float far = max(below, above);
          if (far < 0.0) {
            float t = (at - ridge.x) / max(ridge.y - ridge.x, 1e-4);
            t = mix(1.0 - t, t, upright);
            float slope = cos(t * 3.14159);
            light = max(slope, 0.0) * 0.5 * height;
            dark = max(-slope, 0.0) * 0.5 * height + 0.35 * height * smoothstep(0.035, 0.0, abs(t - 0.5));
          } else {
            dark = shaded > 0.0 ? 0.42 * height * exp(-shaded / (0.12 + 0.55 * height)) : 0.3 * height * exp(-lit / 0.1);
            // Pressed flat, one side lies on top of the other.
            dark += folded * (shaded > 0.0 ? 0.3 * exp(-shaded / 0.22) : 0.0);
            light += folded * (lit > 0.0 ? 0.55 * exp(-lit / 0.09) : 0.0);
          }
          dark = max(dark, folded * 0.75 * smoothstep(0.035, 0.012, abs(at - ridge.x)));
          vec3 c = mix(SHADOW, vec3(1.0), light / max(light + dark, 1e-4));
          float alpha = max(light, dark);
          float red = max(wrong * (far < 0.0 ? 0.42 : 0.42 * exp(-far / 0.15)), warning * 0.8 * exp(-abs(at - ridge.x) / 0.18));
          c = mix(c, RED, clamp(red * 1.6, 0.0, 1.0));
          alpha = max(alpha, red);
          gl_FragColor = vec4(c, alpha);
        }`,
    }),
  );
}

/** A paper clip that comes in from the top edge, hanging down from 0, 0. */
function paperClip() {
  const group = new THREE.Group();
  const points = [];
  const arc = (x, y, r, from, to) => {
    for (let i = 0; i <= 12; i++) {
      const t = from + ((to - from) * i) / 12;
      points.push({ x: x + Math.cos(t) * r, y: y + Math.sin(t) * r });
    }
  };
  points.push({ x: -0.2, y: -0.45 });
  arc(0, -1.35, 0.2, Math.PI, Math.PI * 2);
  arc(-0.05, -0.22, 0.25, 0, Math.PI);
  arc(0, -1.6, 0.3, Math.PI, Math.PI * 2);
  points.push({ x: 0.3, y: -0.5 });
  const add = (width, color, z) => {
    const mesh = new THREE.Mesh(lineGeometry(points, width), lineMaterial(color, { shimmer: 0.008, vivid: true }));
    mesh.material.depthTest = false;
    mesh.renderOrder = z;
    group.add(mesh);
  };
  add(0.17, INK, 1);
  add(0.085, 0xff5a7a, 2);
  return group;
}
