import * as THREE from 'three';
import { INK, PAPER } from '../art/palette.js';

const color = (hex) => new THREE.Color(hex);
const BLACK = color(INK);
const WHITE = color(PAPER);
const RED = color(0xf0353d);
const CYAN = color(0x2fb8e8);
const BROWN = color(0x9a5a2c);
const SHINE = color(0x7f8aa8);
const PINK = color(0xff7ac2);
const SKIN = color(0xf7b98f);
const GLASS = color(0xb5e4f7);
const ORANGE = color(0xff8a3c);
const RIDGE = color(0xd9661f);
const GLOW = color(0xffe25a);
const SHADE = color(0xd5dfeb);

/**
 * Things on the face, under any hat. Each is drawn with a Stencil as in hats.js, but a low roof
 * doesn't press them. The figure looks to +x, and its head is paper inside a radius of 0.12.
 */
export const FACES = {
  nose(on) {
    on.dot({ x: 0.2, y: -0.01 }, 0.1, BLACK);
    on.dot({ x: 0.2, y: -0.01 }, 0.065, RED);
    on.dot({ x: 0.18, y: 0.02 }, 0.018, WHITE);
  },

  moustache(on) {
    for (const [width, tint] of [[0.105, BLACK], [0.05, BROWN]]) {
      on.line([{ x: 0.13, y: -0.05 }, { x: 0.06, y: -0.085 }, { x: -0.01, y: -0.07 }, { x: -0.05, y: -0.02 }], width, tint);
      on.line([{ x: 0.13, y: -0.05 }, { x: 0.21, y: -0.085 }, { x: 0.27, y: -0.05 }, { x: 0.29, y: 0.01 }], width, tint);
    }
  },

  patch(on) {
    on.line([{ x: -0.13, y: 0.13 }, { x: 0.06, y: 0.02 }, { x: 0.15, y: -0.08 }], 0.03, BLACK);
    on.shape([{ x: 0, y: 0.07 }, { x: 0.13, y: 0.08 }, { x: 0.12, y: -0.03 }, { x: 0.065, y: -0.07 }, { x: 0.01, y: -0.03 }], BLACK, 0.03);
  },

  shades(on) {
    on.line([{ x: -0.16, y: 0.04 }, { x: 0.02, y: 0.045 }], 0.04, BLACK);
    on.shape([{ x: -0.01, y: 0.08 }, { x: 0.24, y: 0.08 }, { x: 0.21, y: -0.04 }, { x: 0.14, y: -0.06 }, { x: 0.04, y: -0.05 }], BLACK, 0.035);
    on.line([{ x: 0.06, y: 0.045 }, { x: 0.1, y: -0.02 }], 0.026, SHINE);
    on.line([{ x: 0.12, y: 0.045 }, { x: 0.145, y: 0.005 }], 0.02, SHINE);
  },

  threed(on) {
    on.line([{ x: -0.16, y: 0.03 }, { x: 0, y: 0.03 }], 0.045, BLACK);
    on.shape([{ x: -0.04, y: 0.095 }, { x: 0.27, y: 0.095 }, { x: 0.27, y: -0.065 }, { x: -0.04, y: -0.065 }], WHITE, 0.04);
    on.shape([{ x: -0.01, y: 0.06 }, { x: 0.1, y: 0.06 }, { x: 0.1, y: -0.03 }, { x: -0.01, y: -0.03 }], RED, 0);
    on.shape([{ x: 0.14, y: 0.06 }, { x: 0.24, y: 0.06 }, { x: 0.24, y: -0.03 }, { x: 0.14, y: -0.03 }], CYAN, 0);
  },

  googly(on, { bounce, spin }) {
    const middle = { x: 0.08, y: 0.03 };
    on.dot(middle, 0.135, BLACK);
    on.dot(middle, 0.1, WHITE);
    on.dot({ x: middle.x + Math.sin(spin * 0.7) * 0.045, y: middle.y - 0.035 + Math.max(-0.01, Math.min(0.08, bounce * 1.3)) }, 0.05, BLACK);
  },

  whiskers(on) {
    for (const [y, end] of [[-0.03, 0.02], [-0.055, -0.06], [-0.08, -0.14]]) on.line([{ x: 0.1, y }, { x: -0.1, y: end }], 0.018, BLACK);
    on.shape([{ x: 0.09, y: -0.08 }, { x: 0.18, y: -0.08 }, { x: 0.175, y: -0.18 }, { x: 0.095, y: -0.18 }], WHITE, 0.03);
    on.line([{ x: 0.135, y: -0.09 }, { x: 0.135, y: -0.17 }], 0.016, BLACK);
    on.shape([{ x: 0.11, y: 0.03 }, { x: 0.23, y: 0.03 }, { x: 0.17, y: -0.05 }], PINK, 0.04);
  },

  fangs(on) {
    on.line([{ x: -0.03, y: -0.02 }, { x: 0.05, y: -0.055 }, { x: 0.18, y: -0.04 }], 0.035, BLACK);
    for (const x of [0.035, 0.135]) on.shape([{ x: x - 0.032, y: -0.05 }, { x: x + 0.032, y: -0.05 }, { x: x + 0.005, y: -0.17 }], WHITE, 0.028);
    on.dot({ x: 0.14, y: -0.205 }, 0.024, RED);
  },

  disguise(on) {
    on.line([{ x: -0.16, y: 0.05 }, { x: 0, y: 0.05 }], 0.035, BLACK);
    on.line([{ x: 0.02, y: 0.15 }, { x: 0.13, y: 0.165 }], 0.045, BROWN);
    on.dot({ x: 0.07, y: 0.045 }, 0.1, BLACK);
    on.dot({ x: 0.07, y: 0.045 }, 0.066, WHITE);
    on.dot({ x: 0.09, y: 0.04 }, 0.025, BLACK);
    for (const [width, tint] of [[0.1, BLACK], [0.048, BROWN]]) on.line([{ x: 0.06, y: -0.12 }, { x: 0.15, y: -0.085 }, { x: 0.25, y: -0.12 }], width, tint);
    on.shape([{ x: 0.15, y: 0.07 }, { x: 0.21, y: 0.06 }, { x: 0.29, y: -0.03 }, { x: 0.25, y: -0.08 }, { x: 0.15, y: -0.075 }], SKIN, 0.04);
  },

  snorkel(on) {
    const pipe = [{ x: 0.1, y: -0.12 }, { x: 0, y: -0.17 }, { x: -0.13, y: -0.15 }, { x: -0.2, y: -0.06 }, { x: -0.21, y: 0.06 }, { x: -0.21, y: 0.2 }];
    on.tube(pipe, 0.11, ORANGE);
    on.line([{ x: -0.21, y: 0.14 }, { x: -0.21, y: 0.2 }], 0.042, RED);
    on.line([{ x: -0.16, y: 0.05 }, { x: 0, y: 0.05 }], 0.045, BLACK);
    on.shape([{ x: -0.01, y: 0.11 }, { x: 0.2, y: 0.11 }, { x: 0.23, y: 0.03 }, { x: 0.19, y: -0.07 }, { x: 0.02, y: -0.06 }], GLASS, 0.055);
    on.line([{ x: 0.05, y: 0.07 }, { x: 0.09, y: 0 }], 0.026, WHITE);
  },

  beard(on, { bounce }) {
    const edge = [[-0.13, 0], [-0.04, -0.06], [0.17, -0.05], [0.215, -0.12], [0.2, -0.2], [0.165, -0.27], [0.12, -0.33], [0.06, -0.4], [0, -0.34], [-0.05, -0.3], [-0.1, -0.24], [-0.14, -0.16], [-0.16, -0.07]];
    on.shape(edge.map(([x, y]) => ({ x, y: y < -0.2 ? y - bounce : y })), WHITE, 0.05, { x: 0.04, y: -0.17 });
    for (const x of [-0.05, 0.04, 0.12]) on.curve([{ x, y: -0.16 }, { x: x + 0.01, y: -0.22 }, { x: x * 0.8 + 0.02, y: -0.27 }], 0.022, SHADE);
    for (const [width, tint] of [[0.1, BLACK], [0.05, WHITE]]) on.line([{ x: 0.03, y: -0.09 }, { x: 0.14, y: -0.045 }, { x: 0.25, y: -0.09 }], width, tint);
  },

  jack(on, { time }) {
    const round = (rx, ry) => Array.from({ length: 22 }, (_, i) => ({ x: 0.01 + Math.cos((i / 11) * Math.PI) * rx, y: Math.sin((i / 11) * Math.PI) * ry }));
    on.shape(round(0.245, 0.195), ORANGE, 0.055);
    for (const x of [-0.16, -0.06]) on.curve([{ x: x * 0.6, y: 0.165 }, { x, y: 0.05 }, { x, y: -0.06 }, { x: x * 0.6, y: -0.165 }], 0.02, RIDGE);
    const light = GLOW.clone().lerp(ORANGE, 0.12 + 0.12 * Math.sin(time * 9) * Math.sin(time * 5.3));
    for (const x of [0.02, 0.16]) on.shape([{ x: x - 0.045, y: 0.02 }, { x: x + 0.045, y: 0.02 }, { x: x + 0.005, y: 0.1 }], light, 0.022);
    on.shape([[-0.06, -0.04], [0.01, -0.07], [0.05, -0.035], [0.09, -0.07], [0.13, -0.035], [0.21, -0.045], [0.16, -0.12], [0.06, -0.135], [-0.02, -0.105]].map(([x, y]) => ({ x, y })), light, 0.022, { x: 0.08, y: -0.095 });
  },
};
