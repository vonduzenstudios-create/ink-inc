/** Blots in a shape, as [{x, y, r}] about one unit across, like the plain one in visuals/splats.js. */
const SHAPES = { star, heart, paw, flower, hand, cat, bunnyhop, bat, fish, pine, rocketship, squid };

export const SMALLEST = 0.5; // splats smaller than this are plain drops, as nobody could tell the shape

/** The blobs of a splat that the player wears, with drops around it, or null for the plain one. */
export function shapedSplat(id) {
  const shape = Object.hasOwn(SHAPES, id ?? '') && SHAPES[id]();
  if (!shape) return null;
  const drops = Array.from({ length: 7 }, (_, i) => {
    const a = ((i + Math.random() * 0.7) / 7) * Math.PI * 2;
    const far = 0.6 + Math.random() * 0.14;
    return { x: Math.cos(a) * far, y: Math.sin(a) * far, r: 0.014 + Math.random() * 0.022 };
  });
  return [...shape, ...drops];
}

/** Circles in a row from a to b, close enough to look like one stroke that changes its width. */
function row(a, b) {
  const count = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.025));
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: a.r + (b.r - a.r) * t };
  });
}

function star() {
  const tips = Array.from({ length: 5 }, (_, i) => {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    return row({ x: Math.cos(a) * 0.1, y: Math.sin(a) * 0.1, r: 0.15 }, { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5, r: 0.022 });
  });
  return [{ x: 0, y: 0, r: 0.2 }, ...tips.flat()];
}

function heart() {
  return [-1, 1].flatMap((side) => row({ x: side * 0.2, y: 0.16, r: 0.225 }, { x: 0, y: -0.43, r: 0.02 }));
}

function paw() {
  const toes = [[-0.36, 0.08, 0.1], [-0.14, 0.32, 0.115], [0.14, 0.32, 0.115], [0.36, 0.08, 0.1]];
  const pad = [...row({ x: 0, y: -0.04, r: 0.19 }, { x: -0.13, y: -0.23, r: 0.14 }), ...row({ x: 0, y: -0.04, r: 0.19 }, { x: 0.13, y: -0.23, r: 0.14 })];
  return [...pad, ...toes.map(([x, y, r]) => ({ x, y, r }))];
}

function flower() {
  const petals = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return row({ x: Math.cos(a) * 0.23, y: Math.sin(a) * 0.23, r: 0.07 }, { x: Math.cos(a) * 0.38, y: Math.sin(a) * 0.38, r: 0.135 });
  });
  return [{ x: 0, y: 0, r: 0.13 }, ...petals.flat()];
}

function hand() {
  const fingers = [[-0.22, 0.4], [-0.075, 0.5], [0.08, 0.48], [0.22, 0.36]].map(([x, y]) => row({ x: x * 0.75, y: -0.05, r: 0.075 }, { x: x * 1.15, y, r: 0.062 }));
  const thumb = row({ x: 0.1, y: -0.25, r: 0.1 }, { x: 0.45, y: 0.02, r: 0.065 });
  return [...row({ x: -0.06, y: -0.13, r: 0.2 }, { x: 0.05, y: -0.22, r: 0.2 }), ...fingers.flat(), ...thumb];
}

/** A sitting cat, from behind. */
function cat() {
  const ears = [-1, 1].flatMap((side) => row({ x: side * 0.1, y: 0.3, r: 0.08 }, { x: side * 0.17, y: 0.5, r: 0.014 }));
  const tail = [[0.12, -0.4, 0.05], [0.36, -0.38, 0.05], [0.44, -0.22, 0.046], [0.4, -0.06, 0.042], [0.47, 0.06, 0.04]].map(([x, y, r]) => ({ x, y, r }));
  return [
    { x: 0, y: 0.24, r: 0.18 }, ...ears,
    ...row({ x: 0, y: 0.05, r: 0.12 }, { x: 0, y: -0.22, r: 0.25 }),
    ...tail.slice(1).flatMap((p, i) => row(tail[i], p)),
  ];
}

const chain = (points) => points.slice(1).flatMap(([x, y, r], i) => row({ x: points[i][0], y: points[i][1], r: points[i][2] }, { x, y, r }));
const both = (points) => [-1, 1].flatMap((side) => chain(points.map(([x, y, r]) => [x * side, y, r])));

