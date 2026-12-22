import * as THREE from 'three';
import { pointAround } from '../fire/kindling.js';
import { StrokeArt } from '../ink/art.js';
import { containsPoint, dist, pathLength, resample } from '../ink/geometry.js';
import { BRUSHES, CORD_CORES, dip, INKS } from '../ink/inks.js';
import { spotsAlong } from '../ink/poles.js';
import { feltShape, shownPose } from '../weather/things.js';
import { ANGLE, CORD_POINTS, CORD_STEP } from './format.js';
import { along, bentLine, toPoints } from './shapes.js';

const SPACING = 0.12; // metres between the points of a line that is drawn again
const LOOKS = 24; // places to look at across a shape, each way, to see how much of it is inked

/** Ink as it looked then. Inks and brushes that are gone from the game look like the pen. */
export const inkOf = ({ ink, brush, width }) => ({
  ...dip(Object.hasOwn(INKS, ink) ? ink : 'black', Object.hasOwn(BRUSHES, brush) ? brush : 'pen'),
  width: width / 100,
});

/** A finished drawing in a replay. */
export class InkBody {
  group = new THREE.Group();
  #parts;

  /**
   * @param saved a body from the replay
   * @param pours when shapes in it were filled: { pour, start, length }
   * @param fresh true if a line that was just drawn is the last part
   */
  constructor(saved, pours, fresh) {
    this.saved = saved;
    this.group.position.z = saved.hubs.length ? 2.1 : 2;
    this.#parts = saved.parts.map((part, i) => {
      const art = new StrokeArt(inkOf(part));
      // A piece that was cut out of a shape has sharp corners.
      const points = part.rims ? toPoints(part.points) : resample(toPoints(part.points), SPACING, part.closed);
      const cut = part.rims && { rims: part.rims.map(toPoints), scribble: { places: toPoints(part.scribble.slice(0, 4)), reach: part.scribble[4] / 100 } };
      art.setShape({ points, closed: part.closed, ...cut }, { local: true });
      art.group.position.z = 0;
      this.group.add(art.group);
      const stages = [
        { share: shareOf(part, points), ink: inkOf({ ...part, ink: part.fill }) },
        ...pours.filter(({ pour }) => pour.part === i).map((stop) => ({ share: shareOf(stop.pour, points), ink: inkOf({ ...part, ink: stop.pour.ink }), stop })),
      ];
      return { art, points, rims: cut?.rims, closed: part.closed, stages, bends: saved.bends[i], shown: '', filled: 0 };
    });
    for (const at of toPoints(saved.hubs)) {
      const gap = ({ points }) => Math.min(...points.map((p) => dist(p, at)));
      this.#parts.reduce((a, b) => (gap(b) < gap(a) ? b : a)).art.addHub(at);
    }
    this.wet = fresh ? this.#parts.at(-1).art : null;
    this.wet?.dry(0);
  }

  /** Take the place and shape of a frame. progressOf tells how far each pour has come. */
  show(frame, progressOf) {
    const { from, x, y, angle } = this.saved;
    const i = Math.floor(frame) - from;
    const next = Math.min(i + 1, x.length - 1);
    const mix = (track) => track[i] + (track[next] - track[i]) * (frame % 1);
    this.group.position.x = mix(x) / 100;
    this.group.position.y = mix(y) / 100;
    this.group.rotation.z = mix(angle) * ANGLE;
    for (const part of this.#parts) {
      if (part.bends) bendTo(part, part.bends.map(mix));
      if (part.closed) fillTo(part, progressOf);
    }
  }

  /** This drawing as Weather wants it, to stir the water and turn the wind. */
  get thing() {
    this.felt = feltShape(this.felt, this.#parts.map(({ bent, points }) => bent ?? points));
    return {
      key: this,
      shape: this.felt,
      outlines: () => this.#parts.map(({ closed, art }, k) => ({ points: this.felt[k], closed, width: art.ink.width })),
      pose: shownPose(this.group),
      art: this.group,
    };
  }

  /** Where this share of the way along one of the parts is in the world. */
  placeOf(index, along) {
    const part = this.#parts[index];
    if (!part) return null;
    const line = part.bent ?? part.points;
    const { x, y } = part.closed ? pointAround(line, along) : line[Math.round(along * (line.length - 1))];
    this.group.updateMatrixWorld();
    const at = part.art.group.localToWorld(new THREE.Vector3(x, y, 0));
    return { x: at.x, y: at.y };
  }

  /** The poles of its magnets in the world, for the iron filings around them. */
  get spots() {
    const magnets = this.#parts.filter(({ art }) => art.ink.poles);
    if (!magnets.length) return [];
    this.group.updateMatrixWorld();
    return magnets.flatMap(({ art, points, bent, closed, rims }) =>
      (rims ?? [bent ?? points]).flatMap((line) => spotsAlong(line, closed && !rims)).map(({ x, y, pole }) => {
        const p = art.group.localToWorld(new THREE.Vector3(x, y, 0));
        return { x: p.x, y: p.y, pole };
      }));
  }

  /** Let fresh ink dry. */
  dry(dt) {
    if (this.wet && !this.wet.dry(dt)) this.wet = null;
  }

  /** Points along the drawing in the world, for ink that flies off it. */
  get outline() {
    this.group.updateMatrixWorld();
    return this.#parts.flatMap(({ art, points }) =>
      points.filter((_, i) => i % 2 === 0).map((p) => art.group.localToWorld(new THREE.Vector3(p.x, p.y, 0))),
    );
  }

  dispose() {
    for (const { art } of this.#parts) art.dispose();
    this.group.removeFromParent();
  }
}

