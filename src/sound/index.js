import { on } from '../core/events.js';
import { crackleOf } from '../fire/crackle.js';
import { Engine } from './engine.js';
import { knockSound, LiveKnocks, rubbing, savedKnocks, savedMotion } from './knocks.js';
import { Music } from './music.js';
import { SoundPanel } from './panel.js';
import { Samples } from './samples.js';
import { loudness, Settings } from './settings.js';
import { SOUNDS, toolSound } from './sounds.js';
import { liveThings, savedMover, savedThing } from './things.js';

const GESTURES = ['pointerdown', 'pointerup', 'keydown'];
const FAR = 7; // metres past the edge of the view in which things get much softer
const FLAT_JUMP = 16; // metres per second at which a jump on flat ground lands
const DRAWN_FAST = 9; // metres per second of a pen that is as loud as it gets
const SKIPPED = 40; // frames that a replay moves in one go when it has jumped
const SQUEAKY = 1.35; // how much higher the player sounds with helium in their lungs

/**
 * Everything that is heard. Like Visuals it only watches the game, or the replay on the screen, and
 * nothing here changes how the game plays. What the sounds are is in sounds.js, which also tells how
 * to add one or to put a recording in its place.
 */
export class Sound {
  #game;
  #engine = null;
  #context = null;
  #music = null;
  samples = new Samples();
  #settings = new Settings();
  #knocks = new LiveKnocks();
  #sizes = new WeakMap();
  #rubbing = rubbing([]);
  #saved = null; // what is heard of the replay's things: { playback, movers, tracks, knocks, frame }
  #steps = 0;
  #act = null; // 'climb' or 'skid', while the player does that
  #lean = { value: 0, way: 0 };
  #hand = null; // what the pen did in the last frame: { tool, at, speed, held }
  #wasPlanning = false;

