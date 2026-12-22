import { BODY, MOVE } from './tuning.js';

/**
 * Poses, as plain numbers. The figure faces +x with its feet at the origin.
 * Feet are ankle positions, hands are absolute too. Angles are in radians:
 * lean tips the torso forward, a foot angle above zero lifts the toes.
 */

export const BONES = { thigh: 0.42, shin: 0.42, torso: 0.5, upperArm: 0.3, foreArm: 0.3, foot: 0.13, head: 0.17 };
export const ANKLE = 0.05;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(Math.max(t, 0), 1);
export const smooth = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = {};
  for (const key in a) out[key] = lerp(a[key], b[key], t);
  return out;
}

/** Where the shoulders end up for a given hip and lean. */
export function shoulder(pose) {
  const reach = BONES.torso * 0.9;
  return {
    x: pose.hipX + Math.sin(pose.lean + pose.bend * 0.5) * reach,
    y: pose.hipY + Math.cos(pose.lean + pose.bend * 0.5) * reach,
  };
}

export function build({ hipX = 0, hipY = 0.8, lean = 0, bend = 0, nod = 0, near, far, nearArm, farArm }) {
  const pose = {
    hipX, hipY, lean, bend, nod,
    nearFootX: near[0], nearFootY: near[1], nearFootA: near[2] ?? 0,
    farFootX: far[0], farFootY: far[1], farFootA: far[2] ?? 0,
  };
  const s = shoulder(pose);
  // An arm is either { swing, elbow } angles or an { x, y } hand position.
  const hand = (arm) => {
    if ('x' in arm) return arm;
    const fore = arm.swing + arm.elbow;
    return {
      x: s.x + Math.sin(arm.swing) * BONES.upperArm + Math.sin(fore) * BONES.foreArm,
      y: s.y - Math.cos(arm.swing) * BONES.upperArm - Math.cos(fore) * BONES.foreArm,
    };
  };
  const n = hand(nearArm);
  const f = hand(farArm);
  return { ...pose, nearHandX: n.x, nearHandY: n.y, farHandX: f.x, farHandY: f.y };
}

/**
 * Someone who is running out of air, over whatever else they do. `need` goes from 0 to 1: first one
 * hand goes to the throat, then the other too, and they sway and sink at the knees.
 */
export function choke(pose, need, time) {
  if (need <= 0) return pose;
  const sway = Math.sin(time * 4.3) * need;
  const shiver = Math.sin(time * 31) * need ** 3;
  const out = {
    ...pose,
    hipX: pose.hipX + sway * 0.03,
    hipY: pose.hipY - need * 0.07 - Math.abs(sway) * 0.02,
    lean: pose.lean + need * 0.16 + sway * 0.07,
    bend: pose.bend + need * 0.12,
    nod: pose.nod - need * 0.3 + shiver * 0.07,
  };
  const s = shoulder(out);
  const grab = (key, share, x, y) => {
    out[`${key}HandX`] = lerp(pose[`${key}HandX`], s.x + x + shiver * 0.012, share);
    out[`${key}HandY`] = lerp(pose[`${key}HandY`], s.y + y, share);
  };
  grab('near', smooth(need / 0.45), 0.13, 0.06);
  grab('far', smooth((need - 0.4) / 0.4), 0.1, 0.01);
  return out;
}

export function idle(time, sinceStill) {
  const breath = Math.sin(time * 2.1);
  // After a while, wait impatiently: a few foot taps every so often.
  const cycle = (sinceStill - 4) % 5;
  const tapping = sinceStill > 4 && cycle < 1.6 ? smooth(Math.min(cycle, 1.6 - cycle) * 6) : 0;
  const tap = tapping * Math.max(0, Math.sin(cycle * 15));
  return build({
    hipX: -0.01 - tapping * 0.03,
    hipY: 0.855 + breath * 0.006,
    lean: 0.03 + breath * 0.012 - tapping * 0.04,
    bend: 0.06 + breath * 0.02,
    nod: 0.04 - breath * 0.02 + tapping * 0.12,
    near: [0.13, ANKLE, tap * 0.55],
    far: [-0.12, ANKLE],
    nearArm: { swing: -0.12 - breath * 0.03, elbow: 0.3 + tapping * 1.1 },
    farArm: { swing: 0.14 + breath * 0.03, elbow: 0.35 },
  });
}

