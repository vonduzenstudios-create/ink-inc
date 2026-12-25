import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier2d-compat';
import { ICY } from '../src/core/slippery.js';
import { Motor } from '../src/player/motor.js';
import { BODY, MOVE } from '../src/player/tuning.js';

const DT = 1 / 60;
const REST = BODY.halfHeight;

before(() => RAPIER.init());

/** A world with a floor at y = 0, plus whatever `build` adds. */
function setup(build = () => {}, spawn = { x: 0, y: REST + 0.02 }) {
  const world = new RAPIER.World({ x: 0, y: -20 });
  world.timestep = DT;
  const box = (x, y, w, h, angle = 0) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setTranslation(x, y).setRotation(angle),
      world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
  const crate = (x, y, w, h, mass) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y));
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setMass(mass).setFriction(0.6), body);
    return body;
  };
  box(0, -0.5, 200, 1);
  const extra = build({ world, box, crate });
  const motor = new Motor({ RAPIER, world, spawn });
  world.step();
  const sim = {
    world, motor, extra, events: [], maxY: -Infinity,
    get pos() { return motor.body.translation(); },
    run(seconds, keys = {}, until = () => false) {
      const steps = Math.round(seconds / DT);
      for (let i = 0; i < steps; i++) {
        motor.update(DT, {
          x: 0, up: false, down: false, jumpHeld: false, ...keys,
          jumpPressed: i === 0 && !!keys.jumpPressed, upPressed: i === 0 && !!keys.upPressed,
        });
        world.step();
        sim.events.push(...motor.events.splice(0));
        sim.maxY = Math.max(sim.maxY, sim.pos.y);
        if (until()) return (i + 1) * DT;
      }
      return null;
    },
    has: (type) => sim.events.some((e) => e.type === type),
  };
  sim.run(0.3);
  return sim;
}
const JUMP = { jumpPressed: true, jumpHeld: true };

test('stands still on flat ground', () => {
  const s = setup();
  s.run(1);
  assert.equal(s.motor.state, 'ground');
  assert.ok(Math.abs(s.pos.y - REST) < 0.02, `y ${s.pos.y}`);
  assert.ok(Math.abs(s.pos.x) < 0.001);
});

test('reaches run speed fast and stops fast', () => {
  const s = setup();
  s.run(0.15, { x: 1 });
  assert.ok(s.motor.velocity.x > MOVE.runSpeed * 0.95);
  const x = s.pos.x;
  s.run(0.3);
  assert.ok(Math.abs(s.motor.velocity.x) < 0.01);
  assert.ok(s.pos.x - x < 0.5);
});

test('a held jump is much higher than a tap', () => {
  const full = setup();
  full.run(1, JUMP);
  const tap = setup();
  tap.run(1, { jumpPressed: true });
  assert.ok(full.maxY - REST > 2.3 && full.maxY - REST < 2.9, `full ${full.maxY - REST}`);
  assert.ok(tap.maxY - REST < 1, `tap ${tap.maxY - REST}`);
  assert.equal(full.motor.state, 'ground');
});

test('a jump pressed just before landing still happens', () => {
  const s = setup();
  s.run(2, JUMP, () => s.motor.velocity.y < 0 && s.pos.y < REST + 0.7);
  s.run(0.3, JUMP);
  assert.equal(s.events.filter((e) => e.type === 'jump').length, 2);
});

test('a jump pressed just after running off an edge still happens', () => {
  const s = setup(({ box }) => box(0, 2, 4, 0.5), { x: 0, y: 3.2 });
  s.run(2, { x: 1 }, () => s.motor.state === 'air');
  s.run(0.05, { x: 1 });
  s.run(0.1, { x: 1, ...JUMP });
  assert.ok(s.has('jump'));
});

