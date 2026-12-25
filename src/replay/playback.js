import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { appleIndexes } from '../core/goal.js';
import { buildLevel } from '../core/level.js';
import { createPhysics } from '../core/physics.js';
import { Bits } from '../ink/bits.js';
import { lightsOf } from '../art/darkness.js';
import { needsFire } from '../fire/fire.js';
import { FireArt } from '../fire/fireArt.js';
import { INKS } from '../ink/inks.js';
import { wear } from '../looks/worn.js';
import { BODY } from '../player/tuning.js';
import { levelScenery } from '../weather/things.js';
import { Weather } from '../weather/weather.js';
import { WeatherArt } from '../weather/weatherArt.js';
import { penArt } from '../visuals/sketch.js';
import { ANGLE, EVENTS, FRAME_RATE, TILT } from './format.js';
import { FireTrack } from './fireTrack.js';
import { Ghost } from './ghost.js';
import { InkTrack } from './inkTrack.js';
import { toPoints } from './shapes.js';
import { Timeline } from './timeline.js';
import { WaterTrack } from './waterTrack.js';

const BREAKS = ['snap', 'pop', 'crack'];
const SHELL = 0xb9ae97; // splinters of a cracked egg
const CATCH_UP = 6; // steps of water and wind in one drawn frame at most, when playing fast
const SLOSHING = 480; // frames of it before a moment that say how the water stands on a tipped page
const DRAWING_TIME_SCALE = 0.04; // makes the page go gray, as it does while playing

/**
 * Shows a saved run. Nothing is simulated: the physics world only lends its colliders to
 * the level's artwork, and never takes a step.
 */
export class Playback {
  playing = true;
  speed = 1;
  time = 0;
  #root = new THREE.Group();
  #erased = 0; // how many strokes of correction fluid have erased the ground
  #frame = 0;
  #events = 0; // how many have been played
  #jumped = true;
  #poses = new Map(); // where things were when the water was last worked out

