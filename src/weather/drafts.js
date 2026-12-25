const FADES = 0.8; // seconds in which a draft dies down once its fire is out, or picks up again
const GATHERS = 1.4; // how fast what hovers comes back to the middle, per second, for each metre from it
const HOLDS = 5; // how quickly it does, as a share of its speed per second
const STEADIES = 3; // the same for turning

/**
 * The warm air that rises from a fire through its chimney: `drafts: [{ x, y, w, h, speed, fire, over }]`. The box is
 * the flue, from its lower left corner, and `fire` the number of the fire under it in the level's `fires`. When that is
 * out the draft stops. Without one it always blows. Above the flue it slows down until it is gone `over` metres
 * higher. What it carries it keeps upright and over the middle (`hold`), so that light things hover there.
 *
 * Unlike a wind (air.js) it goes by no pressure and nothing blocks it, so a flue needs no way in for the air. It can
 * be used just like Air.
 */
export class Drafts {
  /** Which fires burn now, as a function of their number. */
  isLit = () => true;

  constructor(drafts) {
    this.list = drafts.map(({ over = 4, ...draft }) => ({ ...draft, over, share: 1 }));
    /** The boxes in which there is something to see. */
    this.winds = this.list.map(({ x, y, w, h, over }) => ({ x, y, w, h: h + over }));
  }

  at(x, y) {
    const flow = { x: 0, y: 0 };
    for (const { x: left, y: bottom, w, h, speed, over, share } of this.list) {
      const up = y - bottom;
      const off = x - left - w / 2;
      const above = (up - h) / over;
      if (!share || up < 0 || above >= 1) continue;
      const wide = (w / 2) * (1 + 0.7 * Math.max(0, above)); // it spreads out
      const beside = (Math.abs(off) - wide) / 0.4;
      if (beside >= 1) continue;
      const strength = share * Math.min(1, 1 - beside);
      flow.y += speed * strength * (above > 0 ? 1 - above : 1);
    }
    return flow;
  }

  /** Keep a body that is in a draft from drifting out of it. Air on its own would throw it to one side sooner or later. */
  hold(body, dt) {
    const { x, y } = body.worldCom();
    for (const { x: left, y: bottom, w, h, over, share } of this.list) {
      const off = x - left - w / 2;
      if (!share || y < bottom || y > bottom + h + over || Math.abs(off) > w * 0.8) continue;
      const { x: vx, y: vy } = body.linvel();
      body.setLinvel({ x: vx + (-off * GATHERS - vx) * (1 - Math.exp(-HOLDS * share * dt)), y: vy }, true);
      body.setAngvel(body.angvel() * Math.exp(-STEADIES * share * dt), true);
    }
  }

  update(dt) {
    for (const draft of this.list) {
      const goal = draft.fire === undefined || this.isLit(draft.fire) ? 1 : 0;
      draft.share += Math.sign(goal - draft.share) * Math.min(dt / FADES, Math.abs(goal - draft.share));
    }
  }

  reset() {
    for (const draft of this.list) draft.share = 1;
  }

  // The rest of what Air can do, which makes no difference to a draft.
  setGround() {}
  lean() {}
  block() {}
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
