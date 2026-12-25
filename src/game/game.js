import { lightsOf } from '../art/darkness.js';
import { createCatalog } from '../catalog/index.js';
import { buildLevel } from '../core/level.js';
import { FIXED_DT } from '../core/loop.js';
import { emit, on, quietly } from '../core/events.js';
import { Crush } from '../deaths/crush.js';
import { PageFold } from '../fold/pageFold.js';
import { DEATHS, SKIP_AFTER } from '../deaths/index.js';
import { crossing } from '../deaths/drops.js';
import { createPhysics } from '../core/physics.js';
import { showTilt, Tilt } from '../core/tilt.js';
import { lightsFor } from '../fire/blast.js';
import { Fire, needsFire } from '../fire/fire.js';
import { FireArt } from '../fire/fireArt.js';
import { Drawing } from '../ink/drawing.js';
import { readContacts } from '../ink/contacts.js';
import { brushesOf } from '../ink/inks.js';
import { whiteout } from '../ink/whiteout.js';
import { PlayerInput } from '../player/input.js';
import { Player } from '../player/player.js';
import { BODY } from '../player/tuning.js';
import { Race } from '../race/race.js';
import { resultOf, Sign } from '../race/sign.js';
import { Controls } from '../replay/controls.js';
import { decode, encode } from '../replay/format.js';
import { Playback } from '../replay/playback.js';
import { Recorder } from '../replay/recorder.js';
import { createScores } from '../scores/index.js';
import { capacityOf, inkUsed, scoreOf } from '../scores/rules.js';
import { Sound } from '../sound/index.js';
import { StartMenu } from '../story/menu.js';
import { Theater } from '../story/theater.js';
import { Unlocks } from '../unlocks/index.js';
import { LessonCard } from '../unlocks/lessonCard.js';
import { Visuals } from '../visuals/index.js';
import { Watercolor } from '../ink/watercolor.js';
import { drawnThing, levelThing } from '../weather/things.js';
import { Weather } from '../weather/weather.js';
import { WeatherArt } from '../weather/weatherArt.js';
import { Contents } from './contents.js';
import { gradeFor } from './grade.js';
import { Progress } from './progress.js';
import { Report } from './report.js';
import { TiltDial } from './tiltDial.js';
import { leftOut } from '../ink/mouseTools.js';
import { Toolbar } from './toolbar.js';

const WADE = 0.35; // how deep the player can get their feet wet, such as from a wave over the deck
const SOAKED = 0.5; // seconds the player can stand in painted water deeper than that, so a splash is harmless
const DEEP = 3; // metres of water under the player that make a difference to how they sink
const FALL_ROOM = 3; // how far below the level the player can fall
const SETTLING = 30; // physics steps in which the player comes to rest on the ground before a new game shows

/** Runs one level at a time: loading, falling and thorns, reaching the exit, and grading. */
export class Game {
  /** The last finished run as saved bytes: a promise, which gives null if it was too long to save. */
  replay = null;
  /** The replay on the screen, if any. */
  watching = null;
  /** The ghost that the player races against, if any. It stays until they pick another level or send it away. */
  race = null;
  /** While a page is being made (see src/maker), what is called for every drawn frame: update(realDt). The game stands still then. */
  maker = null;