/** Length of a full left-right cycle, chosen so planted feet never slide. */
export function strideLength(speed) {
  const { length, planted } = gait(speed);
  return length / planted;
}

function gait(speed) {
  const pace = clamp01(speed / MOVE.runSpeed);
  return { pace, length: lerp(0.4, 0.86, pace), planted: lerp(0.62, 0.36, pace) };
}

function runLeg(phase, { pace, length, planted }) {
  const p = phase - Math.floor(phase);
  if (p < planted) {
    const k = p / planted;
    const push = Math.max(0, (k - 0.6) / 0.4) ** 2;
    const strike = Math.max(0, 1 - k / 0.18);
    return [length * (0.46 - k), ANKLE + push * 0.1, strike * 0.35 - push * 0.9];
  }
  const k = (p - planted) / (1 - planted);
  const x = length * lerp(-0.54, 0.46, smooth(k * 0.94 + 0.03));
  // The heel kicks up behind, then the knee drives through.
  const lift = Math.sin(Math.PI * k ** 0.72) * lerp(0.1, 0.46, pace);
  return [x - Math.sin(Math.PI * k) * 0.1 * pace, ANKLE + lerp(0.1, 0, smooth(k)) + lift, lerp(-0.9 - pace * 0.5, 0.35, smooth(k * 1.15))];
}

export function run(phase, speed) {
  const g = gait(speed);
  const { pace, planted } = g;
  const swing = Math.cos(phase * Math.PI * 2);
  const bob = Math.cos((phase - planted / 2) * Math.PI * 4);
  const reach = lerp(0.3, 1.05, pace);
  const elbow = lerp(0.35, 1.5, pace);
  return build({
    hipX: -0.02,
    hipY: lerp(0.78, 0.755, pace) - bob * lerp(0.012, 0.05, pace),
    lean: lerp(0.05, 0.27, pace) + bob * 0.03 * pace,
    bend: 0.08 + 0.08 * pace,
    nod: -0.12 * pace - bob * 0.05 * pace,
    near: runLeg(phase, g),
    far: runLeg(phase + 0.5, g),
    nearArm: { swing: -swing * reach - 0.1, elbow: elbow - swing * 0.35 * pace },
    farArm: { swing: swing * reach - 0.1, elbow: elbow + swing * 0.35 * pace },
  });
}

/**
 * Crouched poses take `hunch`, from 0 with room above to 1 in the lowest gap there is. There the
 * back gets flat, the head goes down in front and the hands help on the ground.
 */
export function crouch(time, sinceStill, hunch) {
  const breath = Math.sin(time * 2.4);
  // After a while, look up and around, then forward again.
  const cycle = (sinceStill - 2.5) % 4.5;
  const look = sinceStill > 2.5 && cycle < 1.4 ? smooth(Math.min(cycle, 1.4 - cycle) * 5) : 0;
  const feet = { near: [0.1, ANKLE], far: [-0.2, ANKLE + 0.04, -0.55] };
  const open = build({
    ...feet, hipX: -0.2, hipY: 0.4 + breath * 0.007,
    lean: 0.62 + breath * 0.02 - look * 0.1, bend: 0.2 - look * 0.12 + breath * 0.015, nod: -0.32 - breath * 0.03 - look * 0.4,
    nearArm: { swing: 0.35, elbow: 0.95 + breath * 0.04 }, farArm: { swing: -0.15, elbow: 0.7 - breath * 0.03 },
  });
  const flat = build({
    ...feet, hipX: -0.27, hipY: 0.31 + breath * 0.004,
    lean: 1.2, bend: 0.2, nod: 0.48 - breath * 0.03 - look * 0.12,
    nearArm: { x: 0.36, y: HAND }, farArm: { x: 0.2, y: HAND },
  });
  return mix(open, flat, hunch);
}

const HAND = 0.055; // height of a hand on the ground
const CROUCH_STEP = 0.5; // how far a planted foot travels
const CROUCH_PLANTED = 0.6; // share of the cycle that it is down
/** Length of a full crouched cycle. */
export const crouchStride = CROUCH_STEP / CROUCH_PLANTED;

