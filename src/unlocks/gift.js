import { buildClassroom, SHOTS, SPOT } from '../story/classroom.js';
import { line, vivid, writing } from '../story/cards.js';
import { between, cameraWork } from '../story/shots.js';
import { hasProp, makeProp } from './props.js';

const SAID = [1.3, 4.3]; // when the teacher talks
const GIVEN = 6.1; // when the gift lies on the page
const RED = 0xd23b2e;
const HELD = 0.27; // how large the gift is in the teacher's hand
const RAISED = { turn: 0.85, bend: 1.6 }; // the arm that holds it up
/** How far a gift is held up over the hand, and how large it is on the page, where that isn't as usual. */
const FIT = { helium: { up: 1.1 }, watercolor: { size: 0.78 } };
const REST = { x: -3.1, y: -0.2, turn: -0.5 }; // where it comes to lie on the page

/**
 * The scene before a demonstration: the kid looks up from the notebook, the art teacher stands there,
 * says something and puts a new tool on the page. For what isn't a tool they only say something.
 * It ends right above the page, so that the page can turn from there.
 * @param isCalm true for no camera moves
 */
export function giftScene({ id, name, says }, { isCalm = false } = {}) {
  const room = buildClassroom();
  const { artTeacher, giver, notebook, leftHand } = room;
  const isGift = hasProp(id);
  const down = isGift ? 4.5 : 4.4;
  const seconds = isGift ? 8.6 : 5.8;
  const camera = cameraWork([
    [0, SHOTS.notebook], [0.35, SHOTS.notebook], [1.15, SHOTS.visitor], [down, SHOTS.visitor], [down + 0.7, SHOTS.notebook],
    ...(isGift ? [[7.7, SHOTS.notebook]] : []), [seconds - 0.05, SHOTS.page],
  ], { calm: isCalm });

  room.gray.room = 0.8;
  notebook.open(1);
  leftHand.visible = true;
  leftHand.position.set(SPOT.x - 11.2, -8.2, 1.2);
  artTeacher.root.visible = true;

  let title = null;
  let underline = null;
  if (isGift) {
    const small = vivid(makeProp(id));
    const { up = 0.45, size = 0.95 } = FIT[id] ?? {};
    // Upright, although the hand isn't.
    const angle = RAISED.turn + RAISED.bend;
    small.scale.setScalar(HELD);
    small.position.set(up * Math.sin(angle), up * Math.cos(angle), 0.3);
    small.rotation.z = 0.12 - angle;
    artTeacher.right.hand.add(small);

    const gift = vivid(makeProp(id));
    gift.scale.setScalar(size);
    gift.rotation.z = REST.turn;
    gift.position.set(0.4, -1.6, 0);
    giver.carry.add(gift);
    // Its name is written beside it once it is there.
    title = writing(name, { size: Math.min(2.6, 21 / name.length), color: RED });
    title.position.set(3.1, 1, 0.1);
    underline = line([[0.2, -0.45], [3.2, -0.62], [6, -0.4]], { width: 0.2, color: RED });
    underline.position.z = 0.1;
    vivid(title);
    notebook.page.add(title, underline);
    underline.userData.draw(0);
    title.material.uniforms.alpha.value = 0;
  }
  const carried = giver.carry.children[0] ?? null;

  return {
    root: room.root,
    camera: room.camera,
    seconds,
    captions: [{ at: SAID[0], until: SAID[1], text: says }],
    cues: isGift ? [{ at: GIVEN, sound: 'down', gain: 1.6 }, { at: GIVEN + 0.35, sound: 'pick' }] : [],
    update(t) {
      room.live(t);
      room.look(camera(t));

      const { face, left, right } = artTeacher;
      const isTalking = t > SAID[0] && t < SAID[1] - 0.7;
      face.talk(isTalking ? Math.abs(Math.sin(t * 11)) * (0.55 + 0.45 * Math.sin(t * 3.7)) : 0);
      face.look(isGift && t > 2.6 && t < 3.2 ? 0.5 : 0, -0.5);
      face.blink(t % 2.3 > 2.18);
      const wave = Math.sin(t * 2.4);
      const lift = between(t, 0.9, 1.6);
      artTeacher.root.rotation.z = 0.012 * wave;
      left.pose(-0.3 - 0.05 * wave, isGift ? 0.5 : 2.2); // on the hip, or at the chin
      right.pose(0.3 + (RAISED.turn - 0.3) * lift + 0.04 * wave, 0.5 + (RAISED.bend - 0.5) * lift);

      if (!isGift) return;
      // The arm comes over the top of the notebook and goes back without the gift.
      const come = between(t, down + 0.6, GIVEN);
      const leave = between(t, GIVEN + 0.25, GIVEN + 0.95);
      giver.root.visible = t > down + 0.6;
      const away = 1 - come + leave;
      const [x, y] = [SPOT.x + REST.x - 0.4, -SPOT.z + REST.y + 1.6];
      giver.root.position.set(x + away * 1.6, y + away * 15, 1.6);
      if (t >= GIVEN && carried.parent === giver.carry) {
        notebook.page.add(carried);
        carried.position.set(REST.x, REST.y, 0.3);
      }
      title.material.uniforms.alpha.value = between(t, GIVEN + 0.35, GIVEN + 0.6);
      underline.userData.draw(between(t, GIVEN + 0.55, GIVEN + 1));
    },
    dispose: () => room.dispose(),
  };
}
