import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../art/lines.js';

const DELAY = 0.15; // seconds of blank page
const CROSSING = 1.3; // seconds for the pen to cross the view
const SOAK = 0.9; // seconds for colour to soak in
const EVERYTHING = 1e9;

/** Draws a level's artwork onto a blank page: outlines first, then the colour soaks in. */
export class Sketch {
  #jobs = [];
  #age = 0;
  #placeholder = null;
  #lead = null; // the outline that the visible pen follows

  constructor(scene) {
    this.pen = penArt();
    this.pen.visible = false;
    scene.add(this.pen);
  }

  get running() {
    return this.#jobs.length > 0;
  }

  /** Leave the page blank for a while longer. */
  hold(seconds) {
    this.#age = -seconds;
  }

  /** Show something on the blank page, in a place where the level has the same, until that is drawn. */
  begin(mesh) {
    this.#placeholder = mesh;
    this.pen.parent.add(mesh);
  }

  /** Blank everything under a root, then draw it in. view is {x, y, width, height}. */
  start(root, view) {
    this.finish();
    const left = view.x - view.width / 2;
    const speed = (view.width * 1.35) / CROSSING;
    const at = new THREE.Vector3();
    const users = new Map();
    root.updateWorldMatrix(true, true);
    root.traverse((o) => o.isMesh && users.set(o.material, (users.get(o.material) ?? 0) + 1));

    root.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.visible || !mesh.material.uniforms) return;
      const { uniforms } = mesh.material;
      const { path } = mesh.geometry.userData;
      const job = { mesh, uniforms, path };
      mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox.getCenter(at).applyMatrix4(mesh.matrixWorld);
      // Things appear as the pen passes them on its way across the page.
      const near = Math.min(1, Math.max(0, (at.x - left) / view.width));
      job.begin = DELAY + near * CROSSING * 0.8;

      if (uniforms.soak) {
        job.kind = 'soak';
        uniforms.soak.value = 0;
        mesh.geometry.boundingBox.getSize(at);
        job.begin = at.x > view.width ? DELAY + 1 : job.begin + 0.6; // once the outline has passed
      } else if (uniforms.drawn && path && path.length > 1.2 && users.get(mesh.material) === 1) {
        job.kind = 'line';
        const visibleFirst = startOf(path, mesh, left + 0.5);
        // Outlines run counter-clockwise, so going backward draws floors left to right.
        uniforms.start.value = path.closed ? path.distances[visibleFirst] : 0;
        uniforms.direction.value = path.closed ? -1 : 1;
        uniforms.extent.value = path.length + (path.closed ? 0 : 0.01);
        uniforms.drawn.value = 0;
        job.speed = Math.min(speed, Math.max(6, path.length / 0.7));
        // Ground that runs through the whole view starts with the pen, wherever its middle is.
        if (path.length > view.width * 2) job.begin = DELAY;
        // The thin coloured line follows the bold one.
        if (mesh.position.z === 0.01) job.begin += 0.25;
        else if (path.length > (this.#lead?.path.length ?? view.width)) this.#lead = job;
      } else {
        job.kind = 'pop';
      }
      mesh.visible = false;
      this.#jobs.push(job);
    });
    this.#age = 0;
  }

  update(realDt) {
    if (!this.running) return;
    this.#age += realDt;
    this.#movePen();
    this.#jobs = this.#jobs.filter((job) => {
      const t = this.#age - job.begin;
      if (t < 0) return true;
      return !this.#advance(job, t);
    });
    if (!this.running) this.finish();
  }

  /** Show everything at once. */
  finish() {
    for (const job of this.#jobs) complete(job);
    this.#jobs = [];
    this.#lead = null;
    this.#placeholder?.removeFromParent();
    this.#placeholder?.geometry.dispose();
    this.#placeholder?.material.dispose();
    this.#placeholder = null;
    this.pen.visible = false;
  }

  #advance(job, t) {
    job.mesh.visible = true;
    if (job.kind === 'line') {
      const { drawn, extent } = job.uniforms;
      drawn.value = distanceAt(job, t);
      if (drawn.value < extent.value) return false;
    } else if (job.kind === 'soak') {
      const k = Math.min(1, t / SOAK);
      job.uniforms.soak.value = 1 - (1 - k) ** 2;
      if (k < 1) return false;
    }
    complete(job);
    return true;
  }

  #movePen() {
    const job = this.#lead;
    if (!job) return;
    const t = this.#age - job.begin;
    const leaving = Math.max(0, t - CROSSING);
    this.pen.visible = t > 0 && leaving < 0.4;
    if (!this.pen.visible) return;
    const { start, extent } = job.uniforms;
    const along = start.value - distanceAt(job, Math.min(t, CROSSING));
    const p = job.mesh.localToWorld(pointAt(job.path, ((along % extent.value) + extent.value) % extent.value));
    const lift = leaving ** 2 * 60;
    this.pen.position.set(p.x + lift * 0.8, p.y + lift, 8);
    this.pen.rotation.z = -0.62 + 0.06 * Math.sin(this.#age * 23) + leaving * 0.6;
  }
}

function complete({ kind, mesh, uniforms }) {
  mesh.visible = true;
  if (kind === 'soak') uniforms.soak.value = 1;
  if (kind === 'line') uniforms.drawn.value = uniforms.extent.value = EVERYTHING;
}

/** Steady across the view, then hurrying through whatever is off the screen. */
function distanceAt({ speed }, t) {
  const extra = Math.max(0, t - CROSSING);
  return speed * (t + extra * extra * 12);
}

/** The highest corner of an outline just inside the left of the view. */
function startOf({ points }, mesh, left) {
  let best = 0;
  let score = -Infinity;
  const p = new THREE.Vector3();
  points.forEach(({ x, y }, i) => {
    mesh.localToWorld(p.set(x, y, 0));
    const s = -Math.abs(p.x - left) * 4 + p.y * 0.1;
    if (s > score) [best, score] = [i, s];
  });
  return best;
}

function pointAt({ points, distances, length }, along) {
  let i = distances.findIndex((d) => d > along);
  if (i < 0) i = points.length;
  const a = points[i - 1];
  const b = points[i % points.length];
  const from = distances[i - 1];
  const t = (along - from) / ((distances[i] ?? length) - from || 1);
  return new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 0);
}

/** A ballpoint pen standing on its tip. */
export function penArt() {
  const group = new THREE.Group();
  const shape = (points, fill, z) => {
    const p = points.map(([x, y]) => ({ x, y }));
    const add = (geometry, color, dz) => {
      const mesh = new THREE.Mesh(geometry, lineMaterial(color));
      mesh.position.z = z + dz;
      group.add(mesh);
    };
    add(fillGeometry(p), fill, 0);
    add(lineGeometry(p, 0.09, { closed: true }), 0x141416, 0.01);
  };
  shape([[-0.24, 3.9], [-0.24, 0.9], [0.24, 0.9], [0.24, 3.9]], 0xfdfdfb, 0);
  shape([[-0.24, 0.9], [-0.05, 0.12], [0.05, 0.12], [0.24, 0.9]], 0x3b6fd4, 0);
  shape([[-0.27, 4.5], [-0.27, 3.3], [0.27, 3.3], [0.27, 4.5]], 0x3b6fd4, 0.02);
  shape([[0.27, 4.3], [0.27, 4.15], [0.38, 4.15], [0.38, 2.7], [0.5, 2.7], [0.5, 4.3]], 0x3b6fd4, 0.04);
  shape([[-0.04, 0.14], [0, 0], [0.04, 0.14]], 0x141416, 0.02);
  return group;
}