test('walks up and down a 30 degree slope without leaving it', () => {
  const s = setup(({ world }) => {
    const hill = new Float32Array([3, 0, 10, 7 * Math.tan(Math.PI / 6), 17, 0]);
    world.createCollider(RAPIER.ColliderDesc.convexHull(hill));
  });
  s.run(0.5, { x: 1 });
  s.events.length = 0;
  s.run(2.5, { x: 1 });
  assert.ok(s.maxY > 2.5, `climbed to ${s.maxY}`);
  assert.ok(s.pos.x > 12);
  assert.ok(!s.has('land'), 'left the slope');
});

test('does not slide while standing on a slope', () => {
  const s = setup(({ box }) => box(0, 0, 10, 1, Math.PI / 6), { x: 0, y: 2 });
  s.run(0.5);
  const x = s.pos.x;
  s.run(2);
  assert.ok(Math.abs(s.pos.x - x) < 0.02, `slid ${s.pos.x - x}`);
});

test('steps over a low bump at speed', () => {
  const s = setup(({ box }) => box(4, 0.1, 0.4, 0.2));
  s.run(1.2, { x: 1 });
  assert.ok(s.pos.x > 6, `x ${s.pos.x}`);
});

test('slides down a wall slowly, and only when pressing into it', () => {
  const build = ({ box }) => box(1, 10, 1, 20);
  const s = setup(build, { x: 0.24, y: 15 });
  s.run(0.7, { x: 1 });
  assert.equal(s.motor.state, 'wall');
  assert.ok(Math.abs(s.motor.velocity.y + MOVE.wallSlideSpeed) < 0.2, `${s.motor.velocity.y}`);
  s.run(0.3);
  assert.equal(s.motor.state, 'air');
});

test('climbs between two walls by wall jumping', () => {
  const s = setup(({ box }) => { box(-2, 10, 1, 20); box(2, 10, 1, 20); });
  s.run(0.3, { x: 1, ...JUMP });
  let side = 1;
  for (let i = 0; i < 6; i++) {
    s.run(1, { x: side, jumpHeld: true }, () => s.motor.senses.wall(s.pos, side));
    side = -side;
    s.run(0.12, { x: side, ...JUMP });
  }
  assert.ok(s.maxY > 7, `reached ${s.maxY}`);
});

test('cannot climb a single wall by wall jumping', () => {
  const s = setup(({ box }) => box(1.5, 15, 1, 30));
  s.run(0.3, { x: 1, ...JUMP });
  for (let i = 0; i < 12; i++) {
    s.run(1, { x: 1, jumpHeld: true }, () => s.motor.sinceWall === 0 && s.motor.steerLock === 0);
    s.run(0.05, { x: 1, ...JUMP });
  }
  assert.ok(s.maxY < 6, `reached ${s.maxY}`);
});

test('grabs a ledge that is too high to land on, then climbs it', () => {
  const s = setup(({ box }) => box(3, 1.6, 3, 3.2));
  s.run(0.3, { x: 1 });
  s.run(1.2, { ...JUMP, x: 1 }, () => s.motor.state === 'hang');
  assert.equal(s.motor.state, 'hang');
  s.run(1);
  assert.equal(s.motor.state, 'hang');
  assert.ok(Math.abs(s.pos.y + MOVE.hangReach - 3.2) < 0.03, `y ${s.pos.y}`);
  s.run(0.6, { upPressed: true });
  assert.equal(s.motor.state, 'ground');
  assert.ok(Math.abs(s.pos.y - 3.2 - REST) < 0.05, `y ${s.pos.y}`);
});

test('hangs from a crate and falls when it is removed', () => {
  const s = setup(({ crate }) => crate(3, 1.6, 3, 3.2, 5000));
  s.run(0.3, { x: 1 });
  s.run(1.2, { ...JUMP, x: 1 }, () => s.motor.state === 'hang');
  assert.equal(s.motor.state, 'hang');
  s.world.removeRigidBody(s.extra);
  s.run(1);
  assert.equal(s.motor.state, 'ground');
  assert.ok(s.pos.y < 1);
});

