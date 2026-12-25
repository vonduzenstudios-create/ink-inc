import * as THREE from 'three';
import { ACCENT, INK } from '../art/palette.js';
import { worn } from './worn.js';

/** The thin line inside the player's bold black one. The black never changes, so they stay as easy to see. */
const HEXES = { blue: 0x3b82f0, green: 0x5cc23f, purple: 0xa25ce0, pink: 0xff7ac2, gold: 0xffc928, pool: 0x25c4c0, chalk: 0xfffefa };

/**
 * Inks of more than one colour. `repeat` is how often the colours come round along one line, and
 * `speed` how often they do so in a second. They blend into each other, or are `striped`.
 */
const MIXES = {
  rainbow: { hexes: [0xff5a4a, 0xff9a2e, 0xffd52e, 0x5cc93f, 0x35b5e8, 0x9a62e8], repeat: 0.3, speed: 0.25 },
  sunset: { hexes: [0xffd23f, 0xff8a3c, 0xf2557a, 0x8d5be0, 0xf2557a, 0xff8a3c], repeat: 0.8, speed: 0.12 },
  bee: { hexes: [0xffc928, 0xffc928, 0x141416], repeat: 3, speed: 0, striped: true },
  candy: { hexes: [0xfffefa, 0xe5333f], repeat: 3, speed: 0, striped: true },
  melon: { hexes: [0xff5d73, 0xff5d73, 0xff5d73, 0xfffefa, 0x3fae4a, 0x3fae4a], repeat: 1, speed: 0, striped: true },
  corn: { hexes: [0xffc928, 0xff8a2e, 0xfffefa], repeat: 2, speed: 0, striped: true },
  egg: { hexes: [0xff9fc4, 0xfff3a0, 0x8fe3c0, 0x9fcdf8, 0xc9b0f5], repeat: 1.2, speed: 0, striped: true },
  slime: { hexes: [0xb6f03c, 0x4fc23a, 0x2f9e4c, 0x4fc23a], repeat: 1.4, speed: 0.3 },
  deep: { hexes: [0x2f6fe0, 0x25a8d8, 0x4fe0c8, 0x25a8d8], repeat: 0.9, speed: 0.18 },
  lights: { hexes: [0xff4a4a, INK, 0xffd52e, INK, 0x5cd84a, INK, 0x4ab8ff, INK], repeat: 1.5, speed: 0.12, striped: true },
  galaxy: { hexes: [0x7a4fe0, 0xd65cf0, 0xffb8f0, 0x5c7cf5, 0x4a48c8], repeat: 0.7, speed: 0.1 },
};

const STEPS = 48; // colours all the way round a mix
const COLORS = Object.fromEntries(Object.entries(HEXES).map(([id, hex]) => [id, new THREE.Color(hex)]));
const WHEELS = Object.fromEntries(Object.entries(MIXES).map(([id, mix]) => [id, wheelOf(mix)]));
const PLAIN = new THREE.Color(ACCENT);

function wheelOf({ hexes, striped }) {
  const colors = hexes.map((hex) => new THREE.Color(hex));
  return Array.from({ length: STEPS }, (_, i) => {
    const at = (i / STEPS) * colors.length;
    const color = colors[Math.floor(at)];
    return striped ? color : color.clone().lerp(colors[(Math.floor(at) + 1) % colors.length], at % 1);
  });
}

/**
 * What to draw the inside of a line with: a function of the line's number and the time, which gives
 * a colour, or a function of the place along the line, as InkStrokes.line takes. It is mixed with
 * `other` by `share`.
 */
export function accentLine(id, other, share) {
  const mixed = (color) => (share > 0 ? color.clone().lerp(other, share) : color);
  if (!Object.hasOwn(MIXES, id ?? '')) {
    const color = mixed(COLORS[id] ?? PLAIN);
    return () => color;
  }
  const { repeat, speed } = MIXES[id];
  const wheel = share > 0 ? WHEELS[id].map(mixed) : WHEELS[id];
  return (line, time) => (t) => {
    const at = line * 0.17 + t * repeat + time * speed;
    return wheel[Math.floor((at - Math.floor(at)) * STEPS)];
  };
}

/** The colour of a drop of someone's ink that isn't black. */
export const accentDrop = ({ ink } = worn()) => {
  const hexes = MIXES[ink]?.hexes.filter((hex) => hex !== INK);
  return hexes ? hexes[Math.floor(Math.random() * hexes.length)] : (HEXES[ink] ?? ACCENT);
};
