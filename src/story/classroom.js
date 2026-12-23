import * as THREE from 'three';
import { APPLE, CLOUD, DOOR, GRASS, INK, PAPER, STONE, THORN, WOOD } from '../art/palette.js';
import { blob, box, card, curve, drainWith, ellipse, line, lines, patch, stack, throwAway, vivid, writing } from './cards.js';
import { givingHand, holdingHand, openHand } from './hands.js';
import { buildNotebook, buildWorksheet } from './notebook.js';
import { artTeacher, boardTeacher, chairBack, classmate } from './people.js';
import { aim } from './shots.js';

/*
 * The room that every scene is set in, as the kid sees it from their desk. The top of the desk is
 * at y = 0, with x to the right and z toward the kid. The notebook on it is 16 wide.
 */
const FLOOR = -40;
const CEILING = 105;
const BACK = -230; // the wall with the board
const SIDE = 150; // the walls beside it
const BEHIND = 60;
const TALL = 8.6; // scale of the people
const OUTSIDE = 7.6; // scale of the window

export const DESK = 0xf0cf9d; // the colour of its top

/** Where the notebook lies, and the worksheet before it. */
export const SPOT = { x: 11, z: 0.5 };

/** Places to look from. */
export const SHOTS = {
  desk: { eye: [0, 22.5, 16], at: [0, 0, -1.4], fov: 50 },
  notebook: { eye: [SPOT.x, 19, 9.5], at: [SPOT.x, 0, SPOT.z - 0.6], fov: 44 },
  /** Right above the page, which fills the view. */
  page: { eye: [SPOT.x, 9.5, SPOT.z + 0.03], at: [SPOT.x, 0.5, SPOT.z], fov: 44 },
  board: { eye: [3, 27, 20], at: [2, 33, BACK], fov: 46 },
  teacher: { eye: [3, 27, 20], at: [-28, 27, -200], fov: 19 },
  clock: { eye: [3, 27, 20], at: [114, 77, BACK], fov: 11 },
  window: { eye: [3, 27, 20], at: [-SIDE, 44, -118], fov: 25 },
  /** Someone who stands in front of the desk. */
  visitor: { eye: [4, 23, 20], at: [2, 24, -74], fov: 44 },
};

function room() {
  const root = new THREE.Group();
  const wall = (w, h, color, x, y, z, turn) => {
    const g = new THREE.Group();
    g.add(patch(box(-w / 2, -h / 2, w, h), color));
    g.position.set(x, y, z);
    g.rotation.copy(turn);
    root.add(g);
    return g;
  };
  const middle = (FLOOR + CEILING) / 2;
  const high = CEILING - FLOOR;
  const deep = BEHIND - BACK;
  const back = wall(SIDE * 2, high, 0xf7f1e2, 0, middle, BACK, new THREE.Euler());
  const left = wall(deep, high, 0xf1ead9, -SIDE, middle, (BACK + BEHIND) / 2, new THREE.Euler(0, Math.PI / 2, 0));
  const right = wall(deep, high, 0xf1ead9, SIDE, middle, (BACK + BEHIND) / 2, new THREE.Euler(0, -Math.PI / 2, 0));
  const floor = wall(SIDE * 2, deep, 0xe9dcc3, 0, FLOOR, (BACK + BEHIND) / 2, new THREE.Euler(-Math.PI / 2, 0, 0));
  wall(SIDE * 2, deep, 0xfdfbf5, 0, CEILING, (BACK + BEHIND) / 2, new THREE.Euler(Math.PI / 2, 0, 0));

  // Edges, and a line of paint along the walls.
  const frame = (g, w) => g.add(
    line(box(-w / 2, -high / 2, w, high), { width: 1.5, closed: true, z: 0.3 }),
    line([[-w / 2, -high / 2 + 7], [w / 2, -high / 2 + 7]], { width: 0.7, z: 0.3 }),
    line([[-w / 2, -high / 2 + 9.5], [w / 2, -high / 2 + 9.5]], { width: 0.6, color: CLOUD, z: 0.3 }),
  );
  frame(back, SIDE * 2);
  frame(left, deep);
  frame(right, deep);
  const boards = [];
  for (let x = -SIDE + 25; x < SIDE; x += 25) boards.push([[x, -deep / 2], [x, deep / 2]]);
  floor.add(lines(boards, { width: 0.5, color: 0xc4a77d, z: 0.2 }));
  return { root, back, left, right };
}

