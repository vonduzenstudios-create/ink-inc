import * as THREE from 'three';
import { NOISE_GLSL, PAPER_GLSL } from '../art/page.js';
import { CLOUD, INK, PAPER } from '../art/palette.js';
import { box, card, curve, line, lines, patch, stack, writing } from './cards.js';

export const WIDTH = 16;
export const HEIGHT = 10.4;
export const COVERED = 0.7; // how high a picture lies that covers what is drawn on the page
const LINED = 1.25; // metres of a level's page in one unit of this one, so its lines are as far apart as there
const [W, H] = [WIDTH / 2, HEIGHT / 2];

/** The same paper as in the levels, on a sheet of its own. */
function sheet() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH, HEIGHT),
    new THREE.ShaderMaterial({
      uniforms: {
        corner: { value: new THREE.Vector2(-W * LINED, H * LINED) },
        rings: { value: [new THREE.Vector3(), new THREE.Vector3()] },
        smudges: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
      },
      vertexShader: /* glsl */ `
        varying vec2 at;
        void main() {
          at = position.xy * ${LINED.toFixed(3)};
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 at;
        ${NOISE_GLSL}
        ${PAPER_GLSL}
        void main() {
          gl_FragColor = vec4(paperAt(at), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  return mesh;
}

/** A picture of the game on the page. `reach` is how far past the page it shows, from 1 for all of it to 0. */
function photo() {
  const uniforms = { picture: { value: null }, page: { value: new THREE.Vector2(W, H) }, reach: { value: 0 }, share: { value: 1 } };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms, transparent: true,
      vertexShader: /* glsl */ `
        varying vec2 place;
        varying vec2 at;
        void main() {
          place = uv;
          at = (modelMatrix * vec4(position, 0.0)).xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      // It holds finished screen colours, so nothing here is converted.
      fragmentShader: /* glsl */ `
        uniform sampler2D picture;
        uniform vec2 page;
        uniform float reach;
        uniform float share;
        varying vec2 place;
        varying vec2 at;
        void main() {
          vec2 room = page + reach * 40.0;
          if (abs(at.x) > room.x || abs(at.y) > room.y) discard;
          gl_FragColor = vec4(texture2D(picture, place).rgb, share);
        }`,
    }),
  );
  mesh.visible = false;
  return { mesh, uniforms };
}

/**
 * The notebook, lying flat with its middle at the origin. open(k) turns its cover, from 0 for shut
 * to 1. At 2 it is folded all the way back under the notebook. What is drawn on its first page goes in `page`, whose origin is the middle of the page.
 */
