/*
 * Small building blocks to make sounds out of nothing but numbers. A sound is a Float32Array of
 * samples from -1 to 1. Nothing here needs a browser, so tests can listen in as well.
 */

export const RATE = 44100; // samples per second

const TAU = Math.PI * 2;

/** Random numbers from 0 to 1 that are the same each time for the same seed. */
export function dice(seed = 1) {
  let n = (Math.floor(seed * 7919) % 2147483646) + 1;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

/** Make a sound from a function of the time in seconds. */
export function make(seconds, valueAt) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = valueAt(i / RATE, i);
  return out;
}

export function noise(seconds, seed = 1) {
  const random = dice(seed);
  return make(seconds, () => random() * 2 - 1);
}

/** A filter of the usual kind: 'low', 'high' or 'band'. `q` is how narrow it is. */
export function filter(sound, kind, hertz, q = 0.7) {
  const w = (TAU * Math.min(hertz, RATE * 0.45)) / RATE;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const b = { low: [(1 - cos) / 2, 1 - cos, (1 - cos) / 2], high: [(1 + cos) / 2, -1 - cos, (1 + cos) / 2], band: [alpha, 0, -alpha] }[kind];
  const a0 = 1 + alpha;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return sound.map((x) => {
    const y = (b[0] * x + b[1] * x1 + b[2] * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  });
}

/** Change how loud a sound is over time, by a function of the time in seconds. */
export const shape = (sound, gainAt) => sound.map((x, i) => x * gainAt(i / RATE));

/** Rises in `attack` seconds and then fades, to a third in every `decay` seconds. */
export const pluck = (attack, decay) => (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

/** Up and down again once in some seconds. */
export const swell = (seconds, peak = 0.5) => (t) => {
  const k = t / seconds;
  if (k >= 1) return 0;
  return k < peak ? Math.sin(((k / peak) * Math.PI) / 2) : Math.cos((((k - peak) / (1 - peak)) * Math.PI) / 2);
};

/** Something that is struck and rings: a list of [hertz, seconds to fade to a third, loudness]. */
export const ring = (seconds, tones) =>
  make(seconds, (t) => tones.reduce((sum, [hertz, decay, gain]) => sum + gain * Math.sin(TAU * hertz * t) * Math.exp(-t / decay), 0));

/** A tone whose pitch moves: hertzAt gives it for each moment. `bend` adds overtones, from 0 to 1. */
export function glide(seconds, hertzAt, bend = 0) {
  let phase = 0;
  return make(seconds, (t) => {
    phase += (TAU * hertzAt(t)) / RATE;
    return Math.sin(phase + bend * Math.sin(phase * 2));
  });
}

/** A plucked string. `soft` runs from 0 for a bright one to 1 for a dull one. */
export function string(seconds, hertz, { soft = 0.5, ringing = 0.996, seed = 1 } = {}) {
  // Its loop is a whole number of samples long and an average of two, which adds half a sample.
  const length = Math.round(RATE / hertz - 0.5);
  let line = noise(length / RATE + 1e-9, seed).slice(0, length);
  line = filter(line, 'low', 6000 * (1 - soft) + 900);
  const mean = line.reduce((a, b) => a + b, 0) / length;
  line = line.map((x) => x - mean);
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) {
    const k = i % length;
    out[i] = line[k];
    line[k] = ringing * 0.5 * (line[k] + line[(k + 1) % length]);
  }
  return out;
}

/** Put sounds together: a list of [sound, loudness, seconds until it starts]. */
export function mix(...layers) {
  const length = Math.max(...layers.map(([sound, , at = 0]) => sound.length + Math.round(at * RATE)));
  const out = new Float32Array(length);
  for (const [sound, gain = 1, at = 0] of layers) {
    const from = Math.round(at * RATE);
    for (let i = 0; i < sound.length; i++) out[from + i] += sound[i] * gain;
  }
  return out;
}

/** The same for sounds that go on, cut off where the shortest of them ends. */
export const blend = (...layers) => mix(...layers).slice(0, Math.min(...layers.map(([sound]) => sound.length)));

/** Many small sounds one after another. grain(random, i) gives [sound, loudness, seconds]. */
export function scatter(count, seed, grain) {
  const random = dice(seed);
  return mix(...Array.from({ length: count }, (_, i) => grain(random, i)));
}

/** Let the end run into the start, so that it can be repeated without a click. It gets shorter by `overlap` seconds. */
export function seamless(sound, overlap = 0.25) {
  const n = Math.round(overlap * RATE);
  const out = sound.slice(0, sound.length - n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = sound[i] * Math.sqrt(k) + sound[out.length + i] * Math.sqrt(1 - k);
  }
  return out;
}

/** Bring the loudest moment to `peak`, and make sure that the sound ends in silence unless it is a loop. */
export function finish(sound, peak, isLoop = false) {
  const top = sound.reduce((most, x) => Math.max(most, Math.abs(x)), 0) || 1;
  const fade = Math.min(sound.length, Math.round(0.008 * RATE));
  return sound.map((x, i) => ((x * peak) / top) * (isLoop ? 1 : Math.min(1, (sound.length - 1 - i) / fade)));
}
