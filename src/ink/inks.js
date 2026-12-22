/** One unit of ink draws a line this long, in metres. It is about the player's height. */
export const METRES_PER_UNIT = 1.7;

const PEN_WIDTH = 0.18; // metres

/** A wider line takes as much more ink as it covers, so a unit of ink weighs the same in any line. */
const line = (width) => ({ width, cost: width / PEN_WIDTH });

/** Units that fill a square one unit wide with as much ink as lines side by side would take. */
const SOLID_FILL = METRES_PER_UNIT / PEN_WIDTH;

/**
 * The brushes a line can be drawn with, from thin to thick.
 * width is in metres and cost multiplies the ink used per metre. Open lines bend under a load:
 * stiffness is in N·m² (higher bends less) and strength in N·m (the hardest knock that a line takes
 * before it snaps). A line that sags too far under a load gives way as well (see MOST_BEND in
 * bend.js), and that is what limits long ones: one pen line carries the player over about 5.5 m, two
 * on top of each other over about 10 m, and three over 13 m. Closed shapes don't bend. Drawing over
 * a line adds the strengths, and the stiffness grows faster than that (see stackUp).
 * A balloon of a tougher line takes that many times as much helium before it strains and bursts.
 * The marker comes in later levels, and is worth having because it is about as strong and as stiff
 * as three pen lines on top of each other, and costs less than two.
 *
 * A limp line isn't solid at all. It hangs as a rope from what its ends are tied to, or is a
 * trampoline if it was drawn straight between two ties (see cords.js).
 */
export const BRUSHES = {
  fineTip: { name: 'Fine tip: a rope that ties things together. Drawn straight between two places that stay put, you can bounce on it', ...line(0.09), limp: true },
  pen: { name: 'Pen: draw over a line to make it stronger', ...line(PEN_WIDTH), stiffness: 20000, strength: 22500 },
  marker: { name: 'Marker: as strong as three pen lines, for less than two', ...line(0.32), stiffness: 540000, strength: 71500, tough: 1.5 },
};

/**
 * Every kind of ink. Add an entry here and give levels a reserve for it.
 * density is in kg per square metre of drawn area; cost multiplies the ink used per metre,
 * and fillCost is the units used to fill a square one unit wide. A unit of black ink weighs 12.9 kg,
 * whether it is a pen line, a marker line, a rope or poured into a shape.
 *
 * An ink with fillOnly can't draw lines. It is poured into closed shapes drawn with another ink.
 * lift is how many kg each filled square metre holds up. One unit of helium holds up 43 kg, and
 * the player weighs 60, so a level's helium decides how much can ever fly there.
 * overfill is how many times its own room a pen-drawn shape can take of a gas: up to `easy` its lines
 * don't mind, then they redden and get easier to burst, and at `most` they burst by themselves.
 *
 * An ink with `tool: true` draws no lines and fills no shapes. It is brushed onto the page by a
 * tool of its own (see `tools` in drawing.js), as wide as `width`. If a stroke costs a
 * fixed `dab` of units and then `cost` per metre like a line, the score server checks that.
 *
 * An ink with a `brush` is a pen of its own, which draws lines as wide and as strong as that brush of
 * the BRUSHES. With `poles`, its lines are magnets: they start in the first colour and end in the other
 * (see magnets.js).
 *
 * Correction fluid costs `cost` units for each square metre of ground or ink that it erases.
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
    fillCost: SOLID_FILL,
  },
  helium: {
    name: 'Helium: hold inside a closed shape and it floats up. Overfill it to lift more, but red balloons burst easily',
    icon: 'balloon',
    fillOnly: true,
    line: 0xffa3c4,
    core: 0xff6fa3,
    density: 0.5,
    lift: 30,
    overfill: { easy: 2, most: 4 },
    friction: 0.8,
    restitution: 0.1,
    cost: 1,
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
    line: 0xe3edf1,
    core: 0xa3b8c4,
    dab: 1,
    cost: 3.4,
  },
  whiteout: {
    name: 'Correction fluid: brush it over walls, ground and your own drawings to erase them. Shaded ground is permanent',
    icon: 'whiteout',
    tool: true,
    width: 0.8,
    line: 0xffffff,
    core: 0xaeb8c9,
    cost: 1,
  },
  // A prototype, only on the page `?fold`. One unit is a paper clip, which holds one fold and comes back when it is opened.
  fold: {
    name: 'Fold: drag a far place over to a near one, and the page between them is tucked away. Click to open it again',
    icon: 'fold',
    tool: true,
    whole: true,
    width: 0.5,
    line: 0xff5a7a,
    core: 0xffb3c2,
    cost: 1,
  },
  magnet: {
    name: 'Magnet: starts red and ends blue. Red and blue pull together, the same colors push apart, and both stick to steel',
    icon: 'magnet',
    brush: 'pen',
    poles: [0xe0322b, 0x2f74e0],
    line: 0x141416,
    core: 0xe0322b,
    density: 42,
    friction: 0.8,
    restitution: 0.1,
    cost: 1,
    fillCost: SOLID_FILL,
  },
};

/** The brushes that a level has, from thin to thick. It lists their ids in `brushes`. */
export const brushesOf = ({ brushes = ['pen'] }) => Object.keys(BRUSHES).filter((id) => brushes.includes(id));

