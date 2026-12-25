import * as THREE from 'three';
import { Bleed } from './bleed.js';
import { Burn } from './burn.js';
import { Burst } from './burst.js';
import { Haunt } from './haunt.js';
import { RollOver, Squash } from './squash.js';
import { Suffocate } from './suffocate.js';
import { outward } from '../core/gravity.js';

/**
 * Every way to die. To add one:
 * - write its effect. It is made with { root, feet, pose, turn, a, b, solids, isUnderWater, follow, getLook }: a group to
 *   draw in, where the player's feet are, how they were drawn last, and two numbers of its own.
 *   getLook is for new Figure(getLook), so that it is dressed like they are.
 *   follow() tells where their feet are now, or null once they are back.
 *   update(dt) moves it on, `done` tells when nothing of it is left, and dispose() removes it.
 * - list it here. `seconds` is how long the player is gone. The effect can go on after that.
 *   With `lingers` the body stays in the world meanwhile, and moves along with what it is in.
 * - add its name at the end of EVENTS in src/replay/format.js, so that replays show it.
 * - call #hurt(name, a, b) in src/game/game.js when it happens. a and b are saved in centimetres.
 */
export const DEATHS = {
  burst: { Effect: Burst, seconds: 0.45 },
  squash: { Effect: Squash, seconds: 1.05 }, // a: wall they are flattened on, -1 left, 1 right or 0 for the floor. b: speed
  rollOver: { Effect: RollOver, seconds: 1.3 }, // a: speed to the right. b: radius of what rolls
  bleed: { Effect: Bleed, seconds: 1.5 }, // a: how high the water is above the feet. b: how deep it is below them
  suffocate: { Effect: Suffocate, seconds: 1.7, lingers: true },
  burn: { Effect: Burn, seconds: 1.35 },
  haunt: { Effect: Haunt, seconds: 1.3 },
};

export const SKIP_AFTER = 0.25; // seconds until a key press brings the player back

/** What dying looks like. It never changes the game, and playback uses it too. */
export class Deaths {
  #effects = [];

  constructor({ scene, getSolids = () => [], isUnderWater = () => false, getLook }) {
    this.scene = scene;
    this.getSolids = getSolids;
    this.isUnderWater = isUnderWater;
    this.getLook = getLook;
  }

  play(kind, { feet, upright = 0, pose, turn, a, b, follow }) {
    const root = new THREE.Group();
    this.scene.add(root);
    // Every effect is drawn for someone who stands upright, so where they don't, turn all of it around their feet.
    const back = outward(feet, upright);
    root.rotation.z = upright;
    root.position.set(feet.x - back.x, feet.y - back.y, 0);
    const { Effect } = DEATHS[kind];
    this.#effects.push(new Effect({ root, feet, pose, turn, a, b, follow, solids: this.getSolids(), isUnderWater: this.isUnderWater, getLook: this.getLook }));
  }

  /** dt is game time, so it slows down while the player draws. */
  update(dt) {
    for (const effect of this.#effects) effect.update(dt);
    this.#effects = this.#effects.filter((effect) => !effect.done || remove(effect));
  }

  /** Take everything off the page. */
  clear() {
    this.#effects.forEach(remove);
    this.#effects = [];
  }
}

function remove(effect) {
  effect.dispose();
  effect.root.removeFromParent();
}
