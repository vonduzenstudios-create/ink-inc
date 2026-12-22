import { BRUSHES } from '../ink/inks.js';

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
  #radius = null;

  constructor(view) {
    this.#view = view;
    this.#show();
  }

  /** Call every frame, so that the ring grows and shrinks along with the page. */
  update() {
    if (this.#measure() !== this.#radius) this.#show();
  }

  /** tool is a key of TOOLS; width is the width of the line in metres. */
  set({ tool = this.#tool, width = this.#width }) {
    this.#tool = tool;
    this.#width = width;
    this.#show();
  }

  /** The ring's radius to half a pixel, or the nearest that fits. */
  #measure() {
    const radius = (this.#width * this.#view.pixelsPerMetre) / 2;
    return Math.round(Math.min(LARGEST / 2 - MARGIN, Math.max(MARGIN, radius)) * 2) / 2;
  }

  #show() {
    this.#radius = this.#measure();
    const tip = Math.max(TIP, Math.ceil(this.#radius + MARGIN));
    const size = tip + Math.max(PEN, tip);
    const image = `data:image/svg+xml,${encodeURIComponent(picture(TOOLS[this.#tool] ?? TOOLS.pen, this.#radius, tip, size))}`;
    this.#view.canvas.style.cursor = `url("${image}") ${tip} ${size - tip}, crosshair`;
  }
}

function picture({ body, cone, draw = pen }, r, tip, size) {
  // The white edge keeps it clear of dark ink.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(${tip} ${size - tip})" stroke-linejoin="round" fill="none">
      <circle r="${r}" stroke="#fff" stroke-width="4.5"/>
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

/** Tipped over, with ink running from its lip to the tip. */
function bucket() {
  const pail = 'M4-14L16-31L31-20L22-5Z';
  return `<path d="${pail}M0 0q-1-10 6-13" stroke="#fff" stroke-width="7"/>
    <path d="${pail}" fill="#b9c0cf" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M0 0C-4-8-1-17 6-17L12-10C6-11 3-8 0 0z" fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="1.5"/>`;
}