/** The ink that comes out of a pen: one of the BRUSHES, or an ink that is a pen of its own. */
export const penInk = (id) => (BRUSHES[id] ? dip('black', id) : dip(id, INKS[id].brush));

/** The tool that an ink comes out of: the other way round from penInk. */
export const toolOf = ({ id, brush }) => (id === 'black' ? brush : id);

/** How a sketch tells which tool will ink it: with a word on its tag, and a light shade of that tool's own colour. */
export const SKETCHED_FOR = {
  pen: { label: 'pen', tint: 0xa9c6f7 },
  marker: { label: 'marker', tint: 0xf79fb0 },
  fineTip: { label: 'fine tip', tint: 0xe9a94a },
  magnet: { label: 'magnet', tint: 0xc3a2f0 },
};

/** Draws sketches, which are free and have no physics. */
export const PENCIL = {
  name: 'Pencil: sketch for free, while time stands still. Hold the pen on a sketch to ink it',
  icon: 'pencil',
  line: 0x6f727a,
  core: 0xd3d5da,
};

/** Rubs out sketches (see eraser.js). */
export const ERASER = { name: 'Eraser: rubs out pencil sketches, but never ink', icon: 'eraser', line: 0xf58fa8, core: 0x4f7fd6 };

/** Fills shapes with the pen's ink. The pens themselves only draw. */
export const BUCKET = { name: 'Paint bucket: hold inside a closed shape to fill it with ink, which makes it heavier', icon: 'bucket', line: 0x141416, core: 0x8c93a6 };

/** A limp line is told from a pen line by its colour, and a tight one from a slack one. */
export const CORD_CORES = { slack: 0xd09a55, tight: 0x9b6bff };

/**
 * How stiff lines drawn over each other are together. As in a real beam it grows with the cube of the
 * thickness, so two are eight times as stiff as one. If it only added up, long ones could do little
 * more than hold up their own weight, however often they were drawn over.
 */
export const stackUp = (each) => each.reduce((sum, stiffness) => sum + Math.cbrt(stiffness), 0) ** 3;

/** An ink as it comes out of a brush. Every drawn line carries one of these. */
export function dip(inkId, brushId = 'pen') {
  const ink = INKS[inkId];
  const { width, cost, limp = false, stiffness, strength, tough = 1 } = BRUSHES[brushId];
  const overfill = ink.overfill && { easy: ink.overfill.easy * tough, most: ink.overfill.most * tough };
  return { ...ink, overfill, id: inkId, brush: brushId, width, cost: ink.cost * cost, limp, core: limp ? CORD_CORES.slack : ink.core, stiffness, strength };
}

/** How strained the lines around a gas are, from 0 to 1, where they burst. share is how full the shape is, and 1 is just full. */
export function strainOf({ overfill }, share) {
  if (!overfill) return 0;
  return Math.min(1, Math.max(0, (share - overfill.easy) / (overfill.most - overfill.easy)));
}
