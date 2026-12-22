/** One unit of ink draws a line this long, in metres. It is about the player's height. */
export const METRES_PER_UNIT = 1.7;

/** Width of every drawn line, in metres. */
export const LINE_WIDTH = 0.18;

/**
 * Every kind of ink. Add an entry here and give levels a reserve for it.
 * density is in kg per square metre of drawn area; cost multiplies the ink used per metre,
 * and fillCost is the units used to fill a square one unit wide.
 *
 * Bendy inks also have a stiffness (N·m²: higher bends less) and a strength (N·m: the most
 * bending they take before they snap). Their loops stay springy open lines that can't be filled.
 * Erasable inks can be rubbed out for a full refund. Ungraded ones don't affect the grade.
 */
export const INKS = {
  black: {
    name: 'Pen',
    line: 0x141416,
    core: 0x8c93a6,
    density: 42,
    friction: 0.8,
    restitution: 0.1,
    cost: 1,
    fillCost: 2,
    graded: true,
  },
  pencil: {
    name: 'Pencil (right-click a line to erase it)',
    icon: 'pencil',
    line: 0x6f727a,
    core: 0xd3d5da,
    density: 16,
    friction: 0.8,
    restitution: 0.05,
    cost: 1,
    // The player can stand on a 3 m span but not land hard on it. A 4.4 m span is too long.
    bendy: { stiffness: 3000, strength: 2200 },
    erasable: true,
    graded: false,
  },
};
