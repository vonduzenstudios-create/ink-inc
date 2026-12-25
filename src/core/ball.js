import { Mesh } from 'three';
import { carve, ribs } from '../art/lampArt.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, GRASS, INK, STONE } from '../art/palette.js';
import { coinArt } from '../sea/treasure.js';
import { makeCorn } from './corn.js';
import { makeSnowball } from './snowball.js';

const SIDES = 48;
const LINE = 0.13;

/** What a ball can be, which src/replay/format.js knows too. The density is in kg per square metre, and water is 38. bounce is the share of its speed it keeps, and drag how soon it stops rolling. */
const KINDS = {
  beach: { density: 5, bounce: 0.75, friction: 0.7, color: DOOR, material: 'hollow', draw: beachArt },
  rubber: { density: 18, bounce: 0.86, friction: 0.9, color: APPLE, material: 'apple', draw: rubberArt },
  gumball: { density: 25, bounce: 0.2, friction: 0.08, slick: true, color: APPLE, material: 'apple', draw: gumballArt },
  coin: { density: 45, bounce: 0.25, friction: 0.08, slick: true, color: DOOR, material: 'steel', draw: coinArt },
  cannonball: { density: 130, bounce: 0.1, friction: 0.5, drag: 3, color: 0x5d6678, material: 'stone', draw: gumballArt },
  pumpkin: { density: 26, bounce: 0.08, friction: 0.7, color: 0xf08a24, material: 'apple', draw: pumpkinArt },
  bowling: { density: 85, bounce: 0.05, friction: 0.6, color: STONE, material: 'stone', draw: bowlingArt },
};

const turn = (r, t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r });
const arc = (r, from, to, n = 12) => Array.from({ length: n + 1 }, (_, i) => turn(r, from + ((to - from) * i) / n));

/**
 * A ball to play with: { x, y, r, kind, color, density }, where the kind is one of KINDS, which says the color and the density
 * if there are none, or `snow` (see snowball.js) or `corn` (see corn.js). i is its number.
 */
export function makeBall(spec, tools, i = 0) {
  if (spec.kind === 'snow') return makeSnowball(spec, tools);
  if (spec.kind === 'corn') return makeCorn(spec, tools, i);
  const { x, y, r, kind = 'rubber', color = KINDS[kind].color, density = KINDS[kind].density } = spec;
  const { RAPIER, world, physics } = tools;
  const { bounce, friction, slick = false, drag = 0.15, material, draw } = KINDS[kind];
  const outline = Array.from({ length: SIDES }, (_, i) => turn(r, (i / SIDES) * Math.PI * 2));
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true).setAngularDamping(drag));
  world.createCollider(
    RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y])))
      .setDensity(density)
      .setFriction(friction)
      // Otherwise a heap of slick ones would jam on rough ground.
      .setFrictionCombineRule(slick ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average)
      .setRestitution(bounce)
      // Its own bounce counts, whatever it lands on.
      .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max),
    body,
  );
  const inner = r - LINE / 2;
  const art = outlinedShape(outline.map((p) => ({ x: (p.x * inner) / r, y: (p.y * inner) / r })), color, { movable: true, line: LINE, inner: 0.045, gap: 0.12 });
  draw(art, inner);
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline, art, material, home: { x, y } };
}

function add(art, geometry, color, z) {
  const mesh = new Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  art.add(mesh);
}

/** Coloured panels that meet in the middle. */
function beachArt(art, r) {
  const colors = [APPLE, null, 0x4f8fd8, null, GRASS, null];
  colors.forEach((color, i) => {
    const [from, to] = [(i * Math.PI) / 3, ((i + 1) * Math.PI) / 3];
    if (color !== null) add(art, fillGeometry([{ x: 0, y: 0 }, ...arc(r - 0.05, from, to)]), color, 0.012);
    add(art, lineGeometry([{ x: 0, y: 0 }, turn(r, from)], 0.05), INK, 0.016);
  });
  add(art, lineGeometry([{ x: 0, y: 0 }], r * 0.34), 0xffffff, 0.018);
  add(art, lineGeometry(arc(r * 0.17, 0, Math.PI * 2), 0.045), INK, 0.019);
}

/** A stripe across, and the light on it. */
function rubberArt(art, r) {
  for (const side of [-1, 1]) add(art, lineGeometry(arc(r * 1.25, -0.62, 0.62).map((p) => ({ x: side * (p.x - r * 1.5), y: p.y })), 0.05), INK, 0.016);
  add(art, lineGeometry(arc(r * 0.66, 1.9, 2.6, 6), 0.06), 0xffffff, 0.017);
}

/** Small and light, for heaps of them: only the light on it. */
function gumballArt(art, r) {
  add(art, lineGeometry(arc(r * 0.6, 1.9, 2.7, 5), r * 0.16), 0xffffff, 0.017);
}

/** Ribs, a stem and a carved face, which turns with it. */
function pumpkinArt(art, r) {
  ribs(art, r, r);
  carve(art, r * 0.95, r * 0.95, 0.03, 0x4a2417);
  add(art, lineGeometry([{ x: -0.02, y: r * 0.98 }, { x: r * 0.1, y: r * 1.22 }], r * 0.24 + 0.08), INK, 0.021);
  add(art, lineGeometry([{ x: -0.02, y: r * 0.98 }, { x: r * 0.09, y: r * 1.2 }], r * 0.24), 0x5f8a3a, 0.024);
}

/** Three holes for the fingers. */
function bowlingArt(art, r) {
  for (const [x, y] of [[-0.14, 0.42], [0.18, 0.46], [0.06, 0.16]]) add(art, lineGeometry([{ x: x * r, y: y * r }], r * 0.2), INK, 0.016);
  add(art, lineGeometry(arc(r * 0.7, 2.2, 3, 6), 0.06), 0xffffff, 0.017);
}
