/** One unit of ink draws a line this long, in metres. It is about the player's height. */
export const METRES_PER_UNIT = 1.7;

/**
 * The brushes a line can be drawn with, from thin to thick.
 * width is in metres and cost multiplies the ink used per metre. Open lines bend under a load:
 * stiffness is in N·m² (higher bends less) and strength in N·m (the most bending a line takes
 * before it snaps). As for a real beam, stiffness grows with about the cube of the width and
 * strength with its square. Closed shapes don't bend.
 */
export const BRUSHES = {
  fine: { name: 'Fine brush: half the ink, but it bends and can snap', width: 0.1, cost: 0.5, stiffness: 6500, strength: 7000 },
  medium: { name: 'Medium brush', width: 0.18, cost: 1, stiffness: 38000, strength: 22500 },
  bold: { name: 'Bold brush: holds the most weight, but uses twice the ink', width: 0.32, cost: 2, stiffness: 213000, strength: 71500 },
};

/**
 * Every kind of ink. Add an entry here and give levels a reserve for it.
 * density is in kg per square metre of drawn area; cost multiplies the ink used per metre,
 * and fillCost is the units used to fill a square one unit wide.
 *
 * An ink with fillOnly can't draw lines. It is poured into closed shapes drawn with another ink.
 * lift is how many kg each filled square metre holds up. One unit of helium holds up 43 kg, and
 * the player weighs 60, so a level's helium decides how much can ever fly there.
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
  },
  helium: {
    name: 'Helium: hold inside a closed shape to fill it, and it floats up',
    icon: 'balloon',
    fillOnly: true,
    line: 0xffa3c4,
    core: 0xff6fa3,
    density: 0.5,
    lift: 30,
    friction: 0.8,
    restitution: 0.1,
    cost: 1,
    fillCost: 2,
  },
};

/** Draws sketches, which are free and have no physics. */
export const PENCIL = {
  name: 'Pencil: sketch for free, right-click to erase. Hold the pen on a sketch to ink it',
  icon: 'pencil',
  line: 0x6f727a,
  core: 0xd3d5da,
};

/** An ink as it comes out of a brush. Every drawn line carries one of these. */
export function dip(inkId, brushId = 'medium') {
  const { width, cost, stiffness, strength } = BRUSHES[brushId];
  const ink = INKS[inkId];
  return { ...ink, id: inkId, brush: brushId, width, cost: ink.cost * cost, stiffness, strength };
}
