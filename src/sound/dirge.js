/** The tune of haunted pages: a slow one in A minor for an organ and a singing saw. See music.js for what a song is. */
export const DIRGE = {
  tempo: 72,
  swing: 0.05,
  chords: {
    Am: { bass: 33, notes: [57, 60, 64, 69] },
    Dm: { bass: 38, notes: [57, 62, 65, 69] },
    E: { bass: 40, notes: [56, 59, 64, 68] },
    F: { bass: 41, notes: [57, 60, 65, 69] },
    Bb: { bass: 34, notes: [58, 62, 65, 70] },
  },
  parts: {
    tune: [
      ['Am', 69, 0, 0, 0, 72, 0, 71, 0],
      ['Am', 69, 0, 0, 68, 69, 0, 0, 0],
      ['Dm', 74, 0, 0, 0, 77, 0, 76, 0],
      ['E', 71, 0, 0, 0, 68, 0, 0, 0],
      ['Am', 69, 0, 72, 0, 76, 0, 0, 0],
      ['F', 77, 0, 0, 0, 76, 0, 72, 0],
      ['Bb', 74, 0, 0, 0, 70, 0, 0, 0],
      ['E', 68, 0, 0, 0, 0, 0, 0, 0],
    ],
    creep: [
      ['Am', 81, 0, 80, 0, 79, 0, 78, 0],
      ['Am', 77, 0, 76, 0, 0, 0, 0, 0],
      ['Dm', 74, 0, 73, 0, 74, 0, 0, 0],
      ['E', 80, 0, 0, 0, 76, 0, 0, 0],
    ],
    wait: [['Am'], ['Bb'], ['Am'], ['E']],
    rest: [[], [], []],
  },
  round: [['wait', 0, 0.2], ['tune', 1, 0.35], ['creep', 0.9, 0.7], ['tune', 0.85, 0.65], ['wait', 0, 0.8], ['creep', 1, 0.5], ['tune', 1, 0.3], ['wait', 0, 0.2], ['rest', 0, 0]],
  keys: [0, -2, 3],
  instruments: { melody: 'theremin', chords: 'organ', bass: 'bass', tap: 'tap', brush: 'brush' },
};
