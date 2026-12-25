/*
 * The replay format. A run is saved as what could be seen, not as what was pressed, so it plays
 * back the same after the physics or a level is changed.
 *
 * This module imports nothing but plain rules and only uses what browsers, Node and Workers all have, so a
 * server can read replays too. Replays may come from strangers: decode() checks everything.
 *
 * A run is:
 * {
 *   v          format version
 *   level      the level's description at the time, without name and hint; level.id says which it is
 *   share      share of ink left at the exit, from 0 to 1, as the game counted it
 *   frames     how many physics steps are kept, 60 for each second. Long waits are cut short
 *   ticks      how many steps the run really took, with the waits
 *   clock      the time from the first move, ink or plan to the exit, in steps of 1/60 of a real second,
 *              with the waits. At first it was game time, which nearly stood still while the
 *              player drew. Runs from before time counted have none
 *   pace       [frame, clock, frame, clock, ...]  when frames were on the clock above, in its steps. From each of
 *              these frames on there is one step for each frame, up to the last one before the next of them, and
 *              whatever time is left goes by there. So it says where the player drew, planned or waited. Runs
 *              from before players could race them have none: see pace.js for how that is made up for
 *   exit       the frame on which the player reached the exit
 *   player     a value for each frame of each of these:
 *                x, y            middle of the body, 80 above the feet
 *                pose            see packPose
 *                speed           along the ground, in tenths of a metre per second
 *                ledgeX, ledgeY  the ledge they hang on, or where their hands push something loose,
 *                                from the middle of the body
 *                climb           how far up a ledge, in percent. On a rope, how far along it they hold
 *                                on, in centimetres. There, the ledge is the place they hold, and the
 *                                speed is how far they lean, in hundredths of a radian. Crouched on
 *                                the ground or in the air, how high the space is there, in centimetres
 *                left, right     height of the ground FOOT_REACH to each side, from the feet
 *                breath          how much they have left, in percent. Left out if they never ran short
 *   movers     [{ x, y, angle }]  the level's crates, boulders and seesaws, a value for each frame, and
 *              r, how large it is, for snowballs, popcorn and chocolate. Then the
 *              pieces that were cut out of the ground, in the order in which they came loose
 *   bodies     [{ from, to, parts, hubs, x, y, angle, bends }]  drawings, seen on frames from <= f < to.
 *              A drawing that is added to, that snaps or that is cut ends, and new bodies start in its place
 *                parts  [{ ink, brush, width, closed, points, blots, full, fill, rims, scribble }]  relative to the body.
 *                       fill is the ink inside. Runs from before there were several have none.
 *                       full is how full it is, in thousandths, and over 1000 for an overfilled balloon. In runs from before ink spread
 *                       evenly it is left out, and blots are the round patches that were inked
 *                       rims is only there for pieces that were cut out of a filled shape: a list of
 *                       lines, like points, where the shape's outline is still there. scribble then says
 *                       where the strokes of its ink go: the middle of the shape it came from, that
 *                       one's first point, and how far it reached, as [x, y, x, y, reach]
 *                hubs   [x, y, ...]  axles
 *                bends  { part: tracks }  how a part is bent. Open: how far each of BEND_POINTS
 *                       places along it moved, as x, y, x, y, ... Closed: x, y, angle
 *   lines      [{ at, until, ink, brush, width, points, spent }]  each line of the pen. It shows from
 *              frame `at` until it becomes part of a body
 *   pours      [{ at, body, part, blots, full, ink, brush, spent }]  each time a shape was filled. body is -1
 *              if the shape was gone by then. full is as for parts, once the pour was done. With
 *              it, blots only holds the place where the pen was, as [x, y, 0]
 *   cords      [{ from, to, ink, brush, width, tight, x, y }]  ropes, and trampolines (tight), seen on frames from <= f < to.
 *              x and y have CORD_POINTS tracks each, for places spread along the line, with a
 *              value for every CORD_STEP frames. Can be left out
 *   paints     [{ at, until, ink, width, points, spent, over }]  each stroke that was brushed onto the page with
 *              an ink that has a tool, seen until frame `until`. `over` is true if it
 *              only made glue thicker that was there. Can be left out
 *   water      [{ at, all, points, pools }]  drops of water. Either those that a watercolor stroke
 *              added, one entry for each such stroke in `paints`, or `all` there were at that
 *              moment, about once a second while water flows. Playback works out how it moves in
 *              between, and these keep it true. `pools` is how much water the level's
 *              pools held, in square centimetres. Can be left out
 *   tilt       how far the page is tipped, right side down, in TILT steps, a value for each frame. Left out
 *              if the player never tipped it
 *   turn       which way up the player is, in ANGLE steps against the clock, a value for each frame. The player's places are where
 *              the middle of the body is, however they are turned, and all else about them is as they see it, with
 *              up being up. Left out if they were always upright
 *   events     [[frame, type, a, b]]  see EVENTS
 *   fire       what burned. Only there in levels with fire:
 *                page     [{ at, lit, out, fresh, hurry }]  the squares of burning paper that caught fire and that were put
 *                         out on frame `at`, counted from the lower left in rows (see fire/paperFire.js).
 *                         fresh is true if the page was whole again first. From then
 *                         on it burned hurry percent as fast as the level says, at first 100
 *                marks    [{ on, i, spots }]  what burned on a body, cord or mover, `i` being its number. spots is
 *                         [[part, along, from, to, before], ...]: a place on it, in thousandths of the way along that
 *                         part, that burned on frames from <= f < to, and had for `before` frames already
 *                hearths  [[at, i, out]]  a fire of the level went out (1), or was lit again (0)
 *                gone     [[at, i]]  a mover burned to ash
 *   look       { slot: item }  what the player wore, see src/looks/items.js. Left out if that was
 *              nothing. Items that this version of the game doesn't know are not shown
 * }
 *
 * Lengths are whole centimetres, points are flat lists [x, y, x, y, ...], blots are [x, y, r, ...],
 * angles are in ANGLE steps, and `spent` is thousandths of a unit of ink. All the ink used in
 * a run is in lines, pours and paints: refused and cancelled ones are not there.
 */

