import { BONES } from '../player/poses.js';
import { CLOTHES } from './clothes.js';
import { FACES } from './faces.js';
import { HATS } from './hats.js';

const HAT_TOP = 0.5; // metres from the middle of the head to the top of the tallest hat
const LEAST = 0.12; // how flat a low ceiling presses a hat

const EDGE = 0.036; // black around tubes and balls

/** Draws in the figure's own strokes, from a place and a slant on the body. */
class Stencil {
  constructor(figure, place) {
    this.figure = figure;
    this.place = place;
  }

  /** Points with corners stay corners: each one is given twice, close by. */
  line(points, width, color, closed = false) {
    const path = closed ? [...points, points[0]] : points;
    this.figure.line(path.map(this.place), () => width, color, closed);
  }

  /** Points close enough together to be a round line. */
  curve(points, width, color) {
    this.figure.line(points.map(this.place), () => width, color);
  }

  /** A coloured line with a black one around it, bending smoothly through a few points. */
  tube(points, width, color) {
    const path = rounded(points);
    this.curve(path, width, this.figure.black);
    this.curve(path, width - EDGE * 2, color);
  }

  /** A coloured dot with a black line around it. */
  ball(at, r, color) {
    this.dot(at, r, this.figure.black);
    this.dot(at, r - EDGE, color);
  }

  /** A filled shape with a black line around it. Every corner has to be in sight of `middle`. */
  shape(points, color, width, middle = average(points)) {
    this.figure.fill(this.place(middle), [...points, points[0]].map(this.place), color);
    if (width) this.line(points, width, this.figure.black, true);
  }

  dot({ x, y }, r, color) {
    const ring = Array.from({ length: 13 }, (_, i) => ({ x: x + Math.cos((i / 6) * Math.PI) * r, y: y + Math.sin((i / 6) * Math.PI) * r }));
    this.figure.fill(this.place({ x, y }), ring.map(this.place), color);
  }
}

/** More points between a few, on a smooth curve through all of them. */
function rounded(points, steps = 4) {
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  const path = points.slice(1).flatMap((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const between = (k, t) => b[k] + (t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))) / 2;
    return Array.from({ length: steps }, (_, step) => ({ x: between('x', step / steps), y: between('y', step / steps) }));
  });
  return [...path, points.at(-1)];
}

const average = (points) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

/** Turns a place on the body, slanted by `lean`, into one from the player's feet. */
const slanted = (origin, lean, turn) => ({ x, y }) => ({
  x: (origin.x + x * Math.cos(lean) + y * Math.sin(lean)) * turn,
  y: origin.y - x * Math.sin(lean) + y * Math.cos(lean),
});

/** What one figure wears, with what moves by itself: a propeller, a bag, cloth. */
export class Outfit {
  #spin = 0;
  #bounce = { y: 0, speed: 0 };
  #cloth = null;
  #clothOf = null;
  #last = null;

  /**
   * Call first in every frame.
   * @param body {shoulders, head, lean, headLean} of the figure, which faces +x, from its feet
   * @param at where its feet are on the page
   * @param room height of the space it is in, for the hat
   */
  begin(figure, look, { body, at, turn, time, room }) {
    const dt = this.#last ? Math.min(0.1, Math.max(0, time - this.#last.time)) : 0;
    const moved = this.#last ? { x: at.x - this.#last.x, y: at.y - this.#last.y } : { x: 0, y: 0 };
    this.#last = { x: at.x, y: at.y, time };
    this.look = look;
    this.body = body;
    const speed = dt ? Math.min(12, Math.hypot(moved.x, moved.y) / dt) : 0;
    this.#spin += dt * (2.5 + speed * 2.6);
    this.#bob(dt, dt ? moved.y / dt : 0, body);

    this.onBody = new Stencil(figure, slanted(body.shoulders, body.lean, turn));
    this.onBody.free = new Stencil(figure, (p) => p);
    const place = slanted(body.head, body.headLean, turn);
    this.onFace = new Stencil(figure, place);
    this.onHead = new Stencil(figure, pressed(place, body.head.y, room));

    const { cloth } = CLOTHES[look.back] ?? {};
    if (this.#clothOf !== look.back) this.#cloth = cloth?.() ?? null;
    this.#clothOf = look.back;
    this.#cloth?.update(dt, this.onBody.place(this.#cloth.tie), at, turn);
  }

  behind() {
    CLOTHES[this.look.back]?.behind?.(this.onBody, this.#parts);
  }

  front() {
    CLOTHES[this.look.back]?.front?.(this.onBody, this.#parts);
    FACES[this.look.face]?.(this.onFace, this.#parts);
    HATS[this.look.hat]?.(this.onHead, this.#parts);
  }

  get #parts() {
    return { time: this.#last.time, spin: this.#spin, bounce: this.#bounce.y, cloth: this.#cloth };
  }

  /** A bag that is thrown up by every step and landing. */
  #bob(dt, vy, { shoulders }) {
    const bag = this.#bounce;
    const now = vy * 0.012 + shoulders.y * 0.9;
    const kick = this.lastBob === undefined || !dt ? 0 : now - this.lastBob;
    this.lastBob = now;
    for (let left = dt; left > 1e-6; left -= STEP) {
      const step = Math.min(left, STEP);
      bag.speed += (-bag.y * 420 - bag.speed * 16) * step;
      bag.y += bag.speed * step;
    }
    bag.y = Math.max(-0.07, Math.min(0.07, bag.y - kick * 0.5));
  }
}

const STEP = 1 / 120;

/** Under a low ceiling the part of a hat that is above the head is pressed flat. */
function pressed(place, head, room) {
  const top = head + BONES.head * 0.9;
  const share = Math.max(LEAST, Math.min(1, (room - 0.03 - top) / (head + HAT_TOP - top)));
  if (share === 1) return place;
  return (p) => {
    const { x, y } = place(p);
    return { x, y: y > top ? top + (y - top) * share : y };
  };
}
