import * as THREE from 'three';
import { CLOUD, DOOR, GRASS, INK, STONE, THORN, WOOD } from '../art/palette.js';
import { blob, box, card, curve, ellipse, line, lines, patch, stack } from './cards.js';

/*
 * The people in the classroom. They stand with their feet at the origin and are about 10 high.
 * They are flat, so one who turns around is two drawings.
 */

export const SKIN = 0xf6d3b3;
export const SKIN_LINE = 0xd9925f;

const group = (...parts) => {
  const g = new THREE.Group();
  g.add(...parts);
  return g;
};

const dot = (x, y, r = 0.11) => patch(ellipse(x, y, r, r * 1.25, 14), INK);

/**
 * An arm that turns around its shoulder: `turn(angle)`, where 0 hangs down and a quarter turn points
 * to the right. `bend` turns the forearm on from there. `hand` is a group at its hand.
 */
function arm({ color, upper = 2.1, fore = 2, width = 0.85 }) {
  const root = new THREE.Group();
  const elbow = new THREE.Group();
  elbow.position.set(0, -upper, 0.05);
  const hand = new THREE.Group();
  hand.position.set(0, -fore - 0.45, 0.05);
  const palm = card(blob([0.72, [0, -fore - 0.2], [0, -fore - 0.55]]), SKIN_LINE, { fill: SKIN, inner: 0.03, gap: 0.14 });
  elbow.add(palm, card(blob([width * 0.95, [0, 0], [0, -fore]]), color, { z: 0.03 }), hand);
  root.add(card(blob([width, [0, 0], [0, -upper]]), color), elbow);
  return {
    root, hand,
    pose(turn, bend = 0) {
      root.rotation.z = turn;
      elbow.rotation.z = bend;
    },
  };
}

/** A face that can look around, blink and talk. brows above 0 are friendly, and below 0 stern. */
function face({ y, r = 1.05, glasses = false, brows = 0.1, smile = 0.12 }) {
  const features = new THREE.Group();
  const eyes = [-0.36, 0.36].map((x) => {
    const eye = dot(x * r, 0.08);
    features.add(eye);
    return eye;
  });
  const lids = [-0.36, 0.36].map((x) => {
    const lid = line([[x * r - 0.15, 0.06], [x * r, 0.01], [x * r + 0.15, 0.06]], { width: 0.08 });
    lid.visible = false;
    features.add(lid);
    return lid;
  });
  features.add(...[-1, 1].map((side) => line([[side * 0.2, 0.52 + brows * 0.6], [side * 0.62, 0.52 - brows]], { width: 0.1 })));
  features.add(line([[0, 0], [0.1, -0.22], [-0.03, -0.24]], { width: 0.07 }));
  if (glasses) {
    features.add(...[-0.38, 0.38].map((x) => line(ellipse(x, 0.08, 0.32, 0.3, 20), { width: 0.075, closed: true, z: 0.03 })));
    features.add(line([[-0.07, 0.12], [0.07, 0.12]], { width: 0.07, z: 0.03 }));
  }
  const smiling = line(curve([[-0.32, -0.42 + smile], [0, -0.5 - smile * 0.6], [0.32, -0.42 + smile]]), { width: 0.09 });
  const talking = patch(ellipse(0, -0.5, 0.2, 0.24, 18), 0x3a1d1d);
  talking.visible = false;
  features.add(smiling, talking);
  features.position.set(0, y, 0.12);
  return {
    root: features,
    /** Look to a side, from -1 to 1, and up. */
    look(x, up = 0) {
      features.position.x = x * 0.3 * r;
      features.position.y = y + up * 0.22;
      features.scale.x = 1 - Math.abs(x) * 0.18;
    },
    /** @param open from 0 to 1 */
    talk(open) {
      talking.visible = open > 0.08;
      smiling.visible = !talking.visible;
      talking.scale.y = Math.max(0.1, open);
      talking.position.y = -0.5 * (1 - talking.scale.y);
    },
    blink(isShut) {
      eyes.forEach((eye) => (eye.visible = !isShut));
      lids.forEach((lid) => (lid.visible = isShut));
    },
  };
}

