import { CLOUD, GRASS, STONE, THORN } from '../art/palette.js';

const HILL = { left: 11, right: 24, top: 7.8 };
const ARM = { left: 7.6, bottom: 6.4 }; // the top sticks out, so that a weight comes down over the pit
const PIT = { left: 5.2, right: 9, bottom: -2 };
const TUNNEL = 2.1; // its ceiling
const SHAFT = { left: 14.5, right: 15.7 };
const FUNNEL = { w: 0.4, h: 0.5 }; // wider at the bottom, so that the door doesn't catch on it
const DOOR = { w: 1, h: 2.7 };
const SKY = 21;

/**
 * A heavy door stands in a tunnel, under a shaft that it fits into. A rope from the door up the shaft, over the
 * top and down over the pit, with a weight on it, pulls it open. Behind it there is a fire.
 */
export const fireDoor = {
  id: 'fire-door',
  name: 'Fire Door',
  hint: ['That red door is too heavy to push. It could go up, though. And why is it so warm?', 'Draw a rope from the top of the door up the shaft, over the top and down above the pit. Draw a big circle on its end and fill it. Then pour water on the fires.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: HILL.right + 7, y: 0 },
  ink: { black: 150, watercolor: 18 },
  par: 62,
  brushes: ['fineTip', 'pen'],
  time: 150,
  bounds: { left: -2, right: HILL.right + 12, bottom: -3, top: 13 },
  fires: [18, 20, 22].map((x) => ({ x, y: 0, w: 2 })),
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: HILL.right + 19, y: -9 },
        { x: HILL.right + 19, y: SKY },
        { x: HILL.right + 11, y: SKY },
        { x: HILL.right + 11, y: 0 },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.bottom },
        { x: PIT.left, y: PIT.bottom },
        { x: PIT.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: HILL.left, y: TUNNEL },
        { x: SHAFT.left - FUNNEL.w, y: TUNNEL },
        { x: SHAFT.left, y: TUNNEL + FUNNEL.h },
        { x: SHAFT.left, y: HILL.top },
        { x: ARM.left, y: HILL.top },
        { x: ARM.left, y: ARM.bottom },
        { x: HILL.left, y: ARM.bottom },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: SHAFT.right + FUNNEL.w, y: TUNNEL },
        { x: HILL.right, y: TUNNEL },
        { x: HILL.right, y: SKY },
        { x: SHAFT.right, y: SKY },
        { x: SHAFT.right, y: TUNNEL + FUNNEL.h },
      ],
    },
  ],
  blocks: [{ x: (SHAFT.left + SHAFT.right) / 2, y: DOOR.h / 2 + 0.01, w: DOOR.w, h: DOOR.h, density: 50, color: THORN }],
  clouds: [
    { x: 3, y: 8, scale: 1.2 },
    { x: 11.5, y: 10.6, scale: 1.1 },
    { x: 30, y: 8, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
