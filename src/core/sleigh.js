import { Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR } from '../art/palette.js';

const FLOOR = 0.4; // how thick it is under the feet, together with the runners
const BACK = 0.3;
const FRONT = 0.45;
const NOSE = 0.62; // of its height, how high the front is
const SLIP = 0.02;
const GRIP = 0.7;
const DENSITY = 16;
const LINE = 0.13;

/**
 * A sleigh to ride in: a block with `sleigh: true`, { x, y, w, h, density, color, angle, flip, steady }. (x, y) is the middle
 * of the box around it. Its runners slide on everything, and its high back and its front keep in who stands in it
 * and what lies in it. It looks to the right, and with `flip: true` to the left.
 * `steady` is how hard it is to turn over in the air, 0 or up to about 5.
 */
export function makeSleigh({ x, y, w, h, density = DENSITY, color = APPLE, angle = 0, flip = false, steady = 0 }, { RAPIER, world, physics }) {
  const [a, b] = [w / 2, h / 2];
  const side = flip ? -1 : 1;
  const shape = (points) => (flip ? points.map(([px, py]) => ({ x: -px, y: py })).reverse() : points.map(([px, py]) => ({ x: px, y: py })));
  const nose = -b + h * NOSE;
  const top = -b + FLOOR;
  const curl = Math.min(0.5, w * 0.16); // the runners turn up at the front
  const rise = Math.min(0.55, h * 0.4);
  // Runners and floor, the front, and the back.
  const parts = [
    { slides: true, points: shape([[-a + 0.1, -b], [a - curl, -b], [a - curl * 0.35, -b + rise * 0.35], [a, -b + rise], [a, top + 0.02], [-a, top], [-a, -b + 0.12]]) },
    { slides: false, points: shape([[a - FRONT, top - 0.05], [a, top - 0.05], [a, nose], [a - FRONT * 0.5, nose]]) },
    { slides: false, points: shape([[-a, top - 0.05], [-a + BACK, top - 0.05], [-a + BACK * 0.7, b], [-a, b]]) },
  ];
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(angle).setCcdEnabled(true).setAngularDamping(steady));
  for (const { slides, points } of parts) {
    world.createCollider(
      RAPIER.ColliderDesc.convexHull(new Float32Array(points.flatMap((p) => [p.x, p.y])))
        .setDensity(density)
        .setFriction(slides ? SLIP : GRIP)
        .setFrictionCombineRule(slides ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average),
      body,
    );
  }
  const outline = shape([
    [-a + 0.1, -b], [a - curl, -b], [a - curl * 0.35, -b + rise * 0.35], [a, -b + rise], [a, nose], [a - FRONT * 0.5, nose], [a - FRONT, top],
    [-a + BACK, top], [-a + BACK * 0.7, b], [-a, b], [-a, -b + 0.12],
  ]);
  const art = outlinedShape(outline, color, { movable: true, line: LINE, inner: 0.045, gap: 0.11 });
  const line = (points, width, tint) => {
    const mesh = new Mesh(lineGeometry(points.map(([px, py]) => ({ x: px * side, y: py })), width), lineMaterial(tint));
    mesh.position.z = 0.03;
    art.add(mesh);
  };
  // Golden runners and a trim along the seat.
  line([[-a + 0.12, -b + 0.05], [a - curl, -b + 0.05], [a - curl * 0.35, -b + rise * 0.35 + 0.04], [a - 0.03, -b + rise]], 0.1, DOOR);
  line([[-a + BACK + 0.1, top - 0.13], [a - FRONT - 0.05, top - 0.13]], 0.06, DOOR);
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline, art, material: 'crate', home: { x, y, angle } };
}
