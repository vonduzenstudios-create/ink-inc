/** A box as an outline, from its lower left corner. */
export const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/**
 * The ground of a level as one outline, with a wall past both sides of the page.
 * @param line [x, y] points along its surface, from the left wall to the right one
 * @param sky how high the walls go, and bottom how deep the ground does
 */
export function land(line, { sky, bottom }) {
  const [left, right] = [line[0][0], line.at(-1)[0]];
  return [
    { x: left - 7, y: bottom },
    { x: right + 7, y: bottom },
    { x: right + 7, y: sky },
    { x: right, y: sky },
    ...line.map(([x, y]) => ({ x, y })).reverse(),
    { x: left, y: sky },
    { x: left - 7, y: sky },
  ];
}

/** Thorns on flat ground from one x to another. */
export const bed = (from, to, y, height = 1) => ({ points: [{ x: from + 0.1, y }, { x: to - 0.1, y }], height });

/** A slope in the corner of a floor and a wall at x, so that nothing round gets stuck there. A negative width goes to the left. */
export const ramp = (x, y, w, h) => (w > 0 ? [{ x, y }, { x: x + w, y }, { x, y: y + h }] : [{ x: x + w, y }, { x, y }, { x, y: y + h }]);