test('cannot grab the outside of a loop from inside it', () => {
  const s = setup(({ world }) => rounded(world, 0, 1.05, 60, true), { x: 0, y: 0.2 + REST });
  for (let i = 0; i < 6; i++) s.run(0.3, { ...JUMP, x: i % 2 ? 1 : -1 });
  assert.ok(!s.has('grab'));
});

test('drops from a ledge when pressing down', () => {
  const s = setup(({ box }) => box(3, 1.6, 3, 3.2));
  s.run(0.3, { x: 1 });
  s.run(1.2, { ...JUMP, x: 1 }, () => s.motor.state === 'hang');
  s.run(1, { down: true });
  assert.equal(s.motor.state, 'ground');
  assert.ok(s.pos.y < 1);
});

test('will not climb where there is no headroom', () => {
  const s = setup(({ box }) => { box(3, 1.6, 3, 3.2); box(3.2, 4.6, 3, 0.4); });
  s.run(0.3, { x: 1 });
  s.run(1.2, { ...JUMP, x: 1 }, () => s.motor.state === 'hang');
  s.run(1, { upPressed: true });
  assert.equal(s.motor.state, 'hang');
});

test('climbs rough ledges, such as those cut with correction fluid', () => {
  const rough = {
    'the ground rises behind the edge': ({ box }) => { box(3, 1.6, 3, 3.2); box(3.4, 3.35, 3, 0.4); },
    'the edge sticks out over the player': ({ box }) => { box(3, 1.58, 3, 3.16); box(2.9, 3.18, 3.2, 0.04); },
  };
  for (const [name, build] of Object.entries(rough)) {
    const s = setup(build);
    s.run(0.3, { x: 1 });
    s.run(1.2, { ...JUMP, x: 1 }, () => s.motor.state === 'hang');
    assert.equal(s.motor.state, 'hang', name);
    s.run(0.3);
    s.run(0.8, { upPressed: true });
    assert.equal(s.motor.state, 'ground', name);
    assert.ok(s.pos.y > 3.1 + REST, `${name}: y ${s.pos.y}`);
  }
});

test('does not hang from a nick in a wall that goes on above it', () => {
  const s = setup(({ box }) => { box(3, 1.6, 3, 3.2); box(3.2, 5, 3, 4); });
  s.run(0.3, { x: 1 });
  s.run(1.5, { ...JUMP, x: 1 });
  assert.ok(!s.has('grab'));
});

test('pushes a light crate quickly and a heavy one slowly', () => {
  const push = (mass) => {
    const s = setup(({ crate }) => crate(1.5, 0.6, 1.2, 1.2, mass));
    s.run(1.5, { x: 1 });
    return s.extra.translation().x - 1.5;
  };
  const light = push(10);
  const heavy = push(90);
  assert.ok(light > 4, `light ${light}`);
  assert.ok(heavy < light * 0.7, `heavy ${heavy}, light ${light}`);
  assert.ok(push(2000) < 0.1);
});

test('keeps its feet on the ground while pushing', () => {
  const s = setup(({ crate }) => crate(1.6, 0.6, 1.2, 1.2, 50));
  s.run(0.8, { x: 1 }, () => s.motor.state !== 'ground');
  assert.equal(s.motor.state, 'ground');
});

test('rides a moving platform', () => {
  const s = setup(({ world }) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicVelocityBased().setTranslation(0, 0.25));
    world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.25), body);
    body.setLinvel({ x: 2, y: 0.5 }, true);
    return body;
  }, { x: 0, y: 1.4 });
  const offset = s.pos.x - s.extra.translation().x;
  s.run(1.5);
  assert.equal(s.motor.state, 'ground');
  assert.ok(Math.abs(s.pos.x - s.extra.translation().x - offset) < 0.1);
});