function blackboard() {
  const root = new THREE.Group();
  const chalk = (words, x, y, size, color = 0xf4f7f2) => {
    const mesh = writing(words, { size, color, align: 'left' });
    mesh.position.set(x, y, 0.3);
    return mesh;
  };
  root.add(
    card(box(-11, -3.9, 22, 8.4), WOOD, { fill: 0x3f6b57, inner: 0.07, gap: 0.24, line: 0.3 }),
    chalk('Long division', -9.9, 3.2, 1.7),
    chalk('348 ÷ 12 = 29', -9.9, 1.5, 1.35),
    chalk('29 ÷ 12 = 2 r 5', -9.9, 0.2, 1.35),
    chalk('... ÷ ... = ...', -9.9, -1.1, 1.35),
    chalk('Homework:\np. 12 to 97', 4.4, 2.6, 1.35, 0xf7e08a),
    card(box(-7, -4.5, 14, 0.5), WOOD),
  );
  const writtenNow = line(curve([[-1.4, 1.4], [-0.7, 2], [0, 1.3], [0.8, 2], [1.5, 1.4], [2.4, 1.9], [3.2, 1.4]]), { width: 0.14, color: 0xf4f7f2, z: 0.3 });
  root.add(writtenNow);
  return { root, writtenNow };
}

function wallClock() {
  const root = new THREE.Group();
  const hand = (length, width, color = INK) => {
    const mesh = line([[0, -0.25], [0, length]], { width, color });
    mesh.position.z = 0.3;
    root.add(mesh);
    return mesh;
  };
  root.add(card(ellipse(0, 0, 2.2, 2.2, 44), DOOR));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    root.add(line([[Math.sin(a) * 1.65, Math.cos(a) * 1.65], [Math.sin(a) * 1.85, Math.cos(a) * 1.85]], { width: i % 3 ? 0.07 : 0.14, z: 0.1 }));
  }
  const hours = hand(0.85, 0.17);
  const minutes = hand(1.35, 0.13);
  const seconds = hand(1.5, 0.06, THORN);
  return {
    root,
    /** @param minute after two o'clock, and the second */
    set(minute, second) {
      hours.rotation.z = (-(2 + minute / 60) / 12) * Math.PI * 2;
      minutes.rotation.z = (-minute / 60) * Math.PI * 2;
      seconds.rotation.z = (-second / 60) * Math.PI * 2;
    },
  };
}

/** What there is outside. It keeps its colour, and the room doesn't. */
function windowArt() {
  const root = new THREE.Group();
  const outside = vivid(stack(
    patch(box(-6.2, -4, 12.4, 8), 0xbfe3fa),
    patch(ellipse(3.1, 2.2, 0.95, 0.95), 0xffd95e),
    patch([[-6.2, -4], [6.2, -4], ...curve([[6.2, -2.9], [2.2, -2.2], [-1, -2.5], [-6.2, -3.1]])], 0x9bd989),
    card(blob([0.6, [-3, -3.4], [-3, -1.6]]), WOOD, { inner: 0.04, gap: 0.13 }),
    card(blob([2.1, [-3.4, -0.6], [-2.6, -0.6]], [1.8, [-3, 0.3], [-3, 0.2]]), GRASS),
  ));
  const cloud = vivid(card(blob([1.1, [-1.1, 0], [1.1, 0]], [1.3, [-0.3, 0.35], [-0.3, 0.4]], [1, [0.55, 0.3], [0.55, 0.35]]), CLOUD, { inner: 0.05 }));
  cloud.scale.setScalar(0.9);
  const plane = vivid(stack(
    card([[-1.1, 0.1], [1.2, 0.55], [-0.5, -0.75], [-0.35, -0.12]], DOOR, { inner: 0.04, gap: 0.12, line: 0.12 }),
    line([[-0.35, -0.12], [1.2, 0.55]], { width: 0.08 }),
  ));
  plane.position.z = cloud.position.z = 0.45;
  // The wall around the opening hides what flies past its sides.
  const cover = (x, w) => {
    const mesh = patch(box(x * OUTSIDE, -4.4 * OUTSIDE, w * OUTSIDE, 8.8 * OUTSIDE), 0xf1ead9, { z: 0.6 });
    mesh.scale.setScalar(1 / OUTSIDE); // the same size again, but with the grain of the wall
    return mesh;
  };
  root.add(outside, cloud, plane, cover(-9, 4), cover(5, 4),
    line(box(-5, -4, 10, 8), { width: 0.34, closed: true, z: 0.75 }),
    lines([[[0, -4], [0, 4]], [[-5, 0.6], [5, 0.6]]], { width: 0.24, z: 0.7 }),
    card(box(-5.6, -4.9, 11.2, 0.9), WOOD, { z: 0.8 }));
  return { root, cloud, plane };
}

