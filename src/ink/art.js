import * as THREE from 'three';
import { blobGeometry } from '../art/blob.js';
import { coveredBy } from '../core/clip.js';
import { fillGeometry, inset, lineGeometry, lineMaterial } from '../art/lines.js';
import { NOISE_GLSL, page } from '../art/page.js';
import { dist, lineMass } from './geometry.js';
import { strainOf } from './inks.js';
import { nearestOn } from './parts.js';
import { halves } from './poles.js';

const CORE_SHARE = 0.3; // width of the coloured core, compared to the line
const POLE_SHARE = 0.56; // the same for the red and blue of a magnet, which have to be seen from afar
const RAGGED = 0.03; // metres that the ink of a cut shape ends short of its lines, whose edges aren't quite straight
const DRY_SECONDS = 2.6;
const POOL_START = 0.55; // radius of the blot where the pen first pauses, compared to the line's width
const POOL_FULL = 1.1;
const STRAINED = new THREE.Color(0xe0392b);
const PALE = new THREE.Color(0xffffff);

/**
 * What was poured into a shape. Ink is scribbled in with a pen: strokes land all over the inside, never
 * from one side to the other, and cross each other in a new layer for every quarter as `share` goes from 0 to 1,
 * until no paper is left. Gas is an even colour with bubbles, which always rise up the page, and there
 * are more of them as share grows.
 *
 * kind is one of two layers: the INSIDE, or the GLARE along the outline. Glare makes gas look like it
 * is in a balloon, and shows on ink only while it is wet.
 */
const [INSIDE, GLARE] = [0, 1];
const STROKE_GAP = 0.21; // metres between the pen strokes of one layer
const WET_SECONDS = 1.6; // how long poured ink glistens