import { DYES, VATS } from '../core/easter/dye.js';
import { basketsOf } from '../core/goal.js';

export const VERSION = 1;
export const FRAME_RATE = 60;
export const MAX_FRAMES = FRAME_RATE * 60 * 15;
export const MAX_BYTES = 256 * 1024;
export const ANGLE = 1 / 200; // radians
export const TILT = 1 / 2000; // radians. Finer, because the whole view turns
export const BEND_POINTS = 7;
export const FOOT_REACH = 0.3; // metres
export const CORD_POINTS = 9;
export const CORD_STEP = 3;
export const WATER_STEP = 60; // frames between two looks at all the drops
export const MAX_PACE = 4000; // places in pace
const MAX_DROPS = 2000;
// The pose has room for these eight only.
export const STATES = ['ground', 'air', 'wall', 'hang', 'climb', 'gone', 'rope', 'cross'];
// Add new ones at the end. Those named in src/deaths are deaths. The player is 'gone' from that frame on.
export const EVENTS = ['land', 'jump', 'wallJump', 'grab', 'snap', 'bounce', 'burst', 'squash', 'rollOver', 'bleed', 'suffocate', 'burn', 'pop', 'crack', 'haunt'];
export const PLAYER_TRACKS = ['x', 'y', 'pose', 'speed', 'ledgeX', 'ledgeY', 'climb', 'left', 'right'];
export const BODY_TRACKS = ['x', 'y', 'angle'];

const MAX_INFLATED = 3 * 1024 * 1024;
const MAX_SAMPLES = 2e6; // in all tracks together, so that reading one stays quick
const MAX_VALUE = 1e6;
const MOST_FULL = 10_000; // thousandths. Balloons can be overfilled
const MOST_TILT = 0.8; // radians

/** The player's pose for one frame as a number: what they do, where they face, and how. */
export const packPose = ({ state, facing, skidding, pushing, crouching }) =>
  STATES.indexOf(state) + (facing > 0 ? 8 : 0) + (skidding ? 16 : 0) + (pushing ? 32 : 0) + (crouching ? 64 : 0);

export const unpackPose = (pose) => ({
  state: STATES[pose & 7],
  facing: pose & 8 ? 1 : -1,
  skidding: Boolean(pose & 16),
  pushing: Boolean(pose & 32),
  crouching: Boolean(pose & 64), // runs from before players could crouch never have it
});

