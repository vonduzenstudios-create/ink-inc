import { Mesh } from 'three';
import { glass } from '../art/festive.js';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { INK } from '../art/palette.js';

const DENSITY = 90; // kg per square metre, so one of 1.5 m weighs about 630
const SIDES = 48; // many small ones, because a coarse one hardly rolls
const LINE = 0.16;

/** A heavy round rock, a little uneven. It flattens a player it rolls over. With `bauble: true` it is a giant glass ornament. */
export function makeBoulder({ x, y, r, color, bauble = false }, { RAPIER, world, physics }) {
  const outline = Array.from({ length: SIDES }, (_, i) => {
    const t = (i / SIDES) * Math.PI * 2;
    const far = r * (1 + 0.008 * Math.sin(t * 2 + 1) + 0.005 * Math.sin(t * 3));
    return { x: Math.cos(t) * far, y: Math.sin(t) * far };
  });
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true));
  const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y])));
  world.createCollider(hull.setDensity(DENSITY).setFriction(0.9), body);

  const inside = outline.map((p) => ({ x: p.x * (1 - LINE / 2 / r), y: p.y * (1 - LINE / 2 / r) }));
  const art = outlinedShape(inside, color, { movable: true, line: LINE });
  // Cracks and chips, which also show how it turns.
  const mark = (points, width) => {
    const line = new Mesh(lineGeometry(points.map(([px, py]) => ({ x: px * r, y: py * r })), width), lineMaterial(INK));
    line.position.z = 0.015;
    art.add(line);
  };
  if (bauble) glass(art, r);
  else {
    mark([[-0.12, 0.86], [-0.2, 0.6], [-0.05, 0.45], [-0.16, 0.22]], 0.07);
    mark([[-0.2, 0.6], [-0.38, 0.5]], 0.05);
    mark([[0.42, -0.18], [0.6, -0.34], [0.52, -0.52]], 0.06);
    mark([[-0.55, -0.32], [-0.4, -0.42]], 0.05);
    mark([[0.35, 0.42], [0.47, 0.36]], 0.05);
  }
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline, art, home: { x, y } };
}
