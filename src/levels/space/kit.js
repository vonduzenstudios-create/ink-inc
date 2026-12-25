/*
 * What the pages of Outer space are built from.
 */

export const MOON = 0xa9aebf;
export const RUST = 0xd98a5a;
export const MINT = 0x6fc3a4;
export const LILAC = 0xb7a1e0;
export const BLUE = 0x4f8fd8;
export const GOLD = 0xf2b632;
export const HULL = 0x7f9bb3; // the walls of a space station

/** What things weigh on the moon, as a share of what they do on Earth. */
export const LUNAR = 0.35;

/**
 * A round world that things fall toward from every side: { solid, planet }, which go in the level's `solids` and `planets`.
 * @param more what else to say about the solid, and `pull`
 */
export function world(x, y, r, color = MOON, { pull = 0.55, ...more } = {}) {
  const sides = Math.max(32, Math.round((r * Math.PI * 2) / 0.5));
  const points = Array.from({ length: sides }, (_, i) => (i / sides) * Math.PI * 2).map((t) => ({ x: x + Math.cos(t) * r, y: y + Math.sin(t) * r }));
  return { solid: { color, superglue: true, permanent: true, points, ...more }, planet: { x, y, r, pull } };
}

/** The place on a world at an angle from its top, clockwise in degrees, `up` metres over the ground. */
export const on = ({ planet: { x, y, r } }, angle, up = 0) => ({
  x: x + Math.sin((angle * Math.PI) / 180) * (r + up),
  y: y + Math.cos((angle * Math.PI) / 180) * (r + up),
});

/** An asteroid that hangs in the sky, a little bumpy. */
export function rock(x, y, r, k = 0, color = MOON) {
  const points = Array.from({ length: 36 }, (_, i) => (i / 36) * Math.PI * 2).map((t) => {
    const far = r * (1 + 0.05 * Math.sin(t * 3 + k * 2) + 0.03 * Math.sin(t * 7 + k));
    return { x: x + Math.cos(t) * far, y: y + Math.sin(t) * far };
  });
  return { color, superglue: true, permanent: true, points };
}
