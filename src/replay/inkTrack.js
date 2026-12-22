import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { FilingsArt } from '../ink/filingsArt.js';
import { FRAME_RATE } from './format.js';
import { GlueTrack } from './glueTrack.js';
import { InkBody, InkCord, InkLine } from './inkBody.js';
import { PAINT_ART } from './paintArt.js';

/**
 * Everything that was drawn in a run, as it was at some moment: lines, drawings, ropes and what is brushed
 * on the page. The timeline has `stops` and `progressOf`, which tell when the pen drew what (see timeline.js).
 */
export class InkTrack {
  #bodies = new Map(); // artwork by number, made when it is first needed
  #lines = new Map();
  #cords = new Map();
  #paints = new Map();
  #glue;
  #filings;
  #run;
  #timeline;
  #root;
  #bits;
  #time = 0;

  /** @param root the three.js object to draw in. bits flies off drawings that end. */
  constructor(run, timeline, root, bits) {
    this.#run = run;
    this.#timeline = timeline;
    this.#root = root;
    this.#bits = bits;
    this.#glue = new GlueTrack(run, timeline, root);
    this.#filings = new FilingsArt(root);
  }

  /**
   * Show a time in seconds, which is this frame. stop is what the pen is at work on, if everything waits for it.
   * jumped means that what is shown now doesn't follow from what was shown last.
   */
  show(time, frame, { stop = null, dt, jumped }) {
    this.#time = time;
    this.#showBodies(frame, dt, jumped);
    this.#showCords(frame);
    this.#showPaints(frame, jumped ? Infinity : dt);
    this.#showLines(frame, stop);
    const seen = [...this.#bodies.values()].filter(({ group }) => group.visible);
    this.#filings.show([...seen, ...this.#lines.values()].flatMap(({ spots }) => spots));
  }

  /** The drawings that can be seen now, as Weather wants them. */
  get things() {
    return [...this.#bodies.values()].filter(({ group }) => group.visible).map(({ thing }) => thing);
  }

  /** How near the weakest glue is to tearing, from 0 to 1. */
  get strain() {
    return this.#glue.strain;
  }

  /** The line that the pen is drawing. */
  lineOf(stop) {
    return this.#lines.get(this.#timeline.stops.indexOf(stop));
  }

  bodyAt(i) {
    return this.#bodies.get(i);
  }

  cordAt(i) {
    return this.#cords.get(i);
  }

  dispose() {
    for (const art of [...this.#bodies.values(), ...this.#lines.values(), ...this.#cords.values(), ...this.#paints.values(), this.#glue, this.#filings]) art.dispose();
  }

  #showBodies(frame, dt, jumped) {
    const progressOf = (stop) => this.#timeline.progressOf(stop, this.#time);
    this.#run.bodies.forEach((saved, i) => {
      const shown = frame >= saved.from && frame < saved.to;
      let body = this.#bodies.get(i);
      if (!shown) {
        if (body?.group.visible && !jumped && frame >= saved.to) this.#dissolve(body);
        if (body) body.group.visible = false;
        return;
      }
      if (!body) {
        const pours = this.#timeline.stops.filter(({ pour }) => pour?.body === i);
        const fresh = !jumped && this.#run.lines.some(({ until }) => until === saved.from);
        body = new InkBody(saved, pours, fresh);
        this.#root.add(body.group);
        this.#bodies.set(i, body);
      }
      body.group.visible = true;
      body.show(frame, progressOf);
      body.dry(jumped ? Infinity : dt);
    });
  }

  /** A drawing that ends while no other takes its place has met a coffee stain, left the page or was erased. */
  #dissolve(body) {
    const { to } = body.saved;
    if (to >= this.#run.frames || this.#run.bodies.some(({ from }) => from === to)) return;
    if (this.#run.paints.some(({ ink, at }) => ink === 'whiteout' && at === to - 1)) return;
    emit('dissolve', { x: body.group.position.x, y: body.group.position.y });
    for (const at of body.outline) this.#bits.spray(at, INK, 1, 1.5);
  }

  #showCords(frame) {
    this.#run.cords.forEach((saved, i) => {
      let cord = this.#cords.get(i);
      if (frame < saved.from || frame >= saved.to) {
        cord?.dispose();
        this.#cords.delete(i);
        return;
      }
      if (!cord) {
        this.#cords.set(i, (cord = new InkCord(saved)));
        this.#root.add(cord.art.group);
      }
      cord.show(frame);
    });
  }

  #showPaints(frame, dt) {
    this.#glue.show(this.#time, frame, dt);
    this.#timeline.stops.forEach((stop, i) => {
      if (!stop.paint) return;
      let art = this.#paints.get(i);
      const { paint } = stop;
      const shown = this.#time >= stop.start && frame < Math.max(paint.until, paint.at + 1);
      if (!shown || !PAINT_ART[paint.ink]) {
        art?.dispose();
        this.#paints.delete(i);
        return;
      }
      if (!art) {
        art = PAINT_ART[paint.ink](paint);
        this.#root.add(art.group);
        this.#paints.set(i, art);
      }
      const left = paint.until < this.#run.frames ? (paint.until - frame) / FRAME_RATE : Infinity;
      art.show(this.#timeline.progressOf(stop, this.#time), { dt, left });
    });
  }

  #showLines(frame, stop) {
    this.#timeline.stops.forEach((other, i) => {
      if (!other.line) return;
      const shown = other === stop || (this.#time >= other.start && frame < other.line.until);
      let line = this.#lines.get(i);
      if (!shown) {
        line?.dispose();
        this.#lines.delete(i);
        return;
      }
      if (!line) {
        line = new InkLine(other.line);
        this.#root.add(line.art.group);
        this.#lines.set(i, line);
      }
      line.show(this.#timeline.progressOf(other, this.#time));
    });
  }
}
