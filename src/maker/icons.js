import { APPLE, CLOUD, COFFEE, DOOR, GRASS, STEEL, STONE, THORN, WOOD } from '../art/palette.js';

/* The pictures in the tray, 48 by 40, in the style of the game: a color, and a bold black line around it. */

const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;
const fill = (color, d) => `<path d="${d}" fill="${typeof color === 'number' ? hex(color) : color}"/>`;
const line = (d, color = '#141416', width = 2.4) => `<path class="line" d="${d}" stroke="${color}" stroke-width="${width}"/>`;
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;

const PICTURES = {
  hand: fill('#fff', 'M14 24V13q0-3 2.5-3T19 13V8q0-3 2.5-3T24 8v-1q0-3 2.5-3T29 7v3q0-2.5 2.5-2.5T34 10v13q0 12-10 12-6 0-9-5l-6-8q-1.5-3 1-4t4 1.5z'),
  draw: fill('#dff0dd', 'M5 34L9 19 21 14 33 20 42 34z') + line('M27 17L38 4l4 3.5L31 20.5l-5 1z'),
  box: fill('#dff0dd', box(7, 10, 34, 22)),
  cut: fill('#dff0dd', 'M4 10h40v24H4z') + `<path d="${circle(24, 12, 9)}" fill="#fbfaf6" stroke="none"/>` + line('M15 10a9 9 0 0 0 18 0', '#d23b2e'),
  apple: fill(APPLE, circle(24, 23, 11)) + line('M24 12q0-5 3-7') + fill(GRASS, 'M27 8q5-4 8 0-4 4-8 0z'),
  basket: fill(WOOD, 'M8 14h32l-4 20H12z') + line('M10 21h28M11 27.5h26M18 14l2 20M30 14l-2 20', '#141416', 1.5),
  crate: fill(WOOD, box(11, 7, 27, 27)) + line('M16 12h17v17H16z', hex(0xb06d22), 1.5),
  steelBox: fill(STEEL, box(11, 7, 27, 27)) + line('M16 12v.1M33 12v.1M16 29v.1M33 29v.1', '#141416', 3.5),
  plank: fill(WOOD, box(4, 17, 40, 7)) + line('M10 20.5h12M27 20.5h10', hex(0xb06d22), 1.5),
  book: fill(0x4f8fd8, box(7, 13, 34, 17)) + `<path d="M14 17h26v9H14z" fill="#fbfaf6"/>` + line('M15 21.5h24', '#8c93a6', 1.5),
  can: fill('#fff', box(16, 5, 16, 30)) + `<path d="M17 14h14v12H17z" fill="${hex(APPLE)}"/>` + line('M16 10h16M16 30h16', '#141416', 1.5),
  domino: fill(DOOR, box(18, 3, 12, 33)) + line('M18 19.5h12', '#141416', 1.5) + line('M24 11v.1M21.5 24v.1M26.5 31v.1', '#141416', 3.5),
  rubberBall: fill(APPLE, circle(24, 21, 12)) + line('M14 15q7 6 0 13M34 15q-7 6 0 13', '#141416', 1.5),
  beachBall: fill('#fff', circle(24, 20, 14)) + `<path d="M24 20L38 20A14 14 0 0 0 31 7.9zM24 20L17 7.9A14 14 0 0 0 10 20zM24 20L17 32.1A14 14 0 0 0 31 32.1z" fill="${hex(DOOR)}"/>` + line(circle(24, 20, 14)),
  bowlingBall: fill(STONE, circle(24, 21, 12)) + line('M21 15v.1M27 15v.1M25 20v.1', '#141416', 3.5),
  boulder: fill(STONE, 'M9 21Q8 8 23 6q16 0 17 15 0 14-16 14Q10 35 9 21z') + line('M22 6l-3 7 4 4M33 25l4-3', '#141416', 1.5),
  seesaw: fill(STONE, 'M24 19l8 16H16z') + fill(WOOD, 'M4 23L43 11l1.5 4.5L5.5 27.5z'),
  swing: line('M24 5L12 29M24 5l12 24', '#141416', 1.8) + fill(WOOD, box(8, 28, 32, 6)) + line('M24 5v.1', '#141416', 6),
  wreckingBall: line('M38 5L22 22', '#141416', 2.4) + fill(STEEL, circle(17, 26, 10)) + line('M38 5v.1', '#141416', 6),
  pinwheel: fill(0x4f8fd8, 'M24 20Q24 6 36 7 34 16 24 20 38 20 37 32 28 30 24 20 24 34 12 33 14 24 24 20 10 20 11 8 20 10 24 20z') + line('M24 20v.1', '#141416', 6),
  thorns: fill(THORN, 'M4 34l5-21 5 21zM14 34l5-25 5 25zM24 34l5-21 5 21zM34 34l5-25 5 25z'),
  fire: fill(0xf08a3c, 'M24 4q12 11 11 21-1 10-11 10T13 25q0-6 5-10 1 5 3 5 4-6 3-16z') + `<path d="M24 20q6 5 5 10-1 4-5 4t-5-4q0-5 5-10z" fill="#ffd23f"/>`,
  coffee: `<path d="M8 21Q6 9 21 9t20 8q3 14-13 16T8 21z" fill="${hex(COFFEE)}" opacity="0.6"/>` + line('M8 21Q6 9 21 9t20 8q3 14-13 16T8 21z', hex(0x9a6b34)),
  water: `<path d="M4 17q5-5 10 0t10 0 10 0 10 0v18H4z" fill="${hex(0x9fd0f3)}"/>` + line('M4 17q5-5 10 0t10 0 10 0 10 0') + line('M10 26h8M26 30h10', hex(0x2f7fd0), 1.5),
  wind: line('M4 14h25q6 0 6-5t-5-5-5 4M4 22h34q6 0 6 5t-5 5-5-4M4 30h18', hex(0x6f86a6), 3),
  cloud: fill('#fff', 'M12 31q-8 0-8-7t8-7q1-10 11-10 9 0 11 8 10 0 10 8t-9 8z') + line('M14 27h18', hex(CLOUD), 1.8),
};

export const picture = (name) => `<svg viewBox="0 0 48 40" aria-hidden="true">${PICTURES[name]}</svg>`;

const glyph = (d) => `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export const GLYPHS = {
  home: glyph('M4 11l8-7 8 7M6 10v10h12V10'),
  pages: glyph('M4 6h.5M9 6h11M4 12h.5M9 12h11M4 18h.5M9 18h11'),
  undo: glyph('M8.5 4.5L4 9l4.5 4.5M4.5 9H14a5 5 0 0 1 0 10H8.5'),
  redo: glyph('M15.5 4.5L20 9l-4.5 4.5M19.5 9H10a5 5 0 0 0 0 10h5.5'),
  pens: glyph('M4 20l1-5L16 4l4 4L9 19zM14 6l4 4'),
  share: glyph('M9 13.5a4 4 0 0 0 6 .5l3.5-3.5a4 4 0 0 0-5.7-5.7L11.5 6M15 10.5a4 4 0 0 0-6-.5l-3.5 3.5a4 4 0 0 0 5.7 5.7l1.3-1.2'),
  turn: glyph('M5 12a7 7 0 1 0 2.2-5.1M4.5 4v4.5H9'),
  copy: glyph('M8 8h11v12H8zM5 16V4h11'),
  bin: glyph('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'),
};
