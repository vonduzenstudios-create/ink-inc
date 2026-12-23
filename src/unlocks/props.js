import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { box, card, curve, ellipse, line, lines, patch, stack } from '../story/cards.js';

/*
 * What the art teacher brings, as flat drawings that stand upright around the origin and are about
 * 8 high. The colours are those of the tools in the bar and of their mouse pointers.
 */

/** A pen with its tip down. */
const pen = ({ body, bodyLine, nib, width = 1.3, tip = 0.35, cap = null }) => {
  const w = width / 2;
  const parts = [
    card([[-w, -1.8], [w, -1.8], [tip, -3.4], [-tip, -3.4]], INK, { fill: nib, inner: 0.03, gap: 0.12 }),
    card([[-tip, -3.4], [tip, -3.4], [tip * 0.5, -4.1], [-tip * 0.5, -4.1]], INK, { fill: 0x4b4d57, inner: 0.02, gap: 0.08 }),
    card(box(-w, -1.9, width, 5.6), bodyLine, { fill: body }),
  ];
  if (cap) parts.push(card(box(-w - 0.08, 1.7, width + 0.16, 2.3), bodyLine, { fill: cap }));
  return stack(...parts);
};

const PROPS = {
  marker: () => pen({ body: 0xf07a8c, bodyLine: 0xb0283d, nib: 0xf3c9cf, width: 2, tip: 0.55, cap: 0xd8475b }),
  fineTip: () => pen({ body: 0xe5b679, bodyLine: 0x96622a, nib: 0xf6e3c5, width: 0.95, tip: 0.16, cap: 0xd09a55 }),
  magnet: () => stack(
    pen({ body: 0xf0625c, bodyLine: 0xa81c17, nib: 0x5f97f0, width: 1.4, tip: 0.3 }),
    card(box(-0.7, 1.2, 1.4, 2.6), 0x1f4fae, { fill: 0x5f97f0 }),
  ),
  glue: () => stack(
    card([[-1.5, -3.8], [1.5, -3.8], [1.6, 1], [0.75, 2], [-0.75, 2], [-1.6, 1]], 0x8fa9b8, { fill: 0xf4f8fa }),
    card([[-0.62, 1.9], [0.62, 1.9], [0.22, 3.9], [-0.22, 3.9]], 0xb45a1c, { fill: 0xf08a3c, inner: 0.03 }),
    card(box(-1.5, -2.6, 3, 2.3), 0xb45a1c, { fill: 0xffc48f, inner: 0.03 }),
    line(curve([[-0.9, -1.6], [-0.4, -1], [0, -1.6], [0.4, -2], [0.9, -1.3]]), { width: 0.2 }),
  ),
  helium: () => {
    const balloon = curve([[0, -0.6], [-1.6, 0.8], [-1.95, 2.4], [-1.1, 3.8], [0, 4.1], [1.1, 3.8], [1.95, 2.4], [1.6, 0.8]], true);
    return stack(
      line(curve([[0, -1], [0.35, -2], [-0.35, -3], [0.15, -4.1]]), { width: 0.12 }),
      card(balloon, 0xc93f74, { fill: 0xffa3c4 }),
      card([[0, -0.45], [-0.42, -1.05], [0.42, -1.05]], 0xc93f74, { fill: 0xffa3c4, inner: 0.02, gap: 0.1 }),
      line(curve([[-1.2, 2.2], [-1.05, 3], [-0.55, 3.45]]), { width: 0.2, color: 0xffffff }),
    );
  },
  watercolor: () => {
    const cups = [[-1.9, 0xe5484d], [-0.65, 0xf2b632], [0.6, 0x4fae4a], [1.85, 0x5aa9e6]].map(([x, color]) => card(ellipse(x, 0, 0.5, 0.62, 22), INK, { fill: color, inner: 0.02, gap: 0.1, line: 0.12 }));
    const tray = new THREE.Group();
    tray.add(card(box(-2.8, -1.1, 5.6, 2.2), 0x8a90a3, { fill: 0xf4f6fa }));
    cups.forEach((cup) => (cup.position.z = 0.08));
    tray.add(...cups);
    tray.position.y = -1.6;
    const brush = stack(
      card(box(-0.22, -0.6, 0.44, 4.6), 0x9c5a18, { fill: 0xe0913a, inner: 0.02, gap: 0.09 }),
      card(box(-0.3, -1.2, 0.6, 0.8), 0x8a90a3, { fill: 0xcfd5e0, inner: 0.02, gap: 0.09 }),
      card(curve([[-0.3, -1.2], [-0.42, -1.9], [0, -2.9], [0.42, -1.9], [0.3, -1.2]]), 0x2f7fd0, { fill: 0x5aa9e6, inner: 0.02, gap: 0.1 }),
    );
    brush.position.set(0.5, 1.2, 0);
    brush.rotation.z = -0.35;
    return stack(tray, brush);
  },
  whiteout: () => stack(
    card([[-1.6, -3.4], [1.6, -3.4], [1.6, 0.2], [0.9, 1.1], [-0.9, 1.1], [-1.6, 0.2]], 0x9aa6bb, { fill: 0xffffff }),
    card([[-0.8, 1], [0.8, 1], [0.6, 3.8], [-0.6, 3.8]], INK, { fill: 0x4b4d57, inner: 0.03 }),
    patch(box(-1.4, -2.6, 2.8, 1.9), 0x4f9ade),
    lines([[[-0.9, -1.4], [0.9, -1.4]], [[-0.9, -2], [0.4, -2]]], { width: 0.16, color: 0xffffff }),
  ),
};

export const hasProp = (id) => Object.hasOwn(PROPS, id);

/** A new drawing of a tool. */
export const makeProp = (id) => PROPS[id]();