/** From the front, with one ear that hangs. */
function bunnyhop() {
  return [
    ...chain([[-0.09, 0.12, 0.05], [-0.13, 0.32, 0.068], [-0.15, 0.52, 0.035]]),
    ...chain([[0.09, 0.12, 0.05], [0.14, 0.32, 0.062], [0.25, 0.36, 0.062], [0.32, 0.24, 0.04]]),
    { x: 0, y: 0.07, r: 0.165 }, ...chain([[0, -0.1, 0.13], [0, -0.28, 0.21]]),
    ...both([[0.1, -0.44, 0.075], [0.21, -0.46, 0.06]]), { x: 0.24, y: -0.26, r: 0.075 },
  ];
}

function bat() {
  return [
    ...chain([[0, 0.12, 0.13], [0, -0.16, 0.08], [0, -0.26, 0.03]]), ...both([[0.06, 0.2, 0.05], [0.1, 0.32, 0.012]]),
    ...both([[0.05, 0.06, 0.1], [0.26, 0.17, 0.075], [0.42, 0.2, 0.05], [0.6, 0.06, 0.016]]),
    ...both([[0.42, 0.18, 0.05], [0.47, -0.12, 0.014]]), ...both([[0.25, 0.14, 0.085], [0.27, -0.18, 0.016]]),
  ];
}

function fish() {
  return [
    ...chain([[0.42, 0, 0.05], [0.28, 0, 0.17], [0.12, 0, 0.225], [-0.08, 0, 0.18], [-0.32, 0, 0.05]]),
    ...chain([[-0.32, 0, 0.05], [-0.54, 0.22, 0.045]]), ...chain([[-0.32, 0, 0.05], [-0.54, -0.22, 0.045]]),
    ...chain([[0.1, 0.18, 0.06], [-0.06, 0.32, 0.02]]), ...chain([[0.08, -0.18, 0.05], [-0.04, -0.3, 0.02]]),
  ];
}

function pine() {
  const tier = (y, half, tall) => [...both([[0, y + tall, 0.015], [half * 0.5, y + tall * 0.4, 0.03], [half, y, 0.035]]), ...chain([[0, y + tall * 0.75, 0.03], [0, y + half * 0.3, half * 0.38]]), ...both([[0, y + 0.06, 0.05], [half * 0.62, y + 0.045, 0.045]]), ...both([[0, y, 0.045], [half, y, 0.035]])];
  return [...tier(0.22, 0.2, 0.32), ...tier(-0.03, 0.3, 0.34), ...tier(-0.3, 0.4, 0.36), ...chain([[0, -0.3, 0.07], [0, -0.48, 0.07]])];
}

/** Climbing to the right. */
function rocketship() {
  const parts = [
    ...chain([[0, 0.56, 0.012], [0, 0.36, 0.1], [0, 0.12, 0.145], [0, -0.2, 0.12]]),
    ...both([[0.08, -0.04, 0.08], [0.25, -0.24, 0.045], [0.27, -0.36, 0.02]]),
    ...chain([[0, -0.36, 0.05], [0, -0.55, 0.012]]), ...both([[0.09, -0.36, 0.035], [0.11, -0.47, 0.01]]),
  ];
  const [cos, sin] = [Math.cos(-0.6), Math.sin(-0.6)];
  return parts.map(({ x, y, r }) => ({ x: x * cos - y * sin, y: x * sin + y * cos, r }));
}

function squid() {
  return [
    ...chain([[0, 0.3, 0.2], [0, 0.18, 0.22], [0, 0, 0.13]]),
    ...both([[0.05, -0.02, 0.07], [0.3, -0.02, 0.05], [0.44, 0.1, 0.04], [0.54, 0.06, 0.025]]),
    ...both([[0.06, -0.04, 0.07], [0.27, -0.2, 0.048], [0.44, -0.18, 0.036], [0.52, -0.28, 0.022]]),
    ...both([[0.04, -0.04, 0.07], [0.15, -0.28, 0.046], [0.3, -0.38, 0.034], [0.28, -0.5, 0.022]]),
    ...both([[0.02, -0.04, 0.06], [0.045, -0.32, 0.04], [0.12, -0.48, 0.03], [0.07, -0.58, 0.018]]),
  ];
}
