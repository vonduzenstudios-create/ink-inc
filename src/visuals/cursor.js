import { BRUSHES } from '../ink/inks.js';

const SIZE = 56;
const TIP = 20; // the tip's distance from the left and bottom of the picture

const OUTLINE = '#141416';
const TOOLS = {
  pen: { body: '#3b6fd4', cone: '#ffd23f' },
  helium: { body: '#ff6fa3', cone: '#ffd6e4' },
  elastic: { body: '#9b6bff', cone: '#e2d6ff' },
  watercolor: { body: '#e0913a', cone: '#5aa9e6' },
  glue: { body: '#c9b8f5', cone: '#9fe3f2' },
  whiteout: { body: '#ffffff', cone: '#dfe4ec' },
  pencil: { body: '#f0b93a', cone: '#f3dcb8' },
};

/**
 * The mouse pointer over the page: a bold pen or pencil, with a ring at its tip as wide as
 * the line it will draw. It is a real system cursor, so it never lags behind the mouse.
 */
export class Cursor {
  #view;
  #tool = 'pen';
  #width = BRUSHES.pen.width;

  constructor(view) {
    this.#view = view;
    window.addEventListener('resize', () => this.#show());
    this.#show();
  }

  /** tool is a key of TOOLS; width is the width of the line in metres. */
  set({ tool = this.#tool, width = this.#width }) {
    this.#tool = tool;
    this.#width = width;
    this.#show();
  }

  #show() {
    const pixels = (this.#width * window.innerHeight) / this.#view.height;
    const image = `data:image/svg+xml,${encodeURIComponent(picture(TOOLS[this.#tool] ?? TOOLS.pen, pixels / 2))}`;
    this.#view.canvas.style.cursor = `url("${image}") ${TIP} ${SIZE - TIP}, crosshair`;
  }
}

function picture({ body, cone }, radius) {
  const r = Math.min(TIP - 2.5, Math.max(2.5, radius)).toFixed(1);
  // Drawn pointing down, then leaned to the right. The white edge keeps it clear of dark ink.
  const shape = 'M0 0L-5.5-12V-32q0-3 3-3h5q3 0 3 3v20z';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
    <g transform="translate(${TIP} ${SIZE - TIP})" stroke-linejoin="round" fill="none">
      <circle r="${r}" stroke="#fff" stroke-width="4.5"/>
      <g transform="rotate(42)">
        <path d="${shape}" stroke="#fff" stroke-width="7"/>
        <path d="${shape}" fill="${body}" stroke="${OUTLINE}" stroke-width="3"/>
        <path d="M0 0L-5.5-12h11z" fill="${cone}" stroke="${OUTLINE}" stroke-width="2.5"/>
        <path d="M0 0L-2.3-5h4.6z" fill="${OUTLINE}"/>
      </g>
      <circle r="${r}" stroke="${OUTLINE}" stroke-width="2"/>
    </g>
  </svg>`;
}
