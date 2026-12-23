import * as THREE from 'three';
import { INK, PAPER } from '../art/palette.js';

const color = (hex) => new THREE.Color(hex);
const BLACK = color(INK);
const WHITE = color(PAPER);
const RED = color(0xf0353d);
const CYAN = color(0x2fb8e8);
const BROWN = color(0x9a5a2c);
const SHINE = color(0x7f8aa8);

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
};
