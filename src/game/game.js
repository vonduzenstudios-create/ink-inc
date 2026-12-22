import { buildLevel } from '../core/level.js';
import { createPhysics } from '../core/physics.js';
import { Drawing } from '../ink/drawing.js';
import { PlayerInput } from '../player/input.js';
import { Player } from '../player/player.js';
import { BODY } from '../player/tuning.js';
import { Visuals } from '../visuals/index.js';
import { drawnThing, levelThing } from '../weather/things.js';
import { Weather } from '../weather/weather.js';
import { WeatherArt } from '../weather/weatherArt.js';
import { gradeFor } from './grade.js';
import { Header } from './header.js';
import { Progress } from './progress.js';
import { Report } from './report.js';

const HURT_SECONDS = 0.45;
const WADE = 0.35; // how deep the player can get their feet wet, such as from a wave over the deck
const FALL_ROOM = 3; // how far below the level the player can fall

/** Runs one level at a time: loading, falling and thorns, reaching the exit, and grading. */
export class Game {
  constructor({ view, loop, levels }) {
    this.view = view;
    this.loop = loop;
    this.levels = levels;
    this.visuals = new Visuals({ view, loop, getPlayer: () => this.player });
    this.progress = new Progress();
    this.header = new Header({
      levels,
      progress: this.progress,
      onPick: (i) => this.turnTo(i),
      onRestart: () => this.restart(),
    });
    this.report = new Report({ onRetry: () => this.restart(), onNext: () => this.next() });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyR') this.restart();
      if (e.code === 'Enter' && this.report.isOpen) {
        e.preventDefault(); // or it would also press a focused button
        this.next();
      }
    });
  }

  /** Replace the current level with another one. Everything happens before this returns. */
  load(index) {
    this.#unload();
    this.index = index;
    const data = this.levels[index];
    this.physics = createPhysics();
    const { RAPIER, world } = this.physics;
    const { scene } = this.view;
    this.level = buildLevel(data, { RAPIER, world, physics: this.physics, scene });
    const { bounds, ink, spawn } = this.level;
    this.weather = data.water || data.winds ? new Weather(data, -world.gravity.y) : null;
    this.weatherArt = data.water || data.winds || data.rain ? new WeatherArt(data, this.weather, this.level.root) : null;
    this.input = new PlayerInput();
    this.player = new Player({
      RAPIER, world, scene, spawn, bottom: -Infinity,
      isAfloat: (body) => this.weather?.isAfloat(body) ?? false,
      input: { read: () => this.#readInput(), dispose: () => this.input.dispose() },
    });
    this.drawing = new Drawing({
      physics: this.physics, view: this.view, loop: this.loop, ink, killY: bounds.bottom - 10,
      getPlayerCollider: () => this.player.collider,
      stepPlayerOver: (points, radius) => this.player.stepOver(points, radius),
      onSelect: (tool) => this.visuals.cursor.set(tool),
    });
    this.#start();
    this.visuals.openPage(this.level, this.physics);
  }

  /** Put the level back to how it began. */
  restart() {
    this.level.reset();
    this.player.reset();
    this.drawing.reset();
    this.weather?.reset();
    this.weatherArt?.reset();
    this.visuals.reset();
    this.#start();
  }

  next() {
    if (this.index + 1 < this.levels.length) this.turnTo(this.index + 1);
  }

  /** Turn the page to another level. It can be played while the old page is still turning. */
  turnTo(index) {
    this.visuals.turnPage(() => this.load(index));
  }

  /** Just before each physics step. */
  fixedUpdate(dt) {
    if (this.state === 'hurt') {
      this.hurtTime -= dt;
      if (this.hurtTime <= 0) this.#comeBack();
    }
    if (this.state !== 'hurt') this.player.fixedUpdate(dt);
    this.weather?.update(dt, [...this.drawing.strokes.map(drawnThing), ...this.level.movable.map(levelThing)]);
    this.drawing.fixedUpdate(dt);
    this.physics.step(dt);
    const { stains } = this.level;
    if (stains.length) this.drawing.dissolve(stains.map((stain) => stain.collider));
    this.visuals.fixedUpdate();
    if (this.state === 'play') this.#check();
  }

  render(alpha, realDt) {
    this.physics.render(alpha);
    this.player.render(alpha);
    this.drawing.render(alpha, realDt);
    this.weatherArt?.render(alpha, realDt * this.loop.timeScale, this.view.camera.position, this.view);
    this.visuals.render(alpha, realDt);
    const { exit } = this.level;
    exit?.update(realDt, this.player.position);
    if (this.state === 'leaving') this.#leave();
    // Hold the page still under the pen.
    if (!this.drawing.drawing) this.view.follow(this.player.position, this.level.bounds, realDt);
  }

  get #feet() {
    const { x, y } = this.player.body.translation();
    return { x, y: y - BODY.halfHeight };
  }

  #start() {
    this.state = 'play';
    this.drawing.enabled = true;
    this.player.figure.mesh.visible = true;
    this.report.hide();
    this.header.show(this.index);
    this.view.snap(this.player.position, this.level.bounds);
  }

  #check() {
    const { exit, thorns, bounds } = this.level;
    const feet = this.#feet;
    const rim = this.drawing.rimAround(this.player.body.translation());
    if (this.weather?.isWet({ x: feet.x, y: feet.y + WADE })) {
      this.weather.splashAt(feet.x, Math.max(3, -this.player.motor.velocity.y));
      this.#hurt();
    } else if (feet.y < bounds.bottom - FALL_ROOM || thorns.some((bed) => bed.hurts(feet, rim))) this.#hurt();
    else if (exit?.contains(feet) && this.player.motor.state === 'ground') this.#finish();
  }

  /** The player bursts into ink and starts over. Drawings and used ink stay as they are. */
  #hurt() {
    this.state = 'hurt';
    this.hurtTime = HURT_SECONDS;
    const { x, y } = this.#feet;
    this.player.puffs.burst(x, y + 0.5, 1.2);
    this.player.puffs.burst(x, y + 1, 0.8);
    this.player.figure.mesh.visible = false;
    this.player.body.setLinvel({ x: 0, y: 0 }, true);
  }

  #comeBack() {
    this.state = 'play';
    this.player.reset();
    this.player.figure.mesh.visible = true;
  }

  #finish() {
    this.state = 'leaving';
    this.drawing.enabled = false;
    this.share = this.drawing.reserves.share;
  }

  /** The player steps to the middle of the doorway, then the door shuts behind them. */
  #leave() {
    const { exit } = this.level;
    if (Math.abs(this.player.position.x - exit.x) < 0.12) exit.shut();
    if (!exit.isShut) return;
    this.state = 'done';
    this.player.figure.mesh.visible = false;
    const { id } = this.levels[this.index];
    const isRecord = this.progress.record(id, this.share);
    this.header.show(this.index);
    this.report.show({
      ...gradeFor(this.share),
      share: this.share,
      best: this.progress.best(id),
      isRecord,
      hasNext: this.index + 1 < this.levels.length,
    });
  }

  /** The real controls, until the player reaches the exit and walks in by themselves. */
  #readInput() {
    const input = this.input.read();
    if (this.state === 'play') return input;
    const off = this.state === 'leaving' ? this.level.exit.x - this.player.body.translation().x : 0;
    return {
      x: Math.abs(off) < 0.08 ? 0 : Math.sign(off),
      up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false,
    };
  }

  #unload() {
    if (!this.level) return;
    this.drawing.dispose();
    this.player.dispose();
    this.weatherArt?.dispose();
    this.level.dispose();
    this.physics.dispose();
  }
}