/** Turn a run into bytes. Throws if it is too long. */
export async function encode(run) {
  const tracks = [run.player, ...(run.tilt ? [{ tilt: run.tilt }] : []), ...(run.turn ? [{ turn: run.turn }] : []), ...run.movers, ...run.bodies.flatMap(({ x, y, angle, bends }) => [{ x, y, angle }, ...Object.values(bends)]), ...(run.cords ?? []).flatMap(({ x, y }) => [x, y])];
  const samples = tracks.flatMap((group) => Object.values(group)).reduce((sum, track) => sum + track.length, 0);
  const saved = {
    ...run,
    player: mapValues(run.player, pack),
    ...(run.tilt && { tilt: pack(run.tilt) }),
    ...(run.turn && { turn: pack(run.turn) }),
    movers: run.movers.map((mover) => mapValues(mover, pack)),
    bodies: run.bodies.map(({ x, y, angle, bends, parts, ...rest }) => ({
      ...rest,
      x: pack(x),
      y: pack(y),
      angle: pack(angle),
      bends: mapValues(bends, (tracks) => tracks.map(pack)),
      parts: parts.map((part) => ({ ...part, points: packPoints(part.points), ...(part.rims && { rims: part.rims.map(packPoints) }) })),
    })),
    lines: run.lines.map((line) => ({ ...line, points: packPoints(line.points) })),
    ...(run.fire && { fire: { ...run.fire, page: run.fire.page.map((news) => ({ ...news, lit: packSteps(news.lit), out: packSteps(news.out) })) } }),
    ...(run.pace && { pace: packPoints(run.pace) }),
    water: (run.water ?? []).map((drops) => ({ ...drops, points: packPoints(drops.points) })),
    paints: (run.paints ?? []).map((paint) => ({ ...paint, points: packPoints(paint.points) })),
    cords: (run.cords ?? []).map((cord) => ({ ...cord, x: cord.x.map(pack), y: cord.y.map(pack) })),
  };
  const text = new TextEncoder().encode(JSON.stringify(saved));
  const squeezed = await pipe(text, new CompressionStream('deflate-raw'), Infinity);
  if (squeezed.length + 1 > MAX_BYTES || text.length > MAX_INFLATED || samples > MAX_SAMPLES) throw new Error('This run is too long to save.');
  const bytes = new Uint8Array(squeezed.length + 1);
  bytes[0] = VERSION;
  bytes.set(squeezed, 1);
  return bytes;
}

/** Read a run back from bytes. Throws if they are not a valid replay. */
export async function decode(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  check(bytes.length > 1 && bytes.length <= MAX_BYTES, 'size');
  if (bytes[0] !== VERSION) throw new Error('This replay was made by another version of the game.');
  let run;
  try {
    const text = await pipe(bytes.subarray(1), new DecompressionStream('deflate-raw'), MAX_INFLATED);
    run = JSON.parse(new TextDecoder().decode(text));
  } catch {
    throw new Error('This is not a replay.');
  }
  return readRun(run);
}