function crouchLeg(phase, height) {
  const p = phase - Math.floor(phase);
  const x = -0.05;
  if (p < CROUCH_PLANTED) {
    const k = p / CROUCH_PLANTED;
    const push = Math.max(0, (k - 0.65) / 0.35) ** 2;
    const strike = Math.max(0, 1 - k / 0.2);
    return [x + CROUCH_STEP * (0.5 - k), ANKLE + push * 0.07, strike * 0.3 - push * 0.75];
  }
  const k = (p - CROUCH_PLANTED) / (1 - CROUCH_PLANTED);
  // The foot lifts quickly and is set down with care, toes up.
  const lift = Math.sin(Math.PI * k ** 0.8) * height;
  return [x + CROUCH_STEP * lerp(-0.5, 0.5, smooth(k)), ANKLE + 0.07 * (1 - smooth(k * 1.6)) + lift, lerp(-0.75, 0.3, smooth(k * 1.3))];
}

/** A hand that steps along on the ground, as far at a time as the feet do. */
function crouchHand(phase) {
  const p = phase - Math.floor(phase);
  const k = p < CROUCH_PLANTED ? p / CROUCH_PLANTED : (p - CROUCH_PLANTED) / (1 - CROUCH_PLANTED);
  if (p < CROUCH_PLANTED) return { x: 0.34 + CROUCH_STEP * (0.5 - k), y: HAND };
  return { x: 0.34 + CROUCH_STEP * (smooth(k) - 0.5), y: HAND + Math.sin(Math.PI * k) * 0.12 };
}

/** Sneaking along: the hips stay low and level, the legs reach far, and the arms balance. */
export function crouchWalk(phase, hunch) {
  const swing = Math.cos((phase - 0.05) * Math.PI * 2);
  const bob = Math.cos((phase - CROUCH_PLANTED / 2) * Math.PI * 4);
  const open = build({
    hipX: -0.2, hipY: 0.42 - bob * 0.022, lean: 0.72 + bob * 0.035, bend: 0.2 - bob * 0.03, nod: -0.42 - bob * 0.06,
    near: crouchLeg(phase, 0.13), far: crouchLeg(phase + 0.5, 0.13),
    nearArm: { swing: 0.1 - swing * 0.55, elbow: 1.05 - swing * 0.25 }, farArm: { swing: 0.1 + swing * 0.55, elbow: 1.05 + swing * 0.25 },
  });
  const flat = build({
    hipX: -0.27, hipY: 0.315 - bob * 0.008, lean: 1.2 + bob * 0.02, bend: 0.2, nod: 0.48 - bob * 0.05,
    near: crouchLeg(phase, 0.08), far: crouchLeg(phase + 0.5, 0.08),
    nearArm: crouchHand(phase + 0.45), farArm: crouchHand(phase + 0.95),
  });
  return mix(open, flat, hunch);
}

/** Sliding on after crouching at a run: one leg out in front, a hand trailing on the ground. */
export function slide(time, hunch) {
  const shake = Math.sin(time * 41) * 0.006;
  const legs = { near: [0.56, ANKLE + 0.05 + shake, 0.6], far: [0.12, ANKLE + shake, 0.1] };
  const open = build({
    ...legs, hipX: -0.2, hipY: 0.27 + shake, lean: -0.35, bend: 0.3, nod: 0.25,
    nearArm: { swing: 1.3, elbow: 0.35 + shake * 8 }, farArm: { x: -0.62, y: HAND + shake },
  });
  const flat = build({
    ...legs, hipX: -0.14, hipY: 0.2 + shake, lean: -1.2, bend: 0.35, nod: 1.15,
    nearArm: { swing: 1.15, elbow: 0.3 + shake * 8 }, farArm: { x: -0.72, y: HAND + shake },
  });
  return mix(open, flat, hunch);
}