const legs = (color) => stack(
  card(blob([1.05, [-0.6, 0.6], [-0.55, 4]]), color),
  card(blob([1.05, [0.6, 0.6], [0.55, 4]]), color),
  card(blob([0.7, [-1.1, 0.3], [-0.6, 0.3]], [0.7, [-0.6, 0.35], [-0.6, 0.5]]), INK, { fill: 0x4b4d57, inner: 0.03 }),
  card(blob([0.7, [1.1, 0.3], [0.6, 0.3]], [0.7, [0.6, 0.35], [0.6, 0.5]]), INK, { fill: 0x4b4d57, inner: 0.03 }),
);

/**
 * The teacher at the board, who drones on. toClass(true) turns them around, and writeAt moves the
 * chalk while they face the board.
 */
export function boardTeacher() {
  const body = blob([2.3, [-0.12, 4.4], [-0.2, 6.3]], [2.3, [0.12, 4.4], [0.2, 6.3]]);
  const back = new THREE.Group();
  const front = new THREE.Group();

  const writer = arm({ color: WOOD });
  writer.root.position.set(1.15, 6.9, 0.3);
  const idleArm = arm({ color: WOOD });
  idleArm.root.position.set(-1.2, 6.9, -0.05);
  idleArm.pose(-0.12, 0.1);
  back.add(
    legs(STONE), idleArm.root,
    stack(
      card(blob([0.75, [0, 7.2], [0, 7.9]]), SKIN_LINE, { fill: SKIN }),
      card(body, WOOD),
      card(ellipse(0, 8.85, 1.08, 1.15), 0x7a7d8c, { fill: 0xb9bcc8 }),
      line(curve([[-0.75, 8.3], [-0.2, 8.05], [0.3, 8.05], [0.78, 8.35]]), { width: 0.07 }),
    ),
    writer.root,
  );
  back.children[2].position.z = 0.12;

  const head = face({ y: 8.75, glasses: true, brows: -0.1, smile: -0.05 });
  const left = arm({ color: WOOD });
  left.root.position.set(-1.25, 6.9, 0.35);
  const right = arm({ color: WOOD });
  right.root.position.set(1.25, 6.9, 0.35);
  const top = stack(
    card(blob([0.75, [0, 7.2], [0, 7.9]]), SKIN_LINE, { fill: SKIN }),
    card(body, WOOD),
    card([[-0.55, 7.35], [0, 6.75], [0.55, 7.35], [0.35, 7.55], [-0.35, 7.55]], CLOUD, { inner: 0.03, gap: 0.12 }),
    card([[-0.2, 6.95], [0.2, 6.95], [0.32, 5.2], [0, 4.8], [-0.32, 5.2]], THORN, { inner: 0.04, gap: 0.12 }),
    card(ellipse(0, 8.8, 1.05, 1.12), SKIN_LINE, { fill: SKIN }),
    card(blob([0.42, ...curve([[-1.02, 8.7], [-1, 9.5], [-0.3, 9.9], [0.5, 9.85], [1, 9.4], [1.03, 8.7]])]), 0x7a7d8c, { fill: 0xb9bcc8, inner: 0.03, gap: 0.12 }),
  );
  top.position.z = 0.12;
  head.root.position.z = 0.6;
  front.add(legs(STONE), top, left.root, right.root, head.root);

  const root = group(back, front);
  front.visible = false;
  return {
    root, face: head, left, right, writer,
    toClass(isFacing) {
      front.visible = isFacing;
      back.visible = !isFacing;
    },
  };
}