function posters() {
  const root = new THREE.Group();
  const put = (thing, x, y, z = 0) => {
    thing.position.set(x, y, z);
    root.add(thing);
  };
  const math = stack(card(box(-2.2, -2.8, 4.4, 5.6), THORN), writing('MATH\nIS\nFUN', { size: 1.35 }));
  math.rotation.z = 0.06;
  put(math, 0, 0);
  return root;
}

function deskTop() {
  const root = new THREE.Group();
  const top = card(box(-24, -13, 48, 26), 0xb87333, { fill: DESK, line: 0.26, inner: 0.07, gap: 0.4 });
  const grain = [];
  for (let i = 0; i < 9; i++) {
    const y = -11.4 + i * 2.85;
    const from = -23 + ((i * 7.3) % 9);
    grain.push(curve([[from, y], [from + 9, y + 0.35 * Math.sin(i * 2.1)], [from + 18, y - 0.25], [Math.min(23, from + 27 + ((i * 5) % 8)), y + 0.2]]));
  }
  root.add(top, lines(grain, { width: 0.06, color: 0xdcae72, z: 0.05 }));
  // A knot in the wood, and what somebody before the kid left here.
  root.add(line(curve([[-1.2, 0], [0, 0.55], [1.4, 0.1], [0.2, -0.5]], true), { width: 0.07, color: 0xd29f60, closed: true }));
  root.children.at(-1).position.set(-19.5, -10.3, 0.05);
  return root;
}

