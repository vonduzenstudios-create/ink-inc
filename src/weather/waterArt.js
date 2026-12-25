import * as THREE from 'three';
import { lineMaterial } from '../art/lines.js';
import { NOISE_GLSL, drainWithPage, page } from '../art/page.js';
import { CLOUD, INK } from '../art/palette.js';
import { CELL, isFull } from './silhouette.js';

// Water is drawn over what floats in it, so that the parts under the surface turn blue. Dry
// spaces, such as the inside of a boat, are first marked in the stencil buffer and left out.
const DEPTH = 4;
const ORDER = { dry: 10, water: 11, line: 12, inside: 13 };
const DRY = 0.005; // metres; a thinner layer of water isn't drawn
const STEEP = 0.25; // metres; ground that rises more from one strip to the next is a wall
const STEP_UP = 0.6; // metres; water that stands this much higher than next to it isn't joined to that
const POOL_BIT = 2; // in the stencil buffer
const LINE = 0.13;
const INNER_LINE = 0.05;
const INNER_GAP = 0.17;
const RUN_UP = 0.9; // metres before a lip over which the surface bends down to it
const PUDDLE = 0.04; // metres; a thinner layer in a hull isn't drawn
const HIGHEST = 3; // metres above a hull that waves can reach

/** Blue marker that lets the page show through. Multiplies what is already there. */
export const WASH_GLSL = /* glsl */ `
  uniform float time;
  uniform float drain;
  uniform vec3 color;
  vec3 wash(vec2 p, float under, float drift) {
    float beat = mod(floor(time * 4.0), 32.0) * 0.37;
    vec2 at = vec2(p.x - drift, p.y);
    float streaks = noise(vec2(at.x * 0.55, at.y * 5.0)) * 0.6 + noise(vec2(at.x * 1.7, at.y * 13.0) + 3.1) * 0.4;
    float rim = 1.0 - smoothstep(0.1, 0.55 + 0.4 * noise(vec2(at.x * 1.3, 2.0)), under);
    float amount = 0.34 + 0.16 * streaks + 0.2 * rim + 0.05 * min(under, 4.0);

    // Small pen waves that drift along with the water.
    float row = floor(under / 0.8);
    float shift = at.x + hash(vec2(row, 1.0)) * 9.0;
    float cell = floor(shift / 2.4);
    float along = fract(shift / 2.4) * 2.4;
    float there = step(0.62, hash(vec2(cell, row + 5.0))) * step(0.5, under);
    float curve = 0.06 * sin(along * 7.5) + 0.012 * sin(along * 21.0 + beat);
    float off = abs(fract(under / 0.8) * 0.8 - 0.4 - curve);
    float ends = smoothstep(0.2, 0.5, along) * (1.0 - smoothstep(1.2, 1.7, along));
    amount += there * 0.42 * (1.0 - smoothstep(0.022 * ends, 0.022 * ends + 0.02, off)) * step(0.01, ends);

    vec3 c = mix(vec3(1.0), color, amount);
    return mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), drain);
  }`;

export const washUniforms = () => ({
  time: page.time,
  drain: page.drain,
  // Used as a plain screen colour, because it multiplies finished colours.
  color: page.water.screen,
  dyed: page.water.dyed,
});

const multiply = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.DstColorFactor,
  blendDst: THREE.ZeroFactor,
};