  /**
   * @param isOwn whether the level is a page that a player made. Those have no board, pay no points and keep no best run
   * @param hasMenu whether there is a start menu to go to, as in the real game but not on test pages or pages of players
   */
  constructor({ view, loop, levels, chapters = null, isOwn = false, hasMenu = false }) {
    this.view = view;
    this.loop = loop;
    this.levels = levels;
    this.isOwn = isOwn;
    this.visuals = new Visuals({ view, loop, getPlayer: () => this.watching?.ghost ?? this.player });
    this.recorder = new Recorder(this);
    this.crush = new Crush();
    this.progress = isOwn ? new Progress(null) : new Progress();
    // Boards only take runs with a replay.
    this.scores = isOwn || levels.some(({ ink }) => ink.fold) ? null : createScores({
      levels,
      onWatch: (level, { name, replay }, reopen) => this.watch(replay, { name, onClose: reopen }),
      onRace: async (level, { name, replay }) => this.startRace(await decode(replay), name),
    });
    this.catalog = createCatalog({
      levels,
      progress: this.progress,
      isShown: () => !this.watching,
      onBests: () => this.bar.show(this.index),
    });
    /** Explains each new tool before the first level that has it. */
    this.unlocks = new Unlocks(this, chapters);
    this.contents = new Contents({
      chapters: chapters ?? [{ name: 'Levels', levels }],
      progress: this.progress,
      onPick: (i) => (this.menu?.isOpen ? this.menu.start(i) : this.turnTo(i)),
      getLessons: () => this.unlocks.had,
      onLesson: (lesson) => {
        const show = () => this.unlocks.again(lesson, () => this.turnTo(this.index));
        if (this.menu?.isOpen) this.menu.leaveFor(show);
        else show();
      },
      onMenu: hasMenu && (() => this.openMenu()),
    });
    this.bar = new Toolbar({
      levels,
      progress: this.progress,
      onContents: () => this.contents.open(this.index),
      onUndo: () => this.undo(),
      onRestart: () => this.restart(),
      onCatalog: () => this.catalog.open(),
      onBoard: this.scores && (() => this.scores.open(this.levels[this.index])),
    });
    this.raceSign = new Sign({ parent: this.bar.heading, onStop: () => this.stopRace() });
    this.report = new Report({ stage: view.stage, onRetry: () => this.restart(), onNext: () => this.next(), onWatch: () => this.#watchOwn() });
    this.sound = new Sound(this);
    /** Shows scenes in the place of the game, which holds still meanwhile. */
    this.theater = new Theater({ view, getSound: () => this.sound });
    this.menu = hasMenu ? new StartMenu(this) : null;
    on('ground', ({ solids }) => solids === this.level?.solids && this.#onGround());
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (!e.repeat) this.undo();
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyR') this.restart();
      if (e.code === 'Escape' && !this.watching && !this.drawing.drawing && !document.querySelector('dialog[open]')) this.openMenu();
      if (e.code === 'Enter' && this.report.isOpen) {
        e.preventDefault(); // or it would also press a focused button
        this.next();
      }
    });
  }

  /** Replace the current level with another one. Everything happens before this returns. */
  load(index) {
    this.#unload();
    this.catalog.dress();
    this.index = index;
    const data = this.levels[index];
    if (this.race && !this.race.isOn(data)) this.stopRace();
    this.physics = createPhysics(data);
    const { RAPIER, world } = this.physics;
    const { scene } = this.view;
    this.level = buildLevel(data, { RAPIER, world, physics: this.physics, scene });
    this.fold = data.ink.fold ? new PageFold(this) : null;
    const { bounds, ink, spawn } = this.level;
    /** Lets the player tip the page, in levels that have `tilt`. */
    this.tilt = data.tilt ? new Tilt(data.tilt, this.physics) : null;
    this.dial = this.tilt && new TiltDial(this.tilt, this.view.stage);
    this.weather = data.water || data.winds || data.drafts || data.ink.helium || data.ink.watercolor ? new Weather(data, -world.gravity.y) : null;
    this.weatherArt = data.water || data.winds || data.drafts || data.rain || data.ink.watercolor ? new WeatherArt(data, this.weather, this.level.root) : null;
    this.input = new PlayerInput();
    this.player = new Player({
      RAPIER, world, scene, spawn, bottom: -Infinity, gravity: this.physics.gravity,
      findRope: (hands, reach) => this.drawing.cords.within(hands, reach),
      isAfloat: (body) => this.weather?.isAfloat(body) ?? false,
      getSolids: () => this.level.solids,
      isUnderWater: (at) => this.weather?.isUnderWater(at) ?? false,
      input: { read: () => this.#readInput(), dispose: () => this.input.dispose() },
    });
    this.drawing = new Drawing({
      physics: this.physics, view: this.view, loop: this.loop, bar: this.bar, ink, killY: bounds.bottom - 10,
      brushes: brushesOf(data), holds: data.holds, missing: leftOut(this.levels, index),
      getMotor: () => (this.state === 'hurt' ? null : this.player.motor),
      getWeather: () => this.weather,
      getMovers: () => this.level.movers,
      solids: this.level.solids,
      tools: {
        whiteout: whiteout(() => this.level.ground),
        fold: (kit) => this.fold.tool(kit),
        watercolor: (kit) => new Watercolor({ ...kit, view: this.view, getPaint: () => this.weather.paint }),
      },
      getPlayerCollider: () => this.player.collider,
      stepPlayerOver: (points, radius) => this.player.stepOver(points, radius),
      onSelect: (tool) => this.visuals.cursor.set(tool),
    });
    this.fire = needsFire(data)
      ? new Fire(data, { drawing: this.drawing, movers: this.level.movers, getWeather: () => this.weather, burnUp: (crate) => this.#burnUp(crate), cannons: this.level.sea.cannons })
      : null;
    this.level.locks.hearths = this.fire?.hearths ?? [];
    if (this.fire && this.weather?.drafts) this.weather.drafts.isLit = (i) => !this.fire.hearths[i]?.out;
    this.fireArt = this.fire ? new FireArt(this.level.root, this.fire, { getWind: ({ x, y }) => this.weather?.air?.at(x, y).x ?? 0 }) : null;
    this.#start();
    this.unlocks.point(this.bar.tools);
    this.visuals.openPage(this.level, this.physics);
    this.fold?.start();
  }

  /** Put the level back to how it began. */
  restart() {
    if (this.watching) {
      this.stopWatching();
      return;
    }
    emit('restart');
    this.fold?.reset();
    this.level.reset();
    this.player.body.setEnabled(true);
    this.player.spawn = { ...this.level.spawn };
    this.player.reset();
    this.player.deaths.clear();
    this.drawing.reset();
    this.tilt?.reset();
    this.weather?.reset();
    this.weatherArt?.reset();
    this.fire?.reset();
    this.fireArt?.reset();
    this.visuals.reset();
    this.#start();
  }

  /** Take back the last sketch, in plan mode. */
  undo() {
    if (!this.#canUndo) return;
    this.drawing.undo();
    emit('undo');
  }

  get #canUndo() {
    return !this.watching && this.drawing.canUndo;
  }

  /** Go to the page where players make their own levels. It is one of its own, because it has its own list of levels. */
  openMaker() {
    location.assign(`${location.pathname}?make`);
  }

  next() {
    if (this.index + 1 < this.levels.length) this.turnTo(this.index + 1);
  }

  /** Go to the start menu. The level waits there as it is, with its clock, until the player comes back to it. */
  openMenu() {
    if (!this.menu || this.menu.isOpen) return;
    if (this.watching) this.load(this.index);
    this.menu.open({ hasRun: true });
  }

  /**
   * Turn the page to another level. It can be played while the old page is still turning. If the level
   * is the first one with a new tool, that is explained before.
   */
  turnTo(index) {
    const lesson = this.race ? null : this.unlocks.due(this.levels[index]);
    if (lesson) {
      this.unlocks.teach(lesson, () => this.turnTo(index));
      this.index = index;
      return;
    }
    this.visuals.turnPage(() => this.load(index));
    this.#keepPlace(index);
  }

  /**
   * Begin again at the first level, which is ready when this returns, on a page that is still blank.
   * Best scores, points and everything that was bought stay.
   */
  startOver() {
    this.stopRace();
    this.load(0);
    this.#keepPlace(0);
    // They stand on the ground from the first picture on, instead of landing.
    quietly(() => {
      for (let i = 0; i < SETTLING; i++) {
        this.player.fixedUpdate(FIXED_DT);
        this.physics.step(FIXED_DT);
        this.player.render(1);
      }
    });
  }

  /** Continue in the start menu goes here. */
  #keepPlace(index) {
    if (this.menu) this.progress.place = this.levels[index].id;
  }

  /**
   * Show a saved run on a new page, from the bytes that were saved. Rejects if they are no valid
   * replay, and then nothing changes. onClose is called when the player closes the replay.
   */
  async watch(bytes, { name = 'Replay', isOwn = false, onClose = () => {} } = {}) {
    const run = await decode(bytes);
    const index = this.levels.findIndex(({ id }) => id === run.level.id);
    const onRace = index >= 0 && (() => this.startRace(run, isOwn ? null : name));
    this.#play(run, (playback) => new Controls(playback, { name, onRace, onClose: () => this.stopWatching() }), () => {
      if (index >= 0) this.index = index;
      this.onStopWatching = onClose;
    });
  }

  /** Show on a new page how a tool works (see src/unlocks). onClose is called when the player has seen enough. */
  demonstrate(run, lesson, onClose) {
    let isOver = false;
    const close = () => {
      if (!isOver) onClose();
      isOver = true;
    };
    this.#play(run, (playback) => new LessonCard(playback, { lesson, stage: this.view.stage, isReady: () => !this.visuals.sketch.running, onClose: close }));
  }

  /** Turn the page to a decoded run, with something to control it with. onOpen is called once the old page is gone. */
  #play(run, makeControls, onOpen = () => {}) {
    const playback = new Playback({ run, view: this.view, loop: this.loop, visuals: this.visuals });
    this.visuals.turnPage(() => {
      this.#unload();
      this.onStopWatching = () => {};
      onOpen();
      this.watching = playback;
      this.controls = makeControls(playback);
      this.race?.hide();
      this.raceSign.show(null);
      this.report.hide();
      this.bar.show(this.index);
      this.bar.showTime(null);
      this.sound.reset();
      playback.open();
    });
  }