/** Eyelids over the whole view, for a child of the camera. Uniform `open` goes from 0 to 1. */
function eyelids() {
  const open = { value: 1 };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { open },
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform float open;
      void main() {
        float gap = open * 1.75 * (1.0 - 0.3 * at.x * at.x) - (1.0 - open) * 0.1;
        float shut = smoothstep(gap - 0.03, gap + 0.03, abs(at.y + 0.12 * (1.0 - open)));
        gl_FragColor = vec4(0.012, 0.011, 0.014, shut);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  return { mesh, open };
}

/**
 * Build the classroom. Everything in the room and on the desk can be moved by a scene, and reset()
 * puts it all back. Hand `root` and `camera` to the theater.
 *
 *   look(shot)      point the camera, see SHOTS and cameraWork in shots.js. `desk` is the shot of the whole desk
 *   gray            { room, desk } how gray these are, from 0 to 1. What is vivid() keeps its colour
 *   blink           set to 1 for open eyes and 0 for shut ones
 *   onDesk          a group that lies flat on the desk: x to the right, y away from the kid, z up
 *   notebook        see notebook.js. Its `page` is a group for what is drawn on it
 *   worksheet, leftHand, rightHand   lie in onDesk. The right hand holds a pen by its tip
 *   giver           an arm from the other side of the desk, with a group `carry` for what it brings
 *   teacher         the one at the board: toClass(), face.look(), face.talk(), writer.pose()
 *   artTeacher      stands in front of the desk once `root.visible` is true: face, left and right arm,
 *                   each with pose(shoulder, elbow) and a group `hand`
 */
export function buildClassroom() {
  const root = new THREE.Scene();
  root.background = new THREE.Color(PAPER);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 700);
  root.add(camera);
  const lids = eyelids();
  camera.add(lids.mesh);

  const far = new THREE.Group();
  const { root: walls, back, left } = room();
  const board = blackboard();
  board.root.scale.setScalar(8.6);
  board.root.position.set(4, 12, 1);
  const clock = wallClock();
  clock.root.scale.setScalar(5.6);
  clock.root.position.set(116, 45, 1);
  const outside = windowArt();
  outside.root.scale.setScalar(OUTSIDE);
  outside.root.position.set(33, 12, 1);
  const poster = posters();
  poster.scale.setScalar(6.4);
  poster.position.set(-120, 14, 1);
  back.add(board.root, clock.root, poster);
  left.add(outside.root);

  const teacher = boardTeacher();
  teacher.root.scale.setScalar(TALL);
  const visitor = artTeacher();
  visitor.root.scale.setScalar(TALL * 0.92);

  // The teacher's desk, with an apple on it.
  const table = stack(card(box(-5.5, -5, 11, 4.4), WOOD), card(box(-6, -0.7, 12, 0.8), WOOD), vivid(card(ellipse(3.6, 0.72, 0.68, 0.62, 24), APPLE)), lines([curve([[3.6, 1.3], [3.7, 1.7], [4, 1.9]])], { width: 0.14 }));
  table.scale.setScalar(7);
  table.position.set(82, -5, -178);

  const kids = [
    { x: -50, z: -62, y: 17, hair: 'buns', hairColor: 0x7a3b1d, hairFill: 0xb5683a, shirt: THORN },
    { x: 55, z: -66, y: 20, hair: 'short', hairColor: INK, hairFill: 0x5b5e6b, shirt: CLOUD },
    { x: -98, z: -125, y: 17, hair: 'curly', hairColor: INK, hairFill: 0x55504e, shirt: DOOR },
    { x: 96, z: -122, y: 15, hair: 'long', hairColor: 0xb98a2f, hairFill: 0xf0cf72, shirt: STONE },
  ].map(({ x, y, z, ...looks }) => {
    const kid = classmate(looks);
    const chair = chairBack();
    chair.position.z = 0.4;
    kid.root.add(chair);
    kid.root.scale.setScalar(5.6);
    kid.root.position.set(x, y, z);
    far.add(kid.root);
    return kid;
  });
  far.add(walls, teacher.root, table, visitor.root);
  // Everything in the room is between the board and the desk, and paler with distance.
  root.add(far);

  const near = new THREE.Group();
  const onDesk = new THREE.Group();
  onDesk.rotation.x = -Math.PI / 2;
  const top = deskTop();
  const notebook = buildNotebook();
  const worksheet = buildWorksheet();
  const leftHand = openHand({ sleeve: GRASS });
  const rightHand = holdingHand({ sleeve: GRASS });
  const giver = givingHand({ sleeve: GRASS });
  for (const thing of [notebook.root, leftHand, rightHand.root, giver.root]) vivid(thing);
  onDesk.add(top, worksheet, notebook.root, leftHand, rightHand.root, giver.root);
  near.add(onDesk);
  root.add(near);

  const gray = { room: { value: 0 }, desk: { value: 0 } };
  vivid(visitor.root); // who brings some colour into the room
  drainWith(far, gray.room);
  drainWith(near, gray.desk);

  const classroom = {
    root, camera, onDesk, notebook, worksheet, leftHand, rightHand, giver, teacher, artTeacher: visitor, kids, board, clock, outside,
    gray: {
      set room(k) { gray.room.value = k; },
      set desk(k) { gray.desk.value = k; },
    },
    set blink(k) {
      lids.open.value = k;
      lids.mesh.visible = k < 1;
    },
    look: (shot) => aim(camera, shot),
    /** The whole desk, from further away in a narrow window. */
    get desk() {
      const far = Math.max(1, 1.72 / camera.aspect);
      const { eye, at, fov } = SHOTS.desk;
      return { eye: eye.map((v) => v * far), at, fov };
    },
    /** Small movements that never stop. Call it in every frame before the scene moves anything. */
    live(t) {
      kids.forEach(({ head }, i) => (head.rotation.z = 0.06 * Math.sin(t * (0.5 + i * 0.13) + i * 2)));
      outside.cloud.position.x = ((t * 0.22 + 6.5) % 13) - 6.5;
      outside.cloud.position.y = 2.3;
      clock.set(14, Math.floor(t % 60));
    },
    reset() {
      classroom.gray.room = 0.8;
      classroom.gray.desk = 0;
      classroom.blink = 1;
      onDesk.position.set(0, 0, 0);
      notebook.root.position.set(SPOT.x, -SPOT.z, 0.1);
      notebook.root.rotation.set(0, 0, 0);
      notebook.root.visible = true;
      notebook.open(0);
      notebook.show(null);
      worksheet.visible = false;
      worksheet.position.set(SPOT.x, -SPOT.z, 0.05);
      worksheet.rotation.z = -0.06;
      leftHand.visible = rightHand.root.visible = giver.root.visible = false;
      leftHand.position.set(-6, -9, 1.2);
      rightHand.root.position.set(SPOT.x, -SPOT.z, 1.2);
      giver.root.position.set(SPOT.x, 2, 1.6);
      teacher.root.position.set(-30, FLOOR, -206);
      teacher.toClass(false);
      teacher.writer.pose(2.35, 0.3);
      teacher.left.pose(-0.35, 0.9);
      teacher.right.pose(0.35, -0.9);
      visitor.root.position.set(2, FLOOR, -74);
      visitor.root.visible = false;
      outside.plane.position.set(-9, 0, 0.45);
    },
    dispose() {
      notebook.show(null);
      throwAway(root);
    },
  };
  classroom.reset();
  return classroom;
}