test('tips a seesaw with its weight', () => {
  const s = setup(({ world }) => {
    const post = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, 1));
    const plank = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1));
    world.createCollider(RAPIER.ColliderDesc.cuboid(2.5, 0.06).setMass(15), plank);
    world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: 0, y: 0 }), post, plank, true);
    return plank;
  }, { x: 1.5, y: 2 });
  s.run(1);
  assert.ok(s.extra.rotation() < -0.2, `angle ${s.extra.rotation()}`);
});

test('does not fall through a thin line at full speed', () => {
  const s = setup(({ box }) => box(0, 3, 6, 0.06), { x: 0, y: 30 });
  s.run(4);
  assert.ok(s.pos.y > 3, `y ${s.pos.y}`);
});

test('flies on when a rising platform stops, as on a seesaw', () => {
  const s = setup(({ crate }) => crate(0, 0.25, 3, 0.5, 500), { x: 0, y: 0.5 + REST + 0.02 });
  assert.equal(s.motor.state, 'ground');
  for (let i = 0; i < 6; i++) {
    s.extra.setLinvel({ x: 0, y: 12 }, true);
    s.run(DT);
  }
  s.extra.setLinvel({ x: 0, y: 0 }, true);
  s.run(0.3);
  assert.ok(s.maxY > 0.5 + REST + 2, `thrown to ${s.maxY}`);
});

test('leaning on the front of a cart while riding it does not drive it', () => {
  const s = setup(({ world, crate }) => {
    const cart = crate(0, 0.25, 4, 0.5, 60);
    cart.collider(0).setFriction(0);
    cart.collider(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.1, 0.2).setTranslation(1.9, 0.45).setMass(5).setFriction(0), cart);
    return cart;
  }, { x: 0, y: 0.5 + REST + 0.02 });
  s.run(3, { x: 1 });
  assert.ok(Math.abs(s.extra.linvel().x) < 1.5, `cart moves at ${s.extra.linvel().x}`);
});

/** A round thing standing on the floor. A hollow one has room for the player inside. */
const rounded = (world, x, r, mass, hollow = false) => {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, r).setAdditionalMassProperties(mass, { x: 0, y: 0 }, mass * r * r));
  if (!hollow) world.createCollider(RAPIER.ColliderDesc.ball(r).setDensity(0).setFriction(0.8), body);
  const n = hollow ? 48 : 0;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const side = (r - 0.09) * Math.sin(Math.PI / n);
    world.createCollider(
      RAPIER.ColliderDesc.capsule(side, 0.09)
        .setTranslation(Math.cos(a) * (r - 0.09), Math.sin(a) * (r - 0.09))
        .setRotation(a).setDensity(0).setFriction(0.8),
      body,
    );
  }
  return body;
};
test('walks the way that is held on top of anything, and off its far side', () => {
  const square = ({ world }) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.8));
    world.createCollider(RAPIER.ColliderDesc.roundCuboid(0.6, 0.6, 0.2).setMass(50).setFriction(0.8), body);
    return body;
  };
  const log = ({ world }) => rounded(world, 0, 0.8, 40);
  for (const build of [square, log]) {
    for (const way of [-1, 1]) {
      const s = setup(build, { x: 0, y: 1.6 + REST + 0.02 });
      s.run(1, { x: way });
      assert.ok(s.pos.x * way > 2 && s.pos.y < 1, `held ${way}, at ${s.pos.x}, ${s.pos.y}`);
    }
  }
});

test('steps up onto a line drawn through the feet, but not through the body', () => {
  const line = (y) => Array.from({ length: 60 }, (_, i) => ({ x: i * 0.06 - 1.8, y }));
  const s = setup();
  assert.equal(s.motor.stepOver(line(1), 0.09), 0);
  assert.ok(s.motor.stepOver(line(0.1), 0.09) > 0.18);
  assert.ok(s.pos.y - REST > 0.19, `feet at ${s.pos.y - REST}`);

  const low = setup(({ box }) => box(0, 1.8, 4, 0.2));
  assert.equal(low.motor.stepOver(line(0.1), 0.09), 0, 'no headroom');
});

