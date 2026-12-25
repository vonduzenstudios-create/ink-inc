/** Lines that several doodles share, as lists of [x, y]. */
export const ring = (x, y, r, turns = 1, n = 22) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2 * turns + 0.4;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });
export const star = Array.from({ length: 6 }, (_, i) => {
  const t = Math.PI / 2 + (i * Math.PI * 4) / 5;
  return [Math.cos(t) * 0.52, Math.sin(t) * 0.52];
});