function bendTo(part, values) {
  const key = values.map((v) => v.toFixed(1)).join();
  if (key === part.shown) return;
  part.shown = key;
  const { art, points, closed } = part;
  if (closed) {
    art.group.position.x = values[0] / 100;
    art.group.position.y = values[1] / 100;
    art.group.rotation.z = values[2] * ANGLE;
    return;
  }
  const bent = bentLine(points, values);
  part.bent = bent;
  art.setShape({ points: bent, closed: false }, { local: true });
}

function fillTo(part, progressOf) {
  let share = 0;
  let ink = null;
  for (const stage of part.stages) {
    const progress = stage.stop ? progressOf(stage.stop) : 1;
    if (progress <= 0) break;
    ink = stage.ink;
    share += (stage.share - share) * progress;
  }
  if (share === part.filled) return;
  part.filled = share;
  part.art.showFill({ ink, share });
}

/** How full a shape is, from 0 to 1, or more for an overfilled balloon. Old runs saved round patches of ink, so measure what they cover. */
export function shareOf({ full, blots }, outline) {
  if (full !== undefined) return full / 1000;
  if (!blots.length) return 0;
  const [xs, ys] = [outline.map((p) => p.x), outline.map((p) => p.y)];
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let inside = 0;
  let inked = 0;
  for (let i = 0.5; i < LOOKS; i++) {
    for (let j = 0.5; j < LOOKS; j++) {
      const p = { x: left + ((right - left) * i) / LOOKS, y: bottom + ((top - bottom) * j) / LOOKS };
      if (!containsPoint(outline, p)) continue;
      inside++;
      for (let k = 0; k < blots.length; k += 3) {
        if (Math.hypot(p.x - blots[k] / 100, p.y - blots[k + 1] / 100) > blots[k + 2] / 100) continue;
        inked++;
        break;
      }
    }
  }
  return inside ? inked / inside : 0;
}

/** A rope or trampoline in a replay. */
export class InkCord {
  #shown = '';

  constructor(saved) {
    this.saved = saved;
    this.art = new StrokeArt(inkOf(saved));
    this.art.tint(CORD_CORES[saved.tight ? 'tight' : 'slack']);
  }

  show(frame) {
    const { from, x, y } = this.saved;
    const at = Math.min((frame - from) / CORD_STEP, x[0].length - 1);
    const i = Math.floor(at);
    const next = Math.min(i + 1, x[0].length - 1);
    const values = x.flatMap((track, k) => [track, y[k]]).map((track) => track[i] + (track[next] - track[i]) * (at - i));
    const key = values.map((v) => v.toFixed(1)).join();
    if (key === this.#shown) return;
    this.#shown = key;
    const pieces = (CORD_POINTS - 1) * 5;
    // A tight line is straight between its bends. A rope curves.
    this.points = this.saved.tight ? toPoints(values) : Array.from({ length: pieces + 1 }, (_, k) => ({
      x: along(values, 0, k / pieces, CORD_POINTS) / 100,
      y: along(values, 1, k / pieces, CORD_POINTS) / 100,
    }));
    this.art.setShape({ points: this.points, closed: false });
  }

  dispose() {
    this.art.dispose();
  }
}

/** A line while the pen draws it, and until it becomes part of a drawing. */
export class InkLine {
  spots = [];
  #shown = 0;

  constructor(saved) {
    this.saved = saved;
    this.points = toPoints(saved.points);
    this.length = pathLength(this.points);
    this.art = new StrokeArt(inkOf(saved));
    this.art.dry(0);
    this.tip = this.points[0];
  }

  /** Draw the first part of the line. progress runs from 0 to 1. */
  show(progress) {
    if (progress === this.#shown) return;
    this.#shown = progress;
    let left = this.length * progress;
    const drawn = [this.points[0]];
    for (let i = 1; i < this.points.length && left > 0; i++) {
      const a = this.points[i - 1];
      const b = this.points[i];
      const t = Math.min(1, left / (dist(a, b) || 1e-6));
      drawn.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      left -= dist(a, b);
    }
    this.tip = drawn.at(-1);
    this.spots = this.art.ink.poles ? spotsAlong(drawn) : [];
    this.art.setShape({ points: drawn, closed: false });
  }

  dispose() {
    this.art.dispose();
  }
}
