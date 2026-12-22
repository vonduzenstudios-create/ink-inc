import * as THREE from 'three';
import { ACCENT } from '../art/palette.js';
import { worn } from './worn.js';

/** The thin line inside the player's bold black one. The black never changes, so they stay as easy to see. */
const HEXES = { blue: 0x3b82f0, green: 0x5cc23f, purple: 0xa25ce0, pink: 0xff7ac2, gold: 0xffc928 };
const RAINBOW = [0xff5a4a, 0xff9a2e, 0xffd52e, 0x5cc93f, 0x35b5e8, 0x9a62e8].map((hex) => new THREE.Color(hex));

const STEPS = 48; // colours all around the rainbow
const WHEEL = Array.from({ length: STEPS }, (_, i) => {
  const at = (i / STEPS) * RAINBOW.length;
  return RAINBOW[Math.floor(at)].clone().lerp(RAINBOW[(Math.floor(at) + 1) % RAINBOW.length], at % 1);
});

const COLORS = Object.fromEntries(Object.entries(HEXES).map(([id, hex]) => [id, new THREE.Color(hex)]));
const PLAIN = new THREE.Color(ACCENT);

/**
 * What to draw the inside of a line with: a function of the line's number and the time, which gives
 * a colour, or a function of the place along the line, as InkStrokes.line takes. It is mixed with
 * `other` by `share`.
 */
export function accentLine(id, other, share) {
  const mixed = (color) => (share > 0 ? color.clone().lerp(other, share) : color);
  if (id !== 'rainbow') {
    const color = mixed(COLORS[id] ?? PLAIN);
    return () => color;
  }
  const wheel = share > 0 ? WHEEL.map(mixed) : WHEEL;
  return (line, time) => (t) => {
    const at = line * 0.17 + t * 0.3 + time * 0.25;
    return wheel[Math.floor((at - Math.floor(at)) * STEPS)];
  };
}

/** The colour of a drop of the player's ink that isn't black. */
export const accentDrop = () => {
  const { ink } = worn();
  return ink === 'rainbow' ? RAINBOW[Math.floor(Math.random() * RAINBOW.length)].getHex() : (HEXES[ink] ?? ACCENT);
};
