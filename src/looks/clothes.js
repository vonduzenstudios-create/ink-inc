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

const PINK = color(0xff8fb8);
const LILAC = color(0xc9b0f5);
const MINT = color(0x8fe3c0);
const DUSK = color(0x5b4a86);
const STEEL = color(0x8fa9bf);
const PANEL = color(0x3f6fd0);

const LINE = 0.05;
const BULBS = [RED, GOLD, GREEN, STRIPE];

const pairs = (list) => list.map(([x, y]) => ({ x, y }));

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

/** The far half of a swimming ring around the hips, or the near one with a `way` of -1. */
const ringHalf = (way, bounce) =>
  Array.from({ length: 11 }, (_, i) => ({ x: Math.cos((i / 10) * Math.PI) * -0.29, y: -0.36 + bounce + Math.sin((i / 10) * Math.PI) * 0.075 * way }));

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

  basket: {
    behind(on, { bounce }) {
      const lift = (list) => pairs(list).map(({ x, y }) => ({ x, y: y + bounce }));
      on.tube(lift([[-0.37, -0.08], [-0.34, 0.12], [-0.22, 0.2], [-0.1, 0.12], [-0.06, -0.08]]), 0.09, BROWN);
      for (const [x, y, tint] of [[-0.3, -0.04, PINK], [-0.13, -0.04, MINT], [-0.215, -0.01, LILAC]]) {
        const egg = Array.from({ length: 14 }, (_, i) => {
          const a = (i / 7) * Math.PI;
          return { x: x + Math.cos(a) * 0.075, y: y + bounce * 1.6 + Math.sin(a) * (Math.sin(a) > 0 ? 0.115 : 0.08) };
        });
        on.shape(egg, tint, LINE * 0.8);
        on.line([{ x: x - 0.05, y: y + 0.03 + bounce * 1.6 }, { x: x + 0.05, y: y + 0.03 + bounce * 1.6 }], 0.025, TOWEL);
      }
      on.shape(lift([[-0.41, -0.09], [-0.03, -0.09], [-0.07, -0.37], [-0.36, -0.37]]), BROWN, LINE);
      for (const y of [-0.18, -0.27]) on.line(lift([[-0.36, y], [-0.08, y]]), 0.028, CREAM);
    },
    front(on) {
      on.line([{ x: -0.07, y: 0.07 }, { x: 0.05, y: -0.14 }], 0.055, BLACK);
      on.line([{ x: -0.07, y: 0.07 }, { x: 0.05, y: -0.14 }], 0.022, BROWN);
    },
  },

  bulbs: {
    front(on, { time }) {
      const wire = pairs([[-0.1, 0.07], [0.02, 0], [0.11, -0.05], [0.02, -0.11], [-0.1, -0.17], [0.01, -0.23], [0.11, -0.28], [0.02, -0.34], [-0.09, -0.4]]);
      on.curve(wire, 0.034, MOSS);
      const lit = Math.floor(time * 2.5);
      wire.forEach(({ x, y }, i) => {
        on.dot({ x, y: y - 0.025 }, 0.048, BLACK);
        on.dot({ x, y: y - 0.025 }, 0.031, BULBS[(i + lit) % BULBS.length]);
      });
    },
  },

  sack: {
    behind(on, { bounce }) {
      const lift = (list) => pairs(list).map(({ x, y }) => ({ x, y: y + bounce * (y < 0 ? 1.2 : 0.6) }));
      on.shape(lift([[-0.13, 0.12], [-0.22, 0.24], [-0.09, 0.2], [0, 0.23], [-0.05, 0.1]]), RED, LINE, { x: -0.1, y: 0.15 });
      on.shape(lift([[-0.06, 0.09], [-0.14, 0.11], [-0.3, 0.02], [-0.44, -0.16], [-0.46, -0.34], [-0.36, -0.47], [-0.18, -0.48], [-0.04, -0.4], [-0.01, -0.15]]), RED, LINE);
      on.line(lift([[-0.15, 0.115], [-0.04, 0.095]]), 0.055, GOLD);
      on.shape(lift([[-0.33, -0.2], [-0.2, -0.17], [-0.18, -0.3], [-0.31, -0.33]]), GREEN, LINE * 0.8);
    },
    front(on) {
      on.line([{ x: -0.08, y: 0.08 }, { x: 0.05, y: 0.03 }], 0.06, BLACK);
      on.line([{ x: -0.08, y: 0.08 }, { x: 0.05, y: 0.03 }], 0.025, GOLD);
    },
  },

  gobbler: {
    behind(on, { bounce }) {
      const root = { x: -0.04, y: -0.36 };
      // From the outer ones to the middle, so that they overlap evenly.
      [0, 6, 1, 5, 2, 4, 3].forEach((i) => {
        const a = Math.PI * (0.47 + i * 0.105) + bounce * (i - 3) * 0.7;
        const at = (along, across) => ({ x: root.x + Math.cos(a) * along - Math.sin(a) * across, y: root.y + Math.sin(a) * along + Math.cos(a) * across });
        on.shape([at(0, 0), at(0.3, -0.075), at(0.44, -0.085), at(0.53, -0.04), at(0.53, 0.04), at(0.44, 0.085), at(0.3, 0.075)], [BROWN, RED, PACK][i % 3], LINE);
        on.line([at(0.42, -0.045), at(0.45, 0), at(0.42, 0.045)], 0.035, CREAM);
      });
    },
  },

  vampire: {
    cloth: () => new Cloth({ x: -0.05, y: 0.05, count: 9, length: 0.95 }),
    behind(on, { cloth }) {
      drawStrip(on.free, cloth.nodes, (t) => 0.12 + 0.32 * Math.sin(t * 1.4), DUSK, RED, (i) => i === 7);
      on.shape(pairs([[0.02, 0.03], [-0.13, 0], [-0.27, 0.24], [-0.12, 0.2]]), RED, LINE);
    },
    front(on) {
      on.line([{ x: -0.08, y: 0.06 }, { x: 0.07, y: 0.05 }], 0.1, BLACK);
      on.line([{ x: -0.07, y: 0.06 }, { x: 0.06, y: 0.05 }], 0.045, DUSK);
      on.dot({ x: 0.05, y: 0.04 }, 0.034, GOLD);
    },
  },

  batwings: {
    behind(on, { time, bounce }) {
      const flap = 0.8 + 0.2 * Math.sin(time * 11) - bounce * 2;
      const wing = (reach, up, tint) => {
        const at = ([x, y]) => ({ x: x * reach - 0.02, y: y * up });
        const root = at([0, 0]);
        const tips = [[-0.66, 0.24], [-0.6, -0.1], [-0.36, -0.28]];
        on.shape([[0, 0.05], [-0.3, 0.38], [-0.38, 0.32], tips[0], [-0.52, 0.06], tips[1], [-0.42, -0.08], tips[2], [-0.22, -0.13], [-0.03, -0.24]].map(at), tint, LINE, at([-0.26, 0.06]));
        for (const tip of tips) on.line([root, at(tip.map((n) => n * 0.93))], 0.022, BLACK);
      };
      wing(flap * 0.9, 1.25, PURPLE);
      wing(flap * 1.15, 1, DUSK);
    },
  },

  toiletpaper: {
    cloth: () => new Cloth({ x: -0.03, y: -0.4, count: 11, length: 1.15 }),
    behind(on, { cloth }) {
      drawStrip(on.free, cloth.nodes, () => 0.15, TOWEL, SHADE, (i) => i % 4 > 1);
    },
  },

  fin: {
    behind(on) {
      on.shape(pairs([[-0.02, 0.07], [-0.2, 0.01], [-0.36, -0.13], [-0.44, -0.36], [-0.28, -0.3], [-0.16, -0.33], [-0.02, -0.42]]), STEEL, LINE, { x: -0.13, y: -0.17 });
      for (const y of [-0.1, -0.17, -0.24]) on.line([{ x: -0.1, y: y + 0.02 }, { x: -0.16, y: y - 0.03 }], 0.022, BLACK);
    },
    front(on) {
      on.line([{ x: -0.07, y: 0.05 }, { x: 0.07, y: 0.03 }], 0.055, BLACK);
      on.line([{ x: -0.07, y: -0.34 }, { x: 0.06, y: -0.35 }], 0.055, BLACK);
    },
  },

  airtank: {
    behind(on, { bounce }) {
      const y = bounce * 0.6;
      on.tube(pairs([[-0.2, 0.17], [-0.1, 0.24], [0.04, 0.2], [0.12, 0.12]]).map((p) => ({ x: p.x, y: p.y + y })), 0.085, STEEL);
      on.line([{ x: -0.2, y: 0.08 + y }, { x: -0.2, y: 0.17 + y }], 0.13, BLACK);
      on.line([{ x: -0.2, y: 0.08 + y }, { x: -0.2, y: 0.17 + y }], 0.06, STEEL);
      on.shape(pairs([[-0.32, -0.4], [-0.08, -0.4], [-0.08, 0], [-0.13, 0.08], [-0.27, 0.08], [-0.32, 0]]).map((p) => ({ x: p.x, y: p.y + y })), POCKET, LINE);
      on.line([{ x: -0.3, y: -0.16 + y }, { x: -0.1, y: -0.16 + y }], 0.07, RED);
      on.line([{ x: -0.27, y: -0.02 + y }, { x: -0.27, y: -0.09 + y }], 0.028, TOWEL);
    },
    front(on) {
      for (const y of [0.04, -0.24]) on.line([{ x: -0.08, y }, { x: 0.07, y: y - 0.03 }], 0.055, BLACK);
      on.dot({ x: 0.06, y: 0.01 }, 0.026, POCKET);
    },
  },

  snail: {
    behind(on, { bounce }) {
      const middle = { x: -0.25, y: -0.15 + bounce };
      on.dot(middle, 0.31, BLACK);
      on.dot(middle, 0.26, PACK);
      const spiral = Array.from({ length: 30 }, (_, i) => {
        const a = -0.3 + i * 0.42;
        const r = 0.27 * (1 - i / 32);
        return { x: middle.x + Math.cos(a) * r, y: middle.y + Math.sin(a) * r };
      });
      on.curve(spiral, 0.1, POCKET);
      on.curve(spiral, 0.035, BLACK);
    },
    front(on) {
      on.line([{ x: -0.07, y: 0.07 }, { x: 0.06, y: -0.1 }, { x: -0.05, y: -0.3 }], 0.05, BLACK);
    },
  },

  floaty: {
    behind(on, { bounce }) {
      on.tube(ringHalf(1, bounce), 0.2, PINK);
    },
    front(on, { bounce }) {
      const y = -0.36 + bounce;
      const neck = pairs([[0.27, 0.02], [0.37, 0.12], [0.36, 0.23], [0.3, 0.32], [0.35, 0.41], [0.43, 0.41]]).map((p) => ({ x: p.x, y: p.y + y }));
      on.tube(neck, 0.13, PINK);
      on.shape([{ x: 0.43, y: y + 0.45 }, { x: 0.54, y: y + 0.4 }, { x: 0.53, y: y + 0.32 }, { x: 0.44, y: y + 0.37 }], CREAM, LINE * 0.8);
      on.dot({ x: 0.41, y: y + 0.42 }, 0.02, BLACK);
      on.tube(ringHalf(-1, bounce), 0.2, PINK);
      on.curve(ringHalf(-1, bounce).slice(3, 8).map((p) => ({ x: p.x, y: p.y + 0.035 })), 0.026, TOWEL);
    },
  },

  satellite: {
    behind(on, { bounce }) {
      const at = (x, y) => ({ x: -0.23 + x - y * 0.12, y: -0.12 + y + bounce });
      on.line([at(0, -0.5), at(0, 0.5)], 0.05, BLACK);
      for (const way of [-1, 1]) {
        on.shape([at(-0.11, way * 0.2), at(0.11, way * 0.2), at(0.11, way * 0.54), at(-0.11, way * 0.54)], PANEL, LINE);
        on.line([at(0, way * 0.22), at(0, way * 0.52)], 0.02, SHADE);
        for (const y of [0.31, 0.42]) on.line([at(-0.09, way * y), at(0.09, way * y)], 0.02, SHADE);
      }
      on.shape([at(-0.14, -0.13), at(0.14, -0.13), at(0.14, 0.13), at(-0.14, 0.13)], GOLD, LINE);
      on.line([at(-0.14, 0), at(-0.25, 0.02)], 0.05, BLACK);
      on.shape([at(-0.21, 0.12), at(-0.32, 0.13), at(-0.32, -0.09), at(-0.21, -0.08), at(-0.25, 0.02)], TOWEL, LINE * 0.8, at(-0.29, 0.02));
    },
  },
};
