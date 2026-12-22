import * as THREE from 'three';
import { lineGeometry } from '../art/lines.js';
import { NOISE_GLSL, page } from '../art/page.js';
import { COAT_STEP, MOST_COATS } from './coats.js';
import { distToSegment } from './geometry.js';

const SHADOW = 0.09; // metres around the glue that its shadow can reach
const PLAIN = 1 + 0.4 * (MOST_COATS - 1); // coats, if it isn't told how many there are
const GROWS = 0.36; // how much wider it gets from one coat to the most, as a share of the brush
const THICKEST = 1.216; // times the width of the brush, with the most coats. With PLAIN ones it is as wide as the brush
const FLOW = 0.12; // metres that thicker glue spreads along a bead
const DETAIL = 0.01; // metres that its middle line may be off by, to have fewer pieces to look at

/**
 * A bead of clear craft glue: thick, wet and shiny, with a little fine glitter in it. It lies over
 * the ink it holds, which shows through. More coats make it wider, higher and cloudier.
 * As it is about to tear, it turns red, shivers and goes stringy.
 */
export class GlueArt {
  group = new THREE.Group();
  #r;
  #mesh;
  #wear = 0;

  /** @param r half the width of the bead, in metres */
  constructor(r) {
    this.#r = r;
    this.#mesh = new THREE.Mesh(new THREE.BufferGeometry(), material(r));
    this.group.add(this.#mesh);
    this.group.position.z = 2.3;
  }

  /**
   * @param points the path of the brush in the world. One point makes a round dab
   * @param closed whether it runs on from the last point to the first
   * @param coats how many there are at each point
   * @param beside other glue that it runs into: [{ points, coats }]. Together they look like one bead
   */
  set(points, { closed = false, coats = points.map(() => PLAIN), beside = [] } = {}) {
    const path = pathOf(closed ? [...points, points[0]] : points, closed ? [...coats, coats[0]] : coats);
    this.#mesh.geometry.dispose();
    this.#mesh.geometry = lineGeometry(path, (this.#r * THICKEST + SHADOW) * 2, { sides: 36 });
    const { pieces, count, own } = this.#mesh.material.uniforms;
    pieces.value?.dispose();
    // The shader looks up how far each spot is from the middle of the bead, to know how thick it is.
    const mine = piecesOf(path);
    const all = [...mine, ...beside.flatMap((other) => piecesOf(pathOf(other.points, other.coats)))];
    const data = new Float32Array([...all.flatMap(([a, b]) => [a.x, a.y, b.x, b.y]), ...all.flatMap(([a, b]) => [a.coats, b.coats, 0, 0])]);
    pieces.value = new THREE.DataTexture(data, all.length, 2, THREE.RGBAFormat, THREE.FloatType);
    pieces.value.needsUpdate = true;
    count.value = all.length;
    own.value = mine.length;
  }

  /** @param wear how near it is to tearing, from 0 to 1 */
  strain(wear, realDt) {
    // Shown a moment late, so that it never flickers.
    this.#wear += (wear - this.#wear) * (1 - Math.exp(-realDt * 30));
    this.#mesh.material.uniforms.wear.value = this.#wear;
  }

  dispose() {
    const { geometry, material } = this.#mesh;
    this.group.removeFromParent();
    geometry.dispose();
    material.uniforms.pieces.value?.dispose();
    material.dispose();
  }
}

/** Show a patch of glue that has changed or gone, and those it runs into: { points, coats, ink, gone, art }. */
export function showGlue(changed, patches) {
  const near = (a, b) => {
    const [p, q] = [boxOf(a), boxOf(b)];
    const reach = ((a.ink.width + b.ink.width) / 2) * THICKEST + SHADOW * 2;
    return p.left < q.right + reach && q.left < p.right + reach && p.bottom < q.top + reach && q.bottom < p.top + reach;
  };
  for (const patch of patches) {
    if (patch !== changed && !near(patch, changed)) continue;
    patch.art.set(patch.points, { coats: flowed(patch), beside: patches.filter((other) => other !== patch && near(patch, other)).map((other) => ({ points: other.points, coats: flowed(other) })) });
  }
}

/** How many coats there seem to be along a patch: thick glue flows out a little, without steps in it. */
function flowed({ points, coats }) {
  const reach = Math.ceil((FLOW * 2.5) / COAT_STEP);
  return coats.map((_, i) => {
    let sum = 0;
    let total = 0;
    for (let k = Math.max(0, i - reach); k <= Math.min(points.length - 1, i + reach); k++) {
      const weight = Math.exp(-0.5 * (((k - i) * COAT_STEP) / FLOW) ** 2);
      sum += weight * coats[k];
      total += weight;
    }
    return sum / total;
  });
}

function boxOf({ points }) {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
}

const pathOf = (points, coats) => thin(points.map(({ x, y }, i) => ({ x, y, coats: coats[i] })));

/** Leave out points where neither the path nor its thickness turns. */
function thin(path) {
  if (path.length < 3) return path;
  const [a, b] = [path[0], path.at(-1)];
  let far = 0;
  let at = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const even = a.coats + ((b.coats - a.coats) * i) / (path.length - 1);
    const off = Math.max(distToSegment(path[i], a, b), Math.abs(path[i].coats - even) * 0.05);
    if (off > far) [far, at] = [off, i];
  }
  return far <= DETAIL ? [a, b] : [...thin(path.slice(0, at + 1)).slice(0, -1), ...thin(path.slice(at))];
}

