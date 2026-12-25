/**
 * Things that happen in the game that something else may want to show, such as:
 *   land  {x, y, speed}   the player touches down
 *   splat {x, y, size, color}   ink hits the page and stays there
 *   snap  {x, y, color}   a line breaks
 *   pop   {x, y, color}   an overfilled balloon bursts
 *   line  {points, ink, art}   a line of ink is finished and paid for
 *   pour  {part, ink, at} no more ink is being poured into a shape
 *   paint {points, ink, drops}   a tool has brushed ink onto the page (see `tools` in drawing.js).
 *                         drops are the places of painted water, if that is what it was
 *   paintGone             the same object as in `paint`, once it is no longer on the page
 *   douse {x, y}          water puts out something that burned
 *   crack {x, y, size}    an egg breaks
 *   burrow {x, y}         something falls into a rabbit hole, or comes out of one
 *   burnUp {x, y, bang, rocket}   a crate falls to ash, or a firecracker of the size `bang` goes off
 *   flames [{x, y, size}]   something that isn't part of the level burns in this drawn frame
 *   ground {solids, area}   part of the level's ground was erased, or all of it is back. area is a
 *                         box around what changed: {left, right, bottom, top}
 *   player {type, x, y, speed, state}   the player did something: land, jump, wallJump, grab, climb, skid or bounce
 *   die   {kind, x, y}    the player dies in one of the ways in src/deaths
 *   splash {x, y, speed, size}   something hits the water
 *   tear  {x, y}          glue gives way
 *   dissolve {x, y}       a drawing dissolves in a coffee stain
 *   door  {isOpen, x, y}  the exit opens as the player comes near, or shuts
 *   pick, refuse {tool}   a tool was picked, or can't be used like that
 *   page, restart, undo   the page turns, the level starts over, a sketch is taken back
 *   finish {used, seconds}   the grade is shown, for a run with that many thousandths of a unit of ink
 *   sound {name, x, y}    plays any sound of src/sound/sounds.js, for what has no event of its own.
 *                         Without x it has no place. gain, rate and bright can be added
 */
const listeners = new Map();

/** Listen for an event. Returns a function that stops listening. */
export function on(type, listener) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(listener);
  return () => listeners.get(type).delete(listener);
}

let muted = false;

/** Do something that must not be noticed anywhere, such as moving a ghost: nothing that it emits is heard. */
export function quietly(work) {
  const before = muted;
  muted = true;
  try {
    return work();
  } finally {
    muted = before;
  }
}

export function emit(type, detail) {
  if (muted) return;
  for (const listener of listeners.get(type) ?? []) listener(detail);
}
