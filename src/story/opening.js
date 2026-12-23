import * as THREE from 'three';
import { blob, card, curve, line, stack, throwAway, writing } from './cards.js';
import { SHOTS, SPOT } from './classroom.js';
import { COVERED } from './notebook.js';
import { Doodle, doodleLines } from './doodle.js';
import { between, cameraWork, clamp } from './shots.js';

const SIZE = 2.7; // of the doodle on the page
const FIRST = -4.2; // where it is drawn
const LAST = 0.6; // and where it stands when the level begins
const GROUND = -2.3; // where the first line on the page is
const EDGE = -0.6; // where it ends
const NAPS = [[4.6, 5.25, 0.45], [5.5, 6.5, 0]]; // when the eyes fall shut: from, until, and how far they stay open
const TALKS = [[2.2, 6.4], [13.1, 13.9]]; // when the teacher does
const PULL = 15.6; // the notebook comes out from under the desk
const OPEN = 17.1;
const DRAW = 18.9; // the pen is on the page
const ALIVE = 23.1;
const GAP = 26; // the pen draws on over the gap
const DIVE = 28.1;
const END = 29.6;
const BLANK = 0.22; // seconds until a blank page covers a scene that is skipped

/** Straight above the page, so near that nothing else is in view. */
export function pageShot(aspect, { wide = 15.4, high = 10 } = {}) {
  const fov = 44;
  const slope = 2 * Math.tan((fov * Math.PI) / 360);
  const y = 0.62 + Math.min(high / slope, wide / (slope * aspect));
  return { eye: [SPOT.x, y, SPOT.z + 0.02], at: [SPOT.x, 0.62, SPOT.z], fov };
}

/** The place on a line some way along it, from 0 to 1. */
function along(points, share) {
  const lengths = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  let left = clamp(share) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 1; i < points.length; i++) {
    if (left <= lengths[i]) {
      const k = left / (lengths[i] || 1);
      return [0, 1].map((n) => points[i - 1][n] + (points[i][n] - points[i - 1][n]) * k);
    }
    left -= lengths[i];
  }
  return points.at(-1);
}

/**
 * How the game begins: a lesson that doesn't end, a look at the clock and out of the window, and
 * then the notebook. The pen draws a figure, which comes alive, and the view goes down into the page.
 * It starts from the menu's view of the desk, with the worksheet on it.
 * It ends on the figure on the page, right where the first level has its player (see landing.js).
 * @param getPicture gives a picture of that level for a place in the window
 */
