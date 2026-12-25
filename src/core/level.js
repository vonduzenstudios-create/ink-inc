import * as THREE from 'three';
import { outlinedShape } from '../art/lines.js';
import { lookOf } from '../art/themes/index.js';
import { makeApple } from './apple.js';
import { makeBall } from './ball.js';
import { Basket } from './basket.js';
import { makeBlock } from './block.js';
import { Bookmark } from './bookmark.js';
import { makeBoulder } from './boulder.js';
import { ExitDoor } from './exitDoor.js';
import { Fir } from './fir.js';
import { makeGift } from './gift.js';
import { Easter } from './easter/index.js';
import { makeChocolate } from './easter/chocolate.js';
import { makeEgg } from './easter/egg.js';
import { BlackHole } from './blackHole.js';
import { basketsOf, isDelivered } from './goal.js';
import { Sea } from '../sea/index.js';
import { makeMast, makeShip as makeSailingShip } from '../sea/ship.js';
import { FerrisWheel } from './ferris.js';
import { Ground } from './ground.js';
import { Locks, sign as lockSign } from './locks.js';
import { Pinwheel } from './pinwheel.js';
import { Seesaw } from './seesaw.js';
import { makeLeaf, makeParade } from './ride.js';
import { makeSleigh } from './sleigh.js';
import { Meteors } from './meteor.js';
import { makeShip } from './ship.js';
import { openSky } from './snowCover.js';
import { Spooks } from './spooks.js';
import { Stain } from './stain.js';
import { rivets } from './steelArt.js';
import { Swing } from './swing.js';
import { Thorns } from './thorns.js';
import { railsArt } from './train.js';
import { makeTurkey } from './turkey.js';
import { roomArt, windowArt } from './windows.js';

const CRATE_DENSITY = 30; // kg per square metre
const STEEL_DENSITY = 50;
/** What makes the blocks that are something special. */
const MADE_BY = [['choco', makeChocolate], ['turkey', makeTurkey], ['leaf', makeLeaf], ['parade', makeParade], ['sleigh', makeSleigh], ['ship', makeSailingShip], ['mast', makeMast]];

