import { emit } from '../core/events.js';
import { flamesOf, sizeAt } from '../fire/fire.js';
import { pointAround } from '../fire/kindling.js';
import { CELL, FLAMES, PaperFire } from '../fire/paperFire.js';
import { toWorld } from '../ink/axle.js';
import { FRAME_RATE } from './format.js';

/** Shows fire in a replay from what was saved: when each spot and each square of the page burned. FireArt draws it. */
export class FireTrack {
  hearths;
  paper = null;
  flames = [];
  #saved;
  #getPlaces;
  #frame = 0;

  /** @param getPlaces gives the artwork of a body, cord or mover by its kind and number, or undefined */
  constructor({ level, fire }, getPlaces) {
    this.#saved = fire ?? { page: [], marks: [], hearths: [], gone: [] };
    this.#getPlaces = getPlaces;
    this.hearths = (level.fires ?? []).map(({ x, y, w = 1, out = false, lamp, lock }) => ({ x, y, w, cold: out, out, lamp, lock }));
    if (level.paper) this.paper = new SavedPaper(level.paper, this.#saved.page);
  }

  /** Go to a frame. */
  show(frame, jumped) {
    const { marks, hearths, gone } = this.#saved;
    const last = jumped ? frame : this.#frame;
    const isNew = (at) => at > last && at <= frame;
    this.#frame = frame;

    for (const hearth of this.hearths) hearth.out = hearth.cold;
    for (const [at, i, out] of hearths) {
      if (at > frame || !this.hearths[i]) continue;
      this.hearths[i].out = out === 1;
      if (out && isNew(at)) flamesOf(this.hearths[i]).forEach((p) => emit('douse', p));
    }
    for (const at of this.paper?.show(frame, isNew) ?? []) emit('douse', at);

    this.flames = this.hearths.filter(({ out }) => !out).flatMap(flamesOf);
    for (const { on, i, spots } of marks) {
      const thing = this.#getPlaces(on, i);
      if (!thing) continue;
      for (const [part, along, from, to, before] of spots) {
        const isOut = frame >= to;
        if (frame < from || (isOut && !isNew(to))) continue;
        const at = placeOn(thing, on, part, along / 1000);
        if (!at) continue;
        if (isNew(from) && !before && spots[0][2] === from) emit('sound', { name: thing.rocket ? 'rocket' : 'ignite', x: at.x, y: at.y });
        if (isOut) emit('douse', at);
        else this.flames.push({ ...at, size: sizeAt((before + frame - from) / FRAME_RATE, Infinity) });
      }
    }
    for (const [at, i] of gone) {
      const mover = this.#getPlaces('mover', i);
      if (!mover) continue;
      if (isNew(at)) emit('burnUp', { x: mover.art.position.x, y: mover.art.position.y, bang: mover.bang, rocket: mover.rocket, smash: mover.smash && mover.size, color: mover.color });
      mover.gone = at <= frame;
      mover.art.visible = !mover.gone;
    }
  }
}

/** Where a spot is now. */
function placeOn(thing, on, part, along) {
  if (on === 'body') return thing.group.visible ? thing.placeOf(part, along) : null;
  if (on === 'cord') return thing.points?.[Math.round(along * (thing.points.length - 1))];
  const { position, rotation } = thing.art;
  return toWorld({ translation: () => position, rotation: () => rotation.z }, pointAround(thing.outline, along));
}

/** A page that burned, as BurntArt wants it. */
class SavedPaper extends PaperFire {
  #events; // for each square, [frame, 1 if it caught fire, 0 if it went out, or -1 if the page was whole again]
  #outs = [];
  #paces = [{ at: 0, seconds: 0, hurry: 1 }]; // from each of these frames on, how fast it burned

  constructor(paper, saved) {
    super(paper);
    const events = (this.#events = Array.from({ length: this.cols * this.rows }, () => []));
    for (const { at, lit, out, fresh, hurry } of saved) {
      if (hurry) this.#paces.push({ at, seconds: this.#secondsAt(at), hurry: hurry / 100 });
      if (fresh) for (const list of events) if (list.length && list.at(-1)[1] >= 0) list.push([at, -1]);
      for (const i of lit) events[i]?.push([at, 1]);
      for (const i of out) {
        events[i]?.push([at, 0]);
        this.#outs.push([at, i]);
      }
    }
  }

  /** How long it would have taken to burn this far without hurrying. */
  #secondsAt(frame) {
    const pace = this.#paces.findLast(({ at }) => at <= frame) ?? this.#paces[0];
    return pace.seconds + ((frame - pace.at) / FRAME_RATE) * pace.hurry;
  }

  /** Go to a frame. Gives the places that were put out just now. */
  show(frame, isNew) {
    this.revision++;
    const today = this.#secondsAt(frame);
    const seconds = (at) => today - this.#secondsAt(at);
    this.#events.forEach((list, i) => {
      const next = list.findIndex(([at]) => at > frame);
      const now = list.at(next < 0 ? list.length - 1 : next - 1);
      const isNow = list.length > 0 && next !== 0;
      this.scorched[i] = isNow && now[1] === 0 ? 1 : 0;
      this.age[i] = isNow && now[1] === 1 ? seconds(now[0]) : -1;
      const coming = next >= 0 && list[next][1] === 1 ? 1 + (seconds(list[next][0]) * this.speed) / CELL : 0;
      this.heat[i] = Math.max(0, coming);
    });
    return this.#outs.filter(([at]) => isNew(at)).map(([, i]) => this.placeOf(i));
  }

  glow(i) {
    return this.age[i] >= 0 && this.age[i] * this.speed <= FLAMES ? 1 : 0;
  }
}