/** The art teacher, who comes over with something new to draw with. */
export function artTeacher() {
  const HAIR = 0x8a4b2a;
  const head = face({ y: 8.75, brows: 0.09, smile: 0.16 });
  const left = arm({ color: GRASS });
  left.root.position.set(-1.2, 6.9, 0.8);
  left.pose(-0.2, 0.15);
  const right = arm({ color: GRASS });
  right.root.position.set(1.2, 6.9, 0.8);
  right.pose(0.2, -0.15);
  const spots = [[-0.45, 4.6, THORN], [0.4, 5.4, CLOUD], [0.05, 3.9, DOOR], [0.62, 4.2, GRASS], [-0.6, 5.5, DOOR]];
  const top = stack(
    card(blob([1.5, ...curve([[-0.95, 6.9], [-1.15, 8.4], [-0.6, 9.5], [0.6, 9.5], [1.15, 8.4], [0.95, 6.9]])]), HAIR, { fill: 0xc07a4c }),
    card(blob([0.72, [0, 7.2], [0, 7.9]]), SKIN_LINE, { fill: SKIN }),
    card(blob([2.2, [-0.15, 3.4], [-0.15, 6.3]], [2.2, [0.15, 3.4], [0.15, 6.3]]), GRASS),
    card([[-0.85, 2.7], [0.85, 2.7], [0.95, 5.2], [0.6, 6.5], [-0.6, 6.5], [-0.95, 5.2]], DOOR, { inner: 0.05 }),
    group(...spots.map(([x, y, color], i) => patch(ellipse(x, y, 0.17 + 0.04 * (i % 3), 0.15, 14), color))),
    card(blob([0.6, [-0.75, 7.2], [0, 6.95], [0.75, 7.2]]), THORN, { inner: 0.04, gap: 0.13 }),
    card(ellipse(0, 8.75, 1.02, 1.08), SKIN_LINE, { fill: SKIN }),
    card(blob([0.55, ...curve([[-0.95, 9.05], [-0.4, 9.65], [0.3, 9.6]])], [0.5, ...curve([[0.2, 9.65], [0.8, 9.45], [1, 8.95]])]), HAIR, { fill: 0xc07a4c, inner: 0.03, gap: 0.13 }),
    card(blob([0.75, ...curve([[-1.1, 9.95], [-0.3, 10.25], [0.75, 10.1], [1.15, 9.75]])]), CLOUD, { inner: 0.04, gap: 0.14 }),
  );
  head.root.position.z = 0.85;
  const root = group(legs(STONE), top, left.root, right.root, head.root);
  return { root, face: head, left, right };
}

const HAIRS = {
  short: () => blob([2.3, [0, 0.15], [0, 0.35]], [0.5, [-0.5, 1.2], [-0.2, 1.65]], [0.45, [0.1, 1.3], [0.35, 1.7]]),
  long: () => blob([2.35, [0, 0.2], [0, 0.3]], [1.5, [-0.55, 0], [-0.62, -1.7]], [1.5, [0.55, 0], [0.62, -1.7]]),
  buns: () => blob([2.25, [0, 0.1], [0, 0.3]], [1, [-1.15, 1.05], [-1.2, 1.1]], [1, [1.15, 1.05], [1.2, 1.1]]),
  curly: () => blob(...Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2;
    return [0.95, [Math.cos(a) * 0.95, 0.25 + Math.sin(a) * 0.95], [Math.cos(a) * 0.9, 0.25 + Math.sin(a) * 0.9]];
  }), [2, [0, 0.2], [0, 0.3]]),
};

/** Someone in the row in front, from behind. The middle of their head is at the origin. */
export function classmate({ hair, hairColor, hairFill, shirt }) {
  const head = new THREE.Group();
  head.add(
    card(ellipse(-1.12, -0.05, 0.28, 0.36, 18), SKIN_LINE, { fill: SKIN, inner: 0.03, gap: 0.12 }),
    card(ellipse(1.12, -0.05, 0.28, 0.36, 18), SKIN_LINE, { fill: SKIN, inner: 0.03, gap: 0.12 }),
    card(HAIRS[hair](), hairColor, { fill: hairFill, z: 0.06 }),
  );
  head.position.z = 0.2;
  const root = stack(
    card(blob([0.95, [0, -1], [0, -1.9]]), SKIN_LINE, { fill: SKIN }),
    card(blob([1.9, [-1.25, -2.9], [1.25, -2.9]], [2.4, [-1.05, -3.3], [-1.05, -7]], [2.4, [1.05, -3.3], [1.05, -7]], [2.6, [0, -3.4], [0, -7]]), shirt),
  );
  root.add(head);
  return { root, head };
}

/** The chair that they sit on. */
export const chairBack = () => stack(
  lines([[[-1.5, -8], [-1.5, -13.5]], [[1.5, -8], [1.5, -13.5]]], { width: 0.3 }),
  card(box(-2.1, -8.2, 4.2, 2.3), WOOD),
);
