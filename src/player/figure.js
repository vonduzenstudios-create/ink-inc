import * as THREE from 'three';
import { INK as INK_HEX } from '../art/palette.js';
import { accentLine } from '../looks/colors.js';
import { Outfit } from '../looks/outfit.js';
import { worn } from '../looks/worn.js';
import { BONES, smooth } from './poses.js';
import { InkStrokes } from './inkStrokes.js';

const INK = new THREE.Color(INK_HEX);
const PAPER = new THREE.Color(0xfffdf6);
const BLUE_FACE = new THREE.Color(0x8fb4ea);
const BLUE_LINE = new THREE.Color(0x3f6fd0);

const BOLD = 0.11;
const INNER = 0.032;
const THINNEST = 0.3; // never quite edge-on while turning round
const BOIL_RATE = 7; // redraws per second, like hand-drawn animation

const lerpPoint = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Two-bone reach from `a` to `b`. Returns the joint and the reachable end. */
function reach(a, b, upper, lower, side) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let distance = Math.hypot(dx, dy) || 1e-4;
  dx /= distance;
  dy /= distance;
  const longest = (upper + lower) * 0.998;
  const shortest = Math.abs(upper - lower) + 0.06;
  distance = Math.min(Math.max(distance, shortest), longest);
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const out = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * side;
  return {
    joint: { x: a.x + dx * along - dy * out, y: a.y + dy * along + dx * out },
    end: { x: a.x + dx * distance, y: a.y + dy * distance },
  };
}

/** A smooth line through a joint, slightly rounded at the bend. */
function limb(a, joint, b) {
  const points = [];
  const start = lerpPoint(a, joint, 0.68);
  const stop = lerpPoint(joint, b, 0.32);
  for (let i = 0; i < 4; i++) points.push(lerpPoint(a, start, i / 4));
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    points.push(lerpPoint(lerpPoint(start, joint, t), lerpPoint(joint, stop, t), t));
  }
  for (let i = 1; i <= 4; i++) points.push(lerpPoint(stop, b, i / 4));
  return points;
}

/** Cheap repeatable noise between -1 and 1. */
const noise = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

/** The stick figure, drawn from a pose. */
export class Figure {
  black = INK;

  /** @param getLook what they wear, see src/looks. Without it, that is what whoever is on the page wears */
  constructor(getLook = worn) {
    this.strokes = new InkStrokes({ capacity: 12000 });
    this.mesh = this.strokes.mesh;
    this.getLook = getLook;
    this.outfit = new Outfit();
  }

  /**
   * `warp` moves every point, after turning, for a figure that is no longer in one piece.
   * `ink(p)` is the share of its width that a line still has at a point, and `face` how much of
   * the head is filled in. `breath` is how much they
   * have left, from 1 to 0: their cheeks puff out as they hold it, and they turn blue.
   * `room` is how high the space is that they are in, which presses a hat down.
   */
  draw(pose, turn, time, { warp = null, ink = null, face = ink ? 0 : 1, breath = 1, room = Infinity } = {}) {
    const { strokes } = this;
    this.warp = warp ?? ((p) => p);
    this.ink = ink;
    this.face = face;
    this.cheeks = smooth((1 - breath) / 0.12) * smooth(breath / 0.12);
    const blue = smooth((0.8 - breath) / 0.7);
    const look = this.getLook();
    const accent = accentLine(look.ink, BLUE_LINE, blue);
    this.accent = () => accent(this.seed, time);
    this.paper = PAPER.clone().lerp(BLUE_FACE, blue);
    this.frame = Math.floor(time * BOIL_RATE);
    this.seed = 0;
    this.turn = Math.sign(turn || 1) * Math.max(Math.abs(turn), THINNEST);
    strokes.begin();

    const hip = { x: pose.hipX, y: pose.hipY };
    const middle = {
      x: hip.x + Math.sin(pose.lean - pose.bend * 0.5) * BONES.torso * 0.5,
      y: hip.y + Math.cos(pose.lean - pose.bend * 0.5) * BONES.torso * 0.5,
    };
    const neck = {
      x: middle.x + Math.sin(pose.lean + pose.bend * 1.5) * BONES.torso * 0.5,
      y: middle.y + Math.cos(pose.lean + pose.bend * 1.5) * BONES.torso * 0.5,
    };
    const shoulders = lerpPoint(middle, neck, 0.78);
    const headLean = pose.lean * 0.45 + pose.bend + pose.nod;
    const head = {
      x: neck.x + Math.sin(headLean) * (BONES.head + 0.02),
      y: neck.y + Math.cos(headLean) * (BONES.head + 0.02),
    };

    const body = { shoulders, head, lean: pose.lean + pose.bend * 0.5, headLean };
    this.outfit.begin(this, look, { body, at: this.mesh.position, turn: this.turn, time, room });
    this.outfit.behind();
    this.arm(shoulders, pose.farHandX, pose.farHandY);
    this.leg(hip, pose.farFootX, pose.farFootY, pose.farFootA);
    this.leg(hip, pose.nearFootX, pose.nearFootY, pose.nearFootA);
    this.stroke(limb(hip, middle, neck), 1, 1);
    this.head(head);
    this.headAt = { x: head.x * this.turn, y: head.y };
    this.outfit.front();
    this.arm(shoulders, pose.nearHandX, pose.nearHandY);
    strokes.end();
  }