/** Rebuild a run from what was saved, taking over only what is known and valid. */
function readRun(run) {
  check(isObject(run) && run.v === VERSION, 'version');
  const frames = whole(run.frames, 1, MAX_FRAMES);
  const budget = { left: MAX_SAMPLES };
  const track = (list, length) => unpack(list, length, budget);
  const tracks = (saved, names, length) => {
    check(isObject(saved), 'tracks');
    return Object.fromEntries(names.map((name) => [name, track(saved[name], length)]));
  };
  const frame = (n) => whole(n, 0, frames - 1);
  check(isObject(run.player), 'player');
  const ink = (o) => ({ ink: text(o.ink), brush: text(o.brush) });
  const full = (o) => (o.full === undefined ? {} : { full: whole(o.full, 0, MOST_FULL) });

  const cut = ({ rims, scribble, closed }) => {
    if (rims === undefined) return {};
    check(closed && list(scribble, 5, 5), 'part');
    return { rims: list(rims, 200).map((rim) => readPoints(rim, 1)), scribble: scribble.map((n) => whole(n)) };
  };

  check(typeof run.share === 'number' && run.share >= 0 && run.share <= 1, 'share');
  const bodies = list(run.bodies, 3000).map((body) => {
    const from = frame(body.from);
    const to = whole(body.to, from + 1, frames);
    const parts = list(body.parts, 200, 1).map((part) => {
      check(typeof part.closed === 'boolean', 'part');
      const points = readPoints(part.points, part.closed ? 3 : 2);
      return { ...ink(part), width: whole(part.width, 1, 200), closed: part.closed, points, blots: numbers(part.blots, 24, 3), ...full(part), fill: text(part.fill ?? part.ink), ...cut(part) };
    });
    check(isObject(body.bends), 'bends');
    const bends = Object.fromEntries(
      Object.entries(body.bends).map(([i, saved]) => {
        const part = parts[whole(Number(i), 0, parts.length - 1)];
        const count = part.closed ? 3 : BEND_POINTS * 2;
        return [i, list(saved, count, count).map((t) => track(t, to - from))];
      }),
    );
    return { from, to, parts, hubs: numbers(body.hubs, 200, 2), ...tracks(body, BODY_TRACKS, to - from), bends };
  });

  return {
    v: VERSION,
    level: checkLevel(run.level),
    share: run.share,
    frames,
    ticks: whole(run.ticks, frames, 1e9),
    ...(run.clock === undefined ? {} : { clock: whole(run.clock, 1, 1e9) }),
    ...(run.pace === undefined ? {} : { pace: readPace(run.pace, frames) }),
    exit: frame(run.exit),
    player: checkPlayer(tracks(run.player, 'breath' in run.player ? [...PLAYER_TRACKS, 'breath'] : PLAYER_TRACKS, frames)),
    ...(run.tilt === undefined ? {} : { tilt: checkTilt(track(run.tilt, frames)) }),
    ...(run.turn === undefined ? {} : { turn: track(run.turn, frames) }),
    movers: list(run.movers, 100).map((mover) => checkSizes(tracks(mover, isObject(mover) && 'r' in mover ? [...BODY_TRACKS, 'r'] : BODY_TRACKS, frames))),
    bodies,
    lines: inOrder(list(run.lines, 2000).map((line) => ({
      at: frame(line.at),
      until: whole(line.until, line.at, frames),
      ...ink(line),
      width: whole(line.width, 1, 200),
      points: readPoints(line.points, 1),
      spent: whole(line.spent, 0, MAX_VALUE),
    }))),
    pours: inOrder(list(run.pours, 2000).map((pour) => {
      const body = whole(pour.body, -1, bodies.length - 1);
      const part = body < 0 ? 0 : whole(pour.part, 0, bodies[body].parts.length - 1);
      return { at: frame(pour.at), body, part, blots: numbers(pour.blots, 24, 3), ...full(pour), ...ink(pour), spent: whole(pour.spent, 0, MAX_VALUE) };
    })),
    paints: inOrder(list(run.paints ?? [], 1000).map((paint) => ({
      at: frame(paint.at),
      until: whole(paint.until, paint.at, frames),
      ink: text(paint.ink),
      width: whole(paint.width, 1, 200),
      ...(paint.over === true && { over: true }),
      points: readPoints(paint.points, 1),
      spent: whole(paint.spent, 0, MAX_VALUE),
    }))),
    cords: list(run.cords ?? [], 1000).map((cord) => {
      const from = frame(cord.from);
      const to = whole(cord.to, from + 1, frames);
      const read = (saved) => list(saved, CORD_POINTS, CORD_POINTS).map((t) => track(t, Math.ceil((to - from) / CORD_STEP)));
      return { from, to, ...ink(cord), width: whole(cord.width, 1, 200), tight: cord.tight === true, x: read(cord.x), y: read(cord.y) };
    }),
    water: inOrder(list(run.water ?? [], 2000).map((drops) => {
      check(typeof drops.all === 'boolean', 'water');
      const points = readPoints(drops.points, 0);
      budget.left -= points.length;
      check(points.length <= MAX_DROPS * 2 && budget.left >= 0, 'water');
      return { at: frame(drops.at), all: drops.all, points, ...(drops.pools && { pools: list(drops.pools, 10).map((area) => whole(area, 0, 1e9)) }) };
    })),
    ...(run.fire === undefined ? {} : { fire: readFire(run.fire, { frame, frames, budget, bodies, cords: run.cords ?? [], movers: run.movers }) }),
    ...(run.look === undefined ? {} : { look: readLook(run.look) }),
    events: list(run.events, 20000).map((event) => {
      const [at, type, a, b] = list(event, 4, 4);
      return [frame(at), whole(type, 0, EVENTS.length - 1), whole(a), whole(b)];
    }),
  };
}

