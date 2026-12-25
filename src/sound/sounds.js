import { blend, dice, filter, glide, make, mix, noise, pluck, ring, scatter, shape, string, swell } from './synth.js';

/*
 * Every sound in the game. All of them are placeholders that are worked out in code here, so there
 * are no recordings and no licenses to keep track of.
 *
 * To use a recording instead, put it in src/sound/files/ and replace `make` with
 *   file: new URL('./files/crate.ogg', import.meta.url).href,
 *   source: 'Crate by Someone, CC0, https://...',
 * Everything else about the sound stays as it is. The repository is public, so only use files whose
 * license allows that. A test checks that each file has a `source`.
 *
 * To add a sound, add an entry here, and then
 *   emit('sound', { name: 'sizzle', x, y })   from core/events.js plays it at a place on the page.
 * `x` can be left out for one that has no place. gain, rate (pitch) and bright (0 dull to 1) are optional.
 * Something that goes on for a while calls hum() every drawn frame, see `#hearWorld` in index.js. A new
 * drawing tool only needs an entry in TOOL_SOUNDS at the end. Until then it sounds like the pen.
 *
 * An entry has:
 *   make      gives the samples (see synth.js). It gets the number of the version, from 0
 *   versions  how many different ones there are, so that repeats don't sound the same (1)
 *   peak      its loudest moment, from 0 to 1. This is what to change if it is too loud or soft
 *   loop      true if it goes on until it is stopped. Its end is then faded into its start
 *   overlap   how many seconds of it that takes (0.25)
 *   bus       'world' for what happens in the game's time. It slows down and stops with it.
 *             'desk' for what happens in real time, such as the pen and the buttons. ('world')
 *   gap       seconds in which a second one is left out, unless it is much louder (0.04)
 *   most      how many can sound at once (3)
 *   crowded   true if many at once make each other softer
 */
const knock = (tones, { click = 0.4, seconds = 0.4, hiss = 3000 }) => (v) => {
  const random = dice(v + 3);
  const detuned = tones.map(([hertz, decay, gain]) => [hertz * (0.96 + 0.08 * random()), decay, gain * (0.7 + 0.6 * random())]);
  return mix([ring(seconds, detuned), 1], [shape(filter(noise(0.05, v + 11), 'low', hiss), pluck(0.0005, 0.007)), click]);
};

/** The scratching of a tip over paper. `grain` is how rough it is, from 0 to 1. */
const scratch = (hertz, q, grain, seed, seconds = 1.6) => {
  const rough = filter(noise(seconds, seed + 40), 'low', 38);
  const top = rough.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  return filter(noise(seconds, seed), 'band', hertz, q).map((x, i) => x * (1 - grain + (grain * Math.abs(rough[i])) / top * 2));
};

const bubble = (from, to, seconds) => shape(glide(seconds, (t) => from + (to - from) * (t / seconds) ** 1.5), swell(seconds, 0.25));

