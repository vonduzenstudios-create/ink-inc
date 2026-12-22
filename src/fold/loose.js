import { areaFrom, brushArea, grow, intersect, shifted, sizeOf } from '../core/clip.js';
import { toWorld } from '../ink/axle.js';
import { BODY } from '../player/tuning.js';

/*
 * Everything that lies loose on the page, for folding it. Each of these belongs to one side of a
 * crease and moves over in one piece, or is tucked away in the fold:
 *   box       around it: { x: [from, to], y: [from, to] }
 *   placeOn(axis)  what tells which side it is on. Across the page that is its middle, and up
 *             and down what it stands on, because that is what carries it
 *   areas     what it covers, a little smaller than it is. See clip.js
 *   move(by)  put it somewhere else
 *   tuck(isAway)   take it out of the world, or put it back in
 */

const STANDS = 0.04; // metres above its lowest point that something is taken to stand at
const GIVE = 0.04; // metres that things may touch without being in each other's way
const LEAST = 0.004; // square metres

class Loose {
  constructor(outlines) {
    const all = outlines.flat();
    const range = (axis) => [Math.min(...all.map((p) => p[axis])), Math.max(...all.map((p) => p[axis]))];
    this.box = { x: range('x'), y: range('y') };
    this.outlines = outlines;
  }

  placeOn(axis) {
    const [low, high] = this.box[axis];
    return axis === 'x' ? (low + high) / 2 : low + STANDS;
  }

  get areas() {
    return (this.known ??= this.outlines.map((points) => grow(areaFrom(points), -GIVE)));
  }
}

class LoosePlayer extends Loose {
  constructor(player, physics) {
    const { x, y } = player.body.translation();
    const [w, h] = [BODY.halfWidth, BODY.halfHeight];
    super([[{ x: x - w, y: y - h }, { x: x + w, y: y - h }, { x: x + w, y: y + h }, { x: x - w, y: y + h }]]);
    this.isPlayer = true;
    this.player = player;
    this.physics = physics;
  }

  move(by) {
    this.player.shift(by);
  }
}

/** A crate, or anything else that can move in the level. */
class LooseThing extends Loose {
  constructor(mover, physics) {
    super([mover.outline.map((p) => toWorld(mover.body, p))]);
    Object.assign(this, { mover, physics });
  }

  move(by) {
    this.physics.shift(this.mover.body, by);
  }

  tuck(isAway) {
    this.mover.body.setEnabled(!isAway);
    this.mover.art.visible = !isAway;
  }
}

/** A drawing, with every other one that is on an axle with it. */
class LooseDrawing extends Loose {
  constructor(strokes, drawing, physics) {
    const lines = strokes.flatMap(({ body, bend, parts }) => parts.map((part) => ({ part, points: (bend?.pointsOf(part) ?? part.points).map((p) => toWorld(body, p)) })));
    super(lines.map(({ part, points }) => {
      const r = part.ink.width / 2;
      return points.flatMap(({ x, y }) => [{ x: x - r, y: y - r }, { x: x + r, y: y + r }]);
    }));
    Object.assign(this, { strokes, drawing, physics, lines });
  }

  get areas() {
    return (this.known ??= this.lines.flatMap(({ part, points }) => {
      const { closed, fill, ink } = part;
      const line = brushArea(closed ? [...points, points[0]] : points, ink.width - GIVE * 2);
      return [line, ...(closed && fill?.ink ? [grow(areaFrom(points), -GIVE)] : [])];
    }));
  }

  move(by) {
    for (const { body } of this.strokes) this.physics.shift(body, by);
  }

  tuck(isAway) {
    const { drawing, strokes } = this;
    if (isAway) {
      this.axles = drawing.axles.filter(({ frame }) => strokes.includes(frame));
      drawing.axles = drawing.axles.filter((axle) => !this.axles.includes(axle));
      drawing.strokes = drawing.strokes.filter((stroke) => !strokes.includes(stroke));
    } else {
      drawing.axles.push(...this.axles);
      drawing.strokes.push(...strokes);
    }
    for (const { body, group } of strokes) {
      body.setEnabled(!isAway);
      group.visible = !isAway;
    }
  }
}

/** Everything loose that is on the page now. */
export function looseOn({ level, drawing, player, physics }) {
  const things = level.movers.filter(({ gone, body }) => !gone && body.isEnabled()).map((mover) => new LooseThing(mover, physics));
  const groups = drawing.strokes.map((stroke) => new Set([stroke]));
  const groupOf = (stroke) => groups.find((group) => group.has(stroke));
  for (const { frame, wheel } of drawing.axles) {
    const [a, b] = [groupOf(frame), groupOf(wheel)];
    if (a === b) continue;
    for (const stroke of b) a.add(stroke);
    groups.splice(groups.indexOf(b), 1);
  }
  return [new LoosePlayer(player, physics), ...things, ...groups.map((group) => new LooseDrawing([...group], drawing, physics))];
}

/** True if something would be inside something else, once each has moved over. Both are { areas, by }. */
export function collide(one, other) {
  const moved = ({ areas, by }) => areas.map((area) => shifted(area, by));
  const others = moved(other);
  return moved(one).some((a) => others.some((b) => sizeOf(intersect(a, b)) > LEAST));
}
