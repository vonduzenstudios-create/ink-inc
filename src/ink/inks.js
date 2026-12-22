/** One unit of ink draws a line this long, in metres. It is about the player's height. */
export const METRES_PER_UNIT = 1.7;

/** Width of every drawn line, in metres. */
export const LINE_WIDTH = 0.18;

/**
 * Every kind of ink. Add an entry here and give levels a reserve for it.
 * density is in kg per square metre of drawn area; cost multiplies the ink used per metre.
 */
export const INKS = {
  black: {
    name: 'Black ink',
    core: 0x8c93a6,
    fill: 0xe9eaf0,
    density: 42,
    friction: 0.8,
    restitution: 0.1,
    cost: 1,
  },
};