/** Build a level's colliders and artwork from its description (see src/levels). */
export function buildLevel(data, { RAPIER, world, physics, scene }) {
  const root = new THREE.Group();
  scene.add(root);

  /** Everything that can move, as { body, outline, art }. Pieces cut out of the ground come last. */
  const movers = [];
  const look = lookOf(data);
  if (look) root.add(look.group);
  const ground = new Ground(data, { RAPIER, world, physics, root, movers, tuft: look?.tuft });

  const movable = [];
  const specs = []; // what each of them was made from
  const addMovable = (thing, spec) => {
    look?.dress(thing, spec);
    root.add(thing.art);
    movable.push(thing);
    specs.push(spec);
  };
  const surroundings = { bottom: data.bounds?.bottom, thorns: data.thorns };
  for (const spec of data.blocks ?? []) addMovable((MADE_BY.find(([key]) => spec[key])?.[1] ?? makeBlock)(spec, { RAPIER, world, physics, ...surroundings }), spec);
  for (const spec of data.crates ?? []) {
    const { x, y, size, color, steel = false, density = steel ? STEEL_DENSITY : CRATE_DENSITY } = spec;
    const h = size / 2;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y));
    world.createCollider(RAPIER.ColliderDesc.cuboid(h, h).setDensity(density).setFriction(0.6), body);
    const e = h - 0.07;
    const corners = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([px, py]) => ({ x: px, y: py }));
    const art = outlinedShape(corners, color, { movable: true, line: 0.14, inner: 0.05, gap: 0.15 });
    if (steel) art.add(rivets(size));
    art.position.z = 1;
    const outline = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([px, py]) => ({ x: px, y: py }));
    physics.track(body, art);
    addMovable({ body, outline, art, material: steel ? 'steel' : 'crate', home: { x, y }, burns: !steel }, spec);
  }

  const boulders = (data.boulders ?? []).map((spec, i) => (spec.egg ? makeEgg({ ...spec, giant: true }, { RAPIER, world, physics }, i) : makeBoulder(spec, { RAPIER, world, physics })));
  boulders.forEach((boulder, i) => addMovable(boulder, data.boulders[i]));

  // goal.js knows that these come last.
  const apples = (data.apples ?? []).map((spec, i) => (spec.egg ? makeEgg : spec.gift ? makeGift : spec.turkey ? makeTurkey : makeApple)(spec, { RAPIER, world, physics, ...surroundings }, i));
  apples.forEach((apple, i) => addMovable(apple, data.apples[i]));
  const baskets = basketsOf(data);
  const isSorted = apples.some(({ to }) => to !== undefined);
  baskets.forEach((spec, i) => root.add(new Basket(spec, { RAPIER, world }, isSorted ? i : null).group));

  for (const rails of data.rails ?? []) root.add(railsArt(rails));
  for (const cloud of data.clouds ?? []) root.add(cloudArt(cloud));
  const firs = (data.trees ?? []).map((spec) => new Fir(spec));
  for (const { group } of firs) root.add(group);

  for (const spec of data.rooms ?? []) root.add(roomArt(spec));
  for (const spec of data.windows ?? []) root.add(windowArt(spec));

  const seesaws = (data.seesaws ?? []).map((spec) => new Seesaw(spec, { RAPIER, world, physics }));
  for (const seesaw of seesaws) root.add(seesaw.base, seesaw.plank);

  // Toys, which come after everything else that a level starts with.
  const isOpen = openSky(data.solids);
  const balls = (data.balls ?? []).map((spec, i) => makeBall(spec, { RAPIER, world, physics, isOpen }, i));
  const hanging = [
    ...(data.swings ?? []).map((spec) => new Swing(spec, { RAPIER, world, physics })),
    ...(data.pinwheels ?? []).map((spec) => new Pinwheel(spec, { RAPIER, world, physics })),
  ];
  balls.forEach((ball, i) => {
    if (!ball.snow) look?.dress(ball, data.balls[i]);
    root.add(ball.art);
  });
  for (const { art, nail } of hanging) root.add(art, nail);

  const wheels = (data.wheels ?? []).map((spec) => new FerrisWheel(spec, { RAPIER, world, physics }));
  for (const { parts, nail } of wheels) root.add(nail, ...parts.map(({ art }) => art));

  const stains = (data.stains ?? []).map((spec) => new Stain(spec, { RAPIER, world }));
  for (const stain of stains) root.add(stain.group);

  const thorns = (data.thorns ?? []).map((bed) => new Thorns(bed));
  for (const bed of thorns) root.add(bed.group);
  const wants = data.eggs || apples.some(({ crack }) => crack) ? 'egg' : 'apple';
  const exit = data.exit ? new ExitDoor(data.exit, { locked: baskets.length > 0 || Boolean(data.eggs), wants, look }) : null;
  if (exit) root.add(exit.group);
  const bookmarks = (data.bookmarks ?? []).map((spec) => new Bookmark(spec));
  for (const { group } of bookmarks) root.add(group);

  movers.push(...movable, ...seesaws.map(({ body, outline, plank }) => ({ body, outline, art: plank, material: 'plank' })));
  movers.push(...balls, ...hanging.map(({ body, outline, art, vane, material = 'plank' }) => ({ body, outline, art, vane, material })));

  movers.push(...wheels.flatMap(({ parts }) => parts.map(({ body, outline, art }) => ({ body, outline, art, material: 'plank' }))));

  for (const [thing, spec] of [...movable.map((thing, i) => [thing, specs[i]]), ...balls.map((ball, i) => [ball, data.balls[i]])]) {
    if (!spec.smash) continue;
    Object.assign(thing, { smash: spec.smash, color: spec.color, size: spec.r ?? Math.max(spec.w ?? spec.size, spec.h ?? spec.size) / 2, lock: spec.lock });
    if (spec.lock) thing.art.add(lockSign(spec.lock, Math.min(0.3, thing.size * 0.4)));
  }

  const locks = new Locks(data, { RAPIER, world, physics });
  for (const art of [...locks.movers.map((mover) => mover.art), ...locks.scenery]) root.add(art);
  movers.push(...locks.movers);
  const smashable = movers.filter(({ smash }) => smash);
  locks.smashable = smashable;

  const sea = new Sea(data, { RAPIER, world, physics });
  for (const art of [...sea.movers.map((mover) => mover.art), ...sea.scenery]) root.add(art);
  movers.push(...sea.movers);
  const spooks = new Spooks(data.spooks ?? [], { RAPIER, world, physics });
  for (const art of [...spooks.movers.map((mover) => mover.art), ...spooks.scenery]) root.add(art);
  movers.push(...spooks.movers);

  const actors = movers.filter(({ act }) => act);
  const corns = balls.filter(({ corn }) => corn);
  const animated = movers.filter(({ animate }) => animate);
  const easter = new Easter(data, { apples, boulders }, { RAPIER, world, physics });
  if (exit) easter.countAt(exit);
  root.add(easter.scenery, ...easter.movers.map(({ art }) => art));
  movers.push(...easter.movers);
  const ships = (data.ships ?? []).map((spec) => makeShip(spec, { RAPIER, world, physics }));
  for (const { art } of ships) root.add(art);
  movers.push(...ships);
  const meteors = data.meteors ? new Meteors(data.meteors, { RAPIER, world, physics, root, bounds: data.bounds }) : null;
  if (meteors) movers.push(...meteors.movers);
  const holes = (data.holes ?? []).map((spec) => new BlackHole(spec, { RAPIER, world, physics }));
  for (const { group } of holes) root.add(group);

  return {
    /** All of the level's artwork. */
    root,
    /**
     * Everything that can move, as { body, outline, art, material }, always in the same order. The outline is
     * around the body, and the material names the sound it makes. Without one it is stone.
     */
    movers,
    /** The walls and floors, parts of which can be erased. */
    ground,
    /** What is left of them now, as [{ points, color }]. */
    solids: ground.solids,
    exit,
    /** Balls that grow as they roll. */
    snowballs: balls.filter(({ snow }) => snow),
    /**
     * Before each physics step, whatever does something by itself: turkeys, corn, and things to ride.
     * @param now what they can see of the game: { motor, isHurt, start, fire }
     */
    act(dt, now) {
      for (const actor of actors) if (!actor.gone) actor.act(dt, { ...now, corns, isOpen: (lock) => locks.isOpen(lock) });
    },
    /** Rocket ships to ride in. */
    ships,
    /** Rocks that keep falling out of the sky, or null. */
    meteors,
    holes,
    /** Keys, gates and scales, belts and trains. */
    locks,
    /** Cannons, whales, squids and diving helmets. */
    sea,
    /** Ghosts and other things that come for the player. */
    spooks,
    /** What bursts when it is hit hard. */
    smashable,
    /** Hidden eggs, rabbit holes, flowers and dye. */
    easter,
    /** Where the player starts over once they have been there. */
    bookmarks,
    thorns,
    stains,
    spawn: data.spawn,
    bounds: data.bounds,
    ink: data.ink,
    /** Take a crate that burned out of the world. It keeps its place in the list of movers, which replays go by. */
    burnUp,
    rain: data.rain ?? 0,
    /** How its theme dresses it, or null (see art/themes). */
    look,
    /**
     * The exit of a level with baskets is locked until every apple is in one, and again if one
     * comes out (goal.js), and until every hidden egg is found. whereIs gives the place of something that can move.
     */
    checkApples(whereIs) {
      if ((baskets.length || easter.hidden.length) && exit) {
        const places = apples.map((apple) => {
          const { x, y } = whereIs(apple);
          return { x, y, to: apple.to, mix: apple.mix };
        });
        exit.locked = !easter.isDone || !isDelivered(baskets, places);
      }
      for (const fir of firs) fir.light(!exit?.locked);
    },
    /** Put everything that can move back where it started. */
    reset() {
      for (const hole of holes) hole.reset();
      ground.reset();
      for (const mover of [...movable, ...balls, ...ships]) {
        if (mover.gone) burnUp(mover, false);
        mover.reset?.();
        physics.place(mover.body, mover.home);
      }
      for (const thing of [...seesaws, ...hanging, ...wheels]) thing.reset();
      meteors?.reset();
      exit?.reset();
      for (const bookmark of bookmarks) bookmark.reset();
      locks.reset();
      sea.reset();
      spooks.reset();
      easter.reset();
    },
    /** Move what lives on the page by itself. dt is game time. */
    render(dt) {
      for (const thing of animated) thing.animate(dt);
      for (const ship of ships) ship.render(dt);
      meteors?.render(dt);
      for (const hole of holes) hole.render(dt, movers);
    },
    /** Remove the artwork. The bodies go away with the physics world. */
    dispose() {
      ground.dispose();
      root.removeFromParent();
      root.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.dispose();
      });
    },
  };
}

function burnUp(mover, gone = true) {
  mover.gone = gone;
  mover.art.visible = !gone;
  mover.body.setEnabled(!gone);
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
