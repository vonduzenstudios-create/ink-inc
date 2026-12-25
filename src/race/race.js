import { INK } from '../art/palette.js';
import { quietly } from '../core/events.js';
import { Bits } from '../ink/bits.js';
import { EVENTS, FRAME_RATE } from '../replay/format.js';
import { Ghost } from '../replay/ghost.js';
import { InkTrack } from '../replay/inkTrack.js';
import { Pace } from '../replay/pace.js';
import { Faint } from './faint.js';
import { Tag } from './tag.js';

const OPACITY = 0.1;
const BREAKS = ['snap', 'pop', 'crack'];

/**
 * A saved run that the player races against: its player and drawings, faint on the page, at the same time
 * on the level's clock. It is only a picture. It never touches the game, is not in the player's own
 * replay, and nothing hears what happens in it.
 */
export class Race {
  time = 0;
  #frame = 0;
  #events = 0;
  #jumped = true;

  /**
   * @param run a decoded replay
   * @param name whose run it is, or null if it is the player's own
   * @param getLevel, isUnderWater what the ghost's ink lands on and floats in when it dies
   */
  constructor({ run, name, view, getLevel, isUnderWater }) {
    this.run = run;
    this.name = name;
    this.view = view;
    this.pace = new Pace(run);
    this.faint = new Faint(view.scene, OPACITY);
    const { scene } = this.faint;
    this.ghost = new Ghost({ run, scene, getSolids: () => getLevel().solids, isUnderWater });
    this.bits = new Bits(scene);
    this.ink = new InkTrack(run, this.pace, scene, this.bits);
    this.tag = new Tag(view, name ?? 'You');
  }

  /** Seconds that the ghost took. */
  get finish() {
    return this.pace.finish;
  }

  /** Whether this run is on this level. */
  isOn({ id }) {
    return this.run.level.id === id;
  }

  /** Back to the start. */
  restart() {
    this.time = 0;
    this.#jumped = true;
  }

  /** Show the ghost at a time in seconds on the level's clock. */
  render(time, realDt) {
    this.time = time;
    quietly(() => this.#show(time, realDt));
    this.faint.cover(this.view);
    this.tag.show(this.ghost.figure.mesh.visible ? this.ghost.position : null);
  }

  hide() {
    this.faint.mesh.visible = false;
    this.tag.show(null);
  }

  #show(time, realDt) {
    this.faint.mesh.visible = true;
    const frame = this.pace.frameAt(time);
    const jumped = this.#jumped;
    const dt = jumped ? 0 : Math.max(0, frame - this.#frame) / FRAME_RATE;
    if (jumped) this.bits.clear();
    this.#playEvents(frame, jumped);
    if (jumped) this.ghost.jumpTo(frame);
    else this.ghost.advance(frame, dt);
    this.ghost.figure.mesh.visible = !this.pace.isAway(frame);
    this.ink.show(time, frame, { dt: realDt, jumped });
    this.bits.update(dt);
    this.#frame = frame;
    this.#jumped = false;
  }

  #playEvents(frame, jumped) {
    const { events } = this.run;
    if (jumped) this.#events = events.filter(([at]) => at < frame).length;
    for (; this.#events < events.length && events[this.#events][0] <= frame; this.#events++) {
      const [, type, a, b] = events[this.#events];
      if (BREAKS.includes(EVENTS[type])) this.bits.spray({ x: a / 100, y: b / 100 }, INK, 9, 5);
      else this.ghost.handle(type, a, b);
    }
  }

  dispose() {
    this.ink.dispose();
    this.bits.clear();
    this.ghost.dispose();
    this.faint.dispose();
    this.tag.dispose();
  }
}
