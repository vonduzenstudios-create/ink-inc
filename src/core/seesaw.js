import { inset, outlinedShape } from '../art/lines.js';
import { STONE, WOOD } from '../art/palette.js';

const THICKNESS = 0.3;
const DENSITY = 14;

/** A plank that turns freely on a fixed pivot. Its longer arm is on the right and rests low. */
export class Seesaw {
  /** (x, y) is the ground under the pivot, height is where the plank turns. Beside a gap, angle says how low the plank starts, in radians. */
  constructor({ x, y, height, left, right, angle = -Math.asin((height - THICKNESS / 2) / right) }, { RAPIER, world, physics }) {
    this.physics = physics;
    const pivot = { x, y: y + height };
    const half = THICKNESS / 2;

    const foot = height * 0.55;
    const wedge = [{ x: x - foot, y }, { x: x + foot, y }, { x: x + 0.1, y: pivot.y - half }, { x: x - 0.1, y: pivot.y - half }];
    this.base = outlinedShape(inset(wedge, 0.07), STONE, { line: 0.14, inner: 0.05, gap: 0.16 });
    const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    // Only the pivot holds the plank. The wedge is slimmer than it looks, so the two never grind.
    const slim = wedge.map((p) => ({ x: x + (p.x - x) * 0.9, y: y + (p.y - y) * 0.85 }));
    world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(slim.flatMap((p) => [p.x, p.y]))), fixed);

    this.home = { ...pivot, angle };
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(pivot.x, pivot.y).setRotation(this.home.angle).setCcdEnabled(true),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid((left + right) / 2, half)
        .setTranslation((right - left) / 2, 0)
        .setDensity(DENSITY)
        .setFriction(0.9),
      this.body,
    );
    world.createImpulseJoint(RAPIER.JointData.revolute(pivot, { x: 0, y: 0 }), fixed, this.body, true);

    this.outline = [{ x: -left, y: -half }, { x: right, y: -half }, { x: right, y: half }, { x: -left, y: half }];
    const e = half - 0.07;
    this.plank = outlinedShape(
      [{ x: -left + 0.07, y: -e }, { x: right - 0.07, y: -e }, { x: right - 0.07, y: e }, { x: -left + 0.07, y: e }],
      WOOD,
      { movable: true, line: 0.14, inner: 0.05, gap: 0.1 },
    );
    this.plank.position.z = 1;
    physics.track(this.body, this.plank);
  }

  reset() {
    this.physics.place(this.body, this.home);
  }
}