export function openingScene(classroom, { calm = false, getPicture = null } = {}) {
  const { notebook, worksheet, leftHand, rightHand, teacher, board, clock, outside, camera, gray } = classroom;
  classroom.reset();
  notebook.root.visible = false;
  worksheet.visible = true;
  rightHand.root.visible = true;

  // "Blah": what is left of the lesson by the time it gets to the last row.
  const words = ['blah', 'blah blah', 'carry the 2', 'blah', 'remainder', 'blah blah blah'].map((text, i) => {
    const wide = text.length * 0.42 + 0.4;
    const mesh = stack(card(blob([1.9, [-wide / 2, 0], [wide / 2, 0]]), 0x9aa0ad, { inner: 0.04 }), writing(text, { size: 1.5 }));
    mesh.scale.setScalar(8.5);
    mesh.userData.at = 2.3 + i * 0.72;
    mesh.userData.side = i % 2 ? 1 : -0.45;
    classroom.root.add(mesh);
    return mesh;
  });

  const drawn = new THREE.Group();
  notebook.page.add(drawn);
  const first = line(curve([[-7, GROUND], [-3.8, GROUND + 0.05], [EDGE, GROUND]]), { width: 0.24 });
  const second = line(curve([[EDGE, GROUND], [2.6, GROUND + 0.03], [6.4, GROUND]]), { width: 0.24 });
  second.visible = false;
  drawn.add(first, second);
  const parts = doodleLines();
  const sketch = new THREE.Group();
  sketch.scale.setScalar(SIZE);
  sketch.position.set(FIRST, GROUND + 0.1, 0.02);
  sketch.add(...parts.map(({ mesh }) => mesh));
  drawn.add(sketch);
  const doodle = new Doodle({ scale: SIZE });
  doodle.root.visible = false;
  doodle.root.position.z = 0.05;
  drawn.add(doodle.root);
  const ground = Doodle.ledge(-6.8, EDGE - 0.4, GROUND + 0.1);
  const longer = Doodle.ledge(-6.8, 6.2, GROUND + 0.1);
  doodle.place(ground, FIRST);

  // What the pen draws, one line after another: { from, to, points in page units, draw }.
  const total = parts.reduce((sum, { mesh }) => sum + mesh.userData.length + 0.25, 0);
  const strokes = [{ from: DRAW, to: DRAW + 0.7, points: [[-7, GROUND], [EDGE, GROUND]], draw: first.userData.draw }];
  let at = DRAW + 0.95;
  for (const { mesh, points } of parts) {
    const seconds = ((ALIVE - 0.35 - DRAW - 0.95) * (mesh.userData.length + 0.25)) / total;
    const onPage = points.map(([x, y]) => [x * SIZE + sketch.position.x, y * SIZE + sketch.position.y]);
    strokes.push({ from: at, to: at + seconds * 0.8, points: onPage, draw: mesh.userData.draw });
    at += seconds;
  }
  strokes.push({ from: GAP, to: GAP + 0.55, points: [[EDGE, GROUND], [6.4, GROUND]], draw: second.userData.draw });

  /** How much of the desk is in view from top to bottom at the end, for something this high over the notebook's lowest page. */
  const highAt = (z) => {
    const { eye, fov } = pageShot(camera.aspect);
    return 2 * Math.tan((fov * Math.PI) / 360) * (eye[1] - (classroom.onDesk.getWorldPosition(new THREE.Vector3()).y + 0.3 + z));
  };
  /** The doodle's place in the last picture. It is the size of the level's player, so its metres are SIZE wide here. */
  const landing = () => ({ high: highAt(0.61) / SIZE, x: LAST / SIZE, y: (GROUND + 0.1) / SIZE });

  let time = 0;
  let skipped = null; // when it was, and whom to tell when the blank page covers everything
  let writes = false; // the pen
  let chalk = false;
  let slides = false; // the notebook, over the desk
  /** Where the pen's tip is, in page units, and how far it is off the paper. */
  const penAt = (t) => {
    const now = strokes.find(({ from, to }) => t >= from && t <= to);
    writes = Boolean(now);
    if (now) return [...along(now.points, (t - now.from) / (now.to - now.from)), 0];
    const next = strokes.find(({ from }) => from > t);
    const last = strokes.findLast(({ to }) => to < t);
    const rest = [5.4, -3.6];
    const a = last ? last.points.at(-1) : rest;
    const b = next ? next.points[0] : rest;
    const [from, to] = [last?.to ?? DRAW - 0.8, next?.from ?? (last ? last.to + 0.9 : DRAW)];
    // After a long wait it only comes back for the next line, and rests until then.
    if (to - from > 1.2) {
      const [k, back] = [between(t, from, from + 0.6), between(t, to - 0.45, to)];
      const home = back ? rest.map((v, i) => v + (b[i] - v) * back) : a.map((v, i) => v + (rest[i] - v) * k);
      return [...home, back ? 1 - back : k];
    }
    const k = between(t, from, to);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.sin(k * Math.PI) * 0.4];
  };

  const look = (shot, change) => ({ ...shot, ...change });
  const nod = look(SHOTS.board, { at: [2, 22, -230], roll: 0.05 });
  const close = look(SHOTS.notebook, { eye: [SPOT.x - 2, 14, 8], at: [SPOT.x - 2.4, 0, SPOT.z - 0.2] });
  const nearer = look(close, { eye: [SPOT.x - 0.2, 14, 8], at: [SPOT.x - 0.6, 0, SPOT.z - 0.2] });
  let work = null;
  let shape = 0;
  const aimAt = (t) => {
    if (shape !== camera.aspect) {
      shape = camera.aspect;
      work = cameraWork([
        [0, classroom.desk], [1.15, classroom.desk], [2.4, SHOTS.board], [4.4, SHOTS.board], [5.2, nod], [6.5, nod],
        [6.75, SHOTS.board], [7.1, SHOTS.board],
        [7.1, SHOTS.clock, 'cut'], [9.7, look(SHOTS.clock, { fov: 8.4 })],
        [9.7, look(SHOTS.window, { fov: 29 }), 'cut'], [12.1, look(SHOTS.window, { fov: 23 })],
        [12.7, SHOTS.board], [13, SHOTS.board],
        [13, look(SHOTS.teacher, { fov: 23 }), 'cut'], [14.4, SHOTS.teacher],
        [14.4, SHOTS.board, 'cut'], [14.8, SHOTS.board], [15.6, classroom.desk], [OPEN + 0.5, classroom.desk],
        [DRAW - 0.1, close], [ALIVE + 1.4, close], [GAP, nearer], [DIVE, nearer], [END, pageShot(shape)],
      ], { calm });
    }
    return work(t);
  };

  const taps = [0.45, 0.7, 0.95];
  const acts = [
    [ALIVE, () => {
      sketch.visible = false;
      doodle.root.visible = true;
      doodle.hop(1.5);
    }],
    [ALIVE + 0.6, () => (doodle.gesture = 'wave')],
    [ALIVE + 1.7, () => {
      doodle.gesture = null;
      doodle.goTo(ground, ground.x1);
    }],
    [ALIVE + 2, () => (doodle.gesture = 'teeter')],
    [GAP + 0.6, () => {
      doodle.gesture = 'cheer';
      doodle.ledge = longer;
      doodle.hop(1.8);
    }],
    [GAP + 1.35, () => {
      doodle.gesture = null;
      doodle.goTo(longer, LAST);
    }],
    [DIVE - 0.2, () => (doodle.gesture = 'wave')],
    [DIVE + 0.55, () => (doodle.gesture = null)],
    ...(getPicture && !calm ? [[DIVE + 0.3, () => notebook.show(getPicture(landing()), camera.aspect)]] : []),
  ];

  const ticks = [7.3, 7.95, 8.6].map((when) => ({ at: when, sound: 'tick' }));
  const mumbles = TALKS.flatMap(([from, to]) => {
    const out = [];
    for (let t = from, i = 0; t < to - 0.2; t += 0.24 + 0.09 * ((i * 7) % 4), i++) out.push({ at: t, sound: 'mumble', rate: 0.86 + 0.09 * ((i * 5) % 4), gain: from > 10 ? 1.2 : 0.75 });
    return out;
  });

  return {
    root: classroom.root,
    camera,
    get landing() {
      return landing();
    },
    /** The line that the doodle stands on, in metres from its feet. */
    line: () => line(curve([[-7, 0], [-3.8, 0.05], [EDGE, 0], [2.6, 0.03], [6.4, 0]].map(([x, y]) => [(x - LAST) / SIZE, (y - 0.1) / SIZE])), { width: 0.24 / SIZE }),
    /** Cover it with a blank page. Resolves when nothing else is in view. */
    leave: () => new Promise((done) => (skipped = { at: time, done })),
    veil: () => (skipped ? clamp((time - skipped.at) / BLANK) : 0),
    seconds: END,
    captions: [
      { at: 2.3, until: 5.4, text: '“...carry the two, and then, class, we carry it again...”' },
      { at: 7.4, until: 9.5, text: 'Tick. Tick. Tock?' },
      { at: 13.1, until: 14.3, text: '“Any questions?”' },
    ],
    cues: [
      ...taps.map((when) => ({ at: when, sound: 'down', gain: 1.4 })), ...ticks, { at: 9.15, sound: 'tock' }, ...mumbles,
      { at: 14.9, sound: 'jump', gain: 0.5 }, { at: PULL + 0.95, sound: 'book', gain: 0.5 }, { at: OPEN, sound: 'page' },
      { at: ALIVE, sound: 'pop', gain: 0.6 }, { at: DIVE + 0.2, sound: 'unfreeze', gain: 1.5 },
    ],
    hums: () => ({
      ...(writes && { pen: { gain: 0.8, rate: 1.05 } }),
      ...(chalk && { pencil: { gain: 0.35, rate: 1.2 } }),
      ...(slides && { scrape: { gain: 0.5, rate: 1.2 } }),
    }),
    // The lesson has no music. It starts with the first page.
    hush: () => 1 - between(time, OPEN, OPEN + 0.8),
    update(t, dt) {
      time = t;
      if (skipped && t - skipped.at >= BLANK) skipped.done();
      classroom.live(t);
      classroom.look(aimAt(t));

      // The desk turns gray like the rest of the room, until the notebook is open. Then all of it gets some colour.
      const color = between(t, OPEN + 0.2, OPEN + 1.3);
      gray.desk = 0.85 * between(t, 0, 1.6) * (1 - color);
      gray.room = 0.8 - 0.35 * color;

      const nap = NAPS.find(([from, to]) => t > from && t < to);
      classroom.blink = nap ? 1 - (1 - nap[2]) * between(t, nap[0], nap[0] + (nap[1] - nap[0]) * 0.7) * (1 - between(t, nap[1] - 0.12, nap[1])) : 1;

      const isTalking = TALKS.some(([from, to]) => t > from && t < to);
      const isTurned = t > 12.2 && t < 14.55;
      teacher.toClass(isTurned);
      teacher.face.talk(isTalking && isTurned ? 0.5 + 0.5 * Math.sin(t * 19) : 0);
      teacher.face.look(0.35 * between(t, 13.7, 14), 0);
      teacher.face.blink(t > 14.05 && t < 14.17);
      const chalkAt = clamp((t - 2.4) / 3.2);
      chalk = chalkAt > 0 && chalkAt < 1 && Math.sin(t * 5) > -0.4;
      board.writtenNow.userData.draw(chalkAt);
      teacher.writer.pose(2.2 - chalkAt * 0.42, 0.35 + 0.1 * Math.sin(t * 17) * Number(chalk));
      words.forEach((mesh) => {
        const age = (t - mesh.userData.at) / 2;
        mesh.visible = age > 0 && age < 1;
        const { side } = mesh.userData;
        mesh.position.set(-26 + side * 42 * age ** 0.7, 42 + 34 * age, -190 + 90 * age);
        mesh.rotation.z = side * 0.14 * Math.sin(age * 5);
        mesh.scale.setScalar(8.5 * Math.min(1, age * 7, (1 - age) * 6));
      });

      // The last second takes a step back.
      const second = 57 + Math.min(3, Math.floor(Math.max(0, t - 7.3) / 0.65) + 1) - (t > 9.15 ? 2 : 0);
      clock.set(14 - (t > 9.15 ? 1 : 0), t < 7.3 ? 57 : second);
      const flight = (t - 9.8) / 2.1;
      outside.plane.visible = flight > 0 && flight < 1;
      outside.plane.position.set(-7 + 14 * flight, -0.6 + 1.6 * Math.sin(flight * 5), 0.45);
      outside.plane.rotation.z = 0.35 * Math.cos(flight * 5);

      // The worksheet goes away, and the notebook takes its place.
      const swap = between(t, PULL, PULL + 1);
      slides = t > PULL + 0.1 && t < PULL + 0.9;
      worksheet.position.set(SPOT.x - 27 * swap, -SPOT.z + 3 * swap, 0.05);
      worksheet.rotation.z = -0.06 + 0.5 * swap;
      notebook.root.visible = t > PULL;
      const come = between(t, PULL + 0.15, PULL + 1);
      notebook.root.position.set(SPOT.x, -SPOT.z - 24 * (1 - come), 0.3);
      notebook.root.rotation.z = -0.12 * (1 - come);
      const cover = between(t, OPEN, OPEN + 0.9);
      notebook.open(cover);

      // The left hand pushes the notebook up, turns the cover and then keeps it open.
      leftHand.visible = t > PULL;
      const lift = Math.sin(cover * Math.PI);
      const rest = between(t, OPEN + 0.9, OPEN + 1.6);
      const hold = [SPOT.x + 5.6 - 15.2 * cover - 2.2 * rest, -SPOT.z - 4.8 - 24 * (1 - come) + 2 * lift - 2.4 * rest];
      leftHand.position.set(...hold, 1.5 + 5 * lift);
      leftHand.rotation.z = 0.25 * lift - 0.12 * rest;

      // The right one taps its pen on the worksheet, is gone for a while, and then draws.
      rightHand.root.visible = t < 2.4 || t > DRAW - 0.9;
      if (t < 2.4) {
        const tap = taps.reduce((near, when) => Math.min(near, Math.abs(t - when)), 0.12) / 0.12;
        const enter = 12 * (1 - between(t, 0, 0.4));
        rightHand.root.position.set(SPOT.x + 1.8 + enter * 0.6, -SPOT.z + 1.6 + 0.5 * tap - enter, 1.2 + tap);
      } else {
        const [x, y, off] = penAt(t);
        const enter = (1 - between(t, DRAW - 0.9, DRAW)) * 16 + between(t, DIVE - 0.4, DIVE + 0.3) * 18;
        rightHand.root.position.set(SPOT.x + x + enter * 0.6, -SPOT.z + y - enter, 1.1 + off);
      }
      for (const { from, to, draw } of strokes) draw(clamp((t - from) / (to - from)));

      while (acts.length && t >= acts[0][0]) acts.shift()[1]();
      if (doodle.root.visible) doodle.update(dt);
      if (t > DIVE + 0.3 && getPicture && !calm) notebook.cover(highAt(COVERED), between(t, END - 0.6, END - 0.1));
    },
    dispose() {
      for (const mesh of words) {
        mesh.removeFromParent();
        throwAway(mesh);
      }
      drawn.removeFromParent();
      doodle.dispose();
      throwAway(drawn);
    },
  };
}
