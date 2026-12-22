import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { buildLevel } from '../core/level.js';
import { createPhysics } from '../core/physics.js';
import { Bits } from '../ink/bits.js';
import { levelScenery } from '../weather/things.js';
import { Weather } from '../weather/weather.js';
import { WeatherArt } from '../weather/weatherArt.js';
import { penArt } from '../visuals/sketch.js';
import { ANGLE, EVENTS, FRAME_RATE, TILT } from './format.js';
import { GlueTrack } from './glueTrack.js';
import { PAINT_ART } from './paintArt.js';
import { Ghost } from './ghost.js';
import { InkBody, InkCord, InkLine } from './inkBody.js';
import { toPoints } from './shapes.js';
import { Timeline } from './timeline.js';
import { WaterTrack } from './waterTrack.js';

const SNAP = EVENTS.indexOf('snap');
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
  #bodies = new Map(); // artwork by number, made when it is first needed
  #lines = new Map();
  #cords = new Map();
  #paints = new Map();
  #glue;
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
    this.capacity = Object.values(run.level.ink).reduce((a, b) => a + b, 0) * 1000;
    this.physics = createPhysics();
    const { RAPIER, world } = this.physics;
    this.level = buildLevel(run.level, { RAPIER, world, physics: this.physics, scene: this.#root });
    this.#glue = new GlueTrack(run, this.timeline, this.#root);
    this.weather = run.level.water || run.level.winds || run.level.ink.watercolor ? new Weather(run.level, -world.gravity.y) : null;
    this.weatherArt = this.weather || run.level.rain ? new WeatherArt(run.level, this.weather, this.level.root) : null;
    this.water = this.weather?.paint ? new WaterTrack(run, this.timeline, this.weather) : null;
    this.ghost = new Ghost({
      run,
      scene: this.#root,
      getSolids: () => this.level.solids,
      isUnderWater: (at) => this.weather?.isUnderWater(at) ?? false,
    });
    this.bits = new Bits(this.#root);
    this.pen = penArt();
    this.pen.rotation.z = -0.62;
    this.pen.visible = false;
    this.#root.add(this.pen);
  }

  /** Put the replay on the page. */
  open() {
    this.view.scene.add(this.#root);
    this.view.snap(this.ghost.position, this.level.bounds);
    this.visuals.openPage(this.level, this.physics);
  }

  /** Share of the ink that is left at this moment. */
  get inkLeft() {
    const { stops } = this.timeline;
    const spent = stops.reduce((sum, stop) => sum + (stop.line ?? stop.pour ?? stop.paint).spent * this.timeline.progressOf(stop, this.time), 0);
    return Math.max(0, 1 - spent / this.capacity);
  }

  /** How far the page is tipped at this moment, in radians. */
  get tilt() {
    return this.#tiltAt(this.timeline.locate(this.time).frame);
  }

  #tiltAt(frame) {
    const { tilt } = this.run;
    if (!tilt) return 0;
    const i = Math.min(Math.floor(frame), tilt.length - 1);
    const next = Math.min(i + 1, tilt.length - 1);
    return (tilt[i] + (tilt[next] - tilt[i]) * (frame - i)) * TILT;
  }

  get ended() {
    return this.time >= this.duration;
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
    this.run.movers.forEach((tracks, i) => showMover(this.level.movers[i]?.art, tracks, frame));
    this.#showBodies(frame, dt, jumped);
    this.#showCords(frame);
    this.#showPaints(frame, jumped ? Infinity : dt);
    this.#showLines(frame, stop);
    this.#showPen(stop, progress);
    this.bits.update(gameDt);
    this.#showWeather(frame, gameDt, jumped);
    this.#openDoor(frame, realDt);
    if (jumped) this.view.snap(this.ghost.position, this.level.bounds);
    else this.view.follow(this.ghost.position, this.level.bounds, realDt * Math.max(1, this.speed), { still: Boolean(stop) });
    this.#frame = frame;
    this.#jumped = false;
  }

  dispose() {
    this.loop.targetTimeScale = 1;
    for (const art of [...this.#bodies.values(), ...this.#lines.values(), ...this.#cords.values(), ...this.#paints.values(), this.#glue]) art.dispose();
    this.bits.clear();
    this.ghost.dispose();
    this.weatherArt?.dispose();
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
  }

  #playEvents(frame, jumped) {
    const { events } = this.run;
    if (jumped) this.#events = events.filter(([at]) => at <= frame).length;
    for (; this.#events < events.length && events[this.#events][0] <= frame; this.#events++) {
      const [, type, a, b] = events[this.#events];
      if (type !== SNAP) this.ghost.handle(type, a, b);
      else {
        const at = { x: a / 100, y: b / 100 };
        this.bits.spray(at, INK, 9, 5);
        emit('snap', { ...at, color: INK });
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

  #showBodies(frame, dt, jumped) {
    const progressOf = (stop) => this.timeline.progressOf(stop, this.time);
    this.run.bodies.forEach((saved, i) => {
      const shown = frame >= saved.from && frame < saved.to;
      let body = this.#bodies.get(i);
      if (!shown) {
        if (body?.group.visible && !jumped && frame >= saved.to) this.#dissolve(body);
        if (body) body.group.visible = false;
        return;
      }
      if (!body) {
        const pours = this.timeline.stops.filter(({ pour }) => pour?.body === i);
        const fresh = !jumped && this.run.lines.some(({ until }) => until === saved.from);
        body = new InkBody(saved, pours, fresh);
        this.#root.add(body.group);
        this.#bodies.set(i, body);
      }
      body.group.visible = true;
      body.show(frame, progressOf);
      body.dry(jumped ? Infinity : dt);
    });
  }

  /** A drawing that ends while no other takes its place has met a coffee stain, left the page or was erased. */
  #dissolve(body) {
    const { to } = body.saved;
    if (to >= this.run.frames || this.run.bodies.some(({ from }) => from === to)) return;
    if (this.run.paints.some(({ ink, at }) => ink === 'whiteout' && at === to - 1)) return;
    for (const at of body.outline) this.bits.spray(at, INK, 1, 1.5);
  }

  #showCords(frame) {
    this.run.cords.forEach((saved, i) => {
      let cord = this.#cords.get(i);
      if (frame < saved.from || frame >= saved.to) {
        cord?.dispose();
        this.#cords.delete(i);
        return;
      }
      if (!cord) {
        this.#cords.set(i, (cord = new InkCord(saved)));
        this.#root.add(cord.art.group);
      }
      cord.show(frame);
    });
  }

  #showPaints(frame, dt) {
    this.#glue.show(this.time, frame, dt);
    this.timeline.stops.forEach((stop, i) => {
      if (!stop.paint) return;
      let art = this.#paints.get(i);
      const { paint } = stop;
      const shown = this.time >= stop.start && frame < Math.max(paint.until, paint.at + 1);
      if (!shown || !PAINT_ART[paint.ink]) {
        art?.dispose();
        this.#paints.delete(i);
        return;
      }
      if (!art) {
        art = PAINT_ART[paint.ink](paint);
        this.#root.add(art.group);
        this.#paints.set(i, art);
      }
      const left = paint.until < this.run.frames ? (paint.until - frame) / FRAME_RATE : Infinity;
      art.show(this.timeline.progressOf(stop, this.time), { dt, left });
    });
  }

  #showLines(frame, stop) {
    this.timeline.stops.forEach((other, i) => {
      if (!other.line) return;
      const shown = other === stop || (this.time >= other.start && frame < other.line.until);
      let line = this.#lines.get(i);
      if (!shown) {
        line?.dispose();
        this.#lines.delete(i);
        return;
      }
      if (!line) {
        line = new InkLine(other.line);
        this.#root.add(line.art.group);
        this.#lines.set(i, line);
      }
      line.show(this.timeline.progressOf(other, this.time));
    });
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
      const drawn = [...this.#bodies.values()].filter(({ group }) => group.visible).map(({ thing }) => thing);
      const things = [...drawn, ...this.level.movers.filter(({ gone }) => !gone).map(levelScenery)];
      const count = Math.max(1, steps);
      for (let i = 1; i <= count; i++) {
        const now = things.map((thing) => this.#onItsWay(thing, i / count));
        this.weather.lean(this.#tiltAt(this.#frame + ((frame - this.#frame) * i) / count));
        this.weather.update(1 / FRAME_RATE, now);
        if (this.water) this.weather.flow(1 / FRAME_RATE, now);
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
        pool.lean(this.#tiltAt(i));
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
      const { tip } = this.#lines.get(this.timeline.stops.indexOf(stop));
      this.pen.position.set(tip.x, tip.y, 8);
      return;
    }
    if (stop.paint) {
      const { points } = stop.paint;
      const i = Math.min(points.length / 2 - 1, Math.floor((progress * points.length) / 2)) * 2;
      this.pen.position.set(points[i] / 100, points[i + 1] / 100, 8);
      return;
    }
    const body = this.#bodies.get(stop.pour.body);
    const [x, y] = stop.pour.blots.slice(-3);
    this.pen.visible = Boolean(body?.group.visible) && x !== undefined;
    if (!this.pen.visible) return;
    body.group.updateMatrixWorld();
    const at = body.group.localToWorld(new THREE.Vector3(x / 100, y / 100, 0));
    this.pen.position.set(at.x + 0.05 * Math.sin(progress * 40), at.y, 8);
  }

  #openDoor(frame, realDt) {
    const { exit } = this.level;
    exit.update(realDt, this.ghost.position);
    const leaving = frame >= this.run.exit && Math.abs(this.ghost.position.x - exit.x) < 0.12;
    if (leaving) exit.shut();
    this.ghost.figure.mesh.visible = !this.ghost.gone && !(leaving && exit.isShut);
  }
}

function placeBody(body, { x, y, angle }, frame) {
  body.setTranslation({ x: x[frame] / 100, y: y[frame] / 100 }, false);
  body.setRotation(angle[frame] * ANGLE, false);
}

function showMover(art, { x, y, angle }, frame) {
  if (!art) return;
  const i = Math.floor(frame);
  const next = Math.min(i + 1, x.length - 1);
  const mix = (track) => track[i] + (track[next] - track[i]) * (frame - i);
  art.position.x = mix(x) / 100;
  art.position.y = mix(y) / 100;
  art.rotation.z = mix(angle) * ANGLE;
}
