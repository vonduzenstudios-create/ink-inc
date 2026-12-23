import { decode } from '../replay/format.js';
import { giftScene } from './gift.js';
import { bytesOf, firstLevels, LESSONS } from './lessons.js';
import { Seen } from './seen.js';

/**
 * Explains a new tool before the first level that has it: a scene in which the art teacher brings
 * it, and then a demonstration that was played in the game. Levels that aren't in the game's own
 * chapters, such as the playground and those that players make, have no lessons.
 */
export class Unlocks {
  #game;
  #first;
  #fresh = null; // the tool that was explained last, until it was pointed out

  /** @param chapters the game's own, or null for a page of its own */
  constructor(game, chapters, seen = new Seen()) {
    this.#game = game;
    this.#first = chapters ? firstLevels(chapters.flatMap(({ levels }) => levels)) : {};
    this.seen = seen;
  }

  /** The lessons that the player has had, to look at again. */
  get had() {
    return LESSONS.filter(({ id }) => this.#first[id] && this.seen.has(id));
  }

  /** The next lesson that is due before a level, or null. */
  due({ id: level }) {
    return LESSONS.find(({ id }) => this.#first[id] === level && !this.seen.has(id)) ?? null;
  }

  /** Bring the new tool, show how it works, and then call onDone. */
  async teach(lesson, onDone) {
    const { theater } = this.#game;
    const demo = decode(bytesOf(lesson)).catch((error) => {
      console.error(error);
      return null; // it goes on without the demonstration
    });
    const scene = giftScene(lesson, { isCalm: theater.isCalm });
    await theater.show(scene);
    const run = await demo;
    if (theater.scene !== scene) return; // something else was started meanwhile
    const finish = () => {
      this.seen.add(lesson.id);
      if (lesson.tool) this.#fresh = lesson.id;
      onDone();
    };
    theater.close(() => (run ? this.#game.demonstrate(run, lesson, finish) : finish()));
  }

  /** Show only the demonstration again. */
  async again(lesson, onDone) {
    this.#game.demonstrate(await decode(bytesOf(lesson)), lesson, onDone);
  }

  /** Point at the tool that was just explained, now that the level's tools are in the bar. */
  point(tools) {
    if (!this.#fresh) return;
    tools.querySelector(`[data-tool="${this.#fresh}"]`)?.classList.add('new');
    this.#fresh = null;
  }
}
