import { DOOR, INK } from '../art/palette.js';
import { brush, ring } from './parts.js';

/** What makes something round a gold coin: a rim and a star. r is its radius inside its outline. */
export function coinArt(art, r) {
  const { line } = brush(art);
  line(ring(0, 0, r * 0.72), Math.max(0.03, r * 0.07), INK, 0.016, true);
  const star = Array.from({ length: 10 }, (_, i) => [Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 0.2 : 0.46]).map(([t, far]) => [Math.cos(t) * far * r, Math.sin(t) * far * r]);
  line(star, Math.max(0.03, r * 0.08), INK, 0.017, true);
  line([[-r * 0.62, r * 0.55], [-r * 0.4, r * 0.74]], r * 0.09, 0xffffff, 0.018);
}

/** The edges of a cut gem. */
export function gemArt(art, r) {
  const { line } = brush(art);
  const at = (far, k) => [Math.cos((k * Math.PI) / 3) * far * r, Math.sin((k * Math.PI) / 3) * far * r];
  line([0, 1, 2, 3, 4, 5].map((k) => at(0.52, k)), 0.05, INK, 0.03, true);
  for (let k = 0; k < 6; k++) line([at(0.52, k), at(0.98, k)], 0.05, INK, 0.03);
  line([at(0.34, 2.2), at(0.34, 3)], 0.07, 0xffffff, 0.04);
}

export const GOLD = DOOR;