function fillMaterial(kind, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, time: page.time },
    transparent: true,
    depthWrite: false,
    defines: { KIND: kind, GAP: STROKE_GAP },
    vertexShader: /* glsl */ `
      uniform vec4 frame;
      varying vec2 upright; // the place on the shape, but not turned along with it
      varying vec2 place; // the place on the shape as it was drawn, so the strokes stay where they are
      void main() {
        upright = mat2(modelMatrix) * position.xy;
        vec2 p = position.xy - frame.xy;
        place = vec2(dot(p, frame.zw), dot(p, vec2(-frame.w, frame.z)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 line;
      uniform vec3 core;
      uniform bool gas;
      uniform float time;
      uniform float share;
      uniform float pouredAt;
      uniform float reach;
      varying vec2 upright;
      varying vec2 place;
      ${NOISE_GLSL}

      /** Little rings, one in some of the squares of a grid that drifts up. */
      float bubbles() {
        vec2 p = (upright - vec2(0.0, time * 0.35)) / 0.42;
        vec2 square = floor(p);
        float pick = hash(square + 0.5);
        // Each square's bubble swells up once there is enough gas for it.
        float grown = smoothstep(pick - 0.06, pick + 0.06, 0.08 + 0.8 * share);
        if (grown <= 0.0) return 0.0;
        vec2 middle = 0.5 + 0.22 * vec2(sin(time * 1.6 + pick * 40.0), hash(square + 7.5) * 2.0 - 1.0);
        float r = (0.09 + 0.14 * hash(square + 3.5)) * grown;
        return 1.0 - step(0.05, abs(length(p - square - middle) - r));
      }

      /**
       * One layer of strokes, all at the same angle, drawn while share goes from start to end.
       * Returns how much ink is here, how far this is across the stroke from -1 to 1, and how fresh it is.
       */
      vec3 strokes(float angle, float start, float end) {
        vec2 way = vec2(cos(angle), sin(angle));
        float along = dot(place, way);
        float across = dot(place, vec2(-way.y, way.x));
        // A hand never draws quite straight, and the edges boil like those of every other line.
        float beat = mod(floor(time * 7.0), 64.0) * 2.4;
        across += 0.05 * sin(along * 1.9 + angle * 9.0) + 0.006 * sin(along * 9.0 + across * 4.0 + beat);
        float row = floor(across / GAP);
        // Golden ratio steps spread the strokes, so each lands far from the last. The first is in the middle.
        float turn = fract(row * 0.618034);
        float since = (share - start) / (end - start) - turn * 0.8;
        float drawn = clamp(since / 0.2, 0.0, 1.0);
        if (drawn <= 0.0) return vec3(0.0);

        float middle = (row + 0.5) * GAP + 0.03 * (hash(vec2(row, angle * 7.0) + 0.5) - 0.5);
        float press = 0.75 + 0.5 * noise(vec2(along * 2.3, row * 5.0 + angle));
        // The last of the ink makes every stroke swell until they all run together.
        float wide = GAP * (0.21 * press + 0.45 * smoothstep(0.8, 1.0, share));
        float side = mod(row, 2.0) < 1.0 ? 1.0 : -1.0;
        float ahead = max(0.0, along * side + reach - drawn * (2.0 * reach + wide)); // past the tip of the pen
        float off = length(vec2(ahead, across - middle));
        float w = fwidth(place.x) + fwidth(place.y);
        return vec3(1.0 - smoothstep(wide - w * 0.5, wide + w * 0.5, off), (across - middle) / wide, 1.0 - smoothstep(0.2, 0.7, since));
      }

      void main() {
        if (share <= 0.0) discard;
        float wet = 1.0 - smoothstep(0.0, ${WET_SECONDS.toFixed(1)}, time - pouredAt);
        #if KIND == ${INSIDE}
          if (gas) {
            vec3 c = mix(mix(line, core, 0.55 * share), vec3(1.0), 0.75 * bubbles());
            gl_FragColor = vec4(c, 0.1 + 0.9 * pow(share, 0.8));
          } else {
            // One layer for every quarter.
            vec3 layers[4];
            layers[0] = strokes(0.75, 0.0, 0.25);
            layers[1] = strokes(-0.7, 0.25, 0.5);
            layers[2] = strokes(0.05, 0.5, 0.75);
            layers[3] = strokes(1.5, 0.75, 1.0);
            float inked = 0.0;
            float shine = 0.0;
            for (int i = 0; i < 4; i++) {
              vec3 s = layers[i];
              float lit = smoothstep(0.15, 0.3, s.y) * (1.0 - smoothstep(0.55, 0.7, s.y));
              shine = mix(shine, lit * s.z, s.x);
              inked = max(inked, s.x);
            }
            shine *= smoothstep(0.4, 0.5, noise(place * 5.0));
            vec3 c = mix(line, vec3(0.8, 0.88, 1.0), shine * wet * 0.75);
            // A full shape keeps the marks of a pen that went over the same place again and again.
            c = mix(c, core, smoothstep(0.93, 1.0, share) * layers[0].x * (1.0 - smoothstep(0.1, 0.18, abs(layers[0].y))));
            // Ink soaks into the paper between the strokes too.
            gl_FragColor = vec4(c, mix(0.06 + 0.4 * share, 1.0, inked));
          }
        #else
          // Light comes from the upper left, however the shape is turned.
          float off = abs(atan(upright.y, upright.x) - 2.3);
          if (off > 0.62 || (off > 0.36 && upright.y > -upright.x)) discard;
          gl_FragColor = vec4(vec3(1.0), gas ? 0.3 + 0.7 * share : 0.9 * wet * smoothstep(0.5, 0.9, share));
        #endif
        #include <colorspace_fragment>
      }`,
  });
}