export const SOUNDS = {
  // Pens and other tools, while they work.
  pen: { loop: true, bus: 'desk', peak: 0.3, make: () => blend([scratch(3600, 0.9, 0.55, 1), 1], [scratch(1300, 1.2, 0.6, 2), 0.5]) },
  fineTip: { loop: true, bus: 'desk', peak: 0.22, make: () => scratch(6200, 1.4, 0.45, 5) },
  marker: { loop: true, bus: 'desk', peak: 0.3, make: () => blend([scratch(1700, 0.8, 0.25, 7), 1], [scratch(2500, 14, 0.8, 8), 0.5]) },
  pencil: { loop: true, bus: 'desk', peak: 0.3, make: () => blend([scratch(2300, 0.7, 0.85, 9), 1], [scratch(850, 1.5, 0.9, 10), 0.6]) },
  eraser: { loop: true, bus: 'desk', peak: 0.32, make: () => blend([scratch(620, 0.9, 0.7, 12), 1], [scratch(1500, 2, 0.9, 13), 0.35]) },
  bucket: {
    loop: true, bus: 'desk', peak: 0.3,
    make: () => blend(
      [scatter(26, 4, (random) => [bubble(210 + 160 * random(), 420 + 320 * random(), 0.09 + 0.08 * random()), 0.5 + 0.5 * random(), random() * 1.55]), 1],
      [scratch(700, 0.7, 0.4, 14, 1.7), 0.35],
    ),
  },
  helium: { loop: true, bus: 'desk', peak: 0.16, make: () => blend([scratch(5200, 0.6, 0.12, 15), 1], [scratch(1900, 9, 0.3, 16), 0.4]) },
  glue: {
    loop: true, bus: 'desk', peak: 0.26,
    make: () => blend(
      [scatter(30, 6, (random) => [bubble(520 + 200 * random(), 240 + 100 * random(), 0.05 + 0.05 * random()), 0.3 + 0.7 * random(), random() * 1.6]), 1],
      [scratch(480, 1.4, 0.8, 17, 1.7), 0.8],
    ),
  },
  whiteout: { loop: true, bus: 'desk', peak: 0.24, make: () => blend([scratch(1050, 0.6, 0.35, 18), 1], [scratch(3000, 0.8, 0.5, 19), 0.25]) },
  watercolor: {
    loop: true, bus: 'desk', peak: 0.26,
    make: () => blend(
      [scratch(1400, 0.6, 0.3, 20, 1.8), 0.6],
      [scatter(34, 8, (random) => [bubble(700 + 600 * random(), 1300 + 900 * random(), 0.03 + 0.04 * random()), 0.2 + 0.5 * random(), random() * 1.7]), 1],
    ),
  },

  // The tool goes down on the page, and comes up again.
  down: { bus: 'desk', peak: 0.2, versions: 3, make: knock([[1900, 0.008, 0.6], [820, 0.012, 0.7]], { click: 0.7, seconds: 0.08, hiss: 5000 }) },
  up: { bus: 'desk', peak: 0.1, versions: 3, make: knock([[2500, 0.007, 0.6], [1250, 0.01, 0.5]], { click: 0.5, seconds: 0.07, hiss: 6500 }) },

  // The toolbar and the page.
  click: { bus: 'desk', peak: 0.2, make: knock([[1500, 0.012, 0.7], [2300, 0.008, 0.4]], { click: 0.5, seconds: 0.09 }) },
  pick: { bus: 'desk', peak: 0.22, versions: 2, make: (v) => mix([knock([[1150, 0.02, 0.8], [2050, 0.012, 0.4]], { click: 0.5, seconds: 0.12 })(v), 1], [knock([[1700, 0.02, 0.8]], { click: 0.3, seconds: 0.1 })(v), 0.6, 0.055]) },
  // The end of a rope catches on something.
  latch: { bus: 'desk', peak: 0.32, versions: 2, gap: 0.1, make: (v) => mix([knock([[2100, 0.01, 0.9], [3400, 0.006, 0.5]], { click: 0.9, seconds: 0.12, hiss: 6000 })(v), 0.8], [knock([[980, 0.022, 1], [1960, 0.012, 0.5]], { click: 0.7, seconds: 0.12, hiss: 5000 })(v), 1, 0.045]) },
  refuse: { bus: 'desk', peak: 0.22, gap: 0.2, make: () => mix([ring(0.16, [[196, 0.05, 1], [392, 0.03, 0.4]]), 1], [ring(0.2, [[165, 0.06, 1], [330, 0.03, 0.4]]), 1, 0.11]) },
  // A rubber stamp on the order form of the catalog.
  buy: { bus: 'desk', peak: 0.34, most: 1, make: () => mix([knock([[150, 0.04, 1], [420, 0.02, 0.6]], { click: 0.8, seconds: 0.2 })(0), 1], [ring(0.7, [[1318.5, 0.16, 1], [2637, 0.07, 0.3]]), 0.3, 0.12]) },
  undo: { bus: 'desk', peak: 0.2, make: () => shape(filter(noise(0.22, 31), 'band', 1100, 0.8), (t) => Math.abs(Math.sin(t * 29)) * swell(0.22)(t)) },
  page: { bus: 'desk', peak: 0.34, most: 1, make: () => shape(mix([filter(noise(1, 33), 'band', 2100, 0.5), 1], [filter(noise(1, 34), 'high', 5000), 0.35]), (t) => swell(0.95, 0.35)(t) * (0.55 + 0.45 * Math.sin(t * 9) ** 2) + 0.9 * Math.exp(-(((t - 0.8) / 0.035) ** 2))) },
  restart: { bus: 'desk', peak: 0.24, most: 1, make: () => shape(filter(noise(0.4, 35), 'band', 1500, 0.6), (t) => swell(0.4, 0.6)(t)) },
  freeze: { bus: 'desk', peak: 0.1, most: 1, make: () => shape(glide(0.5, (t) => 620 * Math.exp(-t * 2.6) + 90, 0.2), pluck(0.02, 0.16)) },
  unfreeze: { bus: 'desk', peak: 0.1, most: 1, make: () => shape(glide(0.34, (t) => 190 + 1300 * t, 0.2), swell(0.34, 0.6)) },
  // Three rising notes, and the teacher's tick with a red pencil.
  finish: {
    bus: 'desk', peak: 0.42, most: 1,
    make: () => mix(...[523.25, 659.25, 783.99, 1046.5].map((hertz, i) => [ring(1.5, [[hertz, 0.4, 1], [hertz * 2, 0.16, 0.3], [hertz * 3.93, 0.05, 0.15]]), i === 3 ? 1 : 0.75, i * 0.13]), [shape(filter(noise(0.16, 36), 'band', 2600, 0.7), swell(0.16, 0.7)), 0.8, 0.8], [shape(filter(noise(0.26, 37), 'band', 3100, 0.7), swell(0.26, 0.8)), 1, 0.98]),
  },

  // The player: soft paper sounds, because they are only a line.
  step: { peak: 0.24, versions: 5, make: knock([[210, 0.02, 1], [430, 0.012, 0.5]], { click: 0.8, seconds: 0.1, hiss: 2300 }) },
  jump: { peak: 0.2, versions: 3, make: (v) => mix([shape(glide(0.16, (t) => 300 + 1500 * t + v * 12, 0.1), swell(0.16, 0.2)), 0.6], [shape(filter(noise(0.16, 41 + v), 'band', 1700, 0.7), swell(0.16, 0.25)), 1]) },
  land: { peak: 0.42, versions: 3, make: knock([[120, 0.045, 1], [205, 0.03, 0.6]], { click: 0.7, seconds: 0.26, hiss: 1700 }) },
  wallJump: { peak: 0.24, versions: 2, make: (v) => mix([knock([[260, 0.02, 1]], { click: 1, seconds: 0.12, hiss: 2600 })(v), 1], [shape(filter(noise(0.18, 45 + v), 'band', 2100, 0.7), swell(0.18, 0.25)), 0.8, 0.01]) },
  grab: { peak: 0.24, versions: 2, make: knock([[340, 0.018, 1], [690, 0.012, 0.4]], { click: 1, seconds: 0.12, hiss: 2900 }) },
  climb: { peak: 0.16, make: () => shape(filter(noise(0.24, 48), 'band', 1200, 0.7), swell(0.24, 0.5)) },
  skid: { peak: 0.2, gap: 0.2, make: () => shape(filter(noise(0.22, 49), 'band', 2700, 0.8), swell(0.22, 0.2)) },
  creak: { peak: 0.14, versions: 3, gap: 0.3, make: (v) => shape(filter(make(0.3, (t) => ((t * (62 + v * 9) * (1 + t)) % 1) * 2 - 1), 'band', 720 + v * 90, 5), swell(0.3, 0.4)) },
  bounce: { peak: 0.36, make: () => shape(glide(0.55, (t) => 150 + 95 * Math.exp(-t * 9) + 14 * Math.sin(t * 95) * Math.exp(-t * 6), 0.45), pluck(0.004, 0.14)) },
  slide: { loop: true, peak: 0.2, make: () => scratch(1900, 0.6, 0.4, 50) },
  heartbeat: { loop: true, peak: 0.42, make: () => { const beat = shape(glide(0.16, (t) => 74 - 110 * t), pluck(0.012, 0.05)); return mix([beat, 1, 0.3], [beat, 0.7, 0.5], [new Float32Array(46000), 0]); } },

  // Things that hit something. How heavy they are and how fast they were sets how loud, deep and bright these are.
  line: { peak: 0.5, versions: 4, crowded: true, make: knock([[410, 0.03, 1], [980, 0.016, 0.55], [1720, 0.009, 0.3]], { click: 0.5, seconds: 0.22 }) },
  hollow: { peak: 0.5, versions: 4, crowded: true, make: knock([[236, 0.075, 1], [545, 0.04, 0.5], [1010, 0.02, 0.25]], { click: 0.35, seconds: 0.4 }) },
  filled: { peak: 0.7, versions: 4, crowded: true, make: knock([[88, 0.09, 1], [161, 0.05, 0.6], [330, 0.02, 0.3]], { click: 0.45, seconds: 0.45, hiss: 1500 }) },
  crate: { peak: 0.5, versions: 4, crowded: true, make: knock([[290, 0.035, 1], [474, 0.03, 0.8], [862, 0.018, 0.4]], { click: 0.5, seconds: 0.25, hiss: 2600 }) },
  steel: { peak: 0.5, versions: 3, crowded: true, make: knock([[318, 0.16, 1], [877, 0.12, 0.6], [1715, 0.07, 0.4], [2830, 0.04, 0.2]], { click: 0.4, seconds: 0.8 }) },
  plank: { peak: 0.5, versions: 3, crowded: true, make: knock([[182, 0.07, 1], [505, 0.04, 0.6], [990, 0.02, 0.3]], { click: 0.4, seconds: 0.4 }) },
  apple: { peak: 0.5, versions: 3, crowded: true, make: knock([[215, 0.03, 1], [388, 0.02, 0.5]], { click: 0.35, seconds: 0.2, hiss: 1500 }) },
  book: { peak: 0.6, versions: 3, crowded: true, make: (v) => mix([knock([[96, 0.05, 1], [171, 0.03, 0.5]], { click: 0.3, seconds: 0.3, hiss: 1100 })(v), 1], [shape(filter(noise(0.25, 170 + v), 'band', 1500), pluck(0.004, 0.05)), 0.35]) },
  stone: { peak: 0.8, versions: 3, crowded: true, make: (v) => mix([knock([[52, 0.16, 1], [97, 0.09, 0.7], [183, 0.04, 0.3]], { click: 0.5, seconds: 0.7, hiss: 900 })(v), 1], [shape(filter(noise(0.5, 60 + v), 'low', 420), pluck(0.004, 0.09)), 0.8]) },
  roll: { loop: true, peak: 0.4, make: () => blend([scratch(150, 0.9, 0.7, 62, 2.2), 1], [scratch(520, 0.8, 0.8, 63, 2.2), 0.3]) },
  scrape: { loop: true, peak: 0.24, make: () => scratch(900, 0.6, 0.6, 64, 2) },
  snap: { peak: 0.6, versions: 2, gap: 0.03, make: (v) => mix([shape(filter(noise(0.2, 65 + v), 'high', 900), pluck(0.0005, 0.016)), 1], [ring(0.2, [[640, 0.02, 0.7], [1330, 0.012, 0.5]]), 0.8], [shape(filter(noise(0.1, 68 + v), 'band', 2600), pluck(0.0005, 0.01)), 0.5, 0.035]) },
  pop: { peak: 0.6, versions: 2, gap: 0.03, make: (v) => mix([shape(filter(noise(0.25, 180 + v), 'band', 1100, 0.5), pluck(0.0004, 0.03)), 1], [bubble(420, 90, 0.1), 0.8], [shape(filter(noise(0.4, 182 + v), 'high', 2600), pluck(0.01, 0.08)), 0.35, 0.02]) },
  stretch: { bus: 'desk', peak: 0.16, versions: 3, gap: 0.16, make: (v) => shape(glide(0.14, (t) => 330 + v * 25 + 900 * t + 30 * Math.sin(t * 160), 0.3), swell(0.14, 0.4)) },
  tear: { peak: 0.36, gap: 0.05, make: () => mix([shape(filter(noise(0.36, 70), 'band', 1300, 0.7), (t) => (0.3 + 0.7 * Math.abs(Math.sin(t * 90 * (1 + t)))) * swell(0.36, 0.7)(t)), 1], [bubble(300, 760, 0.08), 1, 0.3]) },
  strain: { loop: true, peak: 0.09, make: () => scatter(22, 71, (random) => [shape(filter(noise(0.05, random() * 90), 'band', 700 + 700 * random(), 4), swell(0.05, 0.3)), 0.3 + 0.7 * random(), random() * 1.2]) },
  dissolve: { peak: 0.26, gap: 0.1, make: () => shape(filter(noise(0.8, 72), 'high', 3800), (t) => pluck(0.02, 0.22)(t) * (0.6 + 0.4 * Math.sin(t * 210))) },
  door: { peak: 0.24, most: 1, gap: 0.3, make: () => mix([shape(filter(make(0.34, (t) => ((t * (88 + 90 * t)) % 1) * 2 - 1), 'band', 980, 5), swell(0.34, 0.5)), 0.8], [knock([[420, 0.02, 1]], { click: 0.6, seconds: 0.1 })(0), 0.6]) },
  doorShut: { peak: 0.45, most: 1, gap: 0.3, make: knock([[128, 0.07, 1], [318, 0.035, 0.7], [610, 0.02, 0.3]], { click: 0.6, seconds: 0.35, hiss: 2000 }) },

  // Water and air.
  splash: {
    peak: 0.55, versions: 3, gap: 0.07, crowded: true,
    make: (v) => mix([shape(filter(noise(0.75, 80 + v), 'band', 1250, 0.5), pluck(0.012, 0.15)), 1], [scatter(9, 84 + v, (random) => [bubble(380 + 500 * random(), 900 + 900 * random(), 0.05 + 0.05 * random()), 0.15 + 0.2 * random(), 0.06 + random() * 0.5]), 0.8]),
  },
  lapping: { loop: true, peak: 0.08, overlap: 1, make: () => shape(filter(noise(7.5, 88), 'low', 520), (t) => 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.8 + Math.sin(t * 0.83))) ** 2) },
  trickle: { loop: true, peak: 0.24, make: () => blend([scatter(80, 89, (random) => [bubble(500 + 700 * random(), 900 + 1100 * random(), 0.03 + 0.05 * random()), 0.2 + 0.6 * random(), random() * 2.6]), 1], [filter(noise(2.6, 90), 'band', 1500, 0.6), 0.25]) },
  rain: { loop: true, peak: 0.09, make: () => blend([filter(filter(noise(5, 91), 'high', 1100), 'low', 7000), 0.5], [scatter(220, 92, (random) => [ring(0.03, [[1400 + 2400 * random(), 0.005, 1]]), 0.3 * random() ** 2 + 0.05, random() * 4.9]), 1]) },
  wind: { loop: true, peak: 0.12, overlap: 1.2, make: () => { const gust = (t) => 0.55 + 0.45 * Math.sin(t * 0.9 + 1.4 * Math.sin(t * 0.37)); return shape(blend([filter(noise(9, 93), 'band', 330, 0.8), 1], [filter(noise(9, 94), 'band', 760, 2.5), 0.35]), gust); } },

  // Fire. It crackles more the more there is.
  fire: {
    loop: true, peak: 0.26, overlap: 0.6,
    make: () => blend(
      [filter(noise(4.6, 95), 'low', 240), 0.8],
      [filter(noise(4.6, 96), 'band', 900, 0.5), 0.1],
      [scatter(95, 97, (random) => [shape(filter(noise(0.03, random() * 900), 'band', 1300 + 3800 * random(), 1.2), pluck(0.0004, 0.002 + 0.005 * random())), 0.25 + 1.3 * random() ** 4, random() * 4.5]), 1],
    ),
  },
  ignite: { peak: 0.36, versions: 2, gap: 0.12, crowded: true, make: (v) => mix([shape(filter(noise(0.6, 130 + v), 'low', 700), swell(0.6, 0.3)), 1], [shape(filter(noise(0.6, 132 + v), 'band', 2100, 0.6), swell(0.5, 0.25)), 0.3]) },
  sizzle: { peak: 0.24, versions: 3, gap: 0.09, crowded: true, make: (v) => shape(filter(noise(0.7, 134 + v), 'high', 3000), (t) => pluck(0.012, 0.16)(t) * (0.7 + 0.3 * Math.sin(t * 130 + 9 * Math.sin(t * 31)))) },
  collapse: { peak: 0.4, versions: 2, make: (v) => mix([shape(filter(noise(0.8, 138 + v), 'low', 900), pluck(0.03, 0.2)), 1], [scatter(14, 140 + v, (random) => [ring(0.06, [[500 + 900 * random(), 0.01, 1]]), 0.5 * random() + 0.1, 0.45 * random() ** 2]), 0.7]) },

  // A firecracker, or a rocket at the end of its flight.
  bang: { peak: 0.72, versions: 3, gap: 0.03, crowded: true, make: (v) => mix([shape(noise(0.12, 150 + v), pluck(0.0003, 0.012)), 1], [shape(filter(noise(0.9, 153 + v), 'low', 520), pluck(0.002, 0.13)), 1.6], [shape(glide(0.5, (t) => 130 * Math.exp(-t * 7) + 38), pluck(0.002, 0.11)), 1.1], [scatter(12, 156 + v, (random) => [shape(noise(0.02, random() * 900), pluck(0.0004, 0.004)), 0.25 * random() + 0.05, 0.12 + 0.6 * random()]), 0.8]) },
  rocket: { peak: 0.3, versions: 2, gap: 0.08, make: (v) => mix([shape(filter(noise(1.3, 160 + v), 'band', 2300, 0.7), swell(1.3, 0.5)), 1], [shape(glide(1.2, (t) => 520 + 900 * t + 40 * Math.sin(t * 70), 0.2), swell(1.2, 0.6)), 0.4, 0.1]) },

  // What haunts a page, and pumpkins that burst.
  boo: { peak: 0.26, versions: 2, most: 2, gap: 1.2, make: (v) => shape(blend([glide(1.3, (t) => 330 + 150 * Math.sin(Math.PI * Math.min(1, t * 0.9)) + 9 * Math.sin(t * 34) + v * 30, 0.25), 1], [filter(noise(1.3, 190 + v), 'band', 700, 2), 0.35]), swell(1.3, 0.4)) },
  roar: { peak: 0.6, most: 1, gap: 2, make: () => shape(blend([filter(make(1.5, (t) => ((t * (62 + 26 * Math.sin(t * 2.1) + 5 * Math.sin(t * 61))) % 1) * 2 - 1), 'low', 900), 1], [filter(noise(1.5, 193), 'band', 420, 1.1), 0.8]), swell(1.5, 0.3)) },
  stomp: { peak: 0.6, versions: 2, gap: 0.2, make: (v) => mix([knock([[41, 0.12, 1], [74, 0.07, 0.6]], { click: 0.5, seconds: 0.5, hiss: 700 })(v), 1], [shape(filter(noise(0.18, 196 + v), 'band', 1900, 1.5), pluck(0.001, 0.03)), 0.35, 0.05]) },
  smash: { peak: 0.62, versions: 3, gap: 0.03, crowded: true, make: (v) => mix([knock([[116, 0.05, 1], [240, 0.03, 0.7]], { click: 0.8, seconds: 0.3, hiss: 1700 })(v), 1], [shape(filter(noise(0.45, 198 + v), 'band', 950, 0.8), pluck(0.004, 0.08)), 1], [scatter(8, 201 + v, (random) => [bubble(420 + 300 * random(), 170, 0.06), 0.4 * random() + 0.15, 0.05 + 0.3 * random()]), 0.7]) },
  haunt: { peak: 0.46, make: () => mix([shape(glide(1.2, (t) => 880 - 420 * t + 26 * Math.sin(t * 40), 0.2), swell(1.2, 0.15)), 1], [shape(filter(noise(1, 205), 'band', 1300, 1), swell(1, 0.3)), 0.5]) },

  // Machines: the motor of a conveyor belt, and a toy train with its whistle.
  belt: { loop: true, peak: 0.13, make: () => blend([scratch(170, 2, 0.75, 170, 2), 1], [scratch(1300, 3, 0.9, 171, 2), 0.2], [scatter(16, 172, (random, i) => [ring(0.05, [[620, 0.01, 1], [240, 0.014, 0.8]]), 0.5, i * 0.12]), 0.5]) },
  train: { loop: true, peak: 0.24, make: () => scatter(8, 174, (random, i) => [shape(filter(noise(0.16, 175 + i), 'band', i % 4 ? 900 : 1300, 0.7), pluck(0.012, 0.045)), i % 4 ? 0.6 : 1, i * 0.22]) },
  gobble: { peak: 0.26, versions: 2, gap: 0.4, make: (v) => shape(glide(0.55, (t) => 520 + v * 60 + 170 * Math.sin(t * 74) - 260 * t, 0.45), (t) => swell(0.55, 0.15)(t) * (0.45 + 0.55 * Math.abs(Math.sin(t * 37)))) },
  toot: { peak: 0.34, most: 1, gap: 0.5, make: () => { const whistle = (seconds) => shape(blend([glide(seconds, (t) => 740 + 6 * Math.sin(t * 40), 0.3), 1], [glide(seconds, (t) => 932 + 6 * Math.sin(t * 40), 0.3), 0.8]), swell(seconds, 0.2)); return mix([whistle(0.2), 1], [whistle(0.55), 1, 0.27]); } },

  // The classroom, in the scenes between the levels (see src/story).
  tick: { bus: 'desk', peak: 0.3, gap: 0.1, make: () => knock([[2300, 0.012, 1], [3900, 0.007, 0.5]], { click: 0.9, seconds: 0.12, hiss: 7000 })(0) },
  tock: { bus: 'desk', peak: 0.36, gap: 0.1, make: () => mix([knock([[880, 0.05, 1], [1420, 0.02, 0.5]], { click: 0.8, seconds: 0.25, hiss: 4000 })(0), 1], [shape(glide(0.3, (t) => 900 - 1700 * t, 0.3), pluck(0.004, 0.06)), 0.4, 0.03]) },
  // What a teacher sounds like from the last row.
  mumble: {
    bus: 'desk', peak: 0.26, versions: 4, gap: 0.05,
    make: (v) => {
      const seconds = 0.2 + 0.04 * v;
      const voice = make(seconds, (t) => ((t * (118 + v * 7 + 18 * Math.sin((t / seconds) * Math.PI))) % 1) * 2 - 1);
      const [shut, wide] = [filter(voice, 'band', 330, 2.5), filter(voice, 'band', 640 + v * 60, 3)];
      const open = swell(seconds, 0.55);
      return shape(shut.map((x, i) => x * 0.8 + wide[i] * open(i / 44100) * 1.4), swell(seconds, 0.35));
    },
  },

  // The ways to die, named after those in src/deaths. A new one without a sound here gets `die`.
  die: { peak: 0.4, make: () => shape(glide(0.5, (t) => 420 - 560 * t, 0.3), pluck(0.01, 0.17)) },
  burst: { peak: 0.5, make: () => mix([shape(filter(noise(0.3, 100), 'band', 1500, 0.5), pluck(0.001, 0.05)), 1], [bubble(500, 130, 0.13), 0.9], [scatter(8, 101, (random) => [bubble(700 + 700 * random(), 350, 0.04), 0.4 * random() + 0.1, 0.08 + 0.3 * random()]), 0.8]) },
  squash: { peak: 0.62, make: () => mix([knock([[82, 0.09, 1], [170, 0.04, 0.5]], { click: 0.5, seconds: 0.4, hiss: 1000 })(0), 1], [shape(filter(noise(0.4, 104), 'band', 700, 1.2), pluck(0.004, 0.08)), 1.2, 0.02], [bubble(620, 170, 0.16), 0.6, 0.05]) },
  rollOver: { peak: 0.55, make: () => mix([shape(filter(noise(0.8, 106), 'low', 330), swell(0.8, 0.5)), 1.4], [scatter(9, 107, (random, i) => [bubble(560 - i * 32, 190, 0.09), 0.5 + 0.3 * random(), i * 0.07]), 0.7]) },
  bleed: { peak: 0.4, make: () => mix([shape(filter(noise(1.3, 109), 'band', 2300, 0.6), pluck(0.06, 0.4)), 0.7], [scatter(16, 110, (random, i) => [bubble(330 + 420 * random(), 640 + 640 * random(), 0.07), 0.6 * random() + 0.2, (i / 16) * 1.1]), 0.7]) },
  // They go up in a whoosh, and flakes of ash crackle down.
  burn: { peak: 0.42, make: () => mix([shape(filter(noise(1, 142), 'low', 800), swell(1, 0.3)), 1], [shape(filter(noise(1.1, 143), 'band', 2600, 0.5), (t) => swell(1.1, 0.4)(t) * 0.35), 1], [scatter(26, 144, (random) => [shape(noise(0.02, random() * 900), pluck(0.0004, 0.004)), 0.3 + 0.6 * random() ** 2, 0.15 + 1.05 * random()]), 0.7]) },
  suffocate: { peak: 0.38, make: () => mix([shape(filter(noise(0.5, 112), 'band', 1500, 1.5), swell(0.5, 0.7)), 1], [shape(glide(0.7, (t) => 760 - 640 * t + 12 * Math.sin(t * 60), 0.2), swell(0.7, 0.2)), 0.55, 0.45], [scatter(8, 113, (random, i) => [bubble(700 + 400 * random(), 1500, 0.05), 0.4, 1 + i * 0.07]), 0.5]) },

  // The instruments of the music (see music.js). `note` is the pitch they were made at, as a MIDI number.
  kalimba: { bus: 'music', peak: 0.3, note: 76, most: 8, gap: 0, make: () => mix([ring(1.6, [[659.26, 0.38, 1], [1318.5, 0.12, 0.12], [659.26 * 5.4, 0.03, 0.14]]), 1], [shape(filter(noise(0.03, 120), 'low', 1800), pluck(0.001, 0.006)), 0.3]) },
  ukulele: { bus: 'music', peak: 0.3, note: 62, most: 10, gap: 0, make: () => filter(string(1.5, 293.66, { soft: 0.75, ringing: 0.9935, seed: 5 }), 'low', 2600) },
  bass: { bus: 'music', peak: 0.26, note: 40, most: 3, gap: 0, make: () => shape(ring(1.2, [[82.41, 0.38, 1], [164.8, 0.2, 0.35], [247.2, 0.08, 0.1]]), (t) => Math.min(1, t / 0.008)) },
  // For the spooky tune: a saw that sings, and a small organ.
  theremin: { bus: 'music', peak: 0.17, note: 69, most: 4, gap: 0, make: () => shape(glide(1.5, (t) => 440 * (1 + 0.012 * Math.min(1, t * 3) * Math.sin(t * 37)) - 30 * Math.exp(-t * 22), 0.12), (t) => Math.min(1, t / 0.07) * Math.min(1, (1.5 - t) / 0.7)) },
  organ: { bus: 'music', peak: 0.13, note: 57, most: 10, gap: 0, make: () => shape(blend([ring(0.9, [[220, 3, 1], [440, 3, 0.55], [660, 3, 0.35], [880, 3, 0.2]]), 1]), (t) => Math.min(1, t / 0.012) * Math.exp(-t * 3.4)) },
  tap: { bus: 'music', peak: 0.2, versions: 3, note: 60, most: 3, gap: 0, make: knock([[930, 0.012, 1], [1480, 0.008, 0.5]], { click: 0.5, seconds: 0.07 }) },
  brush: { bus: 'music', peak: 0.14, note: 60, most: 3, gap: 0, make: () => shape(filter(noise(0.14, 125), 'band', 3300, 0.7), swell(0.14, 0.4)) },
};

/**
 * What each drawing tool sounds like: the loop to play, and whether that is `steady`, which means
 * that it goes on while the mouse rests. `rise` is how much higher it gets in a second, as when something fills up.
 */
export const TOOL_SOUNDS = {
  pen: { name: 'pen' },
  marker: { name: 'marker' },
  fineTip: { name: 'fineTip' },
  pencil: { name: 'pencil' },
  eraser: { name: 'eraser' },
  bucket: { name: 'bucket', steady: true, rise: 0.18 },
  helium: { name: 'helium', steady: true, rise: 0.25 },
  glue: { name: 'glue', steady: true },
  whiteout: { name: 'whiteout' },
  watercolor: { name: 'watercolor', steady: true },
};

export const toolSound = (id) => (Object.hasOwn(TOOL_SOUNDS, id) ? TOOL_SOUNDS[id] : TOOL_SOUNDS.pen);