function readFire(fire, { frame, frames, budget, bodies, cords, movers }) {
  check(isObject(fire), 'fire');
  const most = { body: bodies.length, cord: cords.length, mover: movers.length };
  const squares = (saved) => {
    let last = 0;
    return list(saved, 20000).map((step) => whole((last += whole(step)), 0, 20000));
  };
  const page = inOrder(list(fire.page, 20000).map(({ at, lit, out, fresh, hurry }) => ({ at: frame(at), lit: squares(lit), out: squares(out), ...(fresh === true && { fresh }), ...(hurry !== undefined && { hurry: whole(hurry, 10, 2000) }) })));
  const marks = list(fire.marks, 5000).map(({ on, i, spots }) => {
    check(Object.hasOwn(most, on), 'fire');
    const read = list(spots, 5000).map((spot) => {
      const [part, along, from, to, before] = list(spot, 5, 5);
      return [whole(part, 0, 200), whole(along, 0, 1000), frame(from), whole(to, from, frames), whole(before, 0)];
    });
    budget.left -= read.length * 5;
    return { on, i: whole(i, 0, most[on] - 1), spots: read };
  });
  budget.left -= page.reduce((sum, { lit, out }) => sum + lit.length + out.length, 0);
  check(budget.left >= 0, 'fire');
  return {
    page,
    marks,
    hearths: list(fire.hearths, 2000).map((change) => {
      const [at, i, out] = list(change, 3, 3);
      return [frame(at), whole(i, 0, 100), whole(out, 0, 1)];
    }),
    gone: list(fire.gone, 100).map((event) => {
      const [at, i] = list(event, 2, 2);
      return [frame(at), whole(i, 0, movers.length - 1)];
    }),
  };
}

function readLook(look) {
  check(isObject(look), 'look');
  return Object.fromEntries(list(Object.entries(look), 20).map(([slot, item]) => [text(slot), text(item)]));
}

function readPace(saved, frames) {
  const pace = readPoints(saved, 1);
  check(pace.every((n, i) => n >= 0 && (i < 2 || (i % 2 ? n >= pace[i - 2] : n > pace[i - 2]))) && pace.at(-2) < frames, 'pace');
  return pace;
}

function checkPlayer(player) {
  check(player.pose.every((pose) => pose >= 0 && pose < 128 && STATES[pose & 7]), 'pose');
  check(!player.breath || player.breath.every((share) => share >= 0 && share <= 100), 'breath');
  return player;
}

function checkSizes(mover) {
  check(!mover.r || mover.r.every((r) => r > 0 && r <= 2000), 'size');
  return mover;
}

function checkTilt(tilt) {
  check(tilt.every((value) => Math.abs(value * TILT) <= MOST_TILT), 'tilt');
  return tilt;
}