  arm(from, x, y) {
    const { joint, end } = reach(from, { x, y }, BONES.upperArm, BONES.foreArm, -1);
    this.stroke(limb(from, joint, end), 0.9, 0.78);
  }

  leg(from, x, y, angle) {
    const { joint, end } = reach(from, { x, y }, BONES.thigh, BONES.shin, 1);
    const points = limb(from, joint, end);
    const toe = { x: end.x + Math.cos(angle) * BONES.foot, y: end.y + Math.sin(angle) * BONES.foot };
    this.stroke(points, 1, 0.85);
    this.stroke([end, lerpPoint(end, toe, 0.5), toe], 0.85, 0.75);
  }

  head({ x, y }) {
    const points = [];
    const wobble = this.frame * 3.7;
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const cheek = this.cheeks * 0.26 * Math.max(0, Math.cos(a - (this.turn > 0 ? -0.5 : Math.PI + 0.5))) ** 3;
      const r = BONES.head * (1 + cheek + 0.018 * Math.sin(a * 2 + wobble) + 0.012 * Math.sin(a * 3 - wobble * 2));
      points.push({ x: x * this.turn + Math.cos(a) * r, y: y + Math.sin(a) * r });
    }
    if (this.face) {
      const middle = { x: x * this.turn, y };
      this.strokes.fan(this.warp(middle), points.map((p) => this.warp(lerpPoint(middle, p, this.face))), this.paper);
    }
    this.line(points, () => BOLD * 0.95, INK, true);
    this.line(points, () => INNER, this.accent(), true);
  }

  /** A dark line with the coloured one inside. Sizes scale the width at each end. */
  stroke(points, startSize, endSize) {
    const seed = ++this.seed * 13 + this.frame * 31;
    const flipped = points.map((p) => ({ x: p.x * this.turn, y: p.y }));
    const thick = (t) =>
      (startSize + (endSize - startSize) * t) * (1 + 0.07 * Math.sin(t * 5 + noise(seed) * 6));
    this.line(flipped, (t) => BOLD * thick(t), INK);
    this.line(flipped, (t) => INNER * thick(t), this.accent());
  }

  /** Something they wear, filled in. It goes from their picture when their face does. */
  fill(middle, points, color) {
    if (this.face) this.strokes.fan(this.warp(middle), points.map((p) => this.warp(lerpPoint(middle, p, this.face))), color);
  }

  line(points, width, color, closed = false) {
    const { ink } = this;
    const share = (t) => ink(points[Math.round(t * (points.length - 1))]);
    this.strokes.line(points.map(this.warp), ink ? (t) => width(t) * share(t) : width, color, closed);
  }

  dispose() {
    this.strokes.dispose();
  }
}
