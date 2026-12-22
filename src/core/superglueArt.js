import * as THREE from 'three';
import { distToSegment, resample } from '../ink/geometry.js';
import { GlueArt } from '../ink/glueArt.js';
import { ringsOf } from './clip.js';

const BEAD = 0.14; // metres, half as wide as the glue is. The wall covers the inner half
const BEHIND = -0.3; // behind the wall, and in front of the clouds
const STEP = 0.05;
const SHORTEST = 0.15; // metres of edge that still show glue

/** The glue that holds a floating wall on the page, squeezed out from behind its edges. */
export class SuperglueArt {
  group = new THREE.Group();
  #points;
  #beads = [];

  /** @param points the outline of the whole wall */
  constructor(points) {
    this.#points = points;
    this.group.position.z = BEHIND;
    this.reset();
  }

  /** Show it around what is left of the wall, given as pieces. A fresh cut has none. */
  cut(pieces) {
    this.#lay(pieces.flatMap(ringsOf).flatMap((ring) => this.#gluedParts(ring)).map((points) => ({ points, closed: false })));
  }

  /** All the way around again. */
  reset() {
    this.#lay([{ points: resample(this.#points, STEP, true), closed: true }]);
  }

  dispose() {
    this.#lay([]);
  }

  #lay(paths) {
    for (const bead of this.#beads) bead.dispose();
    this.#beads = paths.map(({ points, closed }) => {
      const bead = new GlueArt(BEAD);
      bead.set(points, { closed });
      bead.group.position.z = 0;
      this.group.add(bead.group);
      return bead;
    });
  }

  /** The stretches of an outline that were an edge of the whole wall. */
  #gluedParts(ring) {
    const places = resample(ring, STEP, true);
    const isEdge = places.map((p) => this.#points.some((a, i) => distToSegment(p, a, this.#points[(i + 1) % this.#points.length]) < 0.01));
    const first = isEdge.indexOf(false);
    if (first < 0) return [[...places, places[0]]];
    const parts = [[]];
    for (let k = 1; k <= places.length; k++) {
      const i = (first + k) % places.length;
      if (isEdge[i]) parts.at(-1).push(places[i]);
      else if (parts.at(-1).length) parts.push([]);
    }
    return parts.filter((part) => part.length * STEP > SHORTEST);
  }
}
