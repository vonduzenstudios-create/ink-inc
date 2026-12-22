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

const LINE = 0.05;

/** Points along a round top, from the back to the front. */
const dome = (rx, ry, y, count = 14) =>
  Array.from({ length: count + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / count);
    return { x: Math.cos(a) * rx, y: y + Math.sin(a) * ry };
  });

/**
 * Hats. Each is drawn with a Stencil whose origin is the middle of the head, which has a radius of
 * 0.17. x is forward and y is out through the top. `spin` turns faster the faster the player moves.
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
};
