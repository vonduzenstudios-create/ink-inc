import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { Cloth } from './cloth.js';

const color = (hex) => new THREE.Color(hex);
const BLACK = color(INK);
const TEAL = color(0x2fa99b);
const CREAM = color(0xffefc9);
const TOWEL = color(0xfffefa);
const STRIPE = color(0x4c9be8);
const PURPLE = color(0x8d5be0);
const PACK = color(0xf08a3c);
const POCKET = color(0xffcf6b);

const LINE = 0.05;

/** The two edges of a strip of cloth that is `width(t)` wide, there and back. */
function strip(nodes, width) {
  const last = nodes.length - 1;
  const side = (way) =>
    nodes.map((p, i) => {
      const a = nodes[Math.max(0, i - 1)];
      const b = nodes[Math.min(last, i + 1)];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const half = (width(i / last) / 2) * way;
      return { x: p.x - ((b.y - a.y) / length) * half, y: p.y + ((b.x - a.x) / length) * half };
    });
  return [side(1), side(-1)];
}

/** Cloth with stripes across, which are the pieces of it that `isStripe(i)` picks. */
function drawStrip(on, nodes, width, plain, stripe, isStripe) {
  const [left, right] = strip(nodes, width);
  for (let i = 0; i + 1 < nodes.length; i++) {
    on.shape([left[i], left[i + 1], right[i + 1], right[i]], isStripe(i) ? stripe : plain, 0);
  }
  on.line([...left, ...right.reverse()], LINE, BLACK, true);
}

/**
 * Things to wear. `behind` is drawn before the figure and `front` after it, with a Stencil whose origin
 * is between the shoulders. x is forward and y runs up along the back. `cloth` makes what hangs loose
 * from a place there; draw it with on.free, because it goes its own way.
 */
export const CLOTHES = {
  bowtie: {
    front(on) {
      for (const way of [-1, 1]) on.shape([{ x: 0.03, y: 0.1 }, { x: 0.03 + way * 0.14, y: 0.185 }, { x: 0.03 + way * 0.14, y: 0.015 }], PURPLE, LINE);
      on.dot({ x: 0.03, y: 0.1 }, 0.045, BLACK);
      on.dot({ x: 0.03, y: 0.1 }, 0.022, PURPLE);
    },
  },

  backpack: {
    behind(on, { bounce }) {
      const y = bounce;
      const box = (x, top, w, h, r = 0.05) => [[r, 0], [w - r, 0], [w, -r], [w, r - h], [w - r, -h], [r, -h], [0, r - h], [0, -r]].map(([dx, dy]) => ({ x: x + dx, y: top + dy + y }));
      on.line([{ x: -0.2, y: 0.07 + y }, { x: -0.17, y: 0.14 + y }, { x: -0.12, y: 0.07 + y }], 0.04, BLACK);
      on.shape(box(-0.33, 0.08, 0.32, 0.42, 0.08), PACK, LINE);
      on.shape(box(-0.37, -0.14, 0.24, 0.17), POCKET, LINE * 0.8);
    },
  },

  scarf: {
    cloth: () => new Cloth({ x: -0.06, y: 0.09, count: 9, length: 0.72 }),
    behind(on, { cloth }) {
      drawStrip(on.free, cloth.nodes, (t) => 0.12 + t * 0.03, TEAL, CREAM, (i) => i % 3 === 2);
    },
    front(on) {
      const wrap = [{ x: -0.09, y: 0.11 }, { x: 0, y: 0.075 }, { x: 0.1, y: 0.1 }];
      on.line(wrap, 0.16, BLACK);
      on.line(wrap, 0.085, TEAL);
    },
  },

  cape: {
    cloth: () => new Cloth({ x: -0.05, y: 0.06, count: 9, length: 0.82 }),
    behind(on, { cloth }) {
      drawStrip(on.free, cloth.nodes, (t) => 0.1 + 0.26 * Math.sin(t * 1.5), TOWEL, STRIPE, (i) => i === 5 || i === 6);
    },
    front(on) {
      on.line([{ x: -0.07, y: 0.07 }, { x: 0.06, y: 0.06 }], 0.09, BLACK);
      on.line([{ x: -0.06, y: 0.07 }, { x: 0.05, y: 0.06 }], 0.038, TOWEL);
    },
  },
};