/** Throws if a level, without its name and hint, is no good. Levels can gain new kinds of things, so this only checks that the values are sane. */
export function checkLevel(level) {
  check(isObject(level), 'level');
  let left = 5000;
  const visit = (value, depth) => {
    check(left-- > 0 && depth < 7, 'level');
    if (typeof value === 'number') check(Number.isFinite(value) && Math.abs(value) <= 0xffffff, 'level');
    else if (typeof value === 'string') check(value.length <= 60, 'level');
    else if (Array.isArray(value)) value.forEach((v) => visit(v, depth + 1));
    else if (isObject(value)) Object.values(value).forEach((v) => visit(v, depth + 1));
    else check(typeof value === 'boolean', 'level');
  };
  visit(level, 0);
  const place = (p) => check(isObject(p) && Math.abs(p.x) <= 1000 && Math.abs(p.y) <= 1000, 'level');
  const { bounds } = level;
  // A level that is only tipped, or that is all rabbit holes, has nothing to draw with.
  check(isObject(level.ink) && (Object.values(level.ink).some((units) => units > 0) || level.tilt || level.burrows), 'level');
  place(level.spawn);
  place(level.exit);
  check(isObject(bounds) && bounds.left < bounds.right && bounds.bottom < bounds.top, 'level');
  check(bounds.right - bounds.left <= 1000 && bounds.top - bounds.bottom <= 1000, 'level');
  let outline = 0; // grass and thorns are drawn along it, so a huge one would freeze the page
  for (const { points } of [...list(level.solids, 200), ...list(level.thorns ?? [], 100)]) {
    list(points, 500, 2).forEach((p, i) => {
      place(p);
      if (i) outline += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    });
  }
  check(outline <= 5000, 'level');
  for (const kind of ['blocks', 'crates', 'seesaws', 'stains', 'clouds', 'boulders', 'apples', 'balls', 'swings', 'pinwheels', 'wheels', 'baskets', 'windows', 'rooms', 'trees']) list(level[kind] ?? [], 100).forEach(place);
  check((level.boulders ?? []).every(({ r }) => r >= 0.2 && r <= 20), 'level');
  check(list(level.trees ?? [], 10).every(({ h, tiers = 3 }) => h >= 2 && h <= 60 && Number.isInteger(tiers) && tiers >= 1 && tiers <= 20), 'level');
  check((level.apples ?? []).every(({ gift = false, r = gift ? 0.5 : 0, w = 2 * r, h = 2 * r, to = 0 }) => r >= 0.2 && r <= 20 && w >= 0.4 && w <= 40 && h >= 0.4 && h <= 40 && Number.isInteger(to) && to >= 0 && to < 20), 'level');
  check((level.blocks ?? []).every(({ w, h }) => w >= 0.2 && w <= 100 && h >= 0.2 && h <= 100), 'level');
  check((level.blocks ?? []).every(({ bang = 1, angle = 0 }) => bang > 0 && bang <= 4 && Math.abs(angle) <= 7), 'level');
  check((level.balls ?? []).every(({ r, kind = 'rubber' }) => r >= 0.2 && r <= 20 && ['beach', 'rubber', 'gumball', 'coin', 'cannonball', 'pumpkin', 'bowling', 'snow', 'corn'].includes(kind)), 'level');
  check((level.blocks ?? []).every(({ pips }) => !pips || (list(pips, 2, 2) && pips.every((n) => Number.isInteger(n) && n >= 0 && n <= 6))), 'level');
  check((level.pinwheels ?? []).every(({ r }) => r >= 0.2 && r <= 20), 'level');
  check((level.wheels ?? []).every(({ r, seats = 6 }) => r >= 1 && r <= 50 && Number.isInteger(seats) && seats >= 1 && seats <= 24), 'level');
  check((level.swings ?? []).every(({ length, seat = 0, r = 0 }) => length > 0 && length <= 100 && (r ? r >= 0.2 && r <= 20 : seat >= 0.5 && seat <= 50)), 'level');
  const known = (lock) => ['red', 'blue', 'green'].includes(lock);
  for (const { x, y, w = 1, h, lock } of list(level.gates ?? [], 20)) {
    place({ x, y });
    check(w >= 0.2 && w <= 10 && h >= 0.5 && h <= 50 && known(lock), 'level');
  }
  for (const { x, y, lock } of list(level.keys ?? [], 20)) {
    place({ x, y });
    check(known(lock), 'level');
  }
  for (const { x, y, w = 1, needs, lock, wire } of list(level.scales ?? [], 20)) {
    place({ x, y });
    check(w >= 1 && w <= 50 && Number.isInteger(needs) && needs >= 1 && needs <= 9999 && known(lock), 'level');
    if (wire) outline += list(wire, 50, 2).reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - wire[i - 1][0], p[1] - wire[i - 1][1]) : 0), 0);
  }
  check(outline <= 5000, 'level');
  for (const { x, y, w, speed, angle = 0, lock = 'red' } of list(level.belts ?? [], 20)) {
    place({ x, y });
    check(w >= 1 && w <= 200 && Math.abs(speed) >= 0.1 && Math.abs(speed) <= 20 && Math.abs(angle) <= 1 && known(lock), 'level');
  }
  for (const { x, y, wagons = 1, speed = 1, lock = 'red' } of list(level.trains ?? [], 5)) {
    place({ x, y });
    check(Number.isInteger(wagons) && wagons >= 0 && wagons <= 6 && Math.abs(speed) <= 20 && known(lock), 'level');
  }
  for (const { x, y, w } of list(level.rails ?? [], 20)) {
    place({ x, y });
    check(w >= 1 && w <= 200, 'level');
  }
  for (const { x, y, angle = 0, power = 1, bore = 1, long = 1 } of list(level.cannons ?? [], 20)) {
    place({ x, y });
    check(Math.abs(angle) <= 7 && power > 0 && power <= 60 && bore >= 0.4 && bore <= 20 && long >= 0.5 && long <= 30, 'level');
  }
  for (const { x, y, w = 9, deep = 1, up = 5, down = 1, spout = 1, phase = 0 } of list(level.whales ?? [], 10)) {
    place({ x, y });
    check(w >= 2 && w <= 60 && deep >= 0 && deep <= 50 && up >= 2 && up <= 600 && down >= 0 && down <= 600 && phase >= 0 && phase <= 2000 && spout > 0 && spout <= 60, 'level');
  }
  for (const { x, y, r = 1, hits = 1, arms = [] } of list(level.squids ?? [], 5)) {
    place({ x, y });
    check(r >= 0.5 && r <= 10 && Number.isInteger(hits) && hits >= 1 && hits <= 50, 'level');
    list(arms, 12).forEach(place);
    check(arms.every(({ h, every = 5, phase = 0, slams = 0 }) => h >= 1 && h <= 40 && every >= 0.5 && every <= 600 && phase >= 0 && phase <= 2000 && [-1, 0, 1].includes(slams)), 'level');
  }
  list(level.helmets ?? [], 20).forEach(place);
  if (level.basket !== undefined) place(level.basket);
  check(basketsOf(level).every(({ w, h }) => w >= 0.2 && w <= 100 && h >= 0.2 && h <= 100), 'level');
  check([...(level.windows ?? []), ...(level.rooms ?? [])].every(({ w = 1, h = 1 }) => w > 0 && w <= 100 && h > 0 && h <= 100), 'level');
  check(basketsOf(level).every(({ dye }) => dye === undefined || DYES.includes(dye)), 'level');
  for (const { x = 0, y = 0, inside = 0 } of list(level.eggs ?? [], 30)) {
    place({ x, y });
    check(Number.isInteger(inside) && inside >= 0 && inside < 100, 'level');
  }
  for (const { x, y, w, h, dye } of list(level.vats ?? [], 20)) {
    place({ x, y });
    check(w > 0 && w <= 100 && h > 0 && h <= 50 && VATS.includes(dye), 'level');
  }
  for (const { a, b } of list(level.burrows ?? [], 20)) {
    place(a);
    place(b);
  }
  for (const { x, y, w = 1, h, needs } of list(level.flowers ?? [], 20)) {
    place({ x, y });
    check(w >= 0.5 && w <= 20 && h >= 0.5 && h <= 60 && needs > 0 && needs <= 100, 'level');
  }
  for (const { path } of list(level.rabbits ?? [], 10)) list(path, 50, 1).forEach(([x, y]) => place({ x, y }));
  let water = 0; // and so would a huge pool, or wind over a huge area
  for (const pool of list(level.water ?? [], 10)) {
    place(pool);
    check(pool.w >= 1 && pool.w <= 300 && Math.abs(pool.current ?? 0) <= 20, 'level');
    water += pool.w;
  }
  check(water <= 300, 'level');
  const winds = list(level.winds ?? [], 10);
  for (const wind of winds) {
    place(wind);
    check(wind.w > 0 && wind.h > 0 && Math.hypot(wind.vx ?? 0, wind.vy ?? 0) <= 60, 'level');
    check((wind.gust ?? 0) >= 0 && (wind.gust ?? 0) <= 1 && (wind.shelter ?? 0) >= 0 && (wind.shelter ?? 0) <= 1, 'level');
  }
  for (const draft of list(level.drafts ?? [], 20)) {
    place(draft);
    check(draft.w > 0 && draft.w <= 50 && draft.h > 0 && draft.h <= 100 && Math.abs(draft.speed) <= 60 && (draft.over ?? 4) > 0 && (draft.over ?? 4) <= 50, 'level');
  }
  if (winds.length) {
    const across = (key, size) => Math.max(...winds.map((w) => w[key] + w[size])) - Math.min(...winds.map((w) => w[key]));
    check(across('x', 'w') * across('y', 'h') <= 5000, 'level');
  }
  for (const fire of list(level.fires ?? [], 50)) {
    place(fire);
    check((fire.w ?? 1) >= 0.3 && (fire.w ?? 1) <= 20, 'level');
  }
  for (const { x, y, r = 1, path = [], speed = 1, kind = 'ghost', room } of list(level.spooks ?? [], 30)) {
    place({ x, y });
    check(r >= 0.2 && r <= 10 && speed > 0 && speed <= 20 && ['ghost', 'bat', 'spider', 'monster'].includes(kind), 'level');
    for (const at of list(path, 100)) place({ x: at?.[0], y: at?.[1] });
    if (room !== undefined) check(list(room, 4).length === 4 && room.every(Number.isFinite), 'level');
  }
  const { paper } = level;
  if (paper !== undefined) {
    place(paper);
    check(paper.w >= 1 && paper.h >= 1 && paper.w * paper.h <= 4000 && (paper.speed ?? 1) > 0 && (paper.speed ?? 1) <= 20, 'level');
  }
  const { tilt = false } = level;
  const steepest = isObject(tilt) ? (tilt.max ?? 1) : 1; // in degrees
  check((typeof tilt === 'boolean' || isObject(tilt)) && steepest > 0 && steepest <= 45, 'level');
  const isPull = (pull) => typeof pull === 'number' && pull >= 0 && pull <= 3;
  check(isPull(level.gravity ?? 1), 'level');
  for (const { x, y, r, pull = 1 } of list(level.planets ?? [], 20)) {
    place({ x, y });
    check(r >= 1 && r <= 200 && isPull(pull), 'level');
  }
  for (const { x, y, w, h, way, pull = 1 } of list(level.zones ?? [], 30)) {
    place({ x, y });
    check(w > 0 && w <= 1000 && h > 0 && h <= 1000 && ['down', 'up', 'left', 'right'].includes(way) && isPull(pull), 'level');
  }
  for (const { x, y, r, pull, reach } of list(level.holes ?? [], 5)) {
    place({ x, y });
    check(r >= 0.5 && r <= 30 && isPull(pull / 3) && reach > 0 && reach <= 200, 'level');
  }
  for (const { x, y, r, vx, vy, every, after = 0 } of list(level.meteors ?? [], 20)) {
    place({ x, y });
    check(r >= 0.3 && r <= 5 && Math.hypot(vx, vy) <= 60 && every >= 1 && every <= 600 && after >= 0 && after <= 600, 'level');
  }
  for (const { x, y, w = 2.6, h = 4.4, climb = 4, top } of list(level.ships ?? [], 5)) {
    place({ x, y });
    check(w >= 1.5 && w <= 20 && h >= 3.5 && h <= 40 && climb >= 0.5 && climb <= 20 && Math.abs(top) <= 1000, 'level');
  }
  const { rain = 0 } = level;
  check(typeof rain === 'number' && rain >= 0 && rain <= 1, 'level');
  text(level.id);
  return level;
}