  /** Builds everything out of sight. Throws if the run can't be shown. */
  constructor({ run, view, loop, visuals }) {
    this.run = run;
    this.view = view;
    this.loop = loop;
    this.visuals = visuals;
    this.timeline = new Timeline(run);
    this.duration = this.timeline.duration;
    this.physics = createPhysics(run.level);
    const { RAPIER, world } = this.physics;
    this.level = buildLevel(run.level, { RAPIER, world, physics: this.physics, scene: this.#root });
    this.weather = run.level.water || run.level.winds || run.level.drafts || run.level.ink.watercolor ? new Weather(run.level, -world.gravity.y) : null;
    this.weatherArt = this.weather || run.level.rain ? new WeatherArt(run.level, this.weather, this.level.root) : null;
    this.water = this.weather?.paint ? new WaterTrack(run, this.timeline, this.weather) : null;
    this.fire = needsFire(run.level) ? new FireTrack(run, (on, i) => this.#placesOf(on, i)) : null;
    if (this.fire && this.weather?.drafts) this.weather.drafts.isLit = (i) => !this.fire.hearths[i]?.out;
    this.fireArt = this.fire ? new FireArt(this.level.root, this.fire, { getWind: ({ x, y }) => this.weather?.air?.at(x, y).x ?? 0 }) : null;
    this.ghost = new Ghost({
      run,
      scene: this.#root,
      getSolids: () => this.level.solids,
      isUnderWater: (at) => this.weather?.isUnderWater(at) ?? false,
    });
    this.bits = new Bits(this.#root);
    this.ink = new InkTrack(run, this.timeline, this.#root, this.bits);
    this.pen = penArt();
    this.pen.rotation.z = -0.62;
    this.pen.visible = false;
    this.#root.add(this.pen);
  }

  /** What fire can be on: a drawing, a rope or a crate. */
  #placesOf(on, i) {
    if (on === 'body') return this.ink.bodyAt(i);
    return on === 'cord' ? this.ink.cordAt(i) : this.level.movers[i];
  }

  /** Put the replay on the page. */
  open() {
    wear(this.run.look);
    this.view.scene.add(this.#root);
    this.view.snap(this.ghost.position, this.level.bounds);
    this.visuals.openPage(this.level, this.physics);
  }

  /** Thousandths of a unit of ink used up to this moment. */
  get inkUsed() {
    const { stops } = this.timeline;
    return stops.reduce((sum, stop) => sum + (stop.line ?? stop.pour ?? stop.paint).spent * this.timeline.progressOf(stop, this.time), 0);
  }

  /** How far the page is tipped at this moment, in radians. */
  get tilt() {
    return this.tiltAt(this.timeline.locate(this.time).frame);
  }

  /** The same at a frame. */
  tiltAt = (frame) => {
    const { tilt } = this.run;
    if (!tilt) return 0;
    const i = Math.min(Math.floor(frame), tilt.length - 1);
    const next = Math.min(i + 1, tilt.length - 1);
    return (tilt[i] + (tilt[next] - tilt[i]) * (frame - i)) * TILT;
  };

  get ended() {
    return this.time >= this.duration;
  }

  /** The frame that is shown. It can lie between two. */
  get frame() {
    return this.#frame;
  }

  /** True while time goes on in it. */
  get isRunning() {
    return this.playing && !this.ended;
  }

  /** What the pen is doing, like Drawing.atWork. */
  get atWork() {
    const { stop } = this.isRunning ? this.timeline.locate(this.time) : {};
    if (!stop) return null;
    const pourer = stop.pour && (INKS[stop.pour.ink]?.fillOnly ? stop.pour.ink : 'bucket');
    return { tool: stop.line?.brush ?? stop.paint?.ink ?? pourer, at: this.pen.position };
  }

  /** How near the weakest glue is to tearing, from 0 to 1. */
  get strain() {
    return this.ink.strain;
  }

  toggle() {
    if (this.ended) this.seek(0);
    else this.playing = !this.playing;
  }

  /** Go to a time in seconds. Starting over also starts to play. */
  seek(time) {
    if (time <= 0) this.playing = true;
    this.time = Math.min(this.duration, Math.max(0, time));
    this.#jumped = true;
  }

  render(realDt) {
    const dt = this.playing ? realDt * this.speed : 0;
    this.time = Math.min(this.duration, this.time + dt);
    const { frame, stop, progress } = this.timeline.locate(this.time);
    const jumped = this.#jumped;
    const gameDt = jumped ? 0 : Math.max(0, frame - this.#frame) / FRAME_RATE;
    this.loop.targetTimeScale = stop ? DRAWING_TIME_SCALE : 1;

    if (jumped) this.#clearPage(frame);
    this.#playEvents(frame, jumped);
    if (jumped) this.ghost.jumpTo(frame);
    else this.ghost.advance(frame, gameDt);
    this.#erase();
    this.run.movers.forEach((tracks, i) => showMover(this.level.movers[i], tracks, frame));
    this.ink.show(this.time, frame, { stop, dt, jumped });
    this.#showPen(stop, progress);
    this.bits.update(gameDt);
    this.#showWeather(frame, gameDt, jumped);
    if (jumped) this.fireArt?.reset();
    this.fire?.show(frame, jumped);
    this.fireArt?.render(this.view, jumped ? 1 / 10 : gameDt);
    this.level.spooks.render(gameDt, this.ghost.position);
    this.level.look?.render(gameDt, this.ghost.position, this.fire ? lightsOf(this.fire) : [], !this.level.exit?.locked);
    this.level.render(gameDt);
    this.#openDoor(frame, realDt, jumped);
    if (jumped) this.view.snap(this.ghost.position, this.level.bounds);
    else this.view.follow(this.ghost.position, this.level.bounds, realDt * Math.max(1, this.speed), { still: Boolean(stop) });
    this.#frame = frame;
    this.#jumped = false;
  }

  dispose() {
    this.loop.targetTimeScale = 1;
    this.ink.dispose();
    this.bits.clear();
    this.ghost.dispose();
    this.weatherArt?.dispose();
    this.fireArt?.dispose();
    this.level.dispose();
    this.pen.traverse(({ geometry, material }) => {
      geometry?.dispose();
      material?.dispose();
    });
    this.#root.removeFromParent();
    this.physics.dispose();
  }

  /** After a jump, take away the splats and splinters of another moment. */
  #clearPage(frame) {
    this.bits.clear();
    if (this.#frame > 0) this.visuals.reset();
    if (frame < this.run.exit) this.level.exit.reset();
    for (const bookmark of this.level.bookmarks) bookmark.reset();
    for (const key of this.level.locks.keys) key.reset();
    for (const helmet of this.level.sea.helmets) helmet.reset();
  }

  #playEvents(frame, jumped) {
    const { events } = this.run;
    if (jumped) this.#events = events.filter(([at]) => at <= frame).length;
    for (; this.#events < events.length && events[this.#events][0] <= frame; this.#events++) {
      const [, type, a, b] = events[this.#events];
      if (!BREAKS.includes(EVENTS[type])) this.ghost.handle(type, a, b);
      else {
        const at = { x: a / 100, y: b / 100 };
        const isEgg = EVENTS[type] === 'crack';
        this.bits.spray(at, isEgg ? SHELL : INK, 9, 5);
        emit(EVENTS[type], isEgg ? at : { ...at, color: INK });
      }
    }
  }

  /** Erase the ground that correction fluid has covered by now. */
  #erase() {
    const { ground, solids } = this.level;
    const done = this.timeline.stops.filter((stop) => stop.paint?.ink === 'whiteout' && this.time >= stop.start + stop.length);
    if (done.length === this.#erased) return;
    if (done.length < this.#erased) {
      ground.reset();
      this.#erased = 0;
    }
    for (const { paint } of done.slice(this.#erased)) {
      // Loose pieces are cut where they lay at that moment.
      this.run.movers.forEach((tracks, i) => this.level.movers[i] && placeBody(this.level.movers[i].body, tracks, paint.at));
      ground.erase(toPoints(paint.points), paint.width / 100);
    }
    ground.settle();
    this.weather?.setGround(solids);
    this.#erased = done.length;
  }

  /** Water and wind aren't saved. They are worked out again from how everything moved. */
  #showWeather(frame, gameDt, jumped) {
    if (jumped) {
      this.weather?.reset();
      this.weatherArt?.reset();
      this.#poses.clear();
    }
    this.water?.show(this.time, frame, jumped);
    const steps = Math.min(CATCH_UP, Math.floor(frame) - Math.floor(this.#frame));
    if (this.weather && (steps > 0 || jumped)) {
      const things = [...this.ink.things, ...this.level.movers.filter(({ gone, spook }) => !gone && !spook).map(levelScenery)];
      const count = Math.max(1, steps);
      for (let i = 1; i <= count; i++) {
        const now = things.map((thing) => this.#onItsWay(thing, i / count));
        this.weather.lean(this.tiltAt(this.#frame + ((frame - this.#frame) * i) / count));
        this.weather.update(1 / FRAME_RATE, now);
        if (!this.water) continue;
        this.weather.flow(1 / FRAME_RATE, now);
        for (const flower of this.level.easter.flowers) flower.drink(this.weather.paint);
      }
      if (jumped) this.#slosh(frame);
      this.#poses = new Map(things.map(({ key, pose }) => [key, pose]));
    }
    this.weatherArt?.render(1, gameDt, this.view.camera.position, this.view);
  }

  /** After a jump, let the ponds run to where they were by then, if the page was just tipped. */
  #slosh(frame) {
    const { tilt } = this.run;
    const { pools } = this.weather;
    const first = Math.max(0, Math.floor(frame) - SLOSHING);
    if (!pools.length || !tilt?.slice(first, Math.floor(frame) + 1).some(Boolean)) return;
    for (const pool of pools) {
      for (let i = first; i <= frame; i++) {
        pool.lean(this.tiltAt(i));
        pool.settle();
        pool.update(1 / FRAME_RATE);
      }
    }
  }

  /** A thing part of the way from where it was drawn last. Water would slip through one that jumps. */
  #onItsWay(thing, share) {
    const { pose } = thing;
    const from = this.#poses.get(thing.key) ?? pose;
    const mix = (k) => from[k] + (pose[k] - from[k]) * share;
    return { ...thing, pose: { x: mix('x'), y: mix('y'), angle: from.angle + Math.atan2(Math.sin(pose.angle - from.angle), Math.cos(pose.angle - from.angle)) * share } };
  }

  #showPen(stop, progress) {
    this.pen.visible = Boolean(stop);
    if (!stop) return;
    if (stop.line) {
      const { tip } = this.ink.lineOf(stop);
      this.pen.position.set(tip.x, tip.y, 8);
      return;
    }
    if (stop.paint) {
      const { points } = stop.paint;
      const i = Math.min(points.length / 2 - 1, Math.floor((progress * points.length) / 2)) * 2;
      this.pen.position.set(points[i] / 100, points[i + 1] / 100, 8);
      return;
    }
    const body = this.ink.bodyAt(stop.pour.body);
    const [x, y] = stop.pour.blots.slice(-3);
    this.pen.visible = Boolean(body?.group.visible) && x !== undefined;
    if (!this.pen.visible) return;
    body.group.updateMatrixWorld();
    const at = body.group.localToWorld(new THREE.Vector3(x / 100, y / 100, 0));
    this.pen.position.set(at.x + 0.05 * Math.sin(progress * 40), at.y, 8);
  }

  /** Whether the player has been at a bookmark or key by a frame, which the replay may have jumped to. */
  #wasAt(place, frame, height = 0) {
    const { x, y } = this.run.player;
    for (let i = Math.min(Math.floor(frame), x.length - 1); i >= 0; i--) {
      if (place.isNear({ x: x[i] / 100, y: y[i] / 100 + height })) return true;
    }
    return false;
  }

  #openDoor(frame, realDt, jumped) {
    const { exit } = this.level;
    const { boulders = [], apples = [] } = this.run.level;
    const first = appleIndexes(this.run.level)[0] ?? 0;
    this.level.easter.replay(this.run, { apples: this.run.movers.slice(first, first + apples.length), giants: this.run.movers.slice(first - boulders.length, first) }, frame, jumped);
    this.level.easter.render(realDt, { ...this.ghost.position, facing: this.ghost.motor.facing });
    this.level.checkApples(({ art }) => art.position);
    exit.update(realDt, this.ghost.position);
    for (const bookmark of this.level.bookmarks) {
      if (!bookmark.isReached && this.#wasAt(bookmark, frame, -BODY.halfHeight)) bookmark.reach();
      bookmark.update(realDt);
    }
    const { locks } = this.level;
    for (const key of locks.keys) if (!key.isTaken && this.#wasAt(key, frame)) key.take();
    const { sea } = this.level;
    for (const helmet of sea.helmets) if (!helmet.isTaken && this.#wasAt(helmet, frame)) helmet.take();
    this.ghost.diver = sea.isDiver;
    sea.render(this.isRunning ? realDt * this.speed : 0);
    locks.render(realDt, { ...this.ghost.position, facing: this.ghost.motor.facing });
    const leaving = frame >= this.run.exit && Math.abs(this.ghost.position.x - exit.x) < 0.12;
    if (leaving) exit.shut();
    this.ghost.figure.mesh.visible = !this.ghost.gone && !(leaving && exit.isShut);
  }
}

function placeBody(body, { x, y, angle }, frame) {
  body.setTranslation({ x: x[frame] / 100, y: y[frame] / 100 }, false);
  body.setRotation(angle[frame] * ANGLE, false);
}

function showMover(mover, { x, y, angle, r }, frame) {
  if (!mover) return;
  const { art } = mover;
  const i = Math.floor(frame);
  const next = Math.min(i + 1, x.length - 1);
  const mix = (track) => track[i] + (track[next] - track[i]) * (frame - i);
  art.position.x = mix(x) / 100;
  art.position.y = mix(y) / 100;
  art.rotation.z = mix(angle) * ANGLE;
  if (r) mover.show?.(mix(r) / 100);
}
