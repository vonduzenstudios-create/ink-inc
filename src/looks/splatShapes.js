/** Blots in a shape, as [{x, y, r}] about one unit across, like the plain one in visuals/splats.js. */
const SHAPES = { star, heart, paw, flower, hand, cat };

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
