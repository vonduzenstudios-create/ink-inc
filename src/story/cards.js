import '@fontsource/caveat/latin-700.css';
import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape, subdivide } from '../art/lines.js';
import { page } from '../art/page.js';
import { INK } from '../art/palette.js';
import { areaFrom, brushArea, ringsOf, unite } from '../core/clip.js';

/*
 * Flat ink drawings that stand in a room, like paper cut-outs. They are made of the same lines as
 * the levels, so they boil too. Points are [x, y], in units of which a line is 0.16 wide. A drawing
 * that is far away gets a larger scale rather than larger points, so its lines still look bold.
 */

const at = ([x, y]) => ({ x, y });

/** Twice the area of an outline, above zero if it runs counter-clockwise. */
const turning = (points) => points.reduce((sum, a, i) => {
  const b = points[(i + 1) % points.length];
  return sum + a.x * b.y - b.x * a.y;
}, 0);

export const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export const ellipse = (x, y, rx, ry = rx, n = 36) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * rx, y + Math.sin((i / n) * Math.PI * 2) * ry]);

/** A smooth line through some points. */
export function curve(points, closed = false, steps = 6) {
  const p = points.map(at);
  const path = new THREE.CatmullRomCurve3(p.map(({ x, y }) => new THREE.Vector3(x, y, 0)), closed, 'centripetal');
  return path.getPoints(p.length * steps).slice(0, closed ? -1 : undefined).map(({ x, y }) => [x, y]);
}

/** The outline around thick strokes: each is a width and the points that it goes through. Good for arms, hands and hair. */
export function blob(...strokes) {
  const area = strokes.map(([width, ...points]) => brushArea(points.map(at), width)).reduce(unite);
  const rings = ringsOf(area);
  return rings.reduce((a, b) => (turning(b) > turning(a) ? b : a)).map(({ x, y }) => [x, y]);
}

/** Two outlines as one. */
export function joined(a, b) {
  const rings = ringsOf(unite(areaFrom(a.map(at)), areaFrom(b.map(at))));
  return rings.reduce((x, y) => (turning(y) > turning(x) ? y : x)).map(({ x, y }) => [x, y]);
}

/** Keep the colour of a drawing while the room around it is gray. */
export function vivid(object) {
  object.traverse(({ material }) => {
    if (material?.uniforms?.drain) material.uniforms.drain = { value: 0 };
  });
  return object;
}

/** Let another uniform than the page's say how gray a drawing is, apart from what is vivid in it. */
export function drainWith(object, drain) {
  object.traverse(({ material }) => {
    if (material?.uniforms?.drain === page.drain) material.uniforms.drain = drain;
  });
  return object;
}

/** A shape with a bold outline and a thin coloured line inside. With fill it has one flat colour, and otherwise it is paper soaked with `color`. */
export function card(points, color, { fill = null, scale = 1, z = 0, ...how } = {}) {
  const outline = points.map(at);
  if (turning(outline) < 0) outline.reverse();
  const group = outlinedShape(outline, color, { movable: true, fill, ...how });
  group.scale.setScalar(scale);
  group.position.z = z;
  return group;
}

/** A flat colour without an outline. */
export function patch(points, color, { z = 0 } = {}) {
  const outline = points.map(at);
  if (turning(outline) < 0) outline.reverse();
  const mesh = new THREE.Mesh(fillGeometry(outline), lineMaterial(color));
  mesh.position.z = z;
  return mesh;
}

/** One line of ink. Its userData.length and draw(share) show only a part of it, as if it were being drawn. */
export function line(points, { width = 0.16, color = INK, closed = false, z = 0, scale = 1 } = {}) {
  const geometry = lineGeometry(subdivide(points.map(at), 0.4, closed), width, { closed });
  const mesh = new THREE.Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  mesh.scale.setScalar(scale);
  const { length } = geometry.userData.path;
  mesh.userData.length = length;
  mesh.userData.draw = (share) => {
    const { extent, drawn } = mesh.material.uniforms;
    mesh.visible = share > 0;
    extent.value = length + 0.01;
    drawn.value = share >= 1 ? length + 1 : share * length;
  };
  return mesh;
}

/** Several lines that look the same. */
export function lines(list, how) {
  const group = new THREE.Group();
  group.add(...list.map((points) => line(points, how)));
  return group;
}

/** Put things in a group, each a little in front of the one before. */
export function stack(...things) {
  const group = new THREE.Group();
  things.forEach((thing, i) => {
    thing.position.z += i * 0.06;
    group.add(thing);
  });
  return group;
}

const PIXELS = 96; // for the height of a line of text
let font = null;

/**
 * Handwriting, `size` high. Its middle is at the origin, or its left end with align 'left'.
 * userData.write(text) changes it.
 */
export function writing(text, { size = 1, color = INK, align = 'center' } = {}) {
  const canvas = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { picture: { value: texture }, color: { value: new THREE.Color(color) }, time: page.time, drain: page.drain, alpha: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec2 at;
        void main() {
          at = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D picture;
        uniform vec3 color;
        uniform float time;
        uniform float drain;
        uniform float alpha;
        varying vec2 at;
        void main() {
          float beat = mod(floor(time * 7.0), 64.0) * 2.4;
          vec2 p = at + 0.004 * vec2(sin(at.y * 21.0 + beat), sin(at.x * 33.0 - beat));
          float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
          vec3 c = mix(color, vec3(mix(0.1, 0.93, pow(light, 0.8))), drain);
          gl_FragColor = vec4(c, texture2D(picture, p).a * alpha);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const write = (words) => {
    const rows = words.split('\n');
    const pen = canvas.getContext('2d');
    const style = `700 ${PIXELS}px Caveat, cursive`;
    pen.font = style;
    canvas.width = Math.ceil(Math.max(...rows.map((row) => pen.measureText(row).width))) + PIXELS / 2;
    canvas.height = Math.ceil(PIXELS * (rows.length * 0.95 + 0.3));
    pen.font = style;
    pen.textBaseline = 'middle';
    pen.textAlign = align;
    rows.forEach((row, i) => pen.fillText(row, align === 'left' ? PIXELS / 4 : canvas.width / 2, PIXELS * (0.62 + i * 0.95)));
    texture.dispose(); // its size may be another one now
    texture.needsUpdate = true;
    const [w, h] = [(canvas.width / PIXELS) * size, (canvas.height / PIXELS) * size];
    mesh.scale.set(w, h, 1);
    mesh.geometry.dispose();
    mesh.geometry = new THREE.PlaneGeometry(1, 1);
    if (align === 'left') mesh.geometry.translate(0.5, 0, 0);
    mesh.userData.text = words;
  };
  write(text);
  // The handwriting may still be on its way when the first words are written.
  font ??= document.fonts?.load(`700 ${PIXELS}px Caveat`) ?? Promise.resolve();
  font.then(() => write(mesh.userData.text), () => {});
  mesh.userData.write = write;
  mesh.addEventListener('dispose', () => texture.dispose());
  return mesh;
}

/** Free everything that a group has on the graphics card. */
export function throwAway(object) {
  object.traverse((o) => {
    o.dispatchEvent({ type: 'dispose' });
    o.geometry?.dispose();
    o.material?.dispose?.();
  });
}
