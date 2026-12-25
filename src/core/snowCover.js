import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fillGeometry, lineGeometry, lineMaterial } from '../art/lines.js';
import { INK } from '../art/palette.js';
import { holdsPoint } from './clip.js';

const STEP = 0.25; // metres between two places where it is as thick as it says there
const FLAT = 0.6; // the least that an edge has to go sideways, as a share of its length
const THINNING = 0.45; // metres before an end over which it gets thinner
const SHADE = 0x9cc6ea;

/**
 * Snow on top of a solid, in the place of grass. It lies wherever the sky is open above, so not indoors
 * and not in caves, and is only drawn: feet stand on the ground under it.
 */
export class SnowCover {
  group = new THREE.Group();
  #runs; // rows of places along the edges, from left to right: { x, y, gone }
  #whole;

  /**
   * @param rings the outline of the solid, and then any holes
   * @param isOpen tells whether nothing is above a place
   */
  constructor(rings, thorns = [], isOpen = () => true) {
    const isBare = ({ x, y }) => thorns.some(({ points }) => x > points[0].x && x < points.at(-1).x && Math.abs(y - points[0].y) < 3) || !isOpen({ x, y });
    this.#runs = rings.flatMap(topsOf).map((top) => placesOn(top).map((place) => ({ ...place, bare: isBare(place), gone: false })));
    this.#whole = this.#draw();
    [0xffffff, SHADE, INK].forEach((color, i) => {
      const mesh = new THREE.Mesh(this.#whole[i], lineMaterial(color));
      mesh.position.z = 0.05 + i * 0.005;
      this.group.add(mesh);
    });
  }

  /** Take away what lay on ground that was erased, given as an area (see clip.js). */
  cut(erased) {
    let changed = false;
    for (const place of this.#runs.flat()) {
      if (place.gone || !holdsPoint(erased, { x: place.x, y: place.y - 0.02 })) continue;
      place.gone = changed = true;
    }
    if (changed) this.#show(this.#draw());
  }

  reset() {
    for (const place of this.#runs.flat()) place.gone = false;
    this.#show(this.#whole);
  }

  dispose() {
    for (const geometry of this.#whole) geometry.dispose();
  }

  #show(geometries) {
    this.group.children.forEach((mesh, i) => {
      if (!this.#whole.includes(mesh.geometry)) mesh.geometry.dispose();
      mesh.geometry = geometries[i];
    });
  }

  /** The snow itself, the shade along its lower edge, and the line around it. */
  #draw() {
    const drifts = this.#runs.flatMap(driftsOf);
    return [
      merged(drifts.map(({ top, foot }) => fillGeometry([...foot, ...top.toReversed()]))),
      merged(drifts.map(({ foot }) => lineGeometry(foot, 0.06, { sides: 6 }))),
      merged(drifts.map(({ top }) => lineGeometry(top, 0.085, { sides: 6 }))),
    ];
  }
}

/** Whether nothing is above a place, in a level with these solids. */
export const openSky = (solids) => {
  const edges = solids.flatMap(({ points }) => points.map((a, i) => [a, points[(i + 1) % points.length]]));
  return ({ x, y }) => !edges.some(([a, b]) => {
    if ((a.x > x) === (b.x > x)) return false;
    return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) > y + 0.05;
  });
};

/** The parts of an outline that snow stays on, as lines from left to right. Outlines run counter-clockwise, so the tops run right to left. */
function topsOf(points) {
  const n = points.length;
  const isTop = points.map((b, i) => {
    const a = points[(i + 1) % n];
    return b.x - a.x > FLAT * Math.hypot(b.x - a.x, b.y - a.y);
  });
  const tops = [];
  for (let i = 0; i < n; i++) {
    if (!isTop[i] || isTop[(i + n - 1) % n]) continue;
    const line = [points[i]];
    for (let k = i; isTop[k % n]; k++) line.push(points[(k + 1) % n]);
    tops.push(line.reverse());
  }
  return tops;
}

function placesOn(line) {
  const places = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / STEP));
    for (let k = i ? 1 : 0; k <= n; k++) places.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return places;
}

/** The snow on every stretch without a break, as its upper and its lower edge. */
function driftsOf(places) {
  const stretches = [[]];
  for (const place of places) {
    if (place.gone || place.bare) stretches.push([]);
    else stretches.at(-1).push(place);
  }
  return stretches.filter(({ length }) => length > 3).map((stretch) => {
    const [from, to] = [stretch[0].x, stretch.at(-1).x];
    const thick = ({ x }) => Math.sqrt(Math.min(1, (0.06 + Math.min(x - from, to - x)) / THINNING));
    return {
      top: stretch.map((p) => ({ x: p.x, y: p.y + thick(p) * (0.09 + 0.045 * Math.sin(p.x * 1.3 + 2) + 0.03 * Math.sin(p.x * 3.1)) })),
      foot: stretch.map((p) => ({ x: p.x, y: p.y - thick(p) * (0.19 + 0.13 * Math.abs(Math.sin(p.x * 1.15)) + 0.05 * Math.sin(p.x * 2.7)) })),
    };
  });
}

function merged(geometries) {
  if (!geometries.length) return new THREE.BufferGeometry();
  const all = mergeGeometries(geometries.map((geometry) => {
    for (const name of ['uv', 'normal']) geometry.deleteAttribute(name);
    return geometry;
  }));
  for (const geometry of geometries) geometry.dispose();
  return all;
}