/**
 * Tracks are saved as changes in speed, which are nearly all 0, 1 or -1 and so take next to
 * no space once compressed. [n] stands for n zeros.
 */
function pack(values) {
  const out = [];
  let zeros = 0;
  let last = 0;
  let speed = 0;
  const flush = () => {
    if (zeros > 3) out.push([zeros]);
    else for (let i = 0; i < zeros; i++) out.push(0);
    zeros = 0;
  };
  values.forEach((value, i) => {
    const change = value - last - speed;
    if (change === 0) zeros++;
    else {
      flush();
      out.push(change);
    }
    speed = i ? value - last : 0;
    last = value;
  });
  flush();
  return out;
}

function unpack(saved, length, budget) {
  budget.left -= length;
  check(Array.isArray(saved) && budget.left >= 0, 'track');
  const out = new Int32Array(length);
  let n = 0;
  let last = 0;
  let speed = 0;
  const add = (change) => {
    check(n < length, 'track');
    const value = last + speed + change;
    check(Math.abs(value) <= MAX_VALUE, 'track');
    speed = n ? value - last : 0;
    out[n++] = last = value;
  };
  for (const item of saved) {
    if (Array.isArray(item)) {
      const zeros = whole(item[0], 1, length);
      for (let i = 0; i < zeros; i++) add(0);
    } else add(whole(item, -4 * MAX_VALUE, 4 * MAX_VALUE));
  }
  check(n === length, 'track');
  return out;
}

