/** Units of ink, from thousandths of one, as the bottles in the toolbar count them. */
export const units = (used) => (used / 1000).toFixed(1);

/** Points, such as 1,204. */
export const points = (n) => n.toLocaleString('en-US');

export function clock(seconds) {
  const tenths = Math.round(seconds * 10);
  const rest = ((tenths % 600) / 10).toFixed(1);
  return `${Math.floor(tenths / 600)}:${rest.padStart(4, '0')}`;
}