const piecesOf = (path) => (path.length > 1 ? path.slice(1).map((b, i) => [path[i], b]) : [[path[0], path[0]]]);

function material(r) {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: page.time,
      wear: { value: 0 },
      r: { value: r },
      pieces: { value: null },
      count: { value: 0 },
      own: { value: 0 }, // how many of those are its own
    },
    transparent: true,
    depthFunc: THREE.LessDepth, // where the stroke crosses itself, it is drawn only once
    vertexShader: /* glsl */ `
      uniform float time;
      uniform float wear;
      varying vec2 at;
      varying vec2 seen;
      void main() {
        vec3 p = position;
        float shiver = 0.035 * smoothstep(0.05, 0.9, wear);
        p.x += shiver * sin(time * 61.0 + p.y * 9.0);
        p.y += shiver * sin(time * 53.0 + p.x * 9.0) - 0.05 * wear;
        at = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        seen = gl_Position.xy / gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp sampler2D;
      uniform float time;
      uniform float wear;
      uniform float r;
      uniform sampler2D pieces;
      uniform int count;
      uniform int own;
      varying vec2 at;
      varying vec2 seen;
      ${NOISE_GLSL}
      const float seed = 7.3; // the same everywhere, so that glue runs into other glue
      // Where a spot lies in the glue there: how far it is from the middle, how deep in from the edge,
      // and how thick the glue is, from 0 to 1.
      struct Spot { vec2 off; float depth; float thick; bool mine; };
      Spot look(vec2 p) {
        // Squeezed out by hand, so its edge isn't quite even.
        float uneven = 0.94 + 0.2 * (noise(p * 0.85 / r + seed) - 0.5);
        Spot best = Spot(vec2(0.0), -1e4, 0.0, false);
        for (int i = 0; i < count; i++) {
          vec4 ab = texelFetch(pieces, ivec2(i, 0), 0);
          vec2 coats = texelFetch(pieces, ivec2(i, 1), 0).xy;
          vec2 along = ab.zw - ab.xy;
          vec2 off = p - ab.xy;
          float t = clamp(dot(off, along) / max(dot(along, along), 1e-9), 0.0, 1.0);
          off -= along * t;
          float thick = (mix(coats.x, coats.y, t) - 1.0) / ${(MOST_COATS - 1).toFixed(1)};
          float depth = r * (${(THICKEST - GROWS).toFixed(3)} + ${GROWS.toFixed(2)} * thick) * uneven - length(off);
          if (depth > best.depth) best = Spot(off, depth, thick, i < own);
        }
        return best;
      }
      void main() {
        Spot spot = look(at);
        if (!spot.mine) discard; // the glue beside it is drawn there
        vec2 off = spot.off;
        float depth = spot.depth; // metres in from the edge
        float thick = spot.thick;
        float soft = fwidth(depth);
        float body = smoothstep(-soft, soft, depth);
        float red = smoothstep(0.0, 0.5, wear);

        // Colours are laid on premultiplied: rgb is what the glue adds, a is what it hides.
        vec4 c = vec4(0.0);
        #define LAY(color, amount) { float k = (amount); c = vec4((color) * k + c.rgb * (1.0 - k), k + c.a * (1.0 - k)); }

        // Its shadow on the page, away from the light at the upper left.
        vec2 aside = at + vec2(-0.028, 0.04) * (0.6 + thick);
        float shade = smoothstep(-0.05, 0.05, look(aside).depth);
        LAY(vec3(0.16, 0.19, 0.27), (0.26 + 0.4 * thick) * shade * (1.0 - body));

        // Steep at the edge and nearly flat on top, with soft lumps.
        float t = clamp(depth / (r * 0.8), 0.0, 1.0);
        vec2 e = vec2(0.02, 0.0);
        vec2 lumps = vec2(noise((at + e) * 5.0 + seed) - noise((at - e) * 5.0 + seed), noise((at + e.yx) * 5.0 + seed) - noise((at - e.yx) * 5.0 + seed));
        vec2 slope = normalize(off + 1e-5) * pow(1.0 - t, 1.6) * (1.3 + 1.5 * thick) - lumps * 0.9;
        vec3 n = normalize(vec3(slope, 1.0));

        // Pasty and slightly cloudy, thicker in the middle. The rim bends the light and is darker.
        vec3 paste = mix(vec3(0.83, 0.87, 0.90), vec3(0.90, 0.10, 0.06), red);
        LAY(paste, body * mix(0.14 + 0.3 * thick + 0.12 * t, 0.8, red));
        float rim = 1.0 - smoothstep(0.0, 0.055, depth);
        float under = dot(n.xy, vec2(0.55, -0.83)); // 1 on the side away from the light
        LAY(mix(vec3(0.33, 0.40, 0.50), vec3(0.45, 0.02, 0.02), red), body * (0.55 * rim + 0.3 * smoothstep(0.1, 0.9, under)));
        // Light that went through it gathers inside the far edge.
        LAY(mix(vec3(1.0), vec3(1.0, 0.6, 0.5), red), body * 0.65 * smoothstep(0.35, 0.7, under) * smoothstep(0.03, 0.075, depth) * (1.0 - smoothstep(0.09, 0.15, depth)));

        // Fine glitter, sunk into it. Few flakes catch the light at any time.
        vec2 grid = at * 26.0 + seed;
        vec2 cell = floor(grid);
        float kind = hash(cell + 5.1);
        vec2 place = vec2(hash(cell), hash(cell + 19.7)) * 0.6 + 0.2;
        float flake = step(0.74, kind) * (1.0 - smoothstep(0.1, 0.2, length(fract(grid) - place)));
        float glint = pow(0.5 + 0.5 * sin(time * (0.6 + kind) + kind * 170.0 + 3.0 * (seen.x + seen.y)), 6.0);
        LAY(mix(vec3(0.55, 0.60, 0.68), vec3(1.0), glint), body * flake * (0.45 + 0.55 * glint) * smoothstep(0.03, 0.08, depth));

        // The wet shine: a lamp and a window, which slide over it a little as the page moves.
        vec3 light = normalize(vec3(-0.46 - 0.12 * seen.x, 0.68 - 0.12 * seen.y, 0.75));
        float lit = dot(reflect(vec3(0.0, 0.0, -1.0), n), light);
        float shine = smoothstep(0.915, 0.94, lit);
        float sheen = 0.32 * smoothstep(0.55, 0.95, lit);
        LAY(vec3(1.0), body * max(shine, sheen));

        // Holes open up in it before it tears.
        if (noise(at * 13.0 + seed) < 0.62 * smoothstep(0.35, 1.0, wear)) discard;
        if (c.a < 0.004) discard;
        gl_FragColor = vec4(c.rgb / c.a, c.a);
        #include <colorspace_fragment>
      }`,
  });
}
