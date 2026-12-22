import { SOUNDS } from './sounds.js';
import { dice } from './synth.js';

/*
 * The music: a small tune on a kalimba and a ukulele, with a pencil that taps along. It is written
 * down here as notes and played live, so it never ends and never repeats exactly. It is a
 * placeholder like the sounds. To play a recording in its place, add it to sounds.js as
 *   tune: { loop: true, bus: 'music', peak: 1, file: ..., source: ... },
 * and set RECORDING to 'tune'.
 */
const RECORDING = null;

const TEMPO = 84; // beats per minute
const BEAT = 60 / TEMPO;
export const BAR = BEAT * 4; // seconds
const SWING = 0.09; // beats by which every second half beat is late
const AHEAD = 0.35; // seconds that notes are handed over early, so that a slow frame isn't heard
const FIRST = 1.2; // seconds of silence before it starts

// Chords as MIDI numbers for the ukulele, from low to high, with the bass below them.
const CHORDS = {
  C: { bass: 36, notes: [60, 64, 67, 72] },
  Dm: { bass: 38, notes: [62, 65, 69, 74] },
  Em: { bass: 40, notes: [59, 64, 67, 71] },
  F: { bass: 41, notes: [60, 65, 69, 72] },
  G: { bass: 43, notes: [59, 62, 67, 74] },
  Am: { bass: 45, notes: [60, 64, 69, 72] },
};

// Each part is a list of bars: a chord, and a note or a rest (0) for each half beat.
const PARTS = {
  tune: [
    ['C', 76, 0, 79, 0, 81, 79, 0, 76],
    ['Am', 72, 0, 0, 74, 76, 0, 0, 0],
    ['F', 69, 0, 72, 0, 74, 0, 72, 0],
    ['G', 74, 0, 0, 0, 71, 0, 0, 0],
    ['C', 76, 0, 79, 0, 81, 79, 0, 84],
    ['Em', 83, 0, 79, 0, 76, 0, 0, 0],
    ['F', 81, 0, 77, 0, 74, 0, 71, 0],
    ['C', 72, 0, 0, 0, 0, 0, 0, 0],
  ],
  middle: [
    ['F', 69, 0, 72, 0, 77, 0, 76, 0],
    ['G', 74, 0, 0, 71, 74, 0, 0, 0],
    ['Em', 67, 0, 71, 0, 76, 0, 74, 0],
    ['Am', 72, 0, 0, 69, 72, 0, 0, 0],
    ['Dm', 77, 0, 76, 0, 74, 0, 69, 0],
    ['G', 71, 0, 74, 0, 79, 0, 0, 0],
    ['C', 76, 0, 0, 74, 72, 0, 0, 0],
    ['C', 0, 0, 0, 0, 0, 0, 0, 0],
  ],
  breather: [['C'], ['Am'], ['F'], ['G']],
  rest: [[], [], [], [], []],
};

// What is played in a round: a part, how much of its melody, and how busy the others are, from 0 to 1.
const ROUND = [
  ['breather', 0, 0.3], ['tune', 1, 0.45], ['tune', 0.8, 0.8], ['middle', 1, 0.7], ['tune', 0, 0.9],
  ['breather', 0, 0.2], ['middle', 0.75, 0.5], ['tune', 0.9, 1], ['breather', 0, 0.3], ['rest', 0, 0],
];
const KEYS = [0, 5, -2, 3]; // half tones that each round is higher than the last list of notes

const BARS = ROUND.flatMap(([part, melody, busy], i) => PARTS[part].map(([chord, ...tune], k) => ({ chord, tune, melody, busy, isLast: k === PARTS[part].length - 1, i })));
/** Bars until every part has been played once. */
export const ROUND_BARS = BARS.length;

/** The notes of a bar, counted from the start of the music: [{ name, note, at, gain }], with `at` in beats. */
export function notesOf(n) {
  const { chord, tune, melody, busy, isLast } = BARS[n % ROUND_BARS];
  if (!chord) return [];
  const round = Math.floor(n / ROUND_BARS);
  const random = dice(n + 17);
  const key = KEYS[round % KEYS.length];
  const { bass, notes } = CHORDS[chord];
  const out = [];
  const add = (name, note, half, gain) => out.push({ name, note, at: half / 2 + (half % 2 ? SWING : 0) + random() * 0.015, gain: gain * (0.85 + 0.3 * random()) });

  add('bass', bass + key, 0, 0.7);
  if (random() < busy) add('bass', bass + key + (random() < 0.5 ? 7 : 0), 4, 0.5);

  // Broken chords: the lowest string on the beat, and others in between.
  for (let half = 0; half < 8; half++) {
    const isBeat = half % 4 === 0;
    if (!isBeat && random() > 0.3 + busy * 0.5) continue;
    add('ukulele', notes[isBeat ? 0 : 1 + Math.floor(random() * 3)] + key, half, isBeat ? 0.6 : 0.42);
  }

  // Some notes are left out, so the tune is a little different each time, but never the first of a bar.
  tune.forEach((note, half) => {
    if (!note || melody === 0 || (half && random() > melody + 0.05)) return;
    add('kalimba', note + key, half, half % 4 ? 0.55 : 0.7);
    if (melody === 1 && half === 0 && round % 2) add('kalimba', note + key - 12, 0, 0.3);
  });

  if (busy > 0.6) {
    for (const half of [2, 6]) add('tap', 60, half, 0.5);
    if (busy > 0.75) for (const half of [1, 3, 5, 7]) if (random() < 0.6) add('brush', 60, half, 0.4);
    if (isLast) add('tap', 65, 7, 0.4);
  }
  return out;
}

/** Hands the notes to the engine as time goes by. */
export class Music {
  #engine;
  #bar = 0;
  #next = null; // when the next bar starts

  constructor(engine) {
    this.#engine = engine;
  }

  /** Call it for every drawn frame. */
  update() {
    if (RECORDING) {
      this.#engine.hum(RECORDING);
      return;
    }
    const { now } = this.#engine;
    // After a long wait it goes on from here, instead of catching up.
    if (this.#next === null || this.#next < now - 0.1) this.#next = now + (this.#next === null ? FIRST : 0.1);
    while (this.#next < now + AHEAD) {
      for (const { name, note, at, gain } of notesOf(this.#bar)) {
        this.#engine.play(name, { gain, rate: 2 ** ((note - SOUNDS[name].note) / 12), at: this.#next + at * BEAT });
      }
      this.#bar++;
      this.#next += BAR;
    }
  }
}
