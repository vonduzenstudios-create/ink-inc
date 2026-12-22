/**
 * Things that happen in the game that something else may want to show, such as:
 *   land  {x, y, speed}   the player touches down
 *   snap  {x, y, color}   a bendy line breaks
 */
const listeners = new Map();

/** Listen for an event. Returns a function that stops listening. */
export function on(type, listener) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(listener);
  return () => listeners.get(type).delete(listener);
}

export function emit(type, detail) {
  for (const listener of listeners.get(type) ?? []) listener(detail);
}
