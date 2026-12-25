import { Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../art/lines.js';

/** [x, y] pairs as points, mirrored if `side` is -1 so that they still run counter-clockwise. */
export const shape = (points, side = 1) => (side < 0 ? points.map(([x, y]) => ({ x: -x, y })).reverse() : points.map(([x, y]) => ({ x, y })));

/** Lines and patches of color on top of a drawing, from [x, y] pairs. */
export function brush(group, side = 1) {
  const add = (geometry, color, z) => {
    const mesh = new Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    group.add(mesh);
    return mesh;
  };
  return {
    line: (points, width, color, z = 0.03, closed = false) => add(lineGeometry(points.map(([x, y]) => ({ x: x * side, y })), width, { closed }), color, z),
    fill: (points, color, z = 0.025) => add(fillGeometry(shape(points, side)), color, z),
  };
}

/** [x, y] pairs around an ellipse. */
export const ring = (x, y, rx, ry = rx, n = 24) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => [x + Math.cos(t) * rx, y + Math.sin(t) * ry]);

/** The outline as a flat list, for a Rapier hull. */
export const flat = (points) => new Float32Array(points.flatMap((p) => [p.x, p.y]));

/** Where a place in the world is as seen from a body. */
export function toBody(body, { x, y }) {
  const at = body.translation();
  const [cos, sin] = [Math.cos(body.rotation()), Math.sin(body.rotation())];
  const [dx, dy] = [x - at.x, y - at.y];
  return { x: dx * cos + dy * sin, y: dy * cos - dx * sin };
}
