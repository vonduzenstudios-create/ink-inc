/** One unit of ink draws a line this long, in metres. It is about the player's height. */
export const METRES_PER_UNIT = 1.7;

/**
 * The brushes a line can be drawn with, from thin to thick.
 * width is in metres and cost multiplies the ink used per metre. Open lines bend under a load:
 * stiffness is in N·m² (higher bends less) and strength in N·m (the most bending a line takes
 * before it snaps). As for a real beam, stiffness grows with about the cube of the width and
 * strength with its square. Closed shapes don't bend. Drawing over a line adds the two together.
 * The marker comes in later levels, and is worth having because it is about as strong as three pen
 * lines on top of each other, stiffer than five, and costs only half as much again as one.
 *
 * A limp line isn't solid at all. It is a rope, which hangs from what its ends are tied to (see
 * cords.js).
 */
export const BRUSHES = {
  rope: { name: 'Rope: hangs from whatever it is tied to, such as glue', width: 0.07, cost: 0.25, limp: true },
  fine: { name: 'Fine pen: half the ink, but it bends and can snap', width: 0.1, cost: 0.5, stiffness: 6500, strength: 7000 },
  pen: { name: 'Pen: draw over a line to make it stronger', width: 0.18, cost: 1, stiffness: 38000, strength: 22500 },
  marker: { name: 'Marker: as strong as three pen lines, for half the ink', width: 0.32, cost: 1.5, stiffness: 213000, strength: 71500 },
};

/**
 * Every kind of ink. Add an entry here and give levels a reserve for it.
 * density is in kg per square metre of drawn area; cost multiplies the ink used per metre,
 * and fillCost is the units used to fill a square one unit wide.
 *
 * An ink with fillOnly can't draw lines. It is poured into closed shapes drawn with another ink.
 * lift is how many kg each filled square metre holds up. One unit of helium holds up 43 kg, and
 * the player weighs 60, so a level's helium decides how much can ever fly there.
 *
 * An ink with a width of its own is drawn the same with every brush.
 *
 * An ink with `tool: true` draws no lines and fills no shapes. It is brushed onto the page by a
 * tool of its own (see `tools` in drawing.js), as wide as `width`. If a stroke costs a
 * fixed `dab` of units and then `cost` per metre like a line, the score server checks that.
 *
 * Correction fluid costs `cost` units for each square metre of ground that it erases.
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
  elastic: {
    name: 'Elastic: stretch it between two places, such as two dabs of glue, and jump on it',
    limp: true,
    width: 0.1,
    line: 0x141416,
    core: 0x9b6bff,
    density: 30,
    cost: 0.5,
    fillCost: 2,
  },
  // One unit is 1.4 square metres of water, which weighs 55 kg.
  watercolor: {
    name: 'Watercolor: paint water, and it falls and flows. Hold still for a bigger blob',
    icon: 'brush',
    tool: true,
    width: 0.4,
    line: 0x5aa9e6,
    core: 0x2f7fd0,
    cost: 1,
    fillCost: 2,
  },
  glue: {
    name: 'Glue: whatever is drawn on it sticks, even in mid-air. More glue holds more weight',
    icon: 'glue',
    tool: true,
    width: 0.56,
    line: 0xc9b8f5,
    core: 0x9fe3f2,
    dab: 1,
    cost: 3.4,
  },
  whiteout: {
    name: 'Correction fluid: brush it over walls and ground to erase them. Shaded ground is permanent',
    icon: 'whiteout',
    tool: true,
    width: 0.8,
    line: 0xffffff,
    core: 0xaeb8c9,
    cost: 1,
  },
};

/** The brushes that a level has, from thin to thick. It lists their ids in `brushes`. */
export const brushesOf = ({ brushes = ['pen'] }) => Object.keys(BRUSHES).filter((id) => brushes.includes(id));

/** Draws sketches, which are free and have no physics. */
export const PENCIL = {
  name: 'Pencil: sketch for free, right-click to erase. Hold the pen on a sketch to ink it',
  icon: 'pencil',
  line: 0x6f727a,
  core: 0xd3d5da,
};

const ROPE_CORE = 0xd09a55;

/** An ink as it comes out of a brush. Every drawn line carries one of these. */
export function dip(inkId, brushId = 'pen') {
  const ink = INKS[inkId];
  const { width, cost, limp = false, stiffness, strength } = BRUSHES[brushId];
  const line = ink.width ? { width: ink.width, cost: ink.cost, limp: Boolean(ink.limp) } : { width, cost: ink.cost * cost, limp };
  // A rope is told from a pen line by its colour.
  const core = line.limp && !ink.limp ? ROPE_CORE : ink.core;
  return { ...ink, id: inkId, brush: brushId, ...line, core, stiffness, strength };
}