/** Artwork for one line of ink: a bold black line with a thin core that shows the kind of ink. */
export class StrokeArt {
  group = new THREE.Group();
  #age = 0;
  #points = [];
  #hubs = []; // axles: { meshes, i, along, off }, their place seen from piece i of the line
  #shown = false; // true once showFill was called
  #pools = []; // ink that gathered where the pen paused
  #fill = {
    share: { value: 0 },
    line: { value: new THREE.Color() },
    core: { value: new THREE.Color() },
    gas: { value: false },
    pouredAt: { value: -WET_SECONDS },
    reach: { value: 0 }, // from the middle of the shape to its farthest point
    frame: { value: new THREE.Vector4(0, 0, 1, 0) }, // the middle of the shape, and the direction of its first point
  };

  constructor(ink) {
    this.ink = ink;
    this.dryColor = new THREE.Color(ink.core);
    this.wetColor = new THREE.Color(ink.line);
    // Your ink keeps its colour when the rest of the page drains.
    this.coreMaterial = lineMaterial(ink.core, { vivid: true });
    this.lineMaterial = lineMaterial(ink.line, { vivid: true });
    this.endMaterial = ink.poles ? lineMaterial(ink.poles[1], { vivid: true }) : null;
    this.group.position.z = 2;
  }

  /**
   * local means the points are now relative to the line's body, which keeps their order. pole is 0 or 1
   * for a bit of a magnet that is all in its first or its second colour.
   */
  setShape({ points, closed, rims, scribble, pole }, { local = false } = {}) {
    this.#clear();
    this.#points = points;
    this.#movePools(points, local);
    this.#moveHubs();
    if (rims) {
      this.#setCut(points, rims, scribble);
      return;
    }
    if (closed) {
      // These only show where ink has been poured in.
      const { centre } = lineMass(points, this.ink.width, true);
      const [x, y] = [points[0].x - centre.x, points[0].y - centre.y];
      const far = Math.hypot(x, y) || 1;
      this.#fill.frame.value.set(centre.x, centre.y, x / far, y / far);
      this.#fill.reach.value = Math.max(...points.map((p) => dist(p, centre)));
      this.#add(fillGeometry(points), fillMaterial(INSIDE, this.#fill), 0);
      this.#addGlare(points, centre);
    }
    this.#add(lineGeometry(points, this.ink.width, { closed }), this.lineMaterial, 0.02);
    this.#addCore(points, closed, pole);
  }

  /** A piece of a filled shape. Only the old outline has a line, and the ink ends where it was cut. */
  #setCut(points, rims, { places: [middle, first], reach }) {
    const [x, y] = [first.x - middle.x, first.y - middle.y];
    const far = Math.hypot(x, y) || 1;
    this.#fill.frame.value.set(middle.x, middle.y, x / far, y / far);
    this.#fill.reach.value = reach;
    const material = fillMaterial(INSIDE, this.#fill);
    const [outline, ...holes] = coveredBy(points, this.ink.width - RAGGED);
    this.#add(fillGeometry(outline, holes), material, 0);
    for (const rim of rims) {
      this.#add(lineGeometry(rim, this.ink.width), this.lineMaterial, 0.02);
      this.#addCore(rim);
    }
  }

  /** The coloured middle of a line. That of a magnet has two halves. */
  #addCore(points, closed = false, pole = undefined) {
    if (!this.ink.poles) {
      this.#add(lineGeometry(points, this.ink.width * CORE_SHARE, { closed }), this.coreMaterial, 0.03);
      return;
    }
    const materials = [this.coreMaterial, this.endMaterial];
    const bits = pole === undefined ? halves(points, closed) : [0, 1].map((i) => (i === pole ? points : []));
    bits.forEach((bit, i) => bit.length && this.#add(lineGeometry(bit, this.ink.width * POLE_SHARE), materials[i], 0.03));
  }

  /** A bright curve along the inside of the outline. It is drawn around the middle of the shape. */
  #addGlare(points, centre) {
    const around = inset(points, this.ink.width / 2 + 0.16).map(({ x, y }) => ({ x: x - centre.x, y: y - centre.y }));
    const glare = this.#add(lineGeometry(around, 0.09, { closed: true }), fillMaterial(GLARE, this.#fill), 0.01);
    glare.position.set(centre.x, centre.y, 0.01);
  }

  /** Draw an axle at a point on the line. It stays there when the line gets another shape. */
  addHub(at) {
    const dot = [{ x: 0, y: 0 }];
    const meshes = [
      this.#add(lineGeometry(dot, this.ink.width + 0.16), this.lineMaterial, 0.04),
      this.#add(lineGeometry(dot, 0.14), this.coreMaterial, 0.05),
    ];
    const near = nearestOn({ points: this.#points, closed: false }, at).i;
    const i = Math.min(near, this.#points.length - 2);
    const { x, y, cos, sin } = this.#pieceAt(i);
    const [dx, dy] = [at.x - x, at.y - y];
    this.#hubs.push({ meshes, i, along: dx * cos + dy * sin, off: dy * cos - dx * sin });
    this.#moveHubs();
  }

  #moveHubs() {
    for (const { meshes, i, along, off } of this.#hubs) {
      const { x, y, cos, sin } = this.#pieceAt(i);
      for (const { position } of meshes) {
        position.x = x + along * cos - off * sin;
        position.y = y + along * sin + off * cos;
      }
    }
  }

  /** Where a straight piece of the line starts, and which way it goes. */
  #pieceAt(i) {
    const [a, b] = [this.#points[i], this.#points[i + 1]];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: a.x, y: a.y, cos: (b.x - a.x) / length, sin: (b.y - a.y) / length };
  }

  clearHubs() {
    for (const mesh of this.#hubs.flatMap(({ meshes }) => meshes)) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.#hubs = [];
  }

  /** @param share how full the shape is, from 0 to 1. With more gas than that, the outline reddens as it gets close to bursting */
  showFill({ share, ink }) {
    const { line, core, gas, pouredAt } = this.#fill;
    // Only ink that goes in while you look is wet, not what a shape already had when it first shows.
    if (this.#shown && ink && share > this.#fill.share.value) pouredAt.value = page.time.value;
    this.#shown = true;
    this.#fill.share.value = ink ? Math.min(1, share) : 0;
    if (!ink) return;
    line.value.set(ink.line);
    core.value.set(ink.core);
    gas.value = Boolean(ink.lift);
    // The outline of a balloon takes on the colour of its gas.
    this.dryColor.set(gas.value ? ink.core : this.ink.core);
    const strain = strainOf(ink, share);
    this.dryColor.lerp(STRAINED, strain);
    core.value.lerp(STRAINED, strain * 0.6);
    this.lineMaterial.uniforms.color.value.set(this.ink.line).lerp(STRAINED, strain);
    if (this.#age >= DRY_SECONDS && !this.ink.poles) this.coreMaterial.uniforms.color.value.copy(this.dryColor);
  }

  /** Let ink gather where the pen is resting. */
  pool(at, dt) {
    let pool = this.#pools.at(-1);
    if (pool?.x !== at.x || pool?.y !== at.y) {
      const mesh = this.#add(blobGeometry([{ x: 0, y: 0, r: 1 }], 0.09), this.lineMaterial, 0.025);
      pool = { mesh, x: at.x, y: at.y, r: POOL_START * this.ink.width, share: 0 };
      this.#pools.push(pool);
      mesh.position.set(at.x, at.y, 0.025);
    }
    pool.r += (POOL_FULL * this.ink.width - pool.r) * (1 - Math.exp(-dt * 1.6));
    pool.mesh.scale.set(pool.r, pool.r, 1);
  }

  #movePools(points, local) {
    for (const pool of this.#pools) {
      if (!local) {
        let near = 0;
        const gap = (p) => Math.hypot(p.x - pool.x, p.y - pool.y);
        points.forEach((p, i) => gap(p) < gap(points[near]) && (near = i));
        pool.share = near / (points.length - 1 || 1);
      }
      const { x, y } = points[Math.round(pool.share * (points.length - 1))];
      pool.mesh.position.set(x, y, 0.025);
    }
  }

  /** Fresh ink glistens, then dries. Returns false once it is dry. */
  dry(dt) {
    this.#age += dt;
    const t = Math.min(1, this.#age / DRY_SECONDS);
    if (this.endMaterial) this.endMaterial.uniforms.wet.value = 1 - t;
    else this.coreMaterial.uniforms.color.value.lerpColors(this.wetColor, this.dryColor, t * t);
    this.lineMaterial.uniforms.wet.value = this.coreMaterial.uniforms.wet.value = 1 - t;
    return t < 1;
  }

  /** Give the core another colour. */
  tint(color) {
    for (const kept of [this.wetColor, this.dryColor, this.coreMaterial.uniforms.color.value]) kept.set(color);
  }

  /** Redden the core of a line as it gets close to snapping. */
  showStrain(strain) {
    const t = Math.min(1, Math.max(0, strain * 1.4 - 0.4));
    if (!this.ink.poles) {
      this.coreMaterial.uniforms.color.value.lerpColors(this.dryColor, STRAINED, t);
      return;
    }
    // Red means something else on a magnet, so its colours fade instead.
    [this.coreMaterial, this.endMaterial].forEach(({ uniforms }, i) => uniforms.color.value.set(this.ink.poles[i]).lerp(PALE, t));
  }

  dispose() {
    this.#hubs = [];
    this.#pools = [];
    this.#clear();
    this.group.removeFromParent();
    this.lineMaterial.dispose();
    this.coreMaterial.dispose();
    this.endMaterial?.dispose();
  }

  #add(geometry, material, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    this.group.add(mesh);
    return mesh;
  }

  #clear() {
    const kept = this.#hubs.flatMap(({ meshes }) => meshes);
    for (const mesh of [...this.group.children]) {
      if (kept.includes(mesh) || this.#pools.some((pool) => pool.mesh === mesh)) continue;
      const { geometry, material } = mesh;
      mesh.removeFromParent();
      geometry.dispose();
      if (material !== this.lineMaterial && material !== this.coreMaterial && material !== this.endMaterial) material.dispose();
    }
  }
}