/** In the air with the knees pulled up. */
export function tuck(rise, time) {
  const flutter = Math.sin(time * 21) * clamp01(-rise) * 0.1;
  return build({
    hipX: -0.14, hipY: 0.42, lean: 0.55 - rise * 0.1, bend: 0.3, nod: -0.25 - rise * 0.1,
    near: [0.2, 0.17 - rise * 0.04, -0.15], far: [0.02, 0.11 - rise * 0.05, -0.5],
    nearArm: { swing: 0.55 + flutter, elbow: 1.2 }, farArm: { swing: 0.2 - rise * 0.5 - flutter, elbow: 1.1 },
  });
}

/** Changing direction at speed: planted low, leaning into the new way. */
export function skid(amount) {
  return build({
    hipX: 0.06,
    hipY: 0.66,
    lean: 0.42 * amount,
    bend: 0.2,
    nod: -0.2,
    near: [0.3, ANKLE + 0.05, 0.1],
    far: [-0.42, ANKLE, 0.25],
    nearArm: { swing: 0.9, elbow: 0.8 },
    farArm: { swing: -1.3, elbow: 0.5 },
  });
}

/** `rise` runs from 1 at take-off through 0 at the top to -1 at full fall. */
export function airborne(rise, time, wallKick) {
  const flutter = Math.sin(time * 21) * clamp01(-rise) * 0.16;
  const up = build({
    hipY: 0.84, lean: 0.12, bend: -0.08, nod: -0.22,
    near: [0.2, 0.42, -0.25], far: [-0.2 - wallKick * 0.2, 0.05 + wallKick * 0.16, -1.1],
    nearArm: { swing: -0.9, elbow: 0.6 }, farArm: { swing: 2.3, elbow: 0.4 },
  });
  const top = build({
    hipY: 0.84, lean: 0.2, bend: 0.18, nod: 0.02,
    near: [0.24, 0.42, -0.1], far: [-0.16, 0.3, -0.7],
    nearArm: { swing: -1.2, elbow: 0.7 }, farArm: { swing: 1.4, elbow: 0.7 },
  });
  const down = build({
    hipY: 0.84, lean: 0.04, bend: 0.12, nod: 0.2,
    near: [0.2, 0.17, 0.2], far: [-0.2, 0.26, -0.35],
    nearArm: { swing: -2.1 + flutter, elbow: -0.35 }, farArm: { swing: 2.2 - flutter, elbow: 0.4 },
  });
  return rise > 0 ? mix(top, up, smooth(rise * 1.3)) : mix(top, down, smooth(-rise * 1.6));
}

export function wallSlide(time, speed) {
  const wall = BODY.halfWidth;
  const shake = Math.sin(time * 38) * 0.008 * Math.min(speed / 3, 1.5);
  return build({
    hipX: -0.17, hipY: 0.74 + shake, lean: 0.12, bend: -0.2, nod: -0.12,
    near: [wall - 0.07, 0.26 + shake, 1.3], far: [wall - 0.09, -0.04 - shake, 1.1],
    nearArm: { x: wall - 0.03, y: 1.42 - shake }, farArm: { swing: -1.0 + shake * 6, elbow: 0.7 },
  });
}

/** `ledge` is the ledge corner in figure space, `sway` a pendulum angle. */
export function hang(ledge, sway, time) {
  const idleSway = Math.sin(time * 1.7) * 0.03;
  const a = sway + idleSway;
  return build({
    hipX: -0.1 - Math.sin(a) * 0.4, hipY: 0.79, lean: a * 0.8 + 0.04, bend: 0.05, nod: -0.3,
    near: [0.02 - Math.sin(a) * 0.7, 0.08 + Math.abs(a) * 0.1, -0.5],
    far: [-0.17 - Math.sin(a * 1.15) * 0.8, 0.0 + Math.abs(a) * 0.12, -0.9],
    nearArm: { x: ledge.x + 0.05, y: ledge.y + 0.03 }, farArm: { x: ledge.x + 0.1, y: ledge.y + 0.03 },
  });
}

