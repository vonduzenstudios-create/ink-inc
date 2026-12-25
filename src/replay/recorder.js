import { on } from '../core/events.js';
import { moveBy } from '../ink/bend.js';
import { simplify } from '../ink/geometry.js';
import { pieceAt } from '../ink/parts.js';
import { worn } from '../looks/worn.js';
import { BODY } from '../player/tuning.js';
import { ANGLE, BEND_POINTS, BODY_TRACKS, CORD_POINTS, CORD_STEP, EVENTS, FOOT_REACH, FRAME_RATE, MAX_FRAMES, MAX_PACE, packPose, PLAYER_TRACKS, TILT, VERSION, WATER_STEP } from './format.js';

const WAIT = 60; // frames with nothing happening before the rest of the wait is left out
const PACE_SLACK = 3; // steps that the saved pace may be off, because the clock moves once for each drawn frame
const DETAIL = 0.005; // metres; saved lines stray no further than this from the real ones

const cm = (metres) => Math.round(metres * 100);

/**
 * Watches a run and writes down what can be seen, in the format described in format.js.
 * It never changes the game.
 */
export class Recorder {
  #run = null;
  #game;

  /** game has the current level, player, drawing and state. */
  constructor(game) {
    this.#game = game;
    on('line', (line) => this.#onLine(line));
    on('pour', (pour) => this.#onPour(pour));
    on('paint', (paint) => this.#onPaint(paint));
    on('paintGone', (paint) => this.#onPaintGone(paint));
    for (const type of ['snap', 'pop', 'crack']) on(type, ({ x, y }) => this.#event(type, cm(x), cm(y)));
  }

  /** Forget the last run and start a new one. Call it when the level is in place. */
  start(level) {
    const { name, hint, ...rest } = level;
    this.#run = {
      v: VERSION,
      level: rest,
      share: 1,
      frames: 0,
      ticks: 0,
      exit: 0,
      player: emptyTracks([...PLAYER_TRACKS, 'breath']),
      tilt: [],
        turn: [],
      movers: this.#game.level.movers.map(({ snow, sized = snow }) => emptyTracks(sized ? [...BODY_TRACKS, 'r'] : BODY_TRACKS)),
      bodies: [],
      lines: [],
      pours: [],
      paints: [],
      water: [],
      cords: [],
      events: [],
      ...(this.#game.fire && { fire: { page: [], marks: [], hearths: [], gone: [] } }),
    };
    this.full = false;
    this.quiet = 0;
    this.arrived = false;
    this.live = new Map(); // drawings in the world, and what is saved about each
    this.liveCords = new Map(); // limp lines, and what is saved about each
    this.livePaints = new Map(); // what is brushed on the page, and what is saved about each
    this.unborn = new Map(); // art of lines that aren't part of the world yet
    this.drops = 0; // painted ones, at the last look
    this.liveSpots = new Map(); // what burns, and what is saved about each spot
    this.liveMarks = new Map(); // drawings, ropes and crates that burn, or did
    this.hurry = 1; // of the burning page at the last look
    this.hearths = []; // which fires were out at the last look
    this.lookedAt = -WATER_STEP;
    this.flowed = false;
    this.left = { ...this.#game.drawing.reserves.left };
    this.heard = new WeakSet();
  }

  stop() {
    this.#run = null;
  }

  /** The player has reached the exit, after this many steps on the level's clock. */
  markExit(share, clock) {
    if (!this.#run) return;
    this.#run.exit = this.#now;
    this.#run.share = share;
    this.#run.clock = clock;
    this.#keepPace(this.#now, clock, 0);
    this.arrived = true; // the clock stands still from here on
  }

  /** The finished run, or null if it was too long to keep. */
  finish() {
    const run = this.#run;
    this.#run = null;
    if (!run?.frames || this.full) return null;
    for (const { body } of this.live.values()) body.to = run.frames;
    for (const cord of this.liveCords.values()) cord.to = run.frames;
    // One that was tied in the very last step was never seen.
    run.cords = run.cords.filter(({ from }) => from < run.frames);
    run.water = run.water.filter(({ at }) => at < run.frames);
    for (const line of [...this.unborn.values(), ...this.livePaints.values()]) line.until = run.frames;
    if (run.fire) this.#finishFire(run);
    run.events = run.events.filter(([at]) => at < run.frames);
    if (Object.keys(worn()).length) run.look = { ...worn() };
    if (run.tilt.every((angle) => !angle)) delete run.tilt;
    if (run.turn.every((angle) => !angle)) delete run.turn;
    if (!run.pace?.length) delete run.pace;
    if (run.player.breath.every((share) => share === 100)) delete run.player.breath;
    return run;
  }

  /** The player died in one of the ways in src/deaths. a and b are in metres. */
  markDeath(kind, a, b) {
    this.#event(kind, cm(a), cm(b));
  }

  /** A crate has burned to ash. */
  markBurnUp(crate) {
    this.#run?.fire?.gone.push([this.#run.frames, this.#game.level.movers.indexOf(crate)]);
  }

  /** Call after every physics step. */
  frame() {
    const run = this.#run;
    if (!run || this.full) return;
    run.ticks++;
    const row = []; // pairs of a track and its next value
    let news = this.#watchDrawings(row);
    news = this.#watchCords(row) || news;
    news = this.#watchWater() || news;
    news = this.#watchFire() || news;
    this.#readPlayer(row);
    row.push([run.tilt, Math.round((this.#game.tilt?.angle ?? 0) / TILT)]);
    this.#game.level.movers.forEach(({ body, snow, sized = snow, r }, i) => {
      run.movers[i] ??= restingTracks(body, run.frames);
      readBody(run.movers[i], body, row);
      if (sized) row.push([run.movers[i].r, cm(r)]);
    });
    for (const event of this.#game.player.motor.events) {
      if (this.heard.has(event)) continue;
      this.heard.add(event);
      this.#event(event.type, cm(event.speed ?? event.side ?? 0), cm(event.vx ?? 0));
    }
    news ||= this.#game.state === 'hurt'; // the player is still while dying is shown
    news ||= run.events.at(-1)?.[0] === run.frames || row.some(([track, value]) => track.at(-1) !== value);
    this.quiet = news ? 0 : this.quiet + 1;
    if (this.quiet > WAIT) return;
    for (const [track, value] of row) track.push(value);
    if (this.#game.hasBegun && !this.arrived) this.#keepPace(run.frames, Math.round(this.#game.clock * FRAME_RATE), PACE_SLACK);
    run.frames++;
    this.full = run.frames >= MAX_FRAMES;
  }

  /** The newest frame. */
  get #now() {
    return Math.max(0, this.#run.frames - 1);
  }

  /** Note when a frame was, if that is more than `slack` steps off from what the last note says. */
  #keepPace(frame, clock, slack) {
    const pace = (this.#run.pace ??= []);
    const [lastFrame, lastClock] = pace.slice(-2);
    const isNews = !pace.length || (frame > lastFrame && clock >= lastClock && Math.abs(clock - lastClock - (frame - lastFrame)) > slack);
    if (isNews && pace.length < MAX_PACE * 2) pace.push(frame, clock);
  }

  /** Something that belongs to the step that is being simulated now. */
  #event(type, a = 0, b = 0) {
    if (!this.#run || !EVENTS.includes(type)) return;
    this.#run.events.push([this.#run.frames, EVENTS.indexOf(type), a, b]);
  }

  #readPlayer(row) {
    const { player, state } = this.#game;
    const { motor, stepOffset } = player;
    const body = motor.toOwn(motor.body.translation());
    const at = { x: body.x, y: body.y + stepOffset }; // as the player sees it, like all but x and y below
    const seen = motor.toPage(at);
    const feet = { x: at.x, y: at.y - BODY.halfHeight };
    const grounded = motor.state === 'ground';
    const { rope } = motor;
    const held = motor.hold && { x: body.x + motor.hold.x, y: body.y + motor.hold.y };
    const point = rope?.point ?? held ?? (['hang', 'climb'].includes(motor.state) ? motor.ledge.point : at);
    const ground = (x) => (grounded ? cm(player.groundAt(feet, x)?.height ?? 0) : 0);
    const now = {
      x: cm(seen.x),
      y: cm(seen.y),
      pose: packPose(state === 'hurt' ? { ...motor, state: 'gone' } : motor),
      speed: rope ? Math.round(rope.lean * 100) : grounded ? Math.round(motor.surfaceSpeed * 10) : 0,
      ledgeX: cm(point.x - at.x),
      ledgeY: cm(point.y - at.y),
      climb: rope ? cm(rope.s) : motor.state === 'climb' ? Math.round(motor.climbProgress * 100) : motor.crouching ? cm(motor.headroom) : 0,
      left: ground(-FOOT_REACH),
      right: ground(FOOT_REACH),
    };
    for (const name of PLAYER_TRACKS) row.push([this.#run.player[name], now[name]]);
    row.push([this.#run.player.breath, Math.round(motor.breath * 100)]);
    const last = (this.#run.turn.at(-1) ?? 0) * ANGLE; // whole turns count, so that it never jumps
    const off = motor.turn - last;
    row.push([this.#run.turn, Math.round((last + Math.atan2(Math.sin(off), Math.cos(off))) / ANGLE)]);
  }

  /** Follow every drawing. Returns true if one is new or gone. */
  #watchDrawings(row) {
    const { bodies, frames } = this.#run;
    const { strokes, axles } = this.#game.drawing;
    let news = false;
    for (const [stroke, { body }] of this.live) {
      if (strokes.includes(stroke)) continue;
      body.to = frames;
      this.live.delete(stroke);
      news = true;
    }
    for (const stroke of strokes) {
      if (!this.live.has(stroke)) {
        news = true;
        const hubs = axles.filter(({ frame }) => frame === stroke).flatMap(({ anchor }) => [cm(anchor.x), cm(anchor.y)]);
        const body = { from: frames, to: frames, parts: stroke.parts.map(savePart), hubs, ...emptyTracks(BODY_TRACKS), bends: {} };
        bodies.push(body);
        this.live.set(stroke, { body, index: bodies.length - 1 });
        for (const { art } of stroke.parts) {
          const line = this.unborn.get(art);
          if (line) line.until = frames;
          this.unborn.delete(art);
        }
      }
      const { body } = this.live.get(stroke);
      readBody(body, stroke.body, row);
      if (stroke.bend) readBends(body, stroke, row);
    }
    return news;
  }

  /** Follow limp lines. Returns true if one is new or gone. */
  #watchCords(row) {
    const { cords, frames } = this.#run;
    const list = this.#game.drawing.cords?.list ?? [];
    let news = false;
    for (const [cord, saved] of this.liveCords) {
      if (list.includes(cord)) continue;
      saved.to = frames;
      this.liveCords.delete(cord);
      news = true;
    }
    for (const cord of list) {
      let saved = this.liveCords.get(cord);
      if (!saved) {
        news = true;
        const empty = () => Array.from({ length: CORD_POINTS }, () => []);
        saved = { from: frames, to: frames, ...saveInk(cord.ink), tight: cord.tight, x: empty(), y: empty() };
        cords.push(saved);
        this.liveCords.set(cord, saved);
        const line = this.unborn.get(cord.art);
        if (line) line.until = frames;
        this.unborn.delete(cord.art);
      }
      if ((frames - saved.from) % CORD_STEP) continue;
      cord.outline(CORD_POINTS).forEach(({ x, y }, k) => row.push([saved.x[k], cm(x)], [saved.y[k], cm(y)]));
    }
    return news;
  }

  /** Note what catches fire and what goes out. Returns true while something burns. */
  #watchFire() {
    const { fire } = this.#game;
    if (!fire) return false;
    const { fire: saved, frames } = this.#run;
    if (fire.paper) {
      const { lit, out, fresh } = fire.paper.read();
      const isFresh = fresh && saved.page.length > 0;
      const { hurry } = fire.paper;
      const isFaster = hurry !== this.hurry;
      this.hurry = hurry;
      if (lit.length || out.length || isFresh || isFaster) {
        saved.page.push({ at: frames, lit: lit.sort(up), out: out.sort(up), ...(isFresh && { fresh: true }), ...(isFaster && { hurry: Math.round(hurry * 100) }) });
      }
    }
    let news = fire.isMoving;
    fire.hearths.forEach(({ out }, i) => {
      if (out === (this.hearths[i] ?? false)) return;
      this.hearths[i] = out;
      saved.hearths.push([frames, i, out ? 1 : 0]);
      news = true;
    });
    const burning = new Set(fire.kindling.spots.filter(({ age, owner }) => age >= 0 && this.#numberOf(owner) >= 0));
    for (const [spot, entry] of this.liveSpots) {
      if (burning.has(spot)) continue;
      entry[3] = frames;
      this.liveSpots.delete(spot);
    }
    for (const spot of burning) {
      if (this.liveSpots.has(spot)) continue;
      const { owner, kind, part, along, age } = spot;
      let mark = this.liveMarks.get(owner);
      if (!mark) {
        mark = { on: kind, i: this.#numberOf(owner), spots: [] };
        this.liveMarks.set(owner, mark);
        saved.marks.push(mark);
      }
      const entry = [part, Math.round(along * 1000), frames, frames, Math.round(age * 60)];
      mark.spots.push(entry);
      this.liveSpots.set(spot, entry);
    }
    return news;
  }

  /** The number of a drawing, rope or crate in the run, or -1. */
  #numberOf(owner) {
    const cord = this.liveCords.get(owner);
    return this.live.get(owner)?.index ?? (cord ? this.#run.cords.indexOf(cord) : this.#game.level.movers.indexOf(owner));
  }

  /** Close what still burns, and leave out what came after the last frame. */
  #finishFire(run) {
    const { fire, frames } = run;
    for (const entry of this.liveSpots.values()) entry[3] = frames;
    const wasSeen = ([at]) => at < frames;
    fire.page = fire.page.filter(({ at }) => at < frames);
    fire.hearths = fire.hearths.filter(wasSeen);
    fire.gone = fire.gone.filter(wasSeen);
    for (const mark of fire.marks) mark.spots = mark.spots.filter(([, , from]) => from < frames);
    fire.marks = fire.marks.filter(({ on, i, spots }) => spots.length && (on !== 'cord' || i < run.cords.length));
  }

  /** Note where all the drops of water are from time to time, while they flow. Returns true while they do. */
  #watchWater() {
    const paint = this.#game.weather?.paint;
    if (!paint) return false;
    const { water, frames } = this.#run;
    const { isMoving } = paint;
    // A stroke is saved once it is done, with all its drops.
    if (this.#game.drawing.drawing) return isMoving;
    if (isMoving || paint.count !== this.drops) this.flowed = true;
    // One more look once it has come to rest.
    if (!this.flowed || (isMoving && frames - this.lookedAt < WATER_STEP)) return isMoving;
    this.flowed = false;
    this.lookedAt = frames;
    this.drops = paint.count;
    const places = Array.from({ length: paint.count }, (_, i) => [paint.x[i], paint.y[i]].map((v) => Math.round(v * 20) * 5));
    // Strip by strip, because then most steps from one drop to the next are alike and take little space.
    const strip = ([x]) => Math.floor(x / 15);
    places.sort((a, b) => strip(a) - strip(b) || a[1] - b[1]);
    const { pools } = this.#game.weather;
    const shared = pools.length > 0 && { pools: pools.map(({ volume }) => Math.round(volume * 1e4)) };
    water.push({ at: this.#now, all: true, points: places.flat(), ...shared });
    return isMoving;
  }

  #onPaint(paint) {
    if (!this.#run) return;
    const { points, ink } = paint;
    const saved = { at: this.#now, until: 0, ink: ink.id, width: cm(ink.width), points: savePoints(points), spent: this.#charge(ink, paint.spent), ...(paint.over && { over: true }) };
    this.#run.paints.push(saved);
    this.livePaints.set(paint, saved);
    if (paint.drops) this.#run.water.push({ at: saved.at, all: false, points: paint.drops.flatMap(({ x, y }) => [cm(x), cm(y)]) });
    this.quiet = 0;
  }

  #onPaintGone(paint) {
    const saved = this.livePaints.get(paint);
    if (!this.#run || !saved) return;
    saved.until = Math.max(saved.at, this.#run.frames);
    this.livePaints.delete(paint);
    this.quiet = 0;
  }

  #onLine({ points, ink, art }) {
    if (!this.#run) return;
    const line = { at: this.#now, until: 0, ...saveInk(ink), points: savePoints(points), spent: this.#charge(ink) };
    this.#run.lines.push(line);
    this.unborn.set(art, line);
    this.quiet = 0;
  }

  #onPour({ part, ink, at: spot }) {
    if (!this.#run) return;
    const spent = this.#charge(ink);
    if (!spent) return;
    const [, saved] = [...this.live].find(([stroke]) => stroke.parts.includes(part)) ?? [];
    const { ink: id, brush } = saveInk(ink);
    const at = this.#now;
    const blots = [cm(spot.x), cm(spot.y), 0];
    const place = saved ? { body: saved.index, part: saved.body.parts.findIndex((p) => p.source === part) } : { body: -1, part: 0 };
    this.#run.pours.push({ at, ...place, blots, full: saveShare(part), ink: id, brush, spent });
    this.quiet = 0;
  }

  /** Thousandths of a unit that were used since the last time this was asked, or the part of it that is known. */
  #charge({ id }, known = Infinity) {
    const now = this.#game.drawing.reserves.left[id];
    const spent = Math.max(0, Math.round(Math.min(this.left[id] - now, known) * 1000));
    this.left[id] -= spent / 1000;
    return spent;
  }
}

const emptyTracks = (names) => Object.fromEntries(names.map((name) => [name, []]));

/** For a piece that came loose just now, and is where it was until then. */
function restingTracks(body, frames) {
  const { x, y } = body.translation();
  const still = { x: cm(x), y: cm(y), angle: Math.round(body.rotation() / ANGLE) };
  return Object.fromEntries(BODY_TRACKS.map((name) => [name, new Array(frames).fill(still[name])]));
}

const up = (a, b) => a - b;

const saveInk = ({ id, brush, width }) => ({ ink: id, brush, width: cm(width) });

const savePoints = (points) => simplify(points, DETAIL).flatMap(({ x, y }) => [cm(x), cm(y)]);

const saveShare = ({ fill }) => (fill?.ink ? Math.round(fill.share * 1000) : 0);

function savePart(part) {
  const { closed, points, ink } = part;
  const half = points.length >> 1;
  // A loop is simplified in two halves, because its ends are the same place.
  const outline = closed ? [...savePoints(points.slice(0, half)), ...savePoints(points.slice(half))] : savePoints(points);
  const saved = { ...saveInk(ink), closed, points: outline, blots: [], full: saveShare(part), fill: part.fill?.ink?.id ?? ink.id };
  if (part.rims) {
    const { places, reach } = part.scribble;
    saved.rims = part.rims.map(savePoints);
    saved.scribble = [...places.flatMap(({ x, y }) => [cm(x), cm(y)]), cm(reach)];
  }
  Object.defineProperty(saved, 'source', { value: part }); // hidden, so it isn't saved
  return saved;
}

function readBody(tracks, body, row) {
  const { x, y } = body.translation();
  // Count whole turns, so the angle never jumps.
  const before = (tracks.angle.at(-1) ?? 0) * ANGLE;
  const turn = body.rotation() - before;
  const angle = before + Math.atan2(Math.sin(turn), Math.cos(turn));
  row.push([tracks.x, cm(x)], [tracks.y, cm(y)], [tracks.angle, Math.round(angle / ANGLE)]);
}

function readBends(body, { bend, parts }, row) {
  parts.forEach((part, i) => {
    let now;
    if (part.closed) {
      const { x, y, angle } = bend.poseOf(part);
      now = [cm(x), cm(y), Math.round(angle / ANGLE)];
    } else {
      now = Array.from({ length: BEND_POINTS }, (_, k) => {
        const at = Math.round((k / (BEND_POINTS - 1)) * (part.points.length - 1));
        const p = part.points[at];
        const moved = moveBy(bend.poseOf(part, 1, pieceAt(part, at)), p);
        return [cm(moved.x - p.x), cm(moved.y - p.y)];
      }).flat();
    }
    if (!body.bends[i]) {
      if (now.every((value) => value === 0)) return;
      // It was straight until now.
      body.bends[i] = now.map(() => new Array(body.x.length).fill(0));
    }
    now.forEach((value, k) => row.push([body.bends[i][k], value]));
  });
}
