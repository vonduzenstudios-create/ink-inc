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

const RED = color(0xe5484d);
const GOLD = color(0xf6b92c);
const GREEN = color(0x5fb84c);
const MOSS = color(0x3f8f3a);
const BROWN = color(0xb87a45);
const SHADE = color(0xcfe0f2);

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

  tie: {
    front(on, { bounce }) {
      const end = -0.33 + bounce * 0.6;
      on.shape([{ x: 0.02, y: 0.06 }, { x: 0.075, y: 0.06 }, { x: 0.13, y: end + 0.07 }, { x: 0.075, y: end }, { x: 0.01, y: end + 0.07 }], RED, LINE * 0.9);
      for (const y of [-0.06, -0.16]) on.line([{ x: 0.035, y: y - 0.02 + bounce * 0.3 }, { x: 0.095, y: y + 0.02 + bounce * 0.3 }], 0.026, POCKET);
      on.shape([{ x: -0.01, y: 0.12 }, { x: 0.1, y: 0.12 }, { x: 0.075, y: 0.05 }, { x: 0.02, y: 0.05 }], RED, LINE * 0.9);
    },
  },

  medal: {
    front(on, { bounce }) {
      const y = -0.2 + bounce;
      on.line([{ x: -0.07, y: 0.1 }, { x: 0.075, y: y + 0.06 }, { x: 0.11, y: 0.1 }], 0.085, BLACK);
      on.line([{ x: -0.07, y: 0.1 }, { x: 0.075, y: y + 0.06 }, { x: 0.11, y: 0.1 }], 0.04, STRIPE);
      on.dot({ x: 0.08, y }, 0.115, BLACK);
      on.dot({ x: 0.08, y }, 0.08, GOLD);
      on.dot({ x: 0.08, y }, 0.035, CREAM);
    },
  },

  pencils: {
    behind(on, { bounce }) {
      const pencil = (x, tall, tint) => {
        const at = (dx, y) => ({ x: x + dx - y * 0.35, y: y + bounce });
        on.shape([at(-0.035, -0.1), at(0.035, -0.1), at(0.035, tall - 0.09), at(-0.035, tall - 0.09)], tint, LINE * 0.8);
        on.shape([at(-0.035, tall - 0.09), at(0.035, tall - 0.09), at(0, tall)], CREAM, LINE * 0.7);
        on.dot(at(0, tall - 0.01), 0.022, BLACK);
      };
      pencil(-0.25, 0.3, STRIPE);
      pencil(-0.07, 0.34, RED);
      pencil(-0.16, 0.42, POCKET);
      on.shape([{ x: -0.3, y: 0.03 }, { x: -0.05, y: 0.07 }, { x: -0.01, y: -0.4 }, { x: -0.18, y: -0.42 }].map((p) => ({ x: p.x, y: p.y + bounce * 0.6 })), BROWN, LINE);
      on.line([{ x: -0.26, y: -0.06 + bounce * 0.6 }, { x: -0.06, y: -0.03 + bounce * 0.6 }], 0.035, CREAM);
    },
    front(on) {
      on.line([{ x: -0.07, y: 0.08 }, { x: 0.07, y: -0.13 }], 0.06, BLACK);
      on.line([{ x: -0.07, y: 0.08 }, { x: 0.07, y: -0.13 }], 0.026, BROWN);
    },
  },

  shell: {
    behind(on) {
      const edge = Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI * (0.5 + i / 12);
        return { x: -0.02 + Math.cos(a) * 0.33, y: -0.17 + Math.sin(a) * 0.31 };
      });
      on.shape(edge, GREEN, LINE * 1.1, { x: -0.03, y: -0.17 });
      on.shape([{ x: -0.13, y: -0.04 }, { x: -0.24, y: -0.1 }, { x: -0.24, y: -0.24 }, { x: -0.13, y: -0.3 }, { x: -0.06, y: -0.17 }], MOSS, 0.03);
      for (const y of [0.02, -0.36]) on.line([{ x: -0.13, y: y < -0.1 ? -0.3 : -0.04 }, { x: -0.15, y: y + (y < -0.1 ? -0.07 : 0.06) }], 0.03, BLACK);
      on.line([{ x: -0.03, y: 0.14 }, { x: -0.03, y: -0.48 }], 0.09, BLACK);
      on.line([{ x: -0.03, y: 0.14 }, { x: -0.03, y: -0.48 }], 0.045, CREAM);
    },
  },

  guitar: {
    behind(on, { bounce }) {
      // Across the back, with its neck up behind the head.
      const at = (along, across) => ({ x: -0.16 - along * 0.6 - across * 0.8, y: -0.22 + along * 0.8 - across * 0.6 + bounce * 0.7 });
      on.line([at(0.1, 0), at(0.6, 0)], 0.105, BLACK);
      on.line([at(0.1, 0), at(0.6, 0)], 0.05, BROWN);
      on.shape([at(0.57, -0.06), at(0.57, 0.06), at(0.71, 0.07), at(0.71, -0.07)], RED, LINE);
      for (const [along, r] of [[-0.12, 0.21], [0.1, 0.165]]) on.dot(at(along, 0), r, BLACK);
      for (const [along, r] of [[-0.12, 0.165], [0.1, 0.12]]) on.dot(at(along, 0), r, PACK);
      on.dot(at(0.05, 0), 0.055, BLACK);
      on.line([at(-0.17, 0), at(0.56, 0)], 0.018, CREAM);
      on.line([at(-0.17, -0.07), at(-0.17, 0.07)], 0.035, BLACK);
    },
    front(on) {
      on.line([{ x: -0.08, y: 0.07 }, { x: 0.07, y: -0.16 }], 0.055, BLACK);
      on.line([{ x: -0.08, y: 0.07 }, { x: 0.07, y: -0.16 }], 0.022, RED);
    },
  },

  tail: {
    cloth: () => new Cloth({ x: -0.03, y: -0.38, count: 9, length: 0.85 }),
    behind(on, { cloth }) {
      const { nodes } = cloth;
      const width = (t) => 0.26 * (1 - t) + 0.035;
      const [left, right] = strip(nodes, width);
      // The spikes are on the side that is away from the legs.
      const side = Math.sign(on.place({ x: 1, y: 0 }).x - on.place({ x: 0, y: 0 }).x) > 0 ? right : left;
      for (let i = 1; i + 1 < nodes.length; i++) {
        const out = { x: side[i].x - nodes[i].x, y: side[i].y - nodes[i].y };
        const long = 0.1 / (Math.hypot(out.x, out.y) || 1);
        const next = { x: (side[i].x + side[i + 1].x) / 2, y: (side[i].y + side[i + 1].y) / 2 };
        const before = { x: (side[i].x + side[i - 1].x) / 2, y: (side[i].y + side[i - 1].y) / 2 };
        on.free.shape([before, { x: side[i].x + out.x * long, y: side[i].y + out.y * long }, next], POCKET, LINE * 0.9);
      }
      drawStrip(on.free, nodes, width, GREEN, MOSS, (i) => i % 2 === 1);
    },
  },

  wings: {
    behind(on, { time, bounce }) {
      const flap = 0.78 + 0.22 * Math.sin(time * 9) - bounce * 2;
      const wing = (reach, up, tint) => {
        const feathers = [[0, 0.06], [-0.26, 0.32], [-0.62, 0.42], [-0.68, 0.26], [-0.58, 0.19], [-0.61, 0.04], [-0.47, 0.01], [-0.46, -0.14], [-0.3, -0.14], [-0.24, -0.25], [-0.03, -0.18]];
        on.shape(feathers.map(([x, y]) => ({ x: x * reach - 0.02, y: y * up })), tint, LINE, { x: -0.28 * reach, y: 0.07 * up });
      };
      wing(flap * 0.95, 1.3, TOWEL);
      wing(flap * 1.2, 1, SHADE);
    },
  },

  rocket: {
    behind(on, { bounce }) {
      const bottle = (x, tint) => {
        const at = (dx, y) => ({ x: x + dx, y: y + bounce });
        on.shape([at(-0.07, -0.3), at(-0.15, -0.42), at(-0.03, -0.36)], RED, LINE * 0.8);
        on.shape([at(-0.085, -0.34), at(0.085, -0.34), at(0.085, 0.06), at(0.03, 0.15), at(-0.03, 0.15), at(-0.085, 0.06)], tint, LINE);
        on.shape([at(-0.08, -0.05), at(0.08, -0.05), at(0.08, -0.2), at(-0.08, -0.2)], TOWEL, 0);
        on.line([at(0, 0.17), at(0, 0.21)], 0.09, BLACK);
        on.line([at(0, 0.17), at(0, 0.21)], 0.045, RED);
      };
      bottle(-0.29, PACK);
      bottle(-0.13, TEAL);
    },
    front(on) {
      on.line([{ x: -0.08, y: 0.06 }, { x: 0.06, y: 0.03 }, { x: 0.05, y: -0.12 }], 0.05, BLACK);
    },
  },
};