export function climb(t, ledge) {
  const tuck = Math.sin(Math.PI * clamp01(t / 0.9));
  const step = smooth((t - 0.3) / 0.35);
  const follow = smooth((t - 0.62) / 0.33);
  const release = smooth((t - 0.66) / 0.3);
  const body = { hipX: -0.04 + tuck * 0.06, hipY: 0.79 - tuck * 0.16, lean: 0.75 * tuck, bend: 0.25 * tuck, nod: -0.3 * tuck };
  const held = {
    near: [lerp(0.08, ledge.x + 0.22, step), lerp(0.2 + tuck * 0.2, ledge.y + ANKLE, step), -0.5 * (1 - step)],
    far: [lerp(-0.1, -0.12, follow), lerp(0.05, ANKLE, follow) + Math.sin(Math.PI * follow) * 0.22, -1 * (1 - follow)],
  };
  const gripping = build({
    ...body, ...held,
    nearArm: { x: ledge.x + 0.05, y: ledge.y + 0.03 }, farArm: { x: ledge.x + 0.12, y: ledge.y + 0.03 },
  });
  const free = build({
    ...body, near: [0.13, ANKLE], far: held.far,
    nearArm: { swing: -0.3, elbow: 0.4 }, farArm: { swing: 0.3, elbow: 0.5 },
  });
  return mix(gripping, free, release);
}

/**
 * Holding a rope with both hands and the feet. `point` is where, in figure space, `s` is how far
 * along the rope that is, which moves one hand over the other, and `lean` is the rope's slant.
 */
export function onRope(point, s, lean) {
  const step = Math.cos((s / 0.62) * Math.PI * 2);
  const below = (d, side = 0) => [
    point.x - Math.sin(lean) * d - Math.cos(lean) * side,
    point.y - Math.cos(lean) * d + Math.sin(lean) * side,
  ];
  const [hipX, hipY] = below(0.82 - step * 0.02, 0.17);
  const hand = ([x, y]) => ({ x, y });
  return build({
    hipX, hipY, lean: lean + 0.12, bend: 0.12, nod: -0.25,
    near: [...below(1.3 + step * 0.13, -0.03), -0.5 + lean], far: [...below(1.36 - step * 0.13, 0.03), -0.7 + lean],
    nearArm: hand(below(-0.02 + step * 0.13)), farArm: hand(below(0.02 - step * 0.13)),
  });
}

/** Hanging under a rope and crossing it hand over hand. */
export function crossing(point, s, lean, time) {
  const step = Math.cos((s / 0.8) * Math.PI * 2);
  const a = lean + Math.sin(time * 1.7) * 0.03;
  const kick = Math.sin((s / 0.8) * Math.PI * 2) * 0.16;
  return build({
    hipX: point.x - Math.sin(a) * 0.96, hipY: point.y - Math.cos(a) * 0.96, lean: a, bend: 0.05, nod: -0.2,
    near: [point.x - Math.sin(a * 1.4) * 1.7 + kick, point.y - 1.7 + Math.abs(kick) * 0.4, -0.6],
    far: [point.x - 0.12 - Math.sin(a * 1.7) * 1.7 - kick, point.y - 1.64, -0.9],
    nearArm: { x: point.x + 0.17 * step, y: point.y + 0.02 }, farArm: { x: point.x - 0.17 * step, y: point.y + 0.02 },
  });
}

/** Leaning on something heavy with the hands at a place. The legs come from the walk cycle. */
export function push(phase, speed, strain, hands = { x: BODY.halfWidth, y: 1.05 }) {
  const walk = run(phase, Math.max(speed, 0.5) * 0.7);
  const low = clamp01((1.05 - hands.y) / 0.8); // they stoop for something low
  const ahead = Math.max(0, hands.x - BODY.halfWidth) * 0.7; // the feet stay behind when it is further off
  return build({
    hipX: lerp(-0.04, lerp(-0.34, -0.2, low) + ahead, strain), hipY: 0.76 - lerp(0.07, 0.16, low) * strain,
    lean: lerp(0.16, lerp(0.5, 1.2, low), strain), bend: 0.05, nod: lerp(0.12, -0.5, low) * strain,
    near: [walk.nearFootX - 0.42 * strain + ahead, walk.nearFootY, walk.nearFootA],
    far: [walk.farFootX - 0.42 * strain + ahead, walk.farFootY, walk.farFootA],
    nearArm: { x: hands.x + 0.02, y: hands.y + 0.07 }, farArm: { x: hands.x + 0.02, y: hands.y - 0.07 },
  });
}
