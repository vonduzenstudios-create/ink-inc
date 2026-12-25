import * as THREE from 'three';
import { blobGeometry } from '../art/blob.js';
import { shapedSplat } from '../looks/splatShapes.js';
import { Trail } from '../looks/trail.js';
import { Figure } from '../player/figure.js';
import { idle, run, strideLength } from '../player/poses.js';

/** Draws the game's own figure and splats on the catalog's paper, so its pictures are never out of date. */

const styles = new Map();
const style = (r, g, b) => {
  const key = `${r},${g},${b}`;
  if (!styles.has(key)) {
    if (styles.size > 500) styles.clear();
    styles.set(key, new THREE.Color(r, g, b).getStyle());
  }
  return styles.get(key);
};

/** Draw what is in some InkStrokes. The canvas has to be set to metres, with y up. */
export function paintStrokes(ctx, { positions, colors, count }) {
  let fill = null;
  let depth = null;
  const flush = () => fill && ctx.fill();
  for (let i = 0; i < count * 3; i += 9) {
    const next = style(colors[i], colors[i + 1], colors[i + 2]);
    if (next !== fill || positions[i + 2] !== depth) {
      flush();
      fill = next;
      depth = positions[i + 2];
      ctx.fillStyle = fill;
      ctx.beginPath();
    }
    triangle(ctx, positions[i], positions[i + 1], positions[i + 3], positions[i + 4], positions[i + 6], positions[i + 7]);
  }
  flush();
}

/** All go round the same way, so those that overlap or touch become one shape without seams. */
function triangle(ctx, ax, ay, bx, by, cx, cy) {
  ctx.moveTo(ax, ay);
  if ((bx - ax) * (cy - ay) > (by - ay) * (cx - ax)) {
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
  } else {
    ctx.lineTo(cx, cy);
    ctx.lineTo(bx, by);
  }
  ctx.closePath();
}

/** The outline of a splat, to be drawn again and again. */
export function splatPath(id) {
  const geometry = blobGeometry(shapedSplat(id), 0.04);
  const { array } = geometry.getAttribute('position');
  const path = new Path2D();
  const index = geometry.getIndex().array;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    triangle(path, array[a], array[a + 1], array[b], array[b + 1], array[c], array[c + 1]);
  }
  geometry.dispose();
  return path;
}

/** Get a canvas ready: `scale` pixels to a metre, y up, and the place `x`, `y` in its middle. */
export function aim(canvas, { x, y, scale }) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const dense = width / canvas.logicalWidth;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(scale * dense, 0, 0, -scale * dense, width / 2 - x * scale * dense, height / 2 + y * scale * dense);
  return ctx;
}

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  const dense = Math.min(3, Math.max(2, window.devicePixelRatio));
  canvas.logicalWidth = width;
  canvas.width = width * dense;
  canvas.height = height * dense;
  canvas.style.aspectRatio = `${width} / ${height}`;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

// How each slot is shown: the middle of the picture in metres, and pixels to a metre.
const VIEWS = {
  ink: { x: 0, y: 0.86, scale: 50 },
  hat: { x: 0.03, y: 1.69, scale: 94 },
  back: { x: -0.12, y: 0.9, scale: 52 },
  face: { x: 0.03, y: 1.57, scale: 120 },
  trail: { x: -0.75, y: 0.86, scale: 48 },
};
const CHEST = { x: 0.02, y: 1.42, scale: 105 };
const BACK = { x: -0.14, y: 1.25, scale: 76 };
const WINGS = { x: -0.3, y: 1.3, scale: 62 };
// Things that show better on somebody who stands still.
const CLOSE = {
  bowtie: CHEST, tie: CHEST, medal: CHEST, backpack: BACK, pencils: BACK, shell: BACK, guitar: BACK, wings: WINGS, rocket: BACK,
  basket: BACK, bulbs: { x: 0.02, y: 1.28, scale: 95 }, sack: BACK, gobbler: { x: -0.2, y: 1.2, scale: 66 }, batwings: WINGS, fin: BACK, airtank: BACK, snail: BACK, floaty: { x: 0.1, y: 1.15, scale: 70 }, satellite: { x: -0.18, y: 1.2, scale: 58 },
};
const SPEED = 6.5;

/** A picture of one thing from the catalog. */
export function pictureOf({ id, slot }, width = 150, height = 96) {
  const canvas = makeCanvas(width, height);
  if (slot === 'splat') {
    const ctx = aim(canvas, { x: 0, y: 0, scale: 66 });
    ctx.fillStyle = '#141416';
    ctx.fill(splatPath(id));
    return canvas;
  }
  const close = slot === 'back' ? CLOSE[id] : null;
  const isStill = close || slot === 'hat' || slot === 'face';
  paintFigure(canvas, { [slot]: id }, close ?? VIEWS[slot], isStill ? 0 : SPEED);
  return canvas;
}

/** The figure in the middle of a run, or standing still. */
export function paintFigure(canvas, look, view, speed = 0) {
  const figure = new Figure(() => look);
  const trail = new Trail();
  const dt = 1 / 60;
  let phase = 0.02;
  let time = 0;
  // Long enough for cloth to stream out, and to end on a wide step.
  for (let i = 0; i < 80 || (speed && Math.abs((phase % 1) - 0.92) > 0.02); i++) {
    time += dt;
    phase += (speed * dt) / strideLength(speed || 1);
    figure.mesh.position.x += speed * dt;
    figure.draw(speed ? run(phase, speed) : idle(time, 0), 1, time);
    trail.update(dt, look.trail, figure.mesh.position);
  }
  const ctx = aim(canvas, view);
  ctx.translate(-figure.mesh.position.x, 0);
  paintStrokes(ctx, trail.strokes);
  ctx.translate(figure.mesh.position.x, 0);
  paintStrokes(ctx, figure.strokes);
  figure.dispose();
  trail.dispose();
}