  /** @param game has the current level, player, drawing, weather and view, and a replay in `watching` */
  constructor(game) {
    this.#game = game;
    const { bar } = game;
    this.panel = new SoundPanel({ parent: bar.pages, settings: this.#settings, onChange: () => this.#apply() });
    // Browsers only allow sound once the player has pressed something.
    for (const type of GESTURES) window.addEventListener(type, () => this.#wake(), { capture: true });
    document.addEventListener('visibilitychange', () => this.#apply());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.panel.toggleMute();
    });
    document.addEventListener('click', (e) => {
      const button = e.target.closest?.('button');
      if (button && !button.matches('.ink-tool')) this.#play('click'); // tools have a sound of their own
    });
    this.#listen();
  }

  #listen() {
    on('sound', ({ name, x, y, ...how }) => this.#play(name, how, x === undefined ? null : { x, y }));
    on('player', (event) => this.#onPlayer(event));
    on('die', ({ kind, x, y }) => this.#play(kind in SOUNDS ? kind : 'die', {}, { x, y }));
    on('snap', (at) => this.#play('snap', { rate: 0.9 + Math.random() * 0.25 }, at));
    on('pop', (at) => this.#play('pop', { rate: 0.9 + Math.random() * 0.2 }, at));
    on('tear', (at) => this.#play('tear', {}, at));
    on('dissolve', (at) => this.#play('dissolve', {}, at));
    on('splash', ({ x, y, speed, size }) => {
      const big = Math.min(1.3, (speed / 9) * Math.min(1.6, Math.max(0.3, size)) ** 0.6);
      this.#play('splash', { gain: big, rate: Math.min(1.7, 1.35 - big * 0.45), bright: 0.5 + big / 2 }, { x, y });
    });
    on('douse', (at) => this.#play('sizzle', { rate: 0.85 + Math.random() * 0.4 }, at));
    on('burnUp', (at) => (at.bang ? this.#play('bang', { gain: Math.min(1.3, 0.75 * Math.sqrt(at.bang) + 0.25), rate: 0.9 + Math.random() * 0.25 }, at) : this.#play(at.smash ? 'smash' : 'collapse', at.smash ? { rate: 1.5 - Math.min(0.8, at.smash * 0.45) } : {}, at)));
    on('key', ({ x, y }) => this.#play('latch', { rate: 1.4 }, { x, y }));
    on('crack', ({ size = 0.5, ...at }) => this.#play('snap', { rate: 1.1 - Math.min(0.5, size * 0.35), gain: 1.1 }, at));
    on('burrow', (at) => this.#play('pop', { rate: 0.62, gain: 0.5 }, at));
    on('gate', ({ x, y }) => this.#play('door', { rate: 0.7 }, { x, y }));
    on('scale', ({ x, y, isDown }) => this.#play('latch', { rate: isDown ? 0.7 : 0.9 }, { x, y }));
    on('bookmark', ({ x, y }) => this.#play('latch', {}, { x, y }));
    on('door', ({ isOpen, x, y }) => this.#play(isOpen ? 'door' : 'doorShut', {}, { x, y }));
    on('page', () => this.#play('page'));
    on('restart', () => this.#play('restart'));
    on('undo', () => this.#play('undo'));
    on('pick', () => this.#play('pick'));
    on('refuse', () => this.#play('refuse'));
    on('finish', () => this.#play('finish'));
  }

  /** Start to play through a context. The game makes its own, and a recording can bring an offline one. */
  begin(context) {
    const { sound, music, muted } = this.#settings;
    this.#context = context;
    this.#engine = new Engine(context, this.samples, { sound: loudness(sound), music: loudness(music), muted });
    this.#music = new Music(this.#engine);
  }

  /** For tests: how many sounds are playing. */
  get count() {
    return this.#engine?.count ?? null;
  }

  #wake() {
    if (!this.#engine) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      this.begin(new Context());
    }
    this.#apply();
  }

  /** Follow the settings, and stay silent while the page is hidden. */
  #apply() {
    if (!this.#engine) return;
    const { sound, music, muted } = this.#settings;
    this.#engine.setVolume('sound', loudness(sound));
    this.#engine.setVolume('music', loudness(music));
    this.#engine.setVolume('master', muted ? 0 : 1);
    const { state } = this.#context;
    if (this.#isSilent) {
      if (state === 'running') this.#context.suspend();
    } else if (state !== 'running') this.#context.resume().catch(() => {}); // it needs a press first
  }

  get #isSilent() {
    return this.#settings.muted || document.hidden;
  }

  /** Another level or replay is on the page, or the level started over. */
  reset() {
    this.#engine?.clearWorld();
    this.#knocks.clear();
    this.#rubbing = rubbing([]);
    this.#saved = null;
    this.#hand = null;
    this.#wasPlanning = false;
  }

  /** Call after each physics step. */
  fixedUpdate(dt) {
    if (!this.#engine) return;
    const { weather, physics } = this.#game;
    const moving = this.#knocks.watch(liveThings(this.#game, this.#sizes), dt, physics.gravity.isUneven ? physics.gravity : physics.world.gravity, (body) => weather?.isAfloat(body) ?? false, (knock) => this.#onKnock(knock));
    this.#rubbing = rubbing(moving);
  }

  /** Call for every drawn frame, once everything has moved. */
  render(realDt) {
    if (!this.#engine || this.#isSilent) return;
    const { watching, loop } = this.#game;
    const { level } = watching ?? this.#game;
    if (watching) this.#hearReplay(watching);
    const isPlanning = !watching && this.#game.drawing.isPlanning;
    if (isPlanning !== this.#wasPlanning) this.#play(isPlanning ? 'freeze' : 'unfreeze');
    this.#wasPlanning = isPlanning;
    const isPaused = Boolean(watching) && !watching.isRunning;
    this.#hearTool(watching ?? this.#game.drawing, realDt);
    this.#hearPlayer(watching?.ghost ?? this.#game.player);
    this.#hearWorld(watching ?? this.#game, (watching ?? this.#game.drawing.glue).strain);
    if (this.#settings.music) this.#music.update(level?.look?.music ?? undefined);
    this.#engine.update({ timeScale: isPaused ? 0 : loop.timeScale, focus: isPlanning || isPaused ? 1 : this.#hand ? 0.35 : 0 });
  }

  /** Call this instead while a scene is on (see story/theater.js). Of the game, only the music goes on. */
  renderScene({ hums = {}, hush = 0 } = {}) {
    if (!this.#engine || this.#isSilent) return;
    for (const [name, how] of Object.entries(hums)) this.#engine.hum(name, how);
    if (this.#settings.music && hush < 1) this.#music.update();
    this.#engine.update({ timeScale: 1, focus: hush });
  }

  /** Play a sound, from a place on the page if it has one. */
  #play(name, how = {}, at = null) {
    if (!this.#engine || this.#isSilent) return;
    const { gain, pan } = this.#heardFrom(at);
    this.#engine.play(name, { ...how, gain: (how.gain ?? 1) * gain, pan });
  }

  /** How loud and from which side something at a place is heard. */
  #heardFrom(at) {
    if (!at) return { gain: 1, pan: 0 };
    const { camera, width, height } = this.#game.view;
    const dx = at.x - camera.position.x;
    const past = Math.hypot(Math.max(0, Math.abs(dx) - width / 2), Math.max(0, Math.abs((at.y ?? camera.position.y) - camera.position.y) - height / 2));
    return { gain: 1 / (1 + past / FAR) ** 2, pan: Math.max(-0.6, Math.min(0.6, (dx / width) * 1.2)) };
  }

  #onKnock({ thing, x, y, speed }) {
    const { gain, rate, bright } = knockSound({ mass: thing.mass, speed });
    this.#play(thing.material in SOUNDS ? thing.material : 'line', { gain, rate: rate * (0.96 + Math.random() * 0.08), bright }, { x, y });
  }

  #onPlayer({ type, x, y, speed = 0, state }) {
    const at = { x, y };
    const rate = this.#voiceRate * (0.96 + Math.random() * 0.08);
    if (type === 'land') {
      const hard = Math.min(1.25, speed / FLAT_JUMP);
      if (hard < 0.12) this.#play('step', { gain: 0.7, rate }, at);
      else this.#play('land', { gain: hard ** 1.3, rate: rate * (1.2 - hard * 0.25), bright: 0.4 + hard * 0.5 }, at);
    } else if (type === 'climb' || type === 'skid') return; // not in replays, so #hearPlayer notices them
    else if (type === 'bounce') this.#play('bounce', { gain: Math.min(1.2, 0.25 + speed / 16), rate: 1.3 - Math.min(0.45, speed / 40) }, at);
    else if (type in SOUNDS) {
      this.#play(type, { rate }, at);
      if (type === 'grab' && (state === 'rope' || state === 'cross')) this.#play('creak', {}, at);
    }
  }

  get #voiceRate() {
    const { watching, player } = this.#game;
    return (watching?.ghost ?? player).motor.breath < 0.97 ? SQUEAKY : 1;
  }

  /** The feet of the player, and what else they do that has no event. */
  #hearPlayer({ motor, animator, position, dead }) {
    const steps = Math.floor(animator.phase * 2);
    const { state, crouching, surfaceSpeed, velocity } = motor;
    const pace = Math.abs(surfaceSpeed);
    const isSliding = state === 'ground' && animator.clip === 'slide';
    if (steps !== this.#steps && state === 'ground' && !isSliding && animator.clip !== 'skid' && !dead && pace > 0.4) {
      this.#play('step', { gain: crouching ? 0.4 : 0.5 + pace / 14, rate: this.#voiceRate * (0.92 + Math.random() * 0.16) }, position);
    }
    this.#steps = steps;
    const act = state === 'climb' ? 'climb' : state === 'ground' && motor.skidding && pace > 3 ? 'skid' : null;
    if (act && act !== this.#act && !dead) this.#play(act, { rate: this.#voiceRate }, position);
    this.#act = act;

    if (motor.rope) {
      // A rope creaks where its swing turns around.
      const { lean } = motor.rope;
      const way = Math.sign(lean - this.#lean.value);
      if (way && this.#lean.way && way !== this.#lean.way && Math.abs(lean) > 0.18) this.#play('creak', { gain: Math.min(1, Math.abs(lean) * 1.6) }, position);
      this.#lean = { value: lean, way: way || this.#lean.way };
    } else this.#lean = { value: 0, way: 0 };
    if (dead) return;
    const along = isSliding ? pace : state === 'wall' ? Math.max(0, -velocity.y) : 0;
    if (along > 0.5) this.#humAt('slide', { gain: Math.min(1, along / 6), rate: 0.75 + along / 16 }, position);
    if (motor.breath < 0.65) this.#engine.hum('heartbeat', { gain: 1 - motor.breath / 0.65, rate: 1.7 - motor.breath });
  }

  /** The tool that is at work. A pen is as loud as it is fast. */
  #hearTool(source, realDt) {
    const last = this.#hand;
    const now = source.atWork;
    if (!now) {
      if (last) this.#play('up', {}, last.at);
      this.#hand = null;
      return;
    }
    const { tool } = now;
    const { name, steady = false, rise = 0 } = toolSound(tool);
    // The place is an object that may change later.
    const at = now.at ? { x: now.at.x, y: now.at.y } : null;
    const isSame = last?.tool === tool;
    const moved = isSame && at && last.at ? Math.hypot(at.x - last.at.x, at.y - last.at.y) : 0;
    const goal = now.speed ?? (realDt > 0 ? moved / realDt : last?.speed ?? 0);
    const speed = isSame ? last.speed + (goal - last.speed) * (1 - Math.exp(-realDt * 28)) : goal;
    const held = isSame ? last.held + realDt : 0;
    if (!isSame) this.#play('down', {}, at);
    this.#hand = { tool, at, speed, held };
    const fast = Math.min(1, speed / DRAWN_FAST);
    const how = steady
      ? { gain: 0.7 + 0.3 * fast, rate: 1 + Math.min(0.9, rise * held) + 0.15 * fast }
      : { gain: speed < 0.05 ? 0 : 0.25 + 0.75 * fast ** 0.7, rate: 0.8 + 0.4 * fast };
    this.#humAt(name, how, at);
  }

  /** What goes on for longer: rolling, water, wind and rain. */
  #hearWorld({ level, weather, fire }, strain) {
    const { view, watching, player } = this.#game;
    const { roll, rollRate, scrape, x } = this.#rubbing;
    if (roll > 0.02) this.#humAt('roll', { gain: Math.min(1, roll), rate: rollRate }, { x });
    if (scrape > 0.03) this.#humAt('scrape', { gain: Math.min(1, scrape), rate: 0.8 + scrape * 0.4 }, { x });
    if (strain > 0.15) this.#engine.hum('strain', { gain: Math.min(1, strain), rate: 0.8 + strain * 0.7 });
    if (level.rain) this.#engine.hum('rain', { gain: level.rain });
    for (const { x, y, pace } of level.locks.belts) if (pace > 0.1) this.#humAt('belt', { gain: Math.min(1, 0.3 + pace / 7), rate: 0.75 + Math.min(1, pace / 10) * 0.6 }, { x, y });
    for (const { head, pace } of level.locks.trains) if (pace > 0.3) this.#humAt('train', { gain: Math.min(1, pace / 4), rate: 0.7 + Math.min(1.2, pace / 8) }, head.art.position);
    const flames = fire && crackleOf(fire, view);
    // How far away it is has been counted already.
    if (flames) this.#engine.hum('fire', { gain: flames.loud, rate: 0.9 + flames.loud * 0.15, pan: this.#heardFrom(flames).pan });
    if (!weather) return;
    const { x: cx, y: cy } = view.camera.position;
    for (const pool of weather.pools) {
      const shore = Math.max(pool.x, Math.min(pool.right, cx));
      this.#humAt('lapping', {}, { x: shore, y: Math.max(cy - view.height / 2, pool.level) });
    }
    if (weather.air) {
      const at = (watching?.ghost ?? player).position;
      const { x: vx, y: vy } = weather.air.at(at.x, at.y + 1.5);
      const blows = Math.min(1, Math.hypot(vx, vy) / 22);
      this.#engine.hum('wind', { gain: blows ** 1.2, rate: 0.75 + blows * 0.45 });
    }
    const flow = weather.paint && flowOf(weather.paint);
    if (flow?.loud > 0.02) this.#humAt('trickle', { gain: flow.loud, rate: 0.85 + flow.loud * 0.2 }, flow);
  }

  #humAt(name, how, at) {
    const { gain, pan } = this.#heardFrom(at);
    this.#engine.hum(name, { ...how, gain: (how.gain ?? 1) * gain, pan });
  }

  /** A replay has no physics, so the knocks are found in its saved tracks. */
  #hearReplay(playback) {
    const { run, level, frame } = playback;
    if (this.#saved?.playback !== playback) {
      const tracks = run.bodies.map((body, i) => ({ thing: savedThing(body, run.pours.filter((pour) => pour.body === i)), track: body, from: body.from }));
      const knocks = tracks.flatMap(({ thing, track, from }) => savedKnocks(thing, track, from, playback.tiltAt));
      this.#saved = { playback, tracks, knocks, movers: new Map(), frame: -1 };
    }
    const saved = this.#saved;
    // Pieces of the ground join the others once they have been cut loose.
    level.movers.forEach((mover, i) => {
      if (saved.movers.has(mover) || mover.gone || mover.spook || !run.movers[i]) return;
      const thing = savedMover(mover);
      saved.movers.set(mover, { thing, track: run.movers[i], from: 0 });
      saved.knocks.push(...savedKnocks(thing, run.movers[i], 0, playback.tiltAt));
    });
    const went = frame - saved.frame;
    if (went > 0 && went < SKIPPED) {
      const now = saved.knocks.filter((knock) => knock.frame > saved.frame && knock.frame <= frame);
      for (const knock of now) if (!knock.thing.key.gone) this.#onKnock(knock);
    }
    saved.frame = frame;
    const i = Math.floor(frame);
    const all = [...saved.tracks, ...saved.movers.values()].filter(({ thing }) => !thing.key.gone);
    this.#rubbing = rubbing(all.flatMap(({ thing, track, from }) => savedMotion(thing, track, i - from, playback.tilt) ?? []));
  }
}

/** How loud painted water flows, and where most of it does. */
function flowOf({ count, x, y, vx, vy }) {
  let sum = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < count; i++) {
    const speed = Math.hypot(vx[i], vy[i]);
    if (speed < 0.8) continue;
    sum += speed;
    sx += x[i] * speed;
    sy += y[i] * speed;
  }
  return sum ? { loud: Math.min(1, sum / 220) ** 0.7, x: sx / sum, y: sy / sum } : null;
}
