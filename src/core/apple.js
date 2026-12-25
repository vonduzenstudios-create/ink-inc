import { Mesh } from 'three';
import { glass } from '../art/festive.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, GRASS, INK } from '../art/palette.js';
import { coinArt, gemArt } from '../sea/treasure.js';

const DENSITY = 28; // kg per square metre, so one of 1.2 m across weighs about 32. Water is 38, so it floats.
const SIDES = 40;
const LINE = 0.13;

/**
 * A giant apple for the teacher: round enough to roll, with two dimples. With `bauble: true` it is a glass ornament in any `color`,
 * and with `treasure: 'gem'` or `'coin'` a jewel or a big gold coin.
 */
export function makeApple({ x, y, r, density = DENSITY, bauble = false, treasure = null, color = treasure === 'coin' ? DOOR : APPLE }, { RAPIER, world, physics }) {
  const outline = Array.from({ length: SIDES }, (_, i) => {
    const t = (i / SIDES) * Math.PI * 2;
    const dimple = (at, deep) => (bauble || treasure ? 0 : deep) * Math.max(0, Math.cos(t - at)) ** 24;
    const far = r * (1 - dimple(Math.PI / 2, 0.09) - dimple(-Math.PI / 2, 0.04));
    return { x: Math.cos(t) * far, y: Math.sin(t) * far };
  });
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true));
  // The dimples are only drawn, so that it rolls smoothly.
  const round = Array.from({ length: SIDES }, (_, i) => (i / SIDES) * Math.PI * 2).flatMap((t) => [Math.cos(t) * r, Math.sin(t) * r]);
  world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(round)).setDensity(density).setFriction(0.8), body);

  const art = outlinedShape(outline.map((p) => ({ x: p.x * (1 - LINE / 2 / r), y: p.y * (1 - LINE / 2 / r) })), color, { movable: true, line: LINE, gap: 0.13 });
  art.position.z = 1;
  physics.track(body, art);
  const thing = { body, outline, art, material: treasure ? 'steel' : 'apple', home: { x, y } };
  if (treasure) {
    (treasure === 'coin' ? coinArt : gemArt)(art, r - LINE);
    return thing;
  }
  if (bauble) {
    glass(art, r);
    return thing;
  }
  const line = (points, width, tint = INK) => {
    const mesh = new Mesh(lineGeometry(points.map(([px, py]) => ({ x: px * r, y: py * r })), width), lineMaterial(tint));
    mesh.position.z = 0.03;
    art.add(mesh);
  };
  line([[0, 0.8], [0.03, 1.05], [0.12, 1.28]], 0.09);
  const leaf = [[0.1, 1.05], [0.32, 1.02], [0.58, 1.18], [0.66, 1.36], [0.4, 1.34], [0.2, 1.22]].map(([px, py]) => ({ x: px * r, y: py * r }));
  const green = new Mesh(fillGeometry(leaf), lineMaterial(GRASS));
  green.position.z = 0.025;
  art.add(green);
  line([...leaf, leaf[0]].map((p) => [p.x / r, p.y / r]), 0.05);
  line([[-0.62, 0.12], [-0.55, 0.36], [-0.4, 0.52]], 0.06, 0xffffff); // where the light falls on it
  return thing;
}
