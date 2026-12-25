import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inset, lineGeometry, lineMaterial, outlinedShape, subdivide } from '../art/lines.js';
import { INK } from '../art/palette.js';
import { hatch } from '../ink/geometry.js';
import { areaFrom, grow, holdsPoint, piecesOf, ringsOf, seamed } from './clip.js';
import { SnowCover } from './snowCover.js';

const LINE = 0.16;
const INNER = 0.055;
const GAP = 0.17;

/** The artwork of one solid of a level. It can be drawn again after a part was erased. */
export class GroundArt {
  group = new THREE.Group();
  #whole; // its geometries before anything was erased
  #shape;
  #tufts;
  #snow = null; // lies there instead of grass, in a level with `holiday`

  /**
   * @param rings its outline, and then any holes, which run the other way round
   * @param isOpen in a level with snow, tells whether nothing is above a place
   * @param tuft draws something else in the place of grass (see art/themes)
   * @param ice whether it is slippery, which shows by the light on it
   */
  constructor(rings, color, thorns, { isOpen = null, ice = false, tuft = null } = {}) {
    const [points, ...holes] = rings;
    // The drawn line straddles its path, so pull it in to end at the collider's edge.
    this.#shape = outlinedShape(inset(points, LINE / 2), color, { line: LINE, inner: INNER, gap: GAP });
    this.#whole = this.#shape.children.map(({ geometry }) => geometry);
    if (holes.length) {
      const solid = this.#whole;
      this.#whole = this.#geometriesOf([rings.flatMap(areaFrom)]);
      this.#swap(this.#whole);
      for (const geometry of solid) geometry.dispose();
      for (const hole of holes) this.#shape.children[0].material.userData.soakFrom(hole, { asDrawn: true });
    }
    this.#snow = isOpen && !ice ? new SnowCover(rings, thorns, isOpen) : null;
    this.#tufts = ice ? glints(rings) : isOpen ? new THREE.Group() : grassTufts(rings, color, thorns, tuft);
    this.group.add(this.#shape, this.#tufts);
    if (this.#snow) this.group.add(this.#snow.group);
  }

  /** Draw what is left, given as pieces, after `erased` was taken away. Both are areas, see clip.js. */
  cut(pieces, erased) {
    const [paper] = this.#shape.children;
    for (const ring of ringsOf(erased)) paper.material.userData.soakFrom(ring);
    this.#swap(this.#geometriesOf(pieces));
    this.#snow?.cut(erased);
    for (const blade of this.#tufts.children) {
      const { x, y } = blade.position;
      if (holdsPoint(erased, { x, y: y - 0.02 })) blade.scale.setScalar(0);
    }
  }

  /** The paper, the thin line and the bold one around some pieces. */
  #geometriesOf(pieces) {
    // Pulled in like the whole shape was, so that the lines end where the ground does.
    const outlines = pieces.map((piece) => grow(piece, -LINE / 2)).filter((area) => area.length);
    return [
      merged(outlines.map((area) => new THREE.ShapeGeometry(shapesOf(area)))),
      merged(pieces.flatMap((piece) => linesOf(grow(piece, -LINE / 2 - GAP), INNER))),
      merged(outlines.flatMap((area) => linesOf(area, LINE))),
    ];
  }

  /** Back to how it was drawn at first. */
  reset() {
    this.#shape.children[0].material.userData.soakAsDrawn();
    this.#swap(this.#whole);
    this.#snow?.reset();
    for (const blade of this.#tufts.children) blade.scale.setScalar(1);
  }

  dispose() {
    for (const geometry of this.#whole) geometry.dispose();
    this.#snow?.dispose();
  }

  #swap(geometries) {
    this.#shape.children.forEach((mesh, i) => {
      if (!this.#whole.includes(mesh.geometry)) mesh.geometry.dispose();
      mesh.geometry = geometries[i];
    });
  }
}

/** Light on ice: slanted strokes under its upper edges, each placed where it is, so that it goes with the ice. */
function glints(rings) {
  const group = new THREE.Group();
  const material = lineMaterial(0xffffff);
  for (const points of rings) points.forEach((b, i) => {
    const a = points[(i + 1) % points.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if ((b.x - a.x) / length < 0.6) return;
    for (let d = 0.6; d < length - 0.2; d += 1.1 + 0.9 * Math.abs(Math.sin(d * 7.7 + i))) {
      const long = 0.24 + 0.2 * Math.abs(Math.sin(d * 3.3));
      const mesh = new THREE.Mesh(lineGeometry([{ x: 0, y: -0.24 }, { x: -long, y: -0.24 - long }], 0.07), material);
      mesh.position.set(a.x + ((b.x - a.x) * d) / length, a.y + ((b.y - a.y) * d) / length, 0.012);
      group.add(mesh);
    }
  });
  return group;
}

/** A piece that was cut loose, drawn around its middle. */
export function looseArt(piece, color) {
  const group = outlinedShape(ringsOf(piece)[0], color, { movable: true, line: LINE, inner: INNER, gap: GAP });
  const [paper, inner, outline] = group.children;
  for (const { geometry } of group.children) geometry.dispose();
  for (const ring of ringsOf(piece).slice(1)) paper.material.userData.soakFrom(ring);
  const area = grow(piece, -LINE / 2);
  paper.geometry = new THREE.ShapeGeometry(shapesOf(area));
  inner.geometry = merged(linesOf(grow(piece, -LINE / 2 - GAP), INNER));
  outline.geometry = merged(linesOf(area, LINE));
  return group;
}

const linesOf = (area, width) => ringsOf(area).map((ring) => lineGeometry(subdivide(ring, 0.4), width, { closed: true }));

function merged(geometries) {
  if (!geometries.length) return new THREE.BufferGeometry();
  const all = mergeGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  return all;
}

/** Shapes for three.js from an area whose outlines run counter-clockwise and holes clockwise. */
function shapesOf(area) {
  const rings = ringsOf(area);
  const vectors = rings.map((ring) => ring.map(({ x, y }) => new THREE.Vector2(x, y)));
  const isHole = vectors.map((ring) => THREE.ShapeUtils.area(ring) < 0);
  const shapes = vectors.map((ring, i) => (isHole[i] ? null : new THREE.Shape(ring)));
  vectors.forEach((ring, i) => {
    if (!isHole[i]) return;
    const around = shapes.find((shape, k) => shape && holdsPoint(areaFrom(rings[k]), rings[i][0]));
    around?.holes.push(new THREE.Path(ring));
  });
  return shapes.filter(Boolean);
}

/** Short blades along every edge that is flat enough to walk on, or what `tuft` gives instead. */
export function grassTufts(rings, color, thorns = [], tuft = null) {
  const overgrown = (x) => thorns.some((bed) => x > bed.points[0].x && x < bed.points.at(-1).x);
  const group = new THREE.Group();
  const material = lineMaterial(INK);
  const accent = lineMaterial(color);
  let count = 0;
  for (const points of rings) points.forEach((b, i) => {
    // Outlines run counter-clockwise, so walkable edges run right to left.
    const a = points[(i + 1) % points.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if ((b.x - a.x) / length < 0.8) return;
    for (let d = 0.7; d < length - 0.5; d += 1.3 + 1.1 * Math.abs(Math.sin(d * 12.9 + i))) {
      const x = a.x + ((b.x - a.x) * d) / length;
      const y = a.y + ((b.y - a.y) * d) / length;
      if (overgrown(x)) continue;
      if (tuft) {
        const art = tuft(count++, color);
        art.position.set(x, y, -0.5);
        group.add(art);
        continue;
      }
      [-0.16, 0, 0.15].forEach((lean, k) => {
        const tip = 0.3 - Math.abs(lean) * 0.7;
        const blade = [
          { x: lean * 0.4, y: 0 },
          { x: lean * 0.7, y: tip * 0.6 },
          { x: lean * 1.4, y: tip },
        ];
        const mesh = new THREE.Mesh(lineGeometry(blade, 0.05), k === 1 ? accent : material);
        mesh.position.set(x, y, -0.5);
        group.add(mesh);
      });
    }
  });
  return group;
}

/** Shading in ink that shows which ground can't be erased. */
export function permanentArt(area, color) {
  const group = new THREE.Group();
  const material = lineMaterial(new THREE.Color(color).lerp(new THREE.Color(INK), 0.45));
  for (const piece of piecesOf(grow(area, -0.12))) {
    for (const line of hatch(seamed(ringsOf(piece)), 0.3)) {
      const mesh = new THREE.Mesh(lineGeometry(line, 0.05), material);
      mesh.position.z = 0.008;
      group.add(mesh);
    }
  }
  return group;
}