function outsideDry(material) {
  return Object.assign(material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
}

/** Drawn outside dry spaces too, and marks where it is, so that painted water isn't drawn over it. */
function markPool(material) {
  return Object.assign(outsideDry(material), { stencilRef: 1 | POOL_BIT, stencilFuncMask: 1, stencilWriteMask: POOL_BIT, stencilZPass: THREE.ReplaceStencilOp });
}

/** For what must not cover a pool. */
export const outsidePools = { stencilWrite: true, stencilRef: POOL_BIT, stencilFuncMask: POOL_BIT, stencilFunc: THREE.NotEqualStencilFunc };

/**
 * All water between the ground: the wash, and a bold line with a thin blue one under it wherever it
 * has a surface. Each open space in each sample of the ground is one narrow strip from its floor up.
 */
class PoolArt {
  constructor(pool, root) {
    this.pool = pool;
    this.drift = { value: 0 };
    const add = (attributes, material, order, z) => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.userData.attributes = attributes;
      mesh.renderOrder = order;
      mesh.position.z = z;
      mesh.frustumCulled = false; // it changes shape all the time
      root.add(mesh);
      return mesh;
    };
    this.body = add({ position: 3, under: 1 }, markPool(new THREE.ShaderMaterial({
      ...multiply,
      uniforms: { ...washUniforms(), drift: this.drift },
      vertexShader: /* glsl */ `
        attribute float under;
        varying vec2 at;
        varying float deep;
        void main() {
          at = position.xy;
          deep = under;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float drift;
        varying vec2 at;
        varying float deep;
        ${NOISE_GLSL}
        ${WASH_GLSL}
        void main() { gl_FragColor = vec4(wash(at, deep, drift), 1.0); }`,
    })), ORDER.water, DEPTH);
    const line = (color) => Object.assign(outsideDry(lineMaterial(color, { shimmer: 0.014 })), { transparent: true });
    const ribbon = { position: 3, along: 1, offset: 2 };
    this.inner = add(ribbon, line(CLOUD), ORDER.line, DEPTH + 0.05);
    this.inner.material.uniforms.color = page.water.line;
    this.line = add(ribbon, line(INK), ORDER.line, DEPTH + 0.06);
  }

  /** lips are the edges that this pool runs over into a boat: { x, y, side, width }, with a boat's opening on that side. */
  update(alpha, dt, lips) {
    const { pool } = this;
    this.drift.value += pool.stream.reduce((fastest, v) => (Math.abs(v) > Math.abs(fastest) ? v : fastest), 0) * dt;
    const strips = this.#strips(alpha, lips);
    this.#makeSpace(strips.length);
    this.#fill(strips);
    this.#ribbon(this.line, strips, LINE, 0);
    this.#ribbon(this.inner, strips, INNER_LINE, INNER_GAP);
  }

  /**
   * Every open space that has water in it: { x, bed, top, surface, isOpen, left, right }. surface is
   * how high the water stands without a ceiling, and left and right are the strips it goes on in.
   */
  #strips(alpha, lips) {
    const { pool } = this;
    const strips = [];
    let last = [];
    pool.samples.forEach((spans, k) => {
      const x = pool.x + (k + 0.5) * pool.detail;
      const here = [];
      for (const { floor, ceiling, cell } of spans) {
        if (pool.depth[cell] < DRY && pool.filled[cell] < DRY) continue;
        const surface = pool.surfaceIn(cell, x, alpha);
        let top = surface;
        if (ceiling === Infinity) {
          for (const lip of lips) {
            const away = (lip.x - x) * lip.side;
            // The other half of the opening is left alone, for the sea at the far side. It isn't drawn there.
            if (away > -lip.width / 2 && away < RUN_UP && top > lip.y) top = lip.y + (top - lip.y) * smooth(away / RUN_UP);
          }
        }
        top = Math.min(top, ceiling);
        if (top <= floor) continue;
        here.push({ x, bed: floor, top, surface, isOpen: surface < ceiling, left: null, right: null });
      }
      for (const strip of here) {
        const before = last.filter(({ bed, top, right }) => !right && Math.min(top, strip.top) > Math.max(bed, strip.bed) - 0.1);
        // The surface goes on first of all, and then whatever is widest.
        const both = ({ bed, top, isOpen }) => Math.min(top, strip.top) - Math.max(bed, strip.bed) + (isOpen && strip.isOpen ? HIGHEST : 0);
        strip.left = before.reduce((best, each) => (!best || both(each) > both(best) ? each : best), null);
        if (strip.left && Math.abs(strip.left.top - strip.top) > STEP_UP) strip.left = null;
        if (strip.left) strip.left.right = strip;
        strips.push(strip);
      }
      last = here;
    });
    return strips;
  }

  /** Make the buffers larger if there are more strips than ever before. */
  #makeSpace(count) {
    if (count <= (this.space ?? 0)) return;
    this.space = Math.ceil(count * 1.3) + 200;
    const corners = this.space * 4;
    const index = [];
    for (let o = 0; o < corners; o += 4) index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    for (const mesh of [this.body, this.inner, this.line]) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry();
      for (const [name, size] of Object.entries(mesh.userData.attributes)) {
        mesh.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corners * size), size).setUsage(THREE.DynamicDrawUsage));
      }
      mesh.geometry.setIndex(index);
    }
  }

  #fill(strips) {
    const { geometry } = this.body;
    const { position, under } = geometry.attributes;
    const half = this.pool.detail / 2;
    strips.forEach((strip, i) => {
      [strip.left, strip.right].forEach((next, k) => {
        const x = strip.x + (k ? half : -half);
        // Halfway to the next one, unless there is a wall.
        const between = (key) => (next && Math.abs(next[key] - strip[key]) < STEEP ? (strip[key] + next[key]) / 2 : strip[key]);
        const [top, bed, surface] = [between('top'), between('bed'), between('surface')];
        position.setXYZ(i * 4 + k * 2, x, top, 0);
        position.setXYZ(i * 4 + k * 2 + 1, x, bed, 0);
        // The shade goes by the depth, also where the surface bends down or there is a ceiling.
        under.setX(i * 4 + k * 2, surface - top);
        under.setX(i * 4 + k * 2 + 1, surface - bed);
      });
    });
    geometry.setDrawRange(0, strips.length * 6);
    position.needsUpdate = under.needsUpdate = true;
  }

  /** A line along every stretch of surface. */
  #ribbon({ geometry }, strips, width, below) {
    const { position, along, offset } = geometry.attributes;
    let count = 0;
    const corner = (o, strip) => {
      const a = strip.left?.isOpen ? strip.left : strip;
      const b = strip.right?.isOpen ? strip.right : strip;
      const l = Math.hypot(b.x - a.x, b.top - a.top) || 1;
      // Thins out to nothing where the water meets a beach.
      const half = (width / 2) * Math.min(1, Math.max(0, (strip.top - strip.bed - below) / 0.12));
      const nx = a === b ? 0 : (-(b.top - a.top) / l) * half;
      const ny = a === b ? half : ((b.x - a.x) / l) * half;
      for (const [k, side] of [[0, 1], [1, -1]]) {
        position.setXYZ(o + k, strip.x + nx * side, strip.top - below + ny * side, 0);
        along.setX(o + k, strip.x - this.pool.x);
        offset.setXY(o + k, nx * side, ny * side);
      }
    };
    for (const strip of strips) {
      if (!strip.isOpen || !strip.right?.isOpen) continue;
      corner(count * 4, strip);
      corner(count * 4 + 2, strip.right);
      count++;
    }
    geometry.setDrawRange(0, count * 6);
    position.needsUpdate = along.needsUpdate = offset.needsUpdate = true;
  }
}

