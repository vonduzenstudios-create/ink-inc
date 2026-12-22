import * as THREE from 'three';
import { inset, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { signedArea } from '../ink/geometry.js';
import { INK } from '../art/palette.js';
import { ExitDoor } from './exitDoor.js';
import { Seesaw } from './seesaw.js';
import { Stain } from './stain.js';
import { Thorns } from './thorns.js';

const LINE = 0.16;

/** Build a level's colliders and artwork from its description (see src/levels). */
export function buildLevel(data, { RAPIER, world, physics, scene }) {
  const root = new THREE.Group();
  scene.add(root);

  for (const { points, color } of data.solids) {
    const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    // Solid triangles rather than a hollow outline, so nothing can get stuck inside a wall.
    const outline = points.map((p) => new THREE.Vector2(p.x, p.y));
    for (const triangle of THREE.ShapeUtils.triangulateShape(outline, [])) {
      const [a, b, c] = triangle.map((i) => points[i]);
      // Corners in a straight line can give a triangle with no area.
      if (Math.abs(signedArea([a, b, c])) < 1e-4) continue;
      world.createCollider(RAPIER.ColliderDesc.triangle(a, b, c).setFriction(0.9), ground);
    }
    // The drawn line straddles its path, so pull it in to end at the collider's edge.
    root.add(outlinedShape(inset(points, LINE / 2), color, { line: LINE }));
    root.add(grassTufts(points, color, data.thorns));
  }

  const movable = [];
  for (const { x, y, size, color } of data.crates ?? []) {
    const h = size / 2;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y));
    world.createCollider(RAPIER.ColliderDesc.cuboid(h, h).setDensity(30).setFriction(0.6), body);
    const e = h - 0.07;
    const corners = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([px, py]) => ({ x: px, y: py }));
    const art = outlinedShape(corners, color, { movable: true, line: 0.14, inner: 0.05, gap: 0.15 });
    art.position.z = 1;
    root.add(art);
    physics.track(body, art);
    const outline = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([px, py]) => ({ x: px, y: py }));
    movable.push({ body, outline, art, home: { x, y } });
  }

  for (const cloud of data.clouds ?? []) root.add(cloudArt(cloud));

  const seesaws = (data.seesaws ?? []).map((spec) => new Seesaw(spec, { RAPIER, world, physics }));
  for (const seesaw of seesaws) root.add(seesaw.base, seesaw.plank);

  const stains = (data.stains ?? []).map((spec) => new Stain(spec, { RAPIER, world }));
  for (const stain of stains) root.add(stain.group);

  const thorns = (data.thorns ?? []).map((bed) => new Thorns(bed));
  for (const bed of thorns) root.add(bed.group);
  const exit = data.exit ? new ExitDoor(data.exit) : null;
  if (exit) root.add(exit.group);

  return {
    /** All of the level's artwork. */
    root,
    /** Everything that can move, as { body, outline, art }, always in the same order. The outline is around the body. */
    movers: [...movable, ...seesaws.map(({ body, outline, plank }) => ({ body, outline, art: plank }))],
    exit,
    thorns,
    stains,
    spawn: data.spawn,
    bounds: data.bounds,
    ink: data.ink,
    /** Put everything that can move back where it started. */
    reset() {
      for (const { body, home } of movable) physics.place(body, home);
      for (const seesaw of seesaws) seesaw.reset();
      exit?.reset();
    },
    /** Remove the artwork. The bodies go away with the physics world. */
    dispose() {
      root.removeFromParent();
      root.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.dispose();
      });
    },
  };
}

/** Short blades along every edge that is flat enough to walk on. */
function grassTufts(points, color, thorns = []) {
  const overgrown = (x) => thorns.some((bed) => x > bed.points[0].x && x < bed.points.at(-1).x);
  const group = new THREE.Group();
  const material = lineMaterial(INK);
  const accent = lineMaterial(color);
  points.forEach((b, i) => {
    // Outlines run counter-clockwise, so walkable edges run right to left.
    const a = points[(i + 1) % points.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if ((b.x - a.x) / length < 0.8) return;
    for (let d = 0.7; d < length - 0.5; d += 1.3 + 1.1 * Math.abs(Math.sin(d * 12.9 + i))) {
      const x = a.x + ((b.x - a.x) * d) / length;
      const y = a.y + ((b.y - a.y) * d) / length;
      if (overgrown(x)) continue;
      [-0.16, 0, 0.15].forEach((lean, k) => {
        const tip = 0.3 - Math.abs(lean) * 0.7;
        const blade = [
          { x: lean * 0.4, y: 0 },
          { x: lean * 0.7, y: tip * 0.6 },
          { x: lean * 1.4, y: tip },
        ];
        const mesh = new THREE.Mesh(lineGeometry(blade, 0.05), k === 1 ? accent : material);
        mesh.position.set(x, y, -0.5);
        group.add(mesh);
      });
    }
  });
  return group;
}

function cloudArt({ x, y, scale, color }) {
  const bumps = [
    { x: 1.5, y: 0, r: 0.55 },
    { x: 0.75, y: 0.45, r: 0.75 },
    { x: -0.35, y: 0.6, r: 0.9 },
    { x: -1.4, y: 0.1, r: 0.65 },
    { x: 0, y: 0, r: 0.6 },
  ];
  // Walk around the middle and keep the outermost bump, which gives one clean outline.
  const outline = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const d = { x: Math.cos(t), y: Math.sin(t) };
    let far = 0;
    for (const b of bumps) {
      const along = b.x * d.x + b.y * d.y;
      const h = b.r * b.r - (b.x * b.x + b.y * b.y - along * along);
      if (h > 0) far = Math.max(far, along + Math.sqrt(h));
    }
    outline.push({ x: d.x * far * scale, y: Math.max(d.y * far, -0.2) * scale });
  }
  const art = outlinedShape(outline, color, { line: 0.12, inner: 0.05, gap: 0.16 });
  art.position.set(x, y, -5);
  return art;
}
