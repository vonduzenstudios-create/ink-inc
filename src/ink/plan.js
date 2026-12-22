import { pointThrough, wheelRadius } from './axle.js';
import { lineMass } from './geometry.js';
import { byShape, isInside, touches, weightOf } from './parts.js';
import { makePart, shapeStroke } from './stroke.js';

/**
 * What sketches would weigh in ink. Sketches that touch would become one drawing, together with
 * the finished drawings that they touch, so they are weighed together.
 *
 * @param joinsOf gives the finished drawings that a line { points, ink } would join
 * @returns a Map with { kg, filled } for the newest sketch of each such drawing. filled is the
 * weight once every closed shape in the sketches is full of the same ink, or null without any
 */
export function planWeights(physics, sketches, joinsOf) {
  const lines = sketches.map((sketch) => ({ sketch, points: sketch.raw, ink: sketch.ink, shape: shapeStroke(sketch.raw) }));
  let groups = [];
  for (const line of lines) {
    const joins = line.ink.limp ? [] : joinsOf(line);
    const isHolding = lines.some((other) => other !== line && isInside(other, line));
    const part = makePart(physics, line.shape, line.ink, joins.map(({ body }) => body), isHolding);
    const mine = { newest: line.sketch, lines: [line], parts: [part], strokes: new Set(joins) };
    const linked = groups.filter((group) => joins.some((s) => group.strokes.has(s)) || group.lines.some((other) => wouldJoin(line, other)));
    for (const group of linked) {
      mine.lines.push(...group.lines);
      mine.parts.push(...group.parts);
      for (const stroke of group.strokes) mine.strokes.add(stroke);
    }
    groups = [...groups.filter((group) => !linked.includes(group)), mine];
  }
  return new Map(groups.map(({ newest, parts, strokes }) => {
    const kg = [...strokes, { parts }].reduce((sum, stroke) => sum + weightOf(stroke), 0);
    const room = parts.reduce((sum, { fill, ink }) => sum + (fill ? fill.areaLeft * ink.density : 0), 0);
    return [newest, { kg: Math.max(1, Math.round(kg)), filled: room ? Math.round(kg + room) : null }];
  }));
}

/** Whether two sketched lines would become one drawing. They don't if one is the axle of the other. */
function wouldJoin(a, b) {
  if (a.ink.limp || b.ink.limp) return false;
  const [first, second] = [a, b].sort(byShape);
  const { points, closed } = first.shape;
  if (!touches(second.points, second.ink, { points, closed, ink: first.ink, cage: isInside(second, first) })) return false;
  const radius = closed ? wheelRadius(points) : 0;
  return !radius || !pointThrough(second.points, lineMass(points, first.ink.width, true).centre, radius);
}