/** A light cart without friction on a 10 degree slope. Returns its speed after a while. */
function coast(rides) {
  const angle = Math.PI / 18;
  const s = setup(({ world, box }) => {
    box(0, 20, 400, 1, -angle);
    const at = { x: 0.8 * Math.sin(angle), y: 20 + 0.8 * Math.cos(angle) };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setRotation(-angle));
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(2, 0.25).setMass(30).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min), body,
    );
    return body;
  }, { x: rides ? 0.4 : 60, y: rides ? 22.1 : 1 });
  s.run(2);
  if (rides) assert.equal(s.motor.ground?.body.handle, s.extra.handle, 'still aboard');
  return Math.hypot(s.extra.linvel().x, s.extra.linvel().y);
}

test('a rider does not slow a cart that rolls downhill', () => {
  const empty = coast(false);
  const ridden = coast(true);
  assert.ok(empty > 5, `empty ${empty}`);
  assert.ok(Math.abs(ridden / empty - 1) < 0.1, `ridden ${ridden}, empty ${empty}`);
});

/** A heavy block with sides that lean and bulge, like one drawn by hand. Its top corners are at x = -1.6 and 1.8. */
const heavyBlock = ({ world }) => {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic());
  const corners = [-1.85, 0, -1.9, 1.4, -1.6, 4.4, 1.8, 4.4, 1.9, 1.4, 1.85, 0];
  world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(corners)).setMass(700).setFriction(0.8), body);
  return body;
};

for (const [name, side] of [['left', -1], ['right', 1]]) {
  test(`hangs from the ${name} corner of a heavy block without moving it, then climbs up`, () => {
    const s = setup(heavyBlock, { x: side * 2.4, y: 4.6 });
    s.motor.reset({ x: side * 2.4, y: 4.2 });
    s.run(1, { x: -side }, () => s.motor.state === 'hang');
    assert.equal(s.motor.state, 'hang');
    let tilt = 0;
    s.run(3, {}, () => { tilt = Math.max(tilt, Math.abs(s.extra.rotation())); });
    assert.equal(s.motor.state, 'hang');
    assert.ok(tilt < 0.03, `tilted by ${tilt}`);
    assert.ok(Math.abs(s.extra.translation().x) < 0.05, `moved by ${s.extra.translation().x}`);
    s.run(0.6, { upPressed: true });
    assert.equal(s.motor.state, 'ground');
    assert.ok(s.pos.y > 4.4 + REST - 0.05, `y ${s.pos.y}`);
  });
}

test('a light thing tips over when the player hangs from it', () => {
  const s = setup(({ crate }) => crate(0, 1.6, 1.4, 3.2, 10), { x: 1.1, y: 3 });
  s.motor.reset({ x: 1.1, y: 2.7 });
  s.run(1, { x: -1 }, () => s.motor.state === 'hang');
  assert.ok(s.has('grab'));
  s.run(2);
  assert.ok(Math.abs(s.extra.rotation()) > 1, `turned ${s.extra.rotation()}`);
});

test('on ice the player gets going slowly and glides on', () => {
  const speeds = (ice) => {
    const s = setup(({ world, box }) => {
      const floor = box(0, 0.25, 100, 0.5);
      if (ice) floor.setFriction(ICY);
      world.step();
    }, { x: 0, y: 0.5 + REST + 0.02 });
    s.run(0.15, { x: 1 });
    const soon = s.motor.body.linvel().x;
    s.run(3, { x: 1 });
    const from = s.pos.x;
    s.run(0.6);
    return { soon, way: s.pos.x - from };
  };
  const [ice, floor] = [speeds(true), speeds(false)];
  assert.ok(ice.soon < floor.soon * 0.7, `${ice.soon} and ${floor.soon} m/s`);
  assert.ok(ice.way > 2 && floor.way < 1, `${ice.way} and ${floor.way} m`);
});
