import { Group } from 'three';
import { christmas } from './christmas.js';
import { easter } from './easter.js';
import { halloween } from './halloween.js';
import { ocean } from './ocean.js';
import { space } from './space.js';
import { thanksgiving } from './thanksgiving.js';

/*
 * What a chapter can look like. A level picks one with `theme: { name: 'halloween', ... }`, and the rest of that
 * are settings for the theme. It is only for looks: a level plays the same with any theme, and its board stays.
 *
 * A theme is a file in this folder. Everything in it is optional:
 *
 *   sky       { amount, low, high, stars }  colours that are washed over the paper like watercolour, at the bottom and the
 *             top of the page. The amount runs from 0 to 1. `stars` is the colour of twinkling stars. A level
 *             can change any of them, with `theme: { name, sky: { amount: 0.4 } }`. Keep it light enough to read black ink on.
 *   water     the colour of pools and painted water, such as slime. A level can change it with `theme: { name, water: 0x7a5230 }`
 *   doodles   what is scribbled in the background, like KINDS in src/visuals/doodles.js
 *   tuft      (k, color) => Object3D  what grows on the ground in the place of grass, around (0, 0). k is the number of the tuft, and
 *             color that of the ground. A level with `theme: { name, bare: true }` has nothing there, for floors.
 *   door      ({ width, height, locked, settings }) => { leaf, frame }  what hangs on the door of the exit and turns with it, around the
 *             lower left corner of the door, and what stays on its frame, around the middle of the doorstep
 *   scene     (settings, data) => ({ group, render })  everything else, in world metres: behind the game with a z between -8 and
 *             -2, or in front of it with one above 4. render(dt, player, lights, isOpen) is called for each frame, also in replays. dt is
 *             game time, and player is { x, y, turn, head }: the middle of their body, how far it is turned in radians,
 *             and where the head is from there before turning, or null while they are dead. lights is what burns, as
 *             [{ x, y, r }] (see darkness.js), and isOpen tells whether the exit is. Everything in the group is disposed with the level.
 *             viewPlane.js makes sheets of mist, light or darkness.
 *   costumes  { pumpkin: (art, { r, w, h, color, spec }) => render }  what crates, blocks, balls, boulders and apples can be
 *             dressed as: a level says `costume: 'pumpkin'` on one of them. art is the shape with its outline,
 *             without the marks it has otherwise, around (0, 0). Draw on it with a z from 0.012, or hide its children and draw
 *             something else. It moves and burns like before. If it returns a function, that is called like a scene's render.
 *   music     a song that is played instead of the usual one, see src/sound/music.js
 */
const THEMES = { christmas, easter, halloween, ocean, space, thanksgiving };

const PLAIN = 3; // parts of an outlinedShape
const DAY = { amount: 0, low: 0xffffff, high: 0xffffff, stars: null };

/** How a level is dressed, or null. */
export function lookOf(data) {
  // Levels had `holiday` before there were themes, and saved replays still do.
  const settings = data.holiday ? { ...data.holiday, name: 'christmas', sky: { amount: Number(data.holiday.night ?? 0) } } : data.theme;
  const theme = Object.hasOwn(THEMES, settings?.name ?? '') ? THEMES[settings.name] : null;
  return theme ? new Look(theme, settings, data) : null;
}

class Look {
  group = new Group();
  #theme;
  #settings;
  #renders = [];

  constructor(theme, settings, data) {
    this.#theme = theme;
    this.#settings = settings;
    this.sky = { ...DAY, ...theme.sky, ...settings.sky };
    this.water = settings.water ?? theme.water ?? null;
    const scene = theme.scene?.(settings, data);
    if (!scene) return;
    this.group.add(scene.group);
    if (scene.render) this.#renders.push(scene.render);
  }

  get doodles() {
    return this.#theme.doodles ?? null;
  }

  get music() {
    return this.#theme.music ?? null;
  }

  /** Draws what grows on the ground, or null for grass. */
  get tuft() {
    return this.#settings.bare ? () => new Group() : (this.#theme.tuft ?? null);
  }

  door(size) {
    return this.#theme.door?.({ ...size, settings: this.#settings }) ?? {};
  }

  /** True if there is such a costume. */
  has(costume) {
    return Object.hasOwn(this.#theme.costumes ?? {}, costume ?? '');
  }

  /** Dress up something that can move, if its description says so. */
  dress(thing, spec) {
    if (!this.has(spec.costume)) return;
    const costume = this.#theme.costumes[spec.costume];
    const { art } = thing;
    for (const mark of art.children.slice(PLAIN)) {
      mark.removeFromParent();
      mark.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.dispose();
      });
    }
    const { r, size, w = size ?? 2 * r, h = size ?? 2 * r, color } = spec;
    const render = costume(art, { r, w, h, color, spec });
    if (render) this.#renders.push(render);
  }

  /** dt is game time, player is where they are, and lights is what burns, as [{ x, y, r }]. isOpen tells whether the exit is. */
  render(dt, player, lights = [], isOpen = true) {
    for (const render of this.#renders) render(dt, player, lights, isOpen);
  }
}
