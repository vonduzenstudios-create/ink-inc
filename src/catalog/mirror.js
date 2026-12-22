import { Trail } from '../looks/trail.js';
import { Figure } from '../player/figure.js';
import { airborne, idle, mix, run, smooth, strideLength } from '../player/poses.js';
import { aim, makeCanvas, paintStrokes, splatPath } from './picture.js';

const SPEED = 6.2; // metres per second
const VIEW = { x: 0, y: 1.3, scale: 80 };
// Seconds into the round: stand, run, jump, land, run on, stop.
const RUN = 1.6;
const JUMP = 3.1;
const LAND = 3.75;
const STOP = 5;
const ROUND = 5.6;
const HIGH = 0.8;
const ROW = 0.42; // metres between the lines on the paper

/** The figure running about in what the player wears or tries on. Runs only between start and stop. */
export class Mirror {
  canvas = makeCanvas(230, 250);
  #figure;
  #trail = new Trail();
  #frame = 0;
  #splats = [];
  #paths = new Map();

  constructor(getLook) {
    this.getLook = getLook;
    this.#figure = new Figure(getLook);
  }

  start() {
    this.stop();
    this.time = 0;
    this.phase = 0;
    this.pace = 0;
    this.#splats = [];
    this.#trail.clear();
    let last = null;
    const tick = (now) => {
      this.#frame = requestAnimationFrame(tick);
      this.update(Math.min(0.05, last === null ? 1 / 60 : (now - last) / 1000));
      last = now;
    };
    this.#frame = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.#frame);
  }

  update(dt) {
    const before = this.time % ROUND;
    this.time += dt;
    const at = this.time % ROUND;
    const { position } = this.#figure.mesh;
    const goal = at > RUN && at < STOP ? 1 : 0;
    this.pace += (goal - this.pace) * (1 - Math.exp(-dt * 9));
    const speed = this.pace * SPEED;
    position.x += speed * dt;
    const air = (at - JUMP) / (LAND - JUMP);
    const flying = air > 0 && air < 1;
    position.y = flying ? HIGH * 4 * air * (1 - air) : 0;
    if (!flying) this.phase += (speed * dt) / strideLength(speed);
    let pose = mix(idle(this.time, 0), run(this.phase, speed), smooth(this.pace * 1.3));
    if (air > -0.1 && air < 1.15) {
      const share = smooth(Math.min((air + 0.1) / 0.2, (1.15 - air) / 0.2));
      pose = mix(pose, airborne(1 - 2 * Math.min(1, Math.max(0, air)), this.time, 0), share);
    }
    const look = this.getLook();
    if (before < LAND && at >= LAND && look.splat) this.#splats.push({ id: look.splat, x: position.x, age: 0, turn: Math.random() - 0.5 });
    this.#figure.draw(pose, 1, this.time);
    this.#trail.update(dt, look.trail, position);
    this.#paint(dt);
  }

  #paint(dt) {
    const { x, y } = this.#figure.mesh.position;
    const ctx = aim(this.canvas, VIEW);
    const half = 1.5;
    ctx.save();
    ctx.translate(-x, 0);
    ctx.fillStyle = '#b9d8ee';
    for (let row = 1; row < 8; row++) ctx.fillRect(x - half, row * ROW - 0.2, half * 2, 0.012);
    ctx.fillStyle = '#141416';
    this.#splats = this.#splats.filter((splat) => (splat.age += dt) < 6);
    for (const { id, x: at, age, turn } of this.#splats) {
      if (!this.#paths.has(id)) this.#paths.set(id, splatPath(id));
      ctx.save();
      ctx.translate(at, 0.32);
      ctx.rotate(turn);
      const size = 0.95 * (1 - 0.75 * (1 - Math.min(1, age / 0.14)) ** 3);
      ctx.scale(size, size);
      ctx.fill(this.#paths.get(id));
      ctx.restore();
    }
    paintStrokes(ctx, this.#trail.strokes);
    // The ground, with a tuft now and then so that it can be seen to go by.
    ctx.fillStyle = '#141416';
    ctx.fillRect(x - half, -0.1, half * 2, 0.07);
    ctx.fillStyle = '#4fae4a';
    for (let tuft = Math.floor(x - half); tuft < x + half; tuft += 0.5) {
      for (const lean of [-0.05, 0, 0.05]) {
        ctx.beginPath();
        ctx.moveTo(tuft + lean - 0.015, -0.04);
        ctx.lineTo(tuft + lean * 2.2, 0.09 - Math.abs(lean));
        ctx.lineTo(tuft + lean + 0.015, -0.04);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.translate(0, y);
    paintStrokes(ctx, this.#figure.strokes);
  }
}
