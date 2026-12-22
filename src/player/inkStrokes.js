import * as THREE from 'three';
import { drainWithPage } from '../art/page.js';

const CAP_SEGMENTS = 6;

/**
 * Draws ink lines as one mesh, rebuilt every frame: a bold dark stroke with a
 * thin coloured stroke running inside it. Later strokes sit in front.
 */
export class InkStrokes {
  constructor({ capacity = 6000 } = {}) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.geometry = new THREE.BufferGeometry();
    this.positionAttribute = new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage);
    this.colorAttribute = new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.positionAttribute);
    this.geometry.setAttribute('color', this.colorAttribute);
    this.mesh = new THREE.Mesh(
      this.geometry,
      drainWithPage(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
    );
    this.mesh.frustumCulled = false;
    this.begin();
  }

  begin() {
    this.count = 0;
    this.z = 0;
  }

  end() {
    this.geometry.setDrawRange(0, this.count);
    this.positionAttribute.needsUpdate = true;
    this.colorAttribute.needsUpdate = true;
  }

  triangle(ax, ay, bx, by, cx, cy, color) {
    if (this.count + 3 > this.capacity) return;
    let i = this.count * 3;
    for (const [x, y] of [[ax, ay], [bx, by], [cx, cy]]) {
      this.positions[i] = x;
      this.positions[i + 1] = y;
      this.positions[i + 2] = this.z;
      this.colors[i] = color.r;
      this.colors[i + 1] = color.g;
      this.colors[i + 2] = color.b;
      i += 3;
    }
    this.count += 3;
  }

  disc(x, y, radius, color, segments = 28) {
    this.z += 0.002;
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const b = ((i + 1) / segments) * Math.PI * 2;
      this.triangle(
        x, y,
        x + Math.cos(a) * radius, y + Math.sin(a) * radius,
        x + Math.cos(b) * radius, y + Math.sin(b) * radius,
        color,
      );
    }
  }

  /** A filled shape around a middle point. The last point is the first one again. */
  fan(middle, points, color) {
    this.z += 0.002;
    for (let i = 0; i + 1 < points.length; i++) {
      this.triangle(middle.x, middle.y, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, color);
    }
  }

  /** `width(t)` is the full width at t from 0 to 1 along the points. `color` can be a function of t, too. */
  line(points, width, color, closed = false) {
    const colorAt = typeof color === 'function' ? color : () => color;
    this.z += 0.002;
    const last = points.length - 1;
    const edges = points.map((p, i) => {
      const a = points[i ? i - 1 : closed ? last - 1 : 0];
      const b = points[i < last ? i + 1 : closed ? 1 : last];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const half = width(i / last) / 2;
      return { nx: (-(b.y - a.y) / length) * half, ny: ((b.x - a.x) / length) * half, half };
    });
    for (let i = 0; i < last; i++) {
      const p = points[i];
      const q = points[i + 1];
      const e = edges[i];
      const f = edges[i + 1];
      const tint = colorAt(i / last);
      this.triangle(p.x + e.nx, p.y + e.ny, p.x - e.nx, p.y - e.ny, q.x + f.nx, q.y + f.ny, tint);
      this.triangle(q.x + f.nx, q.y + f.ny, p.x - e.nx, p.y - e.ny, q.x - f.nx, q.y - f.ny, tint);
    }
    if (closed) return;
    this.cap(points[0], edges[0].half, colorAt(0));
    this.cap(points[last], edges[last].half, colorAt(1));
  }

  cap(p, radius, color) {
    const n = CAP_SEGMENTS * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      this.triangle(
        p.x, p.y,
        p.x + Math.cos(a) * radius, p.y + Math.sin(a) * radius,
        p.x + Math.cos(b) * radius, p.y + Math.sin(b) * radius,
        color,
      );
    }
  }

  dispose() {
    this.geometry.dispose();
    this.mesh.material.dispose();
  }
}