  /** Close the replay and go to its level, ready to play. */
  stopWatching() {
    if (!this.watching) return;
    if (this.controls.close) {
      this.controls.close(); // a lesson knows where to go on
      return;
    }
    const { onStopWatching } = this;
    this.turnTo(this.index);
    onStopWatching();
  }

  /**
   * Race against a decoded run, as a ghost that starts over whenever the player does.
   * @param name whose run it is, or null for the player's own
   */
  startRace(run, name) {
    this.stopRace();
    const index = this.levels.findIndex(({ id }) => id === run.level.id);
    this.race = new Race({
      run, name, view: this.view,
      getLevel: () => this.level,
      isUnderWater: (at) => this.weather?.isUnderWater(at) ?? false,
    });
    this.race.hide();
    if (this.watching || index !== this.index) this.turnTo(index);
    else this.restart();
  }

  /** Send the ghost away. The player's own run goes on. */
  stopRace() {
    this.race?.dispose();
    this.race = null;
    this.raceSign.show(null);
  }

  async #watchOwn() {
    const bytes = await this.replay;
    if (bytes) await this.watch(bytes, { name: 'Your run', isOwn: true });
  }

  /**
   * Call at the start of every drawn frame. The clock runs on real time, so it doesn't slow down
   * while the player draws or stand still while they plan. It starts with the first move, ink or
   * plan, so looking at the level is free.
   */
  beginFrame(realDt) {
    if (this.watching || this.maker || this.theater.isOn) return;
    const { isPlanning, reserves } = this.drawing;
    if (isPlanning) this.input.read(); // or a jump would wait until time goes on
    if (this.state !== 'play' && this.state !== 'hurt') return;
    this.hasBegun ||= isPlanning || reserves.share < 1;
    if (!this.hasBegun) return;
    this.clock += realDt;
    this.bar.showTime(this.clock);
  }

  /** Just before each physics step. */
  fixedUpdate(dt) {
    if (this.watching || this.maker || this.theater.isOn) return;
    if (this.tilt) {
      this.tilt.update(dt, this.state === 'hurt' ? 0 : this.lean);
      this.weather?.lean(this.tilt.angle);
    }
    if (this.state === 'hurt') {
      this.hurtTime += dt;
      const skipped = this.#pressed() && this.hurtTime > SKIP_AFTER;
      if (skipped || this.hurtTime >= this.hurtSeconds) this.#comeBack();
      else if (this.lingers) this.player.fixedUpdate(dt);
      else this.player.wait(dt);
    }
    if (this.state !== 'hurt') this.player.fixedUpdate(dt);
    if (this.hasBegun) this.steps++;
    this.weather?.update(dt, this.#things);
    this.drawing.fixedUpdate(dt);
    if (this.state === 'play') this.crush.before(this.physics.world);
    this.level.easter.brace(dt);
    this.level.locks.fixedUpdate(dt, this.state === 'play' ? this.player.motor : null);
    this.level.sea.fixedUpdate(dt, this.state === 'play' ? this.player.motor : null, () => [...this.level.movers.filter(({ gone }) => !gone), ...this.drawing.strokes].map(({ body }) => body));
    this.player.diver = this.level.sea.isDiver;
    this.level.act(dt, { motor: this.state === 'play' ? this.player.motor : null, isHurt: this.state === 'hurt', start: this.player.spawn, fire: this.fire });
    for (const { ship } of this.level.ships) ship.fly(dt, this.state === 'play' ? this.player.motor : null);
    this.level.spooks.fixedUpdate(dt, this.state === 'play' ? this.player.motor : null, {
      hasBegun: this.hasBegun,
      lights: this.level.spooks.list.length && this.fire ? lightsOf(this.fire) : [],
      eat: (paths, width) => this.drawing.eraseAlong(paths, width),
      things: () => [...this.level.movers, ...this.drawing.strokes],
    });
    const speeds = this.level.smashable.map(({ body }) => ({ ...body.linvel() }));
    this.physics.step(dt);
    this.#smash(speeds);
    this.level.locks.settle();
    this.level.easter.settle(dt, this.state === 'play' ? this.player : null, () => [...this.drawing.strokes, ...this.level.movers].map(({ body }) => body));
    this.level.ground.settle();
    for (const ball of this.level.snowballs) ball.roll(dt);
    if (this.weather?.paint) this.#flow(dt);
    const { stains, holes } = this.level;
    if (stains.length + holes.length) {
      const colliders = [...stains, ...holes].map(({ collider }) => collider);
      this.drawing.dissolve(colliders);
      this.drawing.dissolveCords(colliders);
    }
    for (const hole of holes) hole.update(this.level.movers);
    if (this.hasBegun) this.level.meteors?.update(dt, [...this.level.movers, ...this.drawing.strokes], (bang) => this.#impact(bang));
    this.fire?.update(dt, this.hasBegun, this.player.motor.box.y - this.player.motor.box.halfHeight);
    this.visuals.fixedUpdate();
    this.sound.fixedUpdate(dt);
    if (this.state === 'play') this.#check(dt);
    this.recorder.frame();
  }

  /** Everything that water and wind can push. */
  get #things() {
    const { ground, ledge, state } = this.player.motor;
    const under = this.player.body.isEnabled() && (state === 'ground' ? ground : ledge)?.body?.handle;
    const drawn = this.drawing.strokes.map((stroke) => ({ ...drawnThing(stroke), carries: stroke.body.handle === under }));
    return [...drawn, ...this.level.movers.filter(({ gone, spook, body }) => !gone && !spook && body.isEnabled()).map(levelThing)];
  }

  /** A meteor came down. */
  #impact({ x, y, bang, deadly }) {
    this.fire?.kindling.ignite({ x, y }, lightsFor(bang));
    const at = this.player.body.translation();
    if (this.state === 'play' && Math.hypot(at.x - x, at.y - y) < deadly) this.#hurt('burn');
  }

  /** Painted water flows around where everything is after the physics step. */
  #flow(dt) {
    const { paint } = this.weather;
    if (this.state === 'play') {
      const { x: vx, y: vy } = this.player.body.linvel();
      paint.wade({ ...this.player.motor.box, vx, vy });
    }
    this.weather.flow(dt, this.#things);
    for (const flower of this.level.easter.flowers) flower.drink(paint);
    const feet = this.#feet;
    this.soaked = paint.count && paint.fullnessAt(feet.x, feet.y + WADE) > 0.5 ? this.soaked + dt : 0;
  }

  render(alpha, realDt) {
    this.theater.render(realDt);
    if (this.theater.isOn) return;
    if (this.watching) {
      this.watching.render(realDt);
      this.controls.update();
      showTilt(this.view, this.watching.tilt);
      this.bar.showUndo(false);
      this.visuals.render(alpha, realDt);
      this.sound.render(realDt);
      return;
    }
    this.fold?.update(realDt);
    this.physics.render(alpha);
    showTilt(this.view, this.tilt?.shown(alpha) ?? 0);
    this.dial?.show();
    this.bar.showUndo(this.#canUndo);
    this.player.render(alpha);
    this.drawing.render(alpha, realDt);
    if (this.fold?.isBusy) this.loop.targetTimeScale = 0;
    this.weatherArt?.render(alpha, realDt * this.loop.timeScale, this.view.camera.position, this.view);
    this.fireArt?.render(this.view, realDt * this.loop.timeScale);
    this.level.spooks.render(realDt * this.loop.timeScale, this.player.position);
    this.level.look?.render(realDt * this.loop.timeScale, this.player.position, this.fire ? lightsOf(this.fire) : [], !this.level.exit?.locked);
    this.level.render(realDt * this.loop.timeScale);
    this.visuals.render(alpha, realDt);
    const { exit, bookmarks } = this.level;
    for (const bookmark of bookmarks) bookmark.update(realDt);
    this.level.locks.render(realDt * this.loop.timeScale, { ...this.player.position, facing: this.player.motor.facing });
    this.level.sea.render(realDt * this.loop.timeScale);
    this.level.easter.render(realDt * this.loop.timeScale, { ...this.player.position, facing: this.player.motor.facing });
    exit?.update(realDt, this.#onPage(this.player.position));
    if (this.state === 'leaving') this.#leave();
    // Hold the page still under the pen.
    if (this.maker) this.view.follow(this.view.place, this.level.bounds, realDt, { still: true });
    else this.view.follow(this.player.position, this.level.bounds, realDt, { still: this.drawing.drawing || this.fold?.isBusy });
    this.maker?.update(realDt);
    // Once the player is through the door, their clock stands still, but the ghost runs on.
    const isRunning = this.state === 'play' || this.state === 'hurt';
    this.race?.render(isRunning ? this.clock : this.race.time + realDt, realDt);
    this.sound.render(realDt);
  }

  /** Part of the ground was erased, or all of it is back. */
  #onGround() {
    this.weather?.setGround(this.level.solids);
    this.drawing.cords.reshape(this.level.solids);
    const { motor } = this.player;
    const { ledge } = motor;
    const inside = ledge && motor.toPage({ x: ledge.point.x + ledge.side * 0.05, y: ledge.point.y - 0.05 });
    const { ground } = this.level;
    if (ledge?.body?.isValid() && (ledge.body.isFixed() ? !ground.holds(inside) : ground.isGoneFrom(ledge.body, inside))) motor.letGo();
  }

  /** A crate has burned to ash. */
  #burnUp(crate) {
    const { motor } = this.player;
    if (motor.ledge?.body?.handle === crate.body.handle) motor.letGo();
    this.level.burnUp(crate);
    this.recorder.markBurnUp(crate);
  }

  /** Whatever was stopped, pushed or squeezed too hard in the last step bursts. */
  #smash(speeds) {
    this.level.smashable.forEach((thing, i) => {
      if (thing.gone || thing.body.isSleeping()) return;
      const { x: vx, y: vy } = thing.body.linvel();
      let push = Math.hypot(vx - speeds[i].x, vy - speeds[i].y);
      if (push < thing.smash) {
        // Something heavy that lands on it hardly moves it, but it is hit all the same.
        let force = 0;
        readContacts(this.physics.world, thing.body.collider(0), 1, (at, fx, fy) => { force += Math.hypot(fx, fy); });
        push = force / 2 / thing.body.mass();
      }
      if (push < thing.smash) return;
      const { x, y } = thing.body.translation();
      this.#burnUp(thing);
      emit('burnUp', { x, y, smash: thing.size, color: thing.color });
    });
  }

  /** Where a place was printed on the page, which can be folded. */
  #onPage(p) {
    return this.fold?.toFlat(p) ?? p;
  }

  get #feet() {
    return this.player.motor.feet;
  }

  #start() {
    this.state = 'play';
    this.drawing.enabled = true;
    this.player.figure.mesh.visible = true;
    this.report.hide();
    this.scores?.leave();
    this.clock = 0; // real seconds
    this.steps = 0; // of the physics, since the clock began
    this.lean = 0; // how far the player wants to tip the page, from -1 to 1
    this.soaked = 0;
    this.crush.reset();
    this.wasWet = false;
    this.hasBegun = false;
    this.bar.show(this.index);
    this.bar.showTime(0);
    this.race?.restart();
    this.raceSign.show(this.race);
    this.sound.reset();
    // Replays can't show a folded page.
    if (this.fold) this.recorder.stop();
    else this.recorder.start(this.levels[this.index]);
    this.view.snap(this.player.position, this.level.bounds);
  }

  #check(dt) {
    const { exit, thorns, bounds, bookmarks } = this.level;
    const feet = this.#feet;
    const { motor } = this.player;
    const passed = motor.state === 'ground' && bookmarks.find((bookmark) => !bookmark.isReached && bookmark.isNear(feet));
    if (passed) {
      passed.reach();
      this.player.spawn = passed.spawn;
    }
    this.level.checkApples(({ body }) => body.translation());
    const harm = this.level.sea.takeHarm();
    if (harm) {
      this.#hurt(harm.kind, harm.a, harm.b);
      return;
    }
    const isWet = this.weather?.isWet({ x: feet.x, y: feet.y + WADE });
    if (this.player.diver) this.#dive(isWet, feet);
    else if (isWet) {
      this.weather.splashAt(feet.x, feet.y + WADE, Math.max(3, -this.player.motor.velocity.y));
      this.#drown();
      return;
    }
    if (this.soaked > SOAKED && !this.player.diver) {
      this.#drown();
      return;
    }
    const gas = this.drawing.gasAt(motor.mouth);
    motor.balloon = gas?.body ?? null;
    const burned = this.fire?.burnsPlayer(motor.box, dt);
    const crushed = this.crush.after(this.player.motor, dt);
    if (feet.y < bounds.bottom - FALL_ROOM || thorns.some((bed) => bed.hurts(this.#onPage(feet)))) this.#hurt('burst');
    else if (this.level.spooks.touches(motor.box)) this.#hurt('haunt', motor.facing);
    else if (this.level.holes.some((hole) => hole.holds(this.player.body.translation()))) this.#hurt('burst');
    else if (burned) this.#hurt('burn');
    else if (crushed) this.#flatten(crushed);
    else if (!this.player.breathe(dt, gas?.share ?? 0)) this.#hurt('suffocate');
    else if (exit?.contains(this.#onPage(feet)) && this.player.motor.state === 'ground') this.#finish();
  }

  /** A diver gets wet unharmed, but splashes when they jump in or out. */
  #dive(isWet, feet) {
    const speed = Math.abs(this.player.motor.velocity.y);
    if (isWet !== this.wasWet && speed > 3) this.weather.splashAt(feet.x, isWet ? feet.y + WADE : feet.y - 0.2, speed);
    this.wasWet = isWet;
  }

  /** Their ink bleeds out into the water, for which its height over their feet and its depth below them matter. */
  #drown() {
    const { x, y } = this.#feet;
    const reach = (step, most) => {
      let far = 0;
      while (far < most && this.weather.isUnderWater({ x, y: y + step * (far + 0.1) })) far += 0.1;
      return far;
    };
    const above = reach(1, DEEP);
    const floor = crossing({ x, y: y + 0.1 }, { x, y: y - DEEP }, this.level.solids);
    this.#hurt('bleed', above, Math.min(reach(-1, DEEP), floor ? Math.max(0, y - floor.y) : DEEP));
  }

  /** They are flattened against a wall, or else against whatever is under their feet. */
  #flatten({ kind, a, b, body: heavy }) {
    const { motor } = this.player;
    const { body, senses } = motor;
    const at = motor.toOwn(body.translation());
    const below = senses.ray({ x: at.x, y: at.y - BODY.halfHeight / 2 }, { x: 0, y: -1 }, BODY.halfHeight);
    if (below) motor.moveTo({ x: at.x, y: below.point.y + BODY.halfHeight });
    this.crush.carryOn(heavy);
    this.#hurt(kind, a, b);
  }

  /**
   * The player dies in one of the ways in src/deaths, and then starts over, from the last bookmark if there is one. Drawings and used ink
   * stay as they are. Until they are back nothing can touch them, so a boulder rolls on. Unless the death lingers.
   */
  #hurt(kind, a = 0, b = 0) {
    this.state = 'hurt';
    this.hurtTime = 0;
    const { seconds, lingers = false } = DEATHS[kind];
    this.hurtSeconds = seconds;
    this.lingers = lingers;
    this.heldX = this.input.read().x;
    this.recorder.markDeath(kind, a, b);
    this.player.die(kind, a, b);
    this.player.figure.mesh.visible = false;
    this.player.motor.leaveRope();
    if (lingers) return;
    this.player.body.setLinvel({ x: 0, y: 0 }, true);
    this.player.body.setEnabled(false);
  }

  /** True if a control was pressed just now, rather than still held from before. */
  #pressed() {
    const { x, jumpPressed, upPressed } = this.input.read();
    const turned = x !== 0 && x !== this.heldX;
    this.heldX = x;
    return jumpPressed || upPressed || turned;
  }

  #comeBack() {
    this.state = 'play';
    this.crush.reset();
    this.fire?.startOver();
    this.player.body.setEnabled(true);
    this.player.reset();
    this.level.spooks.reset(this.player.spawn);
    this.player.figure.mesh.visible = true;
  }

  #finish() {
    this.state = 'leaving';
    this.drawing.enabled = false;
    this.share = this.drawing.reserves.share;
    // The move that starts the clock comes in the middle of a frame, so it can be a little behind.
    this.clock = Math.max(Math.round(this.clock / FIXED_DT), this.steps) * FIXED_DT;
    this.recorder.markExit(this.share, Math.round(this.clock / FIXED_DT));
  }

  /** The player steps to the middle of the doorway, then the door shuts behind them. */
  #leave() {
    const { exit } = this.level;
    if (Math.abs(this.#onPage(this.player.position).x - exit.x) < 0.12) exit.shut();
    if (!exit.isShut) return;
    this.state = 'done';
    this.player.figure.mesh.visible = false;
    const run = this.recorder.finish();
    this.replay = run ? encode(run).catch(() => null) : Promise.resolve(null);
    const level = this.levels[this.index];
    const { id } = level;
    // Counted like the server does. A run that is too long to save never gets there.
    const used = run ? inkUsed(run) : Math.round((1 - this.share) * capacityOf(level) * 1000);
    const result = { used, seconds: this.clock };
    const score = scoreOf(result, level);
    emit('finish', { ...result });
    const isRecord = this.progress.record(id, score.total);
    this.#keepPlace(Math.min(this.index + 1, this.levels.length - 1));
    this.bar.show(this.index);
    this.report.show({
      ...gradeFor(score.total),
      score,
      used,
      seconds: result.seconds,
      best: this.progress.best(id),
      isRecord,
      race: this.race && resultOf(this.race, this.clock),
      hasNext: this.index + 1 < this.levels.length,
      hasReplay: !this.fold,
    });
    if (!this.fold && !this.isOwn) this.catalog.finish(this.report.part('earned'), level); // a page to try things out pays nothing
    this.scores?.finish(this.report.part('scores'), {
      level,
      ...result,
      replay: this.replay,
    });
  }

  /** The real controls, until the player reaches the exit and walks in by themselves. */
  #readInput() {
    const input = this.input.read();
    this.lean = this.state === 'play' && this.tilt?.isOn ? input.lean || this.dial.held : 0;
    if (this.state === 'play') {
      this.hasBegun ||= Boolean(input.x || input.up || input.down || input.jumpPressed || this.lean);
      return input;
    }
    const off = this.state === 'leaving' ? this.level.exit.x - this.#onPage(this.player.body.translation()).x : 0;
    return {
      x: Math.abs(off) < 0.08 ? 0 : Math.sign(off),
      up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false,
    };
  }

  #unload() {
    if (this.watching) {
      this.controls.dispose();
      this.watching.dispose();
      this.watching = null;
      return;
    }
    if (!this.level) return;
    this.recorder.stop();
    this.fold?.reset();
    this.dial?.dispose();
    this.dial = null;
    this.drawing.dispose();
    this.player.dispose();
    this.weatherArt?.dispose();
    this.fireArt?.dispose();
    this.fold?.dispose();
    this.level.dispose();
    this.physics.dispose();
  }
}
