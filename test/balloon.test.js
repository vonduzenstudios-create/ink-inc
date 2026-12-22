import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { dip } from '../src/ink/inks.js';
import { createBody, makePart, shapeStroke, updateMass } from '../src/ink/stroke.js';
import { Player } from '../src/player/player.js';
import { BODY, BREATH } from '../src/player/tuning.js';
import { drawnThing } from '../src/weather/things.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;

before(loadPhysics);

/** A loop on the floor with the player in it, full of helium. ride() returns how far it rose. */
function balloon(radius) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  world.createCollider(RAPIER.ColliderDesc.cuboid(50, 1).setTranslation(0, -1), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
  const weather = new Weather({ bounds: { top: 200 }, ink: { helium: 9 } });
  let input = {};
  const read = () => ({ x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false, ...input });
  const player = new Player({ RAPIER, world, scene: new THREE.Scene(), spawn: { x: 0, y: 1.1 }, input: { read }, isAfloat: (body) => weather.isAfloat(body) });
  physics.step(DT);
  const ring = Array.from({ length: 81 }, (_, i) => ({ x: radius * Math.sin((i / 40) * Math.PI), y: 0.1 + radius - radius * Math.cos((i / 40) * Math.PI) }));
  const part = makePart(physics, shapeStroke(ring), dip('black'));
  assert.ok(part.cage);
  const stroke = { ...createBody(physics, [part]), parts: [part] };
  part.fill.pour(part.fill.area, dip('helium'));
  updateMass(stroke);
  const { motor } = player;
  const spare = part.fill.lift.kg - stroke.body.mass() - BODY.mass;
  const ride = (seconds, keys = () => ({})) => {
    const from = stroke.body.translation().y;
    for (let i = 0; i < seconds / DT; i++) {
      input = keys(i);
      player.fixedUpdate(DT);
      weather.update(DT, [{ ...drawnThing(stroke), carries: motor.state === 'ground' }]);
      physics.step(DT);
      motor.balloon = stroke.body;
    }
    return stroke.body.translation().y - from;
  };
  return { spare, ride, player };
}

const hop = (i) => ({ jumpPressed: i % 40 === 0, jumpHeld: i % 40 < 20 });

test('a balloon lifts the player inside it if it can carry their weight, and no sooner', () => {
  const small = balloon(1.15);
  assert.ok(small.spare < 0 && Math.abs(small.ride(4)) < 0.2, `${small.spare} kg`);
  const enough = balloon(1.3);
  assert.ok(enough.spare > 0 && enough.spare < 20, `${enough.spare} kg`);
  const rose = enough.ride(5);
  assert.ok(rose > 1 && rose < 4, `${rose} m`);
  assert.ok(balloon(1.6).ride(5) > rose + 2, 'more helium is faster');
});

test('hopping inside a balloon does not make it climb faster', () => {
  const still = balloon(1.4).ride(6);
  const hopping = balloon(1.4).ride(6, hop);
  assert.ok(Math.abs(hopping - still) < 2, `${hopping} m instead of ${still}`);
  assert.ok(balloon(1.15).ride(6, hop) < 1.5, 'nor lift one that is too heavy');
});

test('breath runs out in helium, more slowly in thin helium, and comes back in air', () => {
  const { player } = balloon(1.3);
  const lasts = (gas) => {
    player.motor.breath = 1;
    let seconds = 0;
    while (player.breathe(DT, gas) && seconds < 60) seconds += DT;
    return seconds;
  };
  assert.ok(Math.abs(lasts(1) - BREATH.lasts) < 0.1);
  assert.ok(Math.abs(lasts(0.5) - BREATH.lasts * 2) < 0.1);
  assert.equal(Math.round(lasts(0.05)), 60);
  player.motor.breath = 0.1;
  for (let i = 0; i < BREATH.returns / DT; i++) player.breathe(DT, 0);
  assert.equal(player.motor.breath, 1);
});