export function buildNotebook() {
  const root = new THREE.Group();
  const paper = sheet();
  paper.position.z = 0.5;
  const under = card(box(-W, -H, WIDTH, HEIGHT), CLOUD, { fill: 0x3f7fc0 });
  under.position.set(0.12, -0.16, 0);
  const page = new THREE.Group();
  page.position.z = 0.56;
  const edge = line(box(-W, -H, WIDTH, HEIGHT), { closed: true });
  edge.position.z = 0.54;
  const { mesh: picture, uniforms } = photo();
  picture.position.z = 0.52;

  // The cover turns around the left edge.
  const cover = new THREE.Group();
  cover.position.set(-W, 0, 0.66);
  const front = stack(
    card(box(0, -H, WIDTH, HEIGHT), 0x1f4f8a, { fill: 0x4f9ade }),
    card(box(4.4, -0.6, 8.2, 3.9), CLOUD, { inner: 0.05 }),
    writing('MATH', { size: 1.7, color: 0x565b69 }),
    line(curve([[6.3, 2.05], [7.4, 2.5], [8, 1.7], [9, 2.45], [9.6, 1.75], [10.8, 2.3]]), { width: 0.2, color: 0xd23b2e }),
    writing('doodles!', { size: 2.3, color: INK }),
    lines([
      [...Array(6)].map((_, i) => [13.6 + Math.cos(Math.PI / 2 + (i * Math.PI * 4) / 5) * 1.1, -3 + Math.sin(Math.PI / 2 + (i * Math.PI * 4) / 5) * 1.1]),
      curve([[1.8, -4.2], [2.4, -2.6], [3.1, -4.1], [3.8, -2.5], [4.5, -4]]),
      curve([[13, 3.4], [13.6, 4.2], [14.4, 3.7], [13.9, 2.9], [13.2, 3.2], [13.7, 3.8]]),
    ], { width: 0.14, color: PAPER }),
  );
  front.children[2].position.set(8.5, 2.1, 0.12);
  front.children[4].position.set(8.5, 0.35, 0.24);
  const back = new THREE.Group();
  back.rotation.y = Math.PI;
  back.position.z = -0.05;
  back.add(card(box(-WIDTH, -H, WIDTH, HEIGHT), 0x1f4f8a, { fill: 0xe4edf6 }));
  cover.add(front, back);

  // Wire through the holes.
  const rings = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const y = -H + 0.75 + (i * (HEIGHT - 1.5)) / 8;
    rings.add(line(curve([[-W + 0.55, y + 0.1], [-W + 0.1, y + 0.26], [-W - 0.42, y + 0.06], [-W - 0.1, y - 0.18]]), { width: 0.13 }));
  }
  rings.position.z = 0.75;

  root.add(under, paper, edge, page, picture, cover, rings);
  let texture = null;
  const api = {
    root, page, paper,
    open(k) {
      cover.visible = k < 2;
      cover.rotation.y = -Math.PI * k;
      cover.position.z = 0.66 - 0.5 * k;
    },
    /** Put a picture on the page, or null to take it away. `aspect` is its width over its height. */
    show(next, aspect = 1) {
      texture?.dispose();
      texture = uniforms.picture.value = next;
      picture.visible = next !== null;
      const high = Math.max(HEIGHT, WIDTH / aspect);
      picture.scale.set(high * aspect, high, 1);
      picture.position.z = 0.52;
      uniforms.share.value = 1;
      api.reach = 0;
      return high;
    },
    /** Fade in the picture over everything on the page, `high` units from top to bottom. */
    cover(high, share) {
      picture.scale.set((picture.scale.x / picture.scale.y) * high, high, 1);
      picture.position.z = COVERED;
      uniforms.share.value = share;
    },
    set reach(k) {
      uniforms.reach.value = k;
      edge.visible = rings.visible = !(picture.visible && k > 0.01);
    },
  };
  api.open(0);
  return api;
}

/** A quiz that nobody has finished. */
export function buildWorksheet() {
  const root = new THREE.Group();
  const [w, h] = [11, 13.5];
  const text = (words, x, y, size, color) => {
    const mesh = writing(words, { size, color, align: 'left' });
    mesh.position.set(x, y, 0.1);
    return mesh;
  };
  root.add(
    patch(box(-w / 2 + 0.25, -h / 2 - 0.3, w, h), 0xb98d5c, { z: 0.02 }),
    card(box(-w / 2, -h / 2, w, h), CLOUD, { z: 0.06 }),
    text('Pop quiz!', -4.6, 5.3, 1.7),
    text('Name: ________', -4.6, 3.6, 1.1, 0x565b69),
    text('1.  348 ÷ 12 =', -4.6, 1.9, 1.15),
    text('2.  945 ÷ 15 =', -4.6, 0.1, 1.15),
    text('3.  Show your work.', -4.6, -1.7, 1.15),
    line(curve([[2.1, 2], [2.6, 2.5], [3.1, 1.9], [2.7, 1.4], [2.3, 1.8], [2.9, 2.3], [3.6, 1.7], [3.2, 1.1], [2.4, 1.3]]), { width: 0.09, z: 0.1 }),
    lines([curve([[-3.6, -4.3], [-3.2, -3.4], [-2.2, -3.2], [-1.4, -3.9], [-1.5, -4.9], [-2.6, -5.3], [-3.5, -4.9]], true).concat([[-3.6, -4.3]]), curve([[-3, -4.5], [-2.5, -4.8], [-2, -4.4]]), [[-2.95, -3.9], [-2.95, -4.05]], [[-2.1, -3.85], [-2.1, -4]]], { width: 0.12, z: 0.1 }),
    writing('z z z', { size: 1.3, color: 0x7f97d6 }),
  );
  root.children.at(-1).position.set(0.6, -3.2, 0.1);
  return root;
}
