import { BRUSHES, SKETCHED_FOR } from '../ink/inks.js';

const TIP = 20; // the tip's distance from the left and bottom of the picture, at least
const PEN = 36; // room for the pen above and to the right of its tip
const MARGIN = 2.5; // around the ring, for its line
const LARGEST = 128; // browsers show no bigger cursors

const OUTLINE = '#141416';
const TOOLS = {
  pen: { body: '#3b6fd4', cone: '#ffd23f' },
  marker: { body: '#d8475b', cone: '#f3c9cf' },
  fineTip: { body: '#d09a55', cone: '#f6e3c5' },
  helium: { body: '#ff6fa3', cone: '#ffd6e4' },
  watercolor: { body: '#e0913a', cone: '#5aa9e6' },
  glue: { body: '#e3edf1', cone: '#f08a3c' },
  whiteout: { body: '#ffffff', cone: '#dfe4ec' },
  fold: { draw: hand },
  magnet: { body: '#e0322b', cone: '#2f74e0' },
  pencil: { body: '#f0b93a', cone: '#f3dcb8' },
  eraser: { draw: eraser },
  bucket: { draw: bucket },
};

/**
 * The mouse pointer over the page: a bold pen or pencil, with a ring at its tip as wide as
 * the line it will draw. It is a real system cursor, so it never lags behind the mouse.
 */
export class Cursor {
  #view;
  #tool = 'pen';
  #width = BRUSHES.pen.width;
  #lead = null;
  #radius = null;

  constructor(view) {
    this.#view = view;
    this.#show();
  }

  /** Call every frame, so that the ring grows and shrinks along with the page. */
  update() {
    if (this.#measure() !== this.#radius) this.#show();
  }

  /** tool is a key of TOOLS; width is the width of the line in metres; lead is the pen that the pencil sketches for. */
  set({ tool = this.#tool, width = this.#width, lead = null }) {
    this.#lead = lead;
    this.#tool = tool;
    this.#width = width;
    this.#show();
  }

  /** The ring's radius to half a pixel, or the nearest that fits. */
  #measure() {
    const radius = (this.#width * this.#view.pixelsPerMetre) / 2;
    return Math.round(Math.min(LARGEST / 2 - MARGIN, Math.max(MARGIN, radius)) * 2) / 2;
  }

  /** The pencil's ring is in the colour of the sketches it makes. */
  get #look() {
    const look = TOOLS[this.#tool] ?? TOOLS.pen;
    return this.#lead ? { ...look, ring: `#${SKETCHED_FOR[this.#lead].tint.toString(16).padStart(6, '0')}` } : look;
  }

  #show() {
    this.#radius = this.#measure();
    const tip = Math.max(TIP, Math.ceil(this.#radius + MARGIN));
    const size = tip + Math.max(PEN, tip);
    const image = `data:image/svg+xml,${encodeURIComponent(picture(this.#look, this.#radius, tip, size))}`;
    this.#view.canvas.style.cursor = `url("${image}") ${tip} ${size - tip}, crosshair`;
  }
}

function picture({ body, cone, ring = 'none', draw = pen }, r, tip, size) {
  // The white edge keeps it clear of dark ink.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(${tip} ${size - tip})" stroke-linejoin="round" fill="none">
      <circle r="${r}" stroke="#fff" stroke-width="4.5" fill="${ring}"/>
      ${draw(body, cone)}
      <circle r="${r}" stroke="${OUTLINE}" stroke-width="2"/>
    </g>
  </svg>`;
}

/** Drawn pointing down, then leaned to the right. */
function pen(body, cone) {
  const shape = 'M0 0L-5.5-12V-32q0-3 3-3h5q3 0 3 3v20z';
  return `<g transform="rotate(42)">
    <path d="${shape}" stroke="#fff" stroke-width="7"/>
    <path d="${shape}" fill="${body}" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M0 0L-5.5-12h11z" fill="${cone}" stroke="${OUTLINE}" stroke-width="2.5"/>
    <path d="M0 0L-2.3-5h4.6z" fill="${OUTLINE}"/>
  </g>`;
}

function eraser() {
  const shape = 'M-7 0h14v-28h-14z';
  return `<g transform="rotate(42)">
    <path d="${shape}" stroke="#fff" stroke-width="7"/>
    <path d="${shape}" fill="#4f7fd6" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M-7 0h14v-11h-14z" fill="#f58fa8" stroke="${OUTLINE}" stroke-width="2.5"/>
  </g>`;
}

/** Finger and thumb that take hold of the paper at the tip. */
function hand() {
  const shape = 'M-1-1C-7-6-9-14-5-20C-2-26 4-30 12-32L22-20C17-16 15-12 9-11C15-9 14-2 7-3C4-3 1-3-1-1z';
  return `<path d="${shape}" stroke="#fff" stroke-width="7"/>
    <path d="${shape}" fill="#ffffff" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M12-34L25-19L31-24L19-39z" fill="#ff5a7a" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M9-11C5-10 2-11 0-13" stroke="${OUTLINE}" stroke-width="2.5"/>`;
}

/** Tipped over, with ink running from its lip to the tip. */
function bucket() {
  const pail = 'M4-14L16-31L31-20L22-5Z';
  return `<path d="${pail}M0 0q-1-10 6-13" stroke="#fff" stroke-width="7"/>
    <path d="${pail}" fill="#b9c0cf" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M0 0C-4-8-1-17 6-17L12-10C6-11 3-8 0 0z" fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="1.5"/>`;
}
