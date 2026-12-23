import { CLOUD, GRASS, STONE } from '../art/palette.js';

const NEAR = 8;
const FAR = 36;
const ROAD = -1.8;
const WALL = { left: 19, right: 19.8 };
const FIRES = [27, 29];
const SKY = 16;

/** A drive like Road Trip, with two things in the way of the car: a wall, and a fire that would burn it. */
export const roadWorks = {
  id: 'road-works',
  name: 'Road Works',
  hint: ['The road is closed. Clear it first, then draw something to drive.', 'Erase the bottom of the purple wall and pour water on the fires. Then draw a car, get on, and hold E.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 60, watercolor: 18, whiteout: 18 },
  par: 40,
  brushes: ['pen', 'marker'],
  time: 140,
  tilt: true,
  bounds: { left: -2, right: FAR + 11, bottom: ROAD - 2, top: 10 },
  fires: FIRES.map((x) => ({ x, y: ROAD, w: 2 })),
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -10 },
        { x: FAR + 18, y: -10 },
        { x: FAR + 18, y: SKY },
        { x: FAR + 10, y: SKY },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: ROAD },
        { x: NEAR, y: ROAD },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: WALL.left, y: ROAD },
        { x: WALL.right, y: ROAD },
        { x: WALL.right, y: SKY },
        { x: WALL.left, y: SKY },
      ],
    },
  ],
  thorns: [
    { points: [{ x: NEAR + 0.1, y: ROAD }, { x: WALL.left - 0.3, y: ROAD }], height: 0.6 },
    { points: [{ x: WALL.right + 0.3, y: ROAD }, { x: FIRES[0] - 1.2, y: ROAD }], height: 0.6 },
    { points: [{ x: FIRES[1] + 1.2, y: ROAD }, { x: FAR - 0.1, y: ROAD }], height: 0.6 },
  ],
  clouds: [
    { x: 4, y: 7, scale: 1.2 },
    { x: 14, y: 7.8, scale: 1.3 },
    { x: 26, y: 6.8, scale: 1.1 },
    { x: 38, y: 7.6, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
