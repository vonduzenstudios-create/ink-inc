/** One decimal, because the top runs are close together. Rounded down, so 100% means no ink at all. */
export const percent = (share) => `${(Math.floor(share * 1000 + 1e-6) / 10).toFixed(1)}%`;

/** Points, such as 1,204. */
export const points = (n) => n.toLocaleString('en-US');

export function clock(seconds) {
  const tenths = Math.round(seconds * 10);
  const rest = ((tenths % 600) / 10).toFixed(1);
  return `${Math.floor(tenths / 600)}:${rest.padStart(4, '0')}`;
}