/** Each point is saved as the step from the one before it. */
const packPoints = (points) => points.map((v, i) => (i < 2 ? v : v - points[i - 2]));

/** The same for a list of numbers. */
const packSteps = (values) => values.map((v, i) => (i ? v - values[i - 1] : v));

function readPoints(saved, least) {
  const out = numbers(saved, 8000, 2);
  check(out.length >= least * 2, 'points');
  for (let i = 2; i < out.length; i++) out[i] = whole(out[i] + out[i - 2]);
  return out;
}

async function pipe(bytes, transform, most) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const chunks = [];
  let size = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    size += next.value.length;
    if (size > most) {
      await reader.cancel();
      throw new Error('Too big');
    }
    chunks.push(next.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

const mapValues = (o, fn) => Object.fromEntries(Object.entries(o).map(([key, value]) => [key, fn(value)]));
const isObject = (o) => typeof o === 'object' && o !== null && !Array.isArray(o);

function check(ok, what) {
  if (!ok) throw new Error(`This replay is damaged (${what}).`);
}

function whole(n, min = -MAX_VALUE, max = MAX_VALUE) {
  check(Number.isInteger(n) && n >= min && n <= max, 'number');
  return n;
}

function list(value, most, least = 0) {
  check(Array.isArray(value) && value.length <= most && value.length >= least, 'list');
  return value;
}

/** A flat list of whole numbers that come in groups. */
function numbers(value, most, group) {
  check(list(value, most).length % group === 0, 'list');
  return value.map((n) => whole(n));
}

function inOrder(items) {
  check(items.every((item, i) => !i || item.at >= items[i - 1].at), 'order');
  return items;
}

function text(value) {
  check(typeof value === 'string' && value.length > 0 && value.length <= 60, 'text');
  return value;
}
