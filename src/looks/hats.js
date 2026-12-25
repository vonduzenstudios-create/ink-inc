import * as THREE from 'three';
import { INK, PAPER } from '../art/palette.js';

const color = (hex) => new THREE.Color(hex);
const BLACK = color(INK);
const WHITE = color(PAPER);
const PRINT = color(0x9aa0ad);
const BLUE = color(0x3f7fe0);
const YELLOW = color(0xffcf33);
const GOLD = color(0xf6b92c);
const GREEN = color(0x54b848);
const PINK = color(0xff7ac2);
const ORANGE = color(0xff8a3c);

const RED = color(0xe5484d);
const LEAF = color(0x7ccf4e);
const NAVY = color(0x3b4a78);
const BROWN = color(0xb87a45);
const CREAM = color(0xffefc9);
const STEEL = color(0xa9bccb);
const PURPLE = color(0x8d5be0);
const SKY = color(0x8fd0f5);
const DUSK = color(0x5b4a86);
const PINE = color(0x3f9360);
const ROAST = color(0xd98a3d);
const CORAL = color(0xf2748c);
const BULBS = [RED, YELLOW, SKY];

const LINE = 0.05;

/** Points along a round top, from the back to the front. */
const dome = (rx, ry, y, count = 14) =>
  Array.from({ length: count + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / count);
    return { x: Math.cos(a) * rx, y: y + Math.sin(a) * ry };
  });

/** Points all the way round an oval. */
const oval = (x, y, rx, ry, count = 20) =>
  Array.from({ length: count }, (_, i) => ({ x: x + Math.cos((i / count) * Math.PI * 2) * rx, y: y + Math.sin((i / count) * Math.PI * 2) * ry }));

/**
 * Hats. Each is drawn with a Stencil whose origin is the middle of the head, which has a radius of
 * 0.17. x is forward and y is out through the top. `spin` turns faster the faster the player moves,
 * and `bounce` is how far their steps throw something loose up or down.
 */
