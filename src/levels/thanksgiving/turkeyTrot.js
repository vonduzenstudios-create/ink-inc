import { thornsOn } from '../shapes.js';
import { field, outside, turkey } from './look.js';

const DITCH = { left: 17, right: 23, floor: -4 };
const PEN = { x: 40, half: 3.1, floor: -1 };

/** A turkey runs away from whoever comes near. It has to go into the pen, and a ditch is in the way. */
export const turkeyTrot = {
  id: 'turkey-trot',
  name: 'Turkey Trot',
  hint: ['The turkey belongs in the pen on the right. It runs away from you, so walk behind it to shoo it along.', 'It never jumps down anything deep: draw a bridge over the ditch first. If it is on your wrong side, jump over it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 49, y: 0 },
  ink: { black: 60 },
  par: 20,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: 54, bottom: DITCH.floor - 1, top: 12 },
  solids: [field([
    [-1, 0], [DITCH.left, 0], [DITCH.left, DITCH.floor], [DITCH.right, DITCH.floor], [DITCH.right, 0], [29, 0], [32, 0.7], [35, 0],
    [PEN.x - PEN.half, 0], [PEN.x - PEN.half, PEN.floor], [PEN.x + PEN.half, PEN.floor], [PEN.x + PEN.half, 0], [53, 0],
  ], 22)],
  apples: [turkey(9)],
  basket: { x: PEN.x, y: PEN.floor, w: 5.4, h: 0.98 },
  thorns: [thornsOn(DITCH.left, DITCH.right, DITCH.floor)],
  ...outside([5, 8, 1.2], [20, 9.4, 1.4], [36, 8.4, 1.1], [48, 9.6, 1.3]),
};