/** The insides of one object: kept clear of the pool, and showing the water that got in. */
class InsideArt {
  #meshes = [];
  #revision = null;

  constructor(root) {
    this.group = new THREE.Group();
    this.group.position.z = DEPTH;
    this.dryMaterial = new THREE.MeshBasicMaterial({
      colorWrite: false, depthWrite: false, depthTest: false, transparent: true,
      stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
    });
    root.add(this.group);
  }

  update({ silhouette, object }, weather, alpha) {
    const { art, pose } = object;
    const at = art ? art.position : pose;
    this.group.position.set(at.x, at.y, DEPTH);
    const angle = art ? art.rotation.z : pose.angle;
    this.group.rotation.z = angle;
    if (this.#revision !== silhouette.revision) this.#rebuild(silhouette);
    for (const { hollow, material, mesh, above } of this.#meshes) {
      above.visible = !isFull(hollow);
      const deep = silhouette.levelIn(hollow) - hollow.heights[0];
      mesh.visible = hollow.water > 0.01 && deep > PUDDLE;
      material.uniforms.line.value = Math.min(0.08, deep * 0.3);
      material.uniforms.level.value = silhouette.levelIn(hollow);
      material.uniforms.origin.value.set(at.x, at.y);
      // Once it is under water itself, it has no surface of its own.
      const { x, y } = lipOf(hollow, silhouette, at, angle);
      const pool = weather.poolAt(x, y);
      material.uniforms.edge.value = pool && isFull(hollow) ? 0 : 1;
      material.uniforms.sunk.value = pool ? pool.surfaceAt(x, y, alpha) - y + hollow.spill - silhouette.levelIn(hollow) : 0;
    }
  }

  #rebuild(silhouette) {
    this.#revision = silhouette.revision;
    this.clear();
    const sealed = silhouette.solid.filter((cell) => silhouette.isSealed(cell));
    const dry = [...sealed, ...silhouette.hollows.flatMap(({ cells }) => cells)];
    if (dry.length) this.#add(rowsOf(silhouette, silhouette.withRim(dry)), this.dryMaterial, ORDER.dry);
    for (const hollow of silhouette.hollows) {
      const material = new THREE.ShaderMaterial({
        ...multiply,
        uniforms: { ...washUniforms(), origin: { value: new THREE.Vector2() }, down: page.down, level: { value: 0 }, edge: { value: 1 }, line: { value: 0 }, sunk: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 at;
          void main() {
            vec4 p = modelMatrix * vec4(position, 1.0);
            at = p.xy;
            gl_Position = projectionMatrix * viewMatrix * p;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec2 origin;
          uniform vec2 down;
          uniform float level;
          uniform float edge;
          uniform float line;
          uniform float sunk;
          varying vec2 at;
          ${NOISE_GLSL}
          ${WASH_GLSL}
          void main() {
            float beat = mod(floor(time * 7.0), 64.0);
            float under = level + 0.25 * line * sin(at.x * 5.0 + beat * 2.4) + dot(at - origin, down);
            if (under < 0.0) discard;
            vec3 c = wash(at, under + max(sunk, 0.0) * (1.0 - edge), 0.0);
            if (edge > 0.5 && under < line) c = vec3(0.08);
            gl_FragColor = vec4(c, 1.0);
          }`,
      });
      this.#meshes.push({
        hollow,
        material,
        mesh: this.#add(rowsOf(silhouette, hollow.cells), material, ORDER.inside),
        above: this.#addAbove(silhouette, hollow),
      });
    }
  }

  /** Keeps the pool out of the space above a hollow, where its water would fall in. */
  #addAbove(silhouette, { from, to, spill, above }) {
    const group = new THREE.Group();
    const opening = new THREE.PlaneGeometry(to - from, HIGHEST).translate((from + to) / 2, spill - CELL + HIGHEST / 2, 0);
    const cells = this.#add(rowsOf(silhouette, silhouette.withRim(above)), this.dryMaterial, ORDER.dry);
    const upright = this.#add(opening, this.dryMaterial, ORDER.dry);
    upright.rotation.z = -silhouette.angle;
    group.add(cells, upright);
    this.group.add(group);
    return group;
  }

  #add(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  clear() {
    this.group.traverse(({ geometry, material }) => {
      geometry?.dispose();
      if (material !== this.dryMaterial) material?.dispose();
    });
    this.group.clear();
    this.#meshes = [];
  }

  dispose() {
    this.clear();
    this.dryMaterial.dispose();
    this.group.removeFromParent();
  }
}

/** Where the edge is that water runs over into a hollow, for an object at (x, y). */
function lipOf({ lip, spill }, silhouette, { x, y }, angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const { x: dx, y: dy } = page.down.value;
  // It is a little off from the cell that it was found in, straight up.
  const more = spill - (lip.x * silhouette.sin + lip.y * silhouette.cos);
  return { x: x + lip.x * cos - lip.y * sin - dx * more, y: y + lip.x * sin + lip.y * cos - dy * more };
}

/** A flat geometry that covers some cells of a silhouette, with one strip for each run in a row. */
function rowsOf(silhouette, cells) {
  const sorted = [...cells].sort((a, b) => a - b);
  const position = [];
  const index = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (sorted[j + 1] === sorted[j] + 1 && sorted[j + 1] % silhouette.cols) j++;
    const [l, r] = [silhouette.xOf(sorted[i]) - CELL / 2, silhouette.xOf(sorted[j]) + CELL / 2];
    const y = silhouette.yOf(sorted[i]);
    const o = position.length / 3;
    position.push(l, y - CELL / 2, 0, r, y - CELL / 2, 0, r, y + CELL / 2, 0, l, y + CELL / 2, 0);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    i = j + 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

const smooth = (t) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

const MOST_STREAMS = 8;
const STREAM_POINTS = 16;
const STREAM_STEP = 0.045; // seconds of falling between two points
const STREAM_SPEED = 1.4; // metres per second at which water goes over a lip

/** Water that pours into boats: ink with a blue heart, like the drops. */
class StreamArt {
  constructor(gravity, root) {
    this.gravity = gravity;
    this.meshes = [[INK, 0.05, 0.02], [CLOUD, 0, 0.03]].map(([color, more, z]) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST_STREAMS * STREAM_POINTS * 6), 3));
      const index = [];
      for (let s = 0; s < MOST_STREAMS; s++) {
        for (let i = 0; i + 1 < STREAM_POINTS; i++) {
          const o = (s * STREAM_POINTS + i) * 2;
          index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
        }
      }
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, drainWithPage(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
      mesh.position.z = DEPTH + z;
      mesh.renderOrder = ORDER.inside + 1;
      mesh.frustumCulled = false;
      root.add(mesh);
      if (color === CLOUD) mesh.material.color = page.water.line.value;
      return { mesh, more };
    });
  }

  /** streams are [{ x, y, side, rate, isIn, isWall }]: isIn(x, y) tells if it has reached the water inside. */
  update(streams) {
    const paths = streams.slice(0, MOST_STREAMS).map(({ x, y, side, rate, isIn, isWall }) => {
      const path = [{ x, y }];
      const { x: dx, y: dy } = page.down.value;
      let along = 0;
      for (let i = 1; i < STREAM_POINTS; i++) {
        const t = i * STREAM_STEP;
        const fallen = (this.gravity * t * t) / 2;
        const at = () => ({ x: x - along * dy + fallen * dx, y: y + along * dx + fallen * dy });
        along += side * STREAM_SPEED * STREAM_STEP;
        // It runs down along a slanting hull.
        let pushed = 0;
        while (i > 1 && pushed < 8 && isWall(at().x, at().y)) {
          along += side * CELL;
          pushed++;
        }
        if (pushed === 8) break;
        const p = at();
        path.push(p);
        if (isIn(p.x, p.y)) break;
      }
      return { path, width: Math.min(0.26, 0.05 + rate * 0.12) };
    });
    for (const { mesh, more } of this.meshes) {
      const { position } = mesh.geometry.attributes;
      paths.forEach(({ path, width }, s) => {
        for (let i = 0; i < STREAM_POINTS; i++) {
          const p = path[Math.min(i, path.length - 1)];
          const a = path[Math.max(0, Math.min(i, path.length - 1) - 1)];
          const b = path[Math.min(path.length - 1, i + 1)];
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const half = width / 2 + more;
          const [nx, ny] = [(-(b.y - a.y) / l) * half, ((b.x - a.x) / l) * half];
          const o = (s * STREAM_POINTS + i) * 2;
          position.setXYZ(o, p.x + nx, p.y + ny, 0);
          position.setXYZ(o + 1, p.x - nx, p.y - ny, 0);
        }
      });
      mesh.geometry.setDrawRange(0, paths.length * (STREAM_POINTS - 1) * 6);
      position.needsUpdate = true;
    }
  }
}

/** Draws every pool, and keeps the insides of boats and bubbles dry. */
export class WaterArt {
  #insides = new Map(); // silhouette: InsideArt

  constructor(weather, root) {
    this.weather = weather;
    this.root = root;
    this.pools = weather.pools.map((pool) => new PoolArt(pool, root));
    this.streams = new StreamArt(weather.gravity, root);
  }

  render(alpha, dt) {
    const lips = this.#lips();
    for (const pool of this.pools) pool.update(alpha, dt, lips);
    this.streams.update([...lips.filter(({ rate }) => rate > 0.03), ...this.#falls()]);
    const gone = new Set(this.#insides.keys());
    for (const shape of this.weather.shapes) {
      if (!shape.silhouette.revision) continue; // not placed in the world yet
      gone.delete(shape.silhouette);
      if (!this.#insides.has(shape.silhouette)) this.#insides.set(shape.silhouette, new InsideArt(this.root));
      this.#insides.get(shape.silhouette).update(shape, this.weather, alpha);
    }
    for (const silhouette of gone) {
      this.#insides.get(silhouette).dispose();
      this.#insides.delete(silhouette);
    }
  }

  /** The edges that water can run over into a hollow which isn't full. */
  #lips() {
    const lips = [];
    for (const { silhouette, object } of this.weather.shapes) {
      const { x, y } = object.art?.position ?? object.pose;
      const angle = object.art?.rotation.z ?? object.pose.angle;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const { x: dx, y: dy } = page.down.value;
      for (const [i, hollow] of silhouette.hollows.entries()) {
        if (isFull(hollow)) continue;
        const heightOf = (wx, wy) => (x - wx) * dx + (y - wy) * dy;
        const isIn = (wx, wy) => heightOf(wx, wy) < silhouette.levelIn(hollow);
        const isWall = (wx, wy) => {
          const [rx, ry] = [wx - x, wy - y];
          const cell = silhouette.cellAt(rx * cos + ry * sin, ry * cos - rx * sin);
          return heightOf(wx, wy) < hollow.spill - CELL && silhouette.hollowOf[cell] !== i;
        };
        lips.push({
          ...lipOf(hollow, silhouette, { x, y }, angle),
          side: hollow.isRight ? -1 : 1,
          rate: hollow.pouring,
          width: hollow.to - hollow.from,
          isIn,
          isWall,
        });
      }
    }
    return lips;
  }

  /** Where the pool itself falls over an edge, such as into a hole in its bank. */
  #falls() {
    return this.weather.pools.flatMap((pool) => pool.falls().map((fall) => ({
      ...fall,
      isIn: (x, y) => y < fall.to,
      isWall: (x, y) => !pool.holds(x, y),
    })));
  }

  reset() {
    for (const inside of this.#insides.values()) inside.dispose();
    this.#insides.clear();
  }
}
