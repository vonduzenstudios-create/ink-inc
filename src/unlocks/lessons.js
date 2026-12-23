import * as fineTip from './demos/fineTip.js';
import * as fire from './demos/fire.js';
import * as glue from './demos/glue.js';
import * as helium from './demos/helium.js';
import * as magnet from './demos/magnet.js';
import * as marker from './demos/marker.js';
import * as tilt from './demos/tilt.js';
import * as watercolor from './demos/watercolor.js';
import * as whiteout from './demos/whiteout.js';

const brush = (id) => ({ brushes = [] }) => brushes.includes(id);
const ink = (id) => (level) => Boolean(level.ink[id]);

/**
 * What the game explains, each once, in the first level that has it (see firstLevels):
 *   id       the tool, or a name for something that isn't one
 *   tool     true for what is in the toolbar
 *   name     what it is called
 *   isIn     whether a level has it
 *   says     what the art teacher says when they bring it
 *   steps    what is explained while the demonstration plays, a text for each step of it
 *   demo     a run that was played in the game: its bytes as `run`, and `at` which second each step starts
 *
 * To add one, write it here, give it a prop in props.js and record a demonstration. The levels don't
 * need to know about it.
 */
export const LESSONS = [
  {
    id: 'marker', tool: true, name: 'Marker', isIn: brush('marker'), demo: marker,
    says: 'That gap needs something bolder. Try my marker!',
    steps: [
      'One pen line is too weak for a gap this wide.',
      'The marker is as strong as three pen lines, and takes less ink than two.',
      'One stroke, and you can run across.',
    ],
  },
  {
    id: 'glue', tool: true, name: 'Glue', isIn: ink('glue'), demo: glue,
    says: 'Some glue for you. It even sticks to thin air!',
    steps: [
      'Dab glue anywhere, even in the air. Hold still for a thicker dab.',
      'Draw a line across the glue, and it stays up there.',
      'A thin dab tears soon after you land on it, so keep moving.',
    ],
  },
  {
    id: 'fineTip', tool: true, name: 'Fine tip', isIn: brush('fineTip'), demo: fineTip,
    says: 'My finest pen. Its lines are as floppy as string.',
    steps: [
      'Drawn straight from edge to edge, it is a trampoline. Hold jump to go higher.',
      'Tied at one end, it hangs down as a rope.',
      'Jump at the rope to grab it. Climb with up and down, swing with left and right, and jump off.',
    ],
  },
  {
    id: 'helium', tool: true, name: 'Helium', isIn: ink('helium'), demo: helium,
    says: 'Helium! Hold on to it, or it is gone.',
    steps: [
      'Draw a closed shape, and tie a string to it with the fine tip if you have one.',
      'Hold the helium inside the shape until it floats.',
      'Climb the string, or let the balloon carry you.',
      'Too much helium turns it red, and then it bursts.',
    ],
  },
  {
    id: 'watercolor', tool: true, name: 'Watercolor', isIn: ink('watercolor'), demo: watercolor,
    says: 'Watercolors! Try not to spill.',
    steps: [
      'Painted water is real water. It falls, flows and pushes things.',
      'Pour it into a hole to fill it up. Wood floats on it.',
      'Now the crate is a stepping stone. Stay out of deep water!',
    ],
  },
  {
    id: 'whiteout', tool: true, name: 'Correction fluid', isIn: ink('whiteout'), demo: whiteout,
    says: 'Everybody makes mistakes. This covers them up.',
    steps: [
      'Brush it over a wall, and that part of the wall is gone.',
      'It erases your own ink too, and whatever that held up falls.',
    ],
  },
  {
    id: 'magnet', tool: true, name: 'Magnet pen', isIn: ink('magnet'), demo: magnet,
    says: 'Red on one end, blue on the other. Guess what it does!',
    steps: [
      'Its lines start red and end blue. Red and blue pull together, and the same colors push apart.',
      'Both colors stick to steel. A pen line drawn onto the magnet stays up with it.',
      'That makes a step on the wall.',
    ],
  },
  {
    id: 'tilt', name: 'Tipping the page', isIn: ({ tilt: tips }) => Boolean(tips), demo: tilt,
    says: 'Stuck? Try to look at it from another angle.',
    steps: [
      'Hold E to tip the page to the right. Loose things roll and slide.',
      'Hold Q to tip it to the left. Let go, and it swings back.',
    ],
  },
  {
    id: 'fire', name: 'Fire', isIn: ({ fires, paper }) => Boolean(fires || paper), demo: fire,
    says: 'Hm. Do you smell something burning?',
    steps: [
      'Fire burns ink, wood, paper and you. It creeps along a line like a fuse.',
      'Water puts it out. Without any, run!',
    ],
  },
];

/** Which level each lesson belongs to, as { lesson id: level id }: the first one that has what it explains. */
export function firstLevels(levels) {
  const found = LESSONS.map(({ id, isIn }) => [id, levels.find(isIn)?.id]);
  return Object.fromEntries(found.filter(([, level]) => level));
}

/** The bytes of a demonstration, as src/replay/format.js reads them. */
export const bytesOf = ({ demo }) => Uint8Array.from(atob(demo.run), (c) => c.charCodeAt(0));