export const HATS = {
  newspaper(on) {
    on.shape([{ x: -0.19, y: 0.12 }, { x: 0.19, y: 0.12 }, { x: 0.01, y: 0.38 }], WHITE, LINE);
    on.line([{ x: -0.06, y: 0.22 }, { x: 0.08, y: 0.22 }], 0.018, PRINT);
    on.shape([{ x: -0.27, y: 0.05 }, { x: 0.27, y: 0.05 }, { x: 0.2, y: 0.17 }, { x: -0.2, y: 0.17 }], WHITE, LINE);
    on.line([{ x: -0.15, y: 0.128 }, { x: 0.02, y: 0.128 }], 0.018, PRINT);
    on.line([{ x: -0.17, y: 0.092 }, { x: 0.15, y: 0.092 }], 0.018, PRINT);
  },

  cap(on) {
    on.shape([...dome(0.19, 0.2, 0.05), { x: 0.19, y: 0.04 }, { x: -0.19, y: 0.04 }], BLUE, LINE);
    on.line([{ x: 0.03, y: 0.245 }, { x: 0.06, y: 0.16 }, { x: 0.06, y: 0.06 }], 0.02, BLACK);
    on.line([{ x: 0.08, y: 0.06 }, { x: 0.24, y: 0.065 }, { x: 0.36, y: 0.035 }], 0.085, BLACK);
    on.line([{ x: 0.12, y: 0.06 }, { x: 0.24, y: 0.065 }, { x: 0.35, y: 0.038 }], 0.034, YELLOW);
    on.dot({ x: 0, y: 0.26 }, 0.032, BLACK);
  },

  party(on) {
    const side = (t, way) => ({ x: way * 0.145 * (1 - t), y: 0.1 + t * 0.4 });
    on.shape([side(0, -1), side(0, 1), side(1, 1)], PINK, 0);
    for (const t of [0.12, 0.5]) on.shape([side(t, -1), side(t, 1), side(t + 0.18, 1), side(t + 0.18, -1)], YELLOW, 0);
    on.line([side(0, -1), side(0, 1), side(1, 1)], LINE, BLACK, true);
    on.dot({ x: 0, y: 0.51 }, 0.075, BLACK);
    on.dot({ x: 0, y: 0.51 }, 0.045, WHITE);
  },

  propeller(on, { spin }) {
    const top = dome(0.18, 0.17, 0.06);
    on.shape([...top.slice(0, 8), { x: 0, y: 0.05 }, { x: -0.18, y: 0.05 }], GREEN, 0);
    on.shape([{ x: 0, y: 0.05 }, ...top.slice(7), { x: 0.18, y: 0.05 }], ORANGE, 0);
    on.line([...top, { x: 0.18, y: 0.05 }, { x: -0.18, y: 0.05 }], LINE, BLACK, true);
    on.line([{ x: 0, y: 0.24 }, { x: 0, y: 0.32 }], 0.035, BLACK);
    // Seen from the side, blades that go round get shorter and longer.
    const reach = 0.24 * Math.cos(spin);
    for (const [way, tint] of [[-1, YELLOW], [1, BLUE]]) {
      const blade = [{ x: 0, y: 0.33 }, { x: way * reach * 0.5, y: 0.35 }, { x: way * reach, y: 0.335 }];
      on.line(blade, 0.085, BLACK);
      on.line(blade, 0.038, tint);
    }
    on.dot({ x: 0, y: 0.335 }, 0.034, BLACK);
  },

  crown(on) {
    const points = [{ x: -0.18, y: 0.07 }, { x: 0.18, y: 0.07 }, { x: 0.24, y: 0.33 }, { x: 0.11, y: 0.2 }, { x: 0, y: 0.37 }, { x: -0.11, y: 0.2 }, { x: -0.24, y: 0.33 }];
    on.shape(points, GOLD, LINE, { x: 0, y: 0.12 });
    for (const [x, tint] of [[-0.09, BLUE], [0, PINK], [0.09, GREEN]]) on.dot({ x, y: 0.135 }, 0.026, tint);
  },

  sprout(on, { bounce }) {
    const top = { x: 0.02 - bounce, y: 0.36 };
    on.line([{ x: 0, y: 0.18 }, { x: 0.02, y: 0.27 }, top], 0.05, BLACK);
    for (const [way, up] of [[-1, 0.07], [1, 0.11]]) {
      const leaf = [[0, 0], [0.06, 0.07], [0.15, 0.085], [0.21, 0.04], [0.14, -0.01], [0.06, -0.02]];
      on.shape(leaf.map(([x, y]) => ({ x: top.x + way * x, y: top.y + y + x * (up - 0.07) - bounce })), LEAF, LINE);
    }
  },

  bobble(on) {
    on.shape([...dome(0.19, 0.21, 0.07), { x: 0.19, y: 0.06 }, { x: -0.19, y: 0.06 }], RED, LINE);
    const brim = [{ x: -0.18, y: 0.07 }, { x: 0, y: 0.09 }, { x: 0.18, y: 0.07 }];
    on.line(brim, 0.13, BLACK);
    on.line(brim, 0.07, WHITE);
    on.dot({ x: 0, y: 0.32 }, 0.09, BLACK);
    on.dot({ x: 0, y: 0.32 }, 0.055, WHITE);
  },

  ears(on) {
    for (const way of [-1, 1]) {
      const ear = (s) => [{ x: way * 0.1 - 0.075 * s, y: 0.21 - 0.05 * s }, { x: way * 0.1 + 0.075 * s, y: 0.21 - 0.05 * s }, { x: way * (0.1 + 0.05 * s), y: 0.21 + 0.15 * s }];
      on.shape(ear(1), ORANGE, LINE);
      on.shape(ear(0.42), PINK, 0);
    }
  },

  chef(on) {
    for (const [x, y, r] of [[-0.13, 0.31, 0.115], [0.13, 0.31, 0.115], [0, 0.36, 0.135]]) on.dot({ x, y }, r, BLACK);
    for (const [x, y, r] of [[-0.13, 0.31, 0.07], [0.13, 0.31, 0.07], [0, 0.36, 0.09]]) on.dot({ x, y }, r, WHITE);
    on.shape([{ x: -0.16, y: 0.08 }, { x: 0.16, y: 0.08 }, { x: 0.15, y: 0.27 }, { x: -0.15, y: 0.27 }], WHITE, 0);
    on.line([{ x: -0.15, y: 0.27 }, { x: -0.16, y: 0.08 }, { x: 0.16, y: 0.08 }, { x: 0.15, y: 0.27 }], LINE, BLACK);
    on.line([{ x: -0.14, y: 0.17 }, { x: 0.14, y: 0.17 }], 0.025, PRINT);
  },

  frog(on) {
    for (const x of [-0.1, 0.12]) on.dot({ x, y: 0.26 }, 0.105, BLACK);
    on.shape([...dome(0.2, 0.18, 0.06), { x: 0.2, y: 0.03 }, { x: -0.2, y: 0.03 }], GREEN, LINE);
    for (const x of [-0.1, 0.12]) {
      on.dot({ x, y: 0.26 }, 0.075, WHITE);
      on.dot({ x: x + 0.025, y: 0.265 }, 0.036, BLACK);
    }
    on.line([{ x: -0.04, y: 0.1 }, { x: 0.05, y: 0.075 }, { x: 0.16, y: 0.11 }], 0.025, BLACK);
  },

  grad(on, { bounce }) {
    on.shape([{ x: -0.16, y: 0.05 }, { x: 0.16, y: 0.05 }, { x: 0.15, y: 0.2 }, { x: -0.15, y: 0.2 }], NAVY, LINE);
    on.shape([{ x: -0.3, y: 0.22 }, { x: 0, y: 0.14 }, { x: 0.3, y: 0.22 }, { x: 0, y: 0.31 }], NAVY, LINE);
    const tassel = [{ x: 0, y: 0.225 }, { x: -0.22, y: 0.2 }, { x: -0.23, y: 0.09 + bounce }];
    on.line(tassel, 0.028, YELLOW);
    on.dot(tassel[2], 0.045, BLACK);
    on.dot(tassel[2], 0.028, YELLOW);
  },

  cowboy(on) {
    on.shape([{ x: -0.15, y: 0.1 }, { x: 0.15, y: 0.1 }, { x: 0.14, y: 0.33 }, { x: 0.07, y: 0.37 }, { x: 0, y: 0.32 }, { x: -0.07, y: 0.37 }, { x: -0.14, y: 0.33 }], BROWN, LINE);
    on.line([{ x: -0.13, y: 0.165 }, { x: 0.13, y: 0.165 }], 0.04, YELLOW);
    const brim = [{ x: -0.34, y: 0.17 }, { x: -0.24, y: 0.1 }, { x: 0, y: 0.075 }, { x: 0.24, y: 0.1 }, { x: 0.34, y: 0.17 }];
    on.line(brim, 0.11, BLACK);
    on.line(brim, 0.05, BROWN);
  },

  pirate(on) {
    on.shape([{ x: -0.32, y: 0.1 }, { x: 0, y: 0.05 }, { x: 0.32, y: 0.1 }, { x: 0.2, y: 0.24 }, { x: 0.09, y: 0.36 }, { x: -0.09, y: 0.36 }, { x: -0.2, y: 0.24 }], NAVY, LINE, { x: 0, y: 0.16 });
    for (const way of [-1, 1]) on.line([{ x: way * -0.08, y: 0.1 }, { x: way * 0.08, y: 0.16 }], 0.026, WHITE);
    on.dot({ x: 0, y: 0.215 }, 0.07, WHITE);
    for (const x of [-0.025, 0.03]) on.dot({ x, y: 0.215 }, 0.018, BLACK);
  },

  top(on) {
    on.shape([{ x: -0.14, y: 0.1 }, { x: 0.14, y: 0.1 }, { x: 0.17, y: 0.46 }, { x: -0.17, y: 0.46 }], NAVY, LINE);
    on.line([{ x: -0.12, y: 0.18 }, { x: 0.12, y: 0.18 }], 0.07, RED);
    const brim = [{ x: -0.26, y: 0.11 }, { x: 0, y: 0.09 }, { x: 0.26, y: 0.11 }];
    on.line(brim, 0.095, BLACK);
    on.line(brim, 0.035, NAVY);
  },

  viking(on) {
    for (const way of [-1, 1]) {
      const horn = [[0.14, 0.09], [0.15, 0.2], [0.24, 0.22], [0.27, 0.4], [0.36, 0.24], [0.31, 0.12]];
      on.shape(horn.map(([x, y]) => ({ x: way * x, y })), CREAM, LINE, { x: way * 0.27, y: 0.2 });
    }
    on.shape([...dome(0.19, 0.2, 0.07), { x: 0.19, y: 0.05 }, { x: -0.19, y: 0.05 }], STEEL, LINE);
    on.line([{ x: -0.16, y: 0.085 }, { x: 0.16, y: 0.085 }], 0.05, GOLD);
    on.line([{ x: 0, y: 0.09 }, { x: 0, y: 0.23 }], 0.05, GOLD);
  },

  wizard(on) {
    on.shape([{ x: -0.17, y: 0.1 }, { x: 0.17, y: 0.1 }, { x: 0.05, y: 0.34 }, { x: -0.12, y: 0.5 }, { x: -0.08, y: 0.33 }], PURPLE, LINE, { x: 0, y: 0.2 });
    for (const [x, y, r] of [[-0.05, 0.19, 0.034], [0.07, 0.17, 0.024], [0, 0.3, 0.026]]) on.dot({ x, y }, r, YELLOW);
    const brim = [{ x: -0.3, y: 0.07 }, { x: 0, y: 0.095 }, { x: 0.3, y: 0.07 }];
    on.line(brim, 0.105, BLACK);
    on.line(brim, 0.045, PURPLE);
  },

  halo(on, { time, bounce }) {
    const y = 0.36 + Math.sin(time * 2.4) * 0.015 - bounce;
    const ring = Array.from({ length: 25 }, (_, i) => ({ x: Math.cos((i / 12) * Math.PI) * 0.18, y: y + Math.sin((i / 12) * Math.PI) * 0.055 }));
    on.curve(ring, 0.1, BLACK);
    on.curve(ring, 0.045, YELLOW);
  },

  fishbowl(on) {
    const arc = (r, from, to) => Array.from({ length: 25 }, (_, i) => ({ x: Math.cos(from + ((to - from) * i) / 24) * r, y: 0.03 + Math.sin(from + ((to - from) * i) / 24) * r }));
    on.curve(arc(0.31, -1.1, Math.PI + 1.1), 0.065, BLACK);
    on.curve(arc(0.31, -1.05, Math.PI + 1.05), 0.024, SKY);
    on.line([{ x: -0.15, y: -0.25 }, { x: 0.15, y: -0.25 }], 0.12, BLACK);
    on.line([{ x: -0.15, y: -0.25 }, { x: 0.15, y: -0.25 }], 0.06, STEEL);
    on.curve(arc(0.245, 1.9, 2.6), 0.035, SKY);
  },

  bunny(on, { bounce }) {
    const straight = [{ x: -0.07, y: 0.15 }, { x: -0.1, y: 0.28 }, { x: -0.12 - bounce, y: 0.43 }];
    const floppy = [{ x: 0.06, y: 0.15 }, { x: 0.07, y: 0.28 }, { x: 0.12, y: 0.37 }, { x: 0.21, y: 0.38 }, { x: 0.27, y: 0.3 - bounce }, { x: 0.28, y: 0.22 - bounce * 1.5 }];
    for (const ear of [straight, floppy]) {
      on.tube(ear, 0.16, WHITE);
      on.curve(ear.slice(1), 0.035, PINK);
    }
  },

  santa(on, { bounce }) {
    const tip = { x: -0.33, y: 0.14 - bounce };
    on.shape([{ x: -0.18, y: 0.08 }, { x: 0.18, y: 0.08 }, { x: 0.14, y: 0.24 }, { x: 0.03, y: 0.36 }, { x: -0.12, y: 0.38 }, { x: -0.27, y: 0.29 }, tip, { x: -0.24, y: 0.19 }, { x: -0.16, y: 0.23 }], RED, LINE, { x: -0.08, y: 0.3 });
    on.tube([{ x: -0.18, y: 0.07 }, { x: 0, y: 0.09 }, { x: 0.18, y: 0.07 }], 0.14, WHITE);
    on.ball(tip, 0.085, WHITE);
  },

  antlers(on) {
    for (const way of [-1, 1]) {
      const branches = [[[0.06, 0.16], [0.13, 0.3], [0.17, 0.47]], [[0.11, 0.26], [0.2, 0.28], [0.27, 0.36]], [[0.15, 0.38], [0.08, 0.42], [0.06, 0.48]]];
      const lines = branches.map((branch) => branch.map(([x, y]) => ({ x: way * x, y })));
      for (const line of lines) on.line(line, 0.09, BLACK);
      for (const line of lines) on.line(line, 0.04, BROWN);
    }
  },

  witch(on, { bounce }) {
    const tip = { x: 0.25, y: 0.42 + bounce };
    on.shape([{ x: -0.16, y: 0.1 }, { x: 0.16, y: 0.1 }, { x: 0.09, y: 0.28 }, { x: 0.1, y: 0.4 }, tip, { x: 0.06, y: 0.5 }, { x: -0.06, y: 0.4 }], DUSK, LINE, { x: 0.03, y: 0.42 });
    on.line([{ x: -0.115, y: 0.17 }, { x: 0.115, y: 0.17 }], 0.065, ORANGE);
    on.line([{ x: 0, y: 0.135 }, { x: 0.07, y: 0.135 }, { x: 0.07, y: 0.205 }, { x: 0, y: 0.205 }], 0.022, YELLOW, true);
    on.tube([{ x: -0.36, y: 0.03 }, { x: -0.2, y: 0.09 }, { x: 0, y: 0.095 }, { x: 0.2, y: 0.09 }, { x: 0.36, y: 0.06 }], 0.12, DUSK);
  },

  roast(on) {
    on.shape(oval(0, 0.115, 0.32, 0.07), WHITE, LINE * 0.8);
    on.shape([...dome(0.22, 0.24, 0.13), { x: 0, y: 0.11 }], ROAST, LINE);
    for (const way of [-1, 1]) {
      const [thigh, knee, end] = [{ x: way * 0.1, y: 0.2 }, { x: way * 0.21, y: 0.29 }, { x: way * 0.31, y: 0.39 }];
      on.line([knee, end], 0.085, BLACK);
      on.ball(end, 0.055, WHITE);
      on.line([knee, end], 0.03, WHITE);
      on.tube([thigh, knee], 0.17, ROAST);
    }
    on.curve([{ x: -0.07, y: 0.31 }, { x: 0, y: 0.325 }, { x: 0.05, y: 0.315 }], 0.025, CREAM);
  },

  tree(on, { time }) {
    for (const [y, half, tall] of [[0.09, 0.22, 0.2], [0.2, 0.17, 0.17], [0.3, 0.12, 0.16]]) {
      on.shape([{ x: -half, y }, { x: half, y }, { x: 0, y: y + tall }], PINE, LINE);
    }
    const blink = Math.floor(time * 2.5);
    [[-0.12, 0.125], [0, 0.135], [0.12, 0.125], [-0.06, 0.235], [0.06, 0.235], [0, 0.335]].forEach(([x, y], i) => on.dot({ x, y }, 0.024, BULBS[(i + blink) % 3]));
    const star = Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI * (0.5 + i / 5);
      return { x: Math.cos(a) * (i % 2 ? 0.035 : 0.08), y: 0.47 + Math.sin(a) * (i % 2 ? 0.035 : 0.08) };
    });
    on.shape(star, YELLOW, LINE * 0.7);
  },

  friedegg(on, { bounce }) {
    const edge = [[-0.25, 0.07], [-0.21, 0.19], [-0.07, 0.245], [0.08, 0.245], [0.21, 0.18], [0.28, 0.06], [0.2, 0.03], [0.13, 0.11], [0.04, 0.1], [-0.05, 0.12], [-0.12, 0.05], [-0.2, 0.01]];
    on.shape(edge.map(([x, y]) => ({ x, y })), WHITE, LINE, { x: 0, y: 0.18 });
    const yolk = dome(0.095, 0.095 + bounce, 0.2);
    on.shape(yolk, YELLOW, LINE * 0.8);
    on.dot({ x: 0.03, y: 0.25 + bounce * 0.5 }, 0.018, WHITE);
  },

  cone(on) {
    const side = (t, way) => ({ x: way * (0.15 - 0.11 * t), y: 0.13 + t * 0.36 });
    on.shape([side(0, -1), side(0, 1), side(1, 1), side(1, -1)], ORANGE, 0);
    for (const t of [0.22, 0.6]) on.shape([side(t, -1), side(t, 1), side(t + 0.2, 1), side(t + 0.2, -1)], WHITE, 0);
    on.line([side(0, -1), side(0, 1), side(1, 1), side(1, -1)], LINE, BLACK, true);
    on.shape([{ x: -0.24, y: 0.055 }, { x: 0.24, y: 0.055 }, { x: 0.24, y: 0.145 }, { x: -0.24, y: 0.145 }], ORANGE, LINE * 0.8);
  },

  antennae(on, { time, bounce }) {
    for (const way of [-1, 1]) {
      const end = { x: way * 0.17 + Math.sin(time * 3 + way) * 0.012, y: 0.42 - bounce * 1.4 };
      on.curve([{ x: way * 0.06, y: 0.16 }, { x: way * 0.08, y: 0.27 }, { x: way * 0.12, y: 0.35 - bounce }, end], 0.045, BLACK);
      on.ball(end, 0.08, LEAF);
      on.dot({ x: end.x + 0.012, y: end.y + 0.016 }, 0.014, WHITE);
    }
    on.tube([{ x: -0.13, y: 0.11 }, { x: -0.07, y: 0.16 }, { x: 0, y: 0.175 }, { x: 0.07, y: 0.16 }, { x: 0.13, y: 0.11 }], 0.1, LEAF);
  },

  duck(on) {
    on.shape([[-0.27, 0.29], [-0.2, 0.17], [-0.08, 0.12], [0.1, 0.12], [0.2, 0.19], [0.17, 0.28], [0, 0.27], [-0.14, 0.24]].map(([x, y]) => ({ x, y })), YELLOW, LINE, { x: 0, y: 0.2 });
    on.shape([{ x: 0.18, y: 0.4 }, { x: 0.3, y: 0.37 }, { x: 0.29, y: 0.33 }, { x: 0.18, y: 0.32 }], ORANGE, LINE * 0.8);
    on.ball({ x: 0.11, y: 0.37 }, 0.125, YELLOW);
    on.shape([{ x: 0.03, y: 0.28 }, { x: 0.17, y: 0.28 }, { x: 0.15, y: 0.2 }, { x: 0.02, y: 0.2 }], YELLOW, 0);
    on.dot({ x: 0.145, y: 0.4 }, 0.022, BLACK);
    on.curve([{ x: -0.13, y: 0.2 }, { x: -0.06, y: 0.165 }, { x: 0.02, y: 0.18 }], 0.025, BLACK);
  },

  octopus(on, { time, bounce }) {
    [-0.2, -0.11, 0.02, 0.14, 0.21].forEach((x, i) => {
      const wave = Math.sin(time * 3 + i * 1.7) * 0.02;
      const long = i === 2 ? 0.06 : 0.2 - Math.abs(x) * 0.2; // the one over the eyes is short
      on.tube([{ x: x * 0.8, y: 0.14 }, { x: x * 1.15, y: 0.14 - long * 0.5 }, { x: x * 1.2 + wave, y: 0.13 - long - bounce }, { x: x * 1.45 + wave, y: 0.12 - long - bounce }], 0.095, CORAL);
    });
    on.shape([[-0.2, 0.12], [-0.17, 0.2], [-0.2, 0.31], [-0.14, 0.42], [0, 0.47], [0.14, 0.42], [0.2, 0.31], [0.17, 0.2], [0.2, 0.12]].map(([x, y]) => ({ x, y })), CORAL, LINE);
    for (const x of [0, 0.12]) {
      on.dot({ x, y: 0.27 }, 0.046, WHITE);
      on.dot({ x: x + 0.015, y: 0.265 }, 0.026, BLACK);
    }
  },

  ufo(on, { time, bounce }) {
    const y = 0.33 + Math.sin(time * 2.1) * 0.02 - bounce;
    const glass = dome(0.12, 0.14, y + 0.03);
    on.shape(glass, SKY, 0);
    on.dot({ x: 0, y: y + 0.07 }, 0.055, LEAF);
    for (const x of [-0.018, 0.026]) on.dot({ x, y: y + 0.08 }, 0.014, BLACK);
    on.line(glass, LINE * 0.8, BLACK);
    on.shape(oval(0, y, 0.29, 0.075), STEEL, LINE);
    const blink = Math.floor(time * 5);
    [-0.18, -0.06, 0.06, 0.18].forEach((x, i) => on.dot({ x, y: y - 0.012 }, 0.024, (i + blink) % 4 ? CREAM : RED));
  },
};
