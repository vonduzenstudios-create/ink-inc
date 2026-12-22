import { FRAME_RATE, STATES } from './format.js';
import { lineTime, POUR_TIME } from './timeline.js';

const HOLD = 45; // steps between two frames from which on nobody moved, rather than moved slowly
const LEAST = 1e-3; // seconds
const DOOR = 12; // centimetres from the middle of the door at which the player is through

/**
 * When everything happened on the level's clock, which runs on real time. A race goes by this. A
 * replay goes by Timeline instead, which skips waits and shows the pen at one line at a time.
 */
export class Pace {
  constructor(run) {
    this.run = run;
    this.pace = run.pace ?? guessPace(run);
    /** Seconds on the clock at which the player reached the exit. */
    this.finish = (run.clock ?? this.#clockAt(run.exit)) / FRAME_RATE;
    // What the pen makes is there by the next frame, and it was at work on that until then.
    this.stops = strokesOf(run).map(({ length, ...stroke }) => {
      const end = this.#clockAt(stroke.at + 1) / FRAME_RATE;
      const start = Math.max(0, end - length);
      return { ...stroke, start, length: Math.max(LEAST, end - start) };
    });
  }

  /** The frame at a time in seconds, which can lie between two. */
  frameAt(time) {
    const { pace, run } = this;
    const now = time * FRAME_RATE;
    let i = pace.length - 2;
    while (i > 0 && pace[i + 1] > now) i -= 2;
    const [from, start, to, end] = pace.slice(i, i + 4);
    const gone = Math.max(0, now - start);
    if (to === undefined) return Math.min(run.frames - 1, from + gone);
    const steps = to - from;
    if (end - start <= steps) return Math.min(to, from + (gone * steps) / (end - start || 1));
    if (gone <= steps - 1) return from + gone;
    const left = end - start - (steps - 1);
    const past = gone - (steps - 1);
    return to - 1 + Math.min(1, left > HOLD ? Math.max(0, past - left + 1) : past / left);
  }

  /** How far a stop has come at a time, from 0 to 1. */
  progressOf({ start, length }, time) {
    return Math.min(1, Math.max(0, (time - start) / length));
  }

  /** Whether the player has gone through the door by this frame, or is dead. */
  isAway(frame) {
    const { exit, level, player } = this.run;
    const i = Math.floor(frame);
    return STATES[player.pose[i] & 7] === 'gone' || (i >= exit && Math.abs(player.x[i] - level.exit.x * 100) < DOOR);
  }

  /** The step of the clock on which a frame was. */
  #clockAt(frame) {
    const { pace } = this;
    let i = pace.length - 2;
    while (i > 0 && pace[i] > frame) i -= 2;
    const clock = Math.max(pace[i + 1], pace[i + 1] + frame - pace[i]);
    return Math.min(clock, pace[i + 3] ?? Infinity);
  }
}

/** All that the pen did, with the seconds it takes to show that. */
const strokesOf = ({ lines, pours, paints = [] }) => [
  ...lines.map((line) => ({ at: line.at, line, length: lineTime(line.points) })),
  ...paints.map((paint) => ({ at: paint.at, paint, length: lineTime(paint.points) })),
  ...pours.map((pour) => ({ at: pour.at, pour, length: POUR_TIME })),
].sort((a, b) => a.at - b.at);

/**
 * Older runs only say how long they took in all. Most of the time that their frames don't account for
 * went into drawing, so it is shared out over the strokes, more to longer ones. That way they still
 * arrive exactly on time. Those from before time counted get the time that a replay takes.
 */
function guessPace(run) {
  const strokes = strokesOf(run);
  const { x } = run.player;
  const moved = x.findIndex((at) => Math.abs(at - x[0]) > 1);
  const begin = Math.min(moved < 0 ? run.exit : moved, strokes[0]?.at ?? Infinity, run.exit);
  const drawn = strokes.filter(({ at }) => at < run.exit);
  const usual = drawn.reduce((sum, { length }) => sum + length, 0);
  const spare = run.clock === undefined ? usual * FRAME_RATE : Math.max(0, run.clock - (run.exit - begin));
  const pace = [begin, 0];
  const pause = (at, steps) => {
    const [last, clock] = pace.slice(-2);
    if (at + 1 > last) pace.push(at + 1, clock + at + 1 - last + steps);
    else pace[pace.length - 1] += steps;
  };
  for (const { at, length } of drawn) pause(at, (spare * length) / usual);
  if (!drawn.length && spare) pause(begin, spare);
  return pace;
}
