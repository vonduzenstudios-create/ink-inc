const FADES = 0.8; // seconds in which a draft dies down once its fire is out, or picks up again
const GATHERS = 1.4; // how fast what hovers comes back to the middle, per second, for each metre from it
const HOLDS = 5; // how quickly it does, as a share of its speed per second
const PARTS = 6; // that each flue is looked at in, from left to right, to see whether something lies across all of it
const STEADIES = 4; // the same for turning upright

/**
 * The warm air that rises from a fire through its chimney: `drafts: [{ x, y, w, h, speed, fire, over }]`. The box is
 * the flue, from its lower left corner, and `fire` the number of the fire under it in the level's `fires`. When that is
 * out the draft stops. Without one it always blows. Above the flue it slows down until it is gone `over` metres
 * higher. What it carries it keeps upright and over the middle (`hold`), so that light things hover there.
 *
 * Something that lies across the whole flue, like a lid, takes all of it, and what is on top of that feels nothing.
 * Otherwise it goes by no pressure, unlike a wind (air.js), so a flue needs no way in for the air. It can
 * be used just like Air.
 */
export class Drafts {
  /** Which fires burn now, as a function of their number. */
  isLit = () => true;
  #held = new Set(); // handles of the bodies that are kept level now

  constructor(drafts) {
    this.list = drafts.map(({ over = 4, ...draft }) => ({ ...draft, over, share: null, lid: Infinity, lids: Array(PARTS).fill(Infinity) }));
    /** The boxes in which there is something to see. */
    this.winds = this.list.map(({ x, y, w, h, over }) => ({ x, y, w, h: h + over }));
  }

  at(x, y) {
    const flow = { x: 0, y: 0 };
    for (const { x: left, y: bottom, w, h, speed, over, share, lid } of this.list) {
      const up = y - bottom;
      const off = x - left - w / 2;
      const above = (up - h) / over;
      if (!share || up < 0 || above >= 1 || y > lid + 0.2) continue;
      const wide = (w / 2) * (1 + 0.7 * Math.max(0, above)); // it spreads out
      const beside = (Math.abs(off) - wide) / 0.4;
      if (beside >= 1) continue;
      const strength = share * Math.min(1, 1 - beside);
      flow.y += speed * strength * (above > 0 ? 1 - above : 1);
    }
    return flow;
  }

  /**
   * Keep a body that is in a draft level and over the middle. Air on its own would tip it over and throw it to one
   * side sooner or later, together with whoever stands on it. What lies on a lid is left alone.
   */
  hold(body, dt) {
    const { x, y } = body.worldCom();
    const draft = this.list.find((each) => each.share > 0 && y > each.y && y < Math.min(each.y + each.h + each.over, each.lid + 0.2) && Math.abs(x - each.x - each.w / 2) < each.w * 0.8);
    if (Boolean(draft) !== this.#held.has(body.handle)) {
      body.lockRotations(Boolean(draft), true);
      if (draft) this.#held.add(body.handle);
      else this.#held.delete(body.handle);
    }
    if (!draft) return;
    const off = x - draft.x - draft.w / 2;
    const { x: vx, y: vy } = body.linvel();
    // A lid carries others, whose steps must not push it out from under them.
    const holds = y > draft.lid - 0.2 ? 1 : 1 - Math.exp(-HOLDS * draft.share * dt);
    body.setLinvel({ x: vx + (-off * GATHERS - vx) * holds, y: vy }, true);
    body.setAngvel(0, true);
    const quarter = Math.PI / 2;
    const leans = body.rotation() - Math.round(body.rotation() / quarter) * quarter;
    body.setRotation(body.rotation() - leans * (1 - Math.exp(-STEADIES * draft.share * dt)), true);
  }

  update(dt) {
    for (const draft of this.list) {
      const highest = Math.max(...draft.lids);
      draft.lid = Number.isFinite(highest) ? highest : Infinity;
      draft.lids.fill(Infinity);
      const goal = this.#goalOf(draft);
      draft.share ??= goal;
      draft.share += Math.sign(goal - draft.share) * Math.min(dt / FADES, Math.abs(goal - draft.share));
    }
  }

  #goalOf({ fire }) {
    return fire === undefined || this.isLit(fire) ? 1 : 0;
  }

  reset() {
    for (const draft of this.list) draft.share = null; // fully on or off from the next step on
  }

  /** Part of a thing is in the way, from one point to another. */
  block(ax, ay, bx, by) {
    const [from, to] = [Math.min(ax, bx), Math.max(ax, bx)];
    for (const { x, y, w, h, over, lids } of this.list) {
      const at = (ay + by) / 2;
      if (at < y || at > y + h + over || to < x || from > x + w) continue;
      for (let i = 0; i < PARTS; i++) {
        const middle = x + ((i + 0.5) * w) / PARTS;
        if (middle >= from - 0.1 && middle <= to + 0.1) lids[i] = Math.min(lids[i], at);
      }
    }
  }

  // The rest of what Air can do, which makes no difference to a draft.
  setGround() {}
  lean() {}
}

/** Wind and drafts together, or whichever of them there is. */
export function withDrafts(air, drafts) {
  if (!air || !drafts) return air ?? drafts;
  const each = (name) => (...args) => [air, drafts].forEach((flow) => flow[name](...args));
  return {
    winds: [...air.winds, ...drafts.winds],
    setGround: each('setGround'),
    lean: each('lean'),
    reset: each('reset'),
    block: each('block'),
    update: each('update'),
    at(x, y) {
      const [a, b] = [air.at(x, y), drafts.at(x, y)];
      return { x: a.x + b.x, y: a.y + b.y };
    },
  };
}
