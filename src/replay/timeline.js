import { FRAME_RATE } from './format.js';

const PEN_SPEED = 13; // metres per second
const LINE_TIME = [0.35, 1.6]; // seconds, at least and at most
const POUR_TIME = 0.8;
const BLOT_TIME = 0.4;

/**
 * When everything is shown. The game nearly stands still while the player draws, so on the
 * clock of the game a line takes no time. The replay stops the game there, and gives the pen
 * time to draw.
 */
export class Timeline {
  constructor({ frames, lines, pours, blots = [], paints = [] }) {
    const stops = [
      ...lines.map((line) => ({ at: line.at, line, length: lineTime(line.points) })),
      ...blots.map((blot) => ({ at: blot.at, blot, length: BLOT_TIME })),
      ...paints.map((paint) => ({ at: paint.at, paint, length: lineTime(paint.points) })),
      ...pours.map((pour) => ({ at: pour.at, pour, length: POUR_TIME })),
    ].sort((a, b) => a.at - b.at);
    let waited = 0;
    /** The moments when the pen is at work: { at, start, length, line, pour, blot or paint }. */
    this.stops = stops.map((stop) => {
      const start = stop.at / FRAME_RATE + waited;
      waited += stop.length;
      return { ...stop, start };
    });
    this.last = frames - 1;
    this.duration = this.last / FRAME_RATE + waited;
  }

  /** The frame to show at a time in seconds, and what the pen is doing if it is at work. */
  locate(time) {
    let waited = 0;
    for (const stop of this.stops) {
      if (time < stop.start) break;
      const progress = (time - stop.start) / stop.length;
      if (progress < 1) return { frame: stop.at, stop, progress };
      waited += stop.length;
    }
    // Rounding must not lead past either end.
    const frame = Math.min(this.last, Math.max(0, (time - waited) * FRAME_RATE));
    return { frame, stop: null, progress: 0 };
  }

  /** How far a stop has come at a time, from 0 to 1. */
  progressOf({ start, length }, time) {
    return Math.min(1, Math.max(0, (time - start) / length));
  }
}

function lineTime(points) {
  let length = 0;
  for (let i = 2; i < points.length; i += 2) length += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]) / 100;
  return Math.min(LINE_TIME[1], Math.max(LINE_TIME[0], length / PEN_SPEED));
}
