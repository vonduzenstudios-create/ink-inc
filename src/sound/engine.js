import { Crowd } from './crowd.js';
import { SOUNDS } from './sounds.js';
import { RATE } from './synth.js';

const MOST_VOICES = 32; // sounds at once, without the loops
const EASE = 0.03; // seconds in which loudness and pitch follow what they should be
const FORGET = 0.4; // seconds until a loop that nobody asks for any more is thrown away
const OPEN = 20000; // hertz: a filter that lets everything through

/** How fast sounds of the game's world play at each speed of time. It stops with time, but doesn't get too low to hear before that. */
export const paceOf = (timeScale) => (timeScale <= 0.004 ? 0 : Math.min(1, timeScale ** 0.4));

/**
 * Plays the sounds of sounds.js. It knows nothing about the game.
 *
 *   world, desk -> sound volume \
 *   music       -> music volume -> limiter -> mute -> speakers
 */
export class Engine {
  #context;
  #buffers = new Map(); // by sound: a list with a buffer for each version
  #samples;
  #voices = new Set(); // { name, bus, source, gain, level, rate }
  #loops = new Map(); // by sound: the same, with the time when it was asked for last
  #crowd = new Crowd();
  #buses;
  #pace = 1;
  #turn = 0;

  /**
   * @param context an AudioContext, or an OfflineAudioContext to record what would be heard
   * @param samples gives the samples of each sound (see samples.js)
   */
  constructor(context, samples, { sound = 1, music = 1, muted = false } = {}) {
    this.#context = context;
    this.#samples = samples;
    const gain = (value, to) => {
      const node = context.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const muffle = (to) => {
      const node = context.createBiquadFilter();
      node.type = 'lowpass';
      node.frequency.value = OPEN;
      node.Q.value = 0.3;
      node.connect(to);
      return node;
    };
    this.master = gain(muted ? 0 : 1, context.destination);
    // It only works when much happens at once, and keeps that from distorting.
    const limiter = context.createDynamicsCompressor();
    Object.entries({ threshold: -14, knee: 8, ratio: 9, attack: 0.003, release: 0.18 }).forEach(([name, value]) => (limiter[name].value = value));
    limiter.connect(this.master);
    this.sound = gain(sound, limiter);
    this.music = gain(music, limiter);
    this.worldFilter = muffle(this.sound);
    this.musicFilter = muffle(this.music);
    this.#buses = { world: gain(1, this.worldFilter), desk: gain(1, this.sound), music: gain(1, this.musicFilter) };
  }

  get now() {
    return this.#context.currentTime;
  }

  /** For tests: how many sounds are playing. */
  get count() {
    return { voices: this.#voices.size, loops: this.#loops.size };
  }

  setVolume(name, value) {
    this.#ease(this[name].gain, value);
  }

  /**
   * Play a sound once.
   * @param gain how loud, where 1 is as it is in sounds.js
   * @param rate how fast, and so how high
   * @param pan from -1 on the left to 1 on the right
   * @param bright 1 as it is, and toward 0 more dull
   * @param at when, for music. Without it, now
   */
  play(name, { gain = 1, rate = 1, pan = 0, bright = 1, at = 0 } = {}) {
    const sound = SOUNDS[name];
    if (!sound) {
      console.warn(`There is no sound called ${name}. Add it in src/sound/sounds.js.`);
      return;
    }
    const allowed = this.#crowd.admit(name, sound, gain, Math.max(at, this.now));
    if (!allowed || !this.#makeRoom(name, sound, allowed)) return;
    const buffer = this.#bufferOf(name, this.#turn++);
    if (!buffer) return;
    const voice = this.#voice(name, buffer, { gain: allowed, rate, pan, bright });
    voice.source.onended = () => {
      this.#voices.delete(voice);
      voice.out.disconnect();
    };
    this.#voices.add(voice);
    voice.source.start(at);
  }

  /** Keep a loop going. Call it for every drawn frame. Once that stops, it fades out. */
  hum(name, { gain = 1, rate = 1, pan = 0 } = {}) {
    let loop = this.#loops.get(name);
    if (!loop) {
      if (gain < 0.01) return;
      const buffer = this.#bufferOf(name, 0);
      if (!buffer) return;
      loop = this.#voice(name, buffer, { gain: 0, rate, pan });
      loop.source.loop = true;
      loop.source.start(0, (this.#turn++ * 0.37) % buffer.duration);
      this.#loops.set(name, loop);
    }
    loop.rate = rate;
    loop.asked = this.now;
    this.#ease(loop.level.gain, gain);
    this.#ease(loop.panner.pan, pan);
    this.#setPace(loop);
  }

  /**
   * Call once for every drawn frame, after the loops.
   * @param timeScale the speed of the game's time, which its sounds follow
   * @param focus from 0 to 1, how much the player is busy with a pen. The music steps back then
   */
  update({ timeScale = 1, focus = 0 }) {
    const pace = paceOf(timeScale);
    if (pace !== this.#pace) {
      this.#pace = pace;
      for (const voice of [...this.#voices, ...this.#loops.values()]) this.#setPace(voice);
      this.#ease(this.#buses.world.gain, pace && 0.25 + 0.75 * pace);
      this.#ease(this.worldFilter.frequency, 500 * (OPEN / 500) ** pace);
    }
    this.#ease(this.musicFilter.frequency, OPEN * (700 / OPEN) ** Math.sqrt(focus), 0.2);
    this.#ease(this.#buses.music.gain, 1 - 0.4 * focus, 0.2);
    for (const [name, loop] of this.#loops) {
      if (loop.asked === this.now) continue;
      this.#ease(loop.level.gain, 0);
      if (this.now - loop.asked < FORGET) continue;
      loop.source.stop();
      loop.out.disconnect();
      this.#loops.delete(name);
    }
  }

  /** Stop what sounds in the game's world, such as when another page opens. */
  clearWorld() {
    this.#crowd.clear();
    for (const voice of this.#voices) if (voice.bus === 'world') this.#stop(voice);
  }

  /** Fade a sound out quickly. */
  #stop(voice) {
    this.#voices.delete(voice);
    this.#ease(voice.level.gain, 0, 0.015);
    voice.source.stop(this.now + 0.08);
  }

  #ease(param, value, seconds = EASE) {
    param.setTargetAtTime(value, this.now, seconds);
  }

  #setPace({ bus, source, rate }) {
    if (bus === 'world') this.#ease(source.playbackRate, rate * this.#pace, 0.012);
    else this.#ease(source.playbackRate, rate);
  }

  #voice(name, buffer, { gain, rate, pan, bright = 1 }) {
    const { bus = 'world' } = SOUNDS[name];
    const source = this.#context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (bus === 'world' ? this.#pace : 1);
    const level = this.#context.createGain();
    level.gain.value = gain;
    const panner = this.#context.createStereoPanner();
    panner.pan.value = pan;
    let last = source;
    if (bright < 1) {
      const dull = this.#context.createBiquadFilter();
      dull.type = 'lowpass';
      dull.frequency.value = 350 * (12000 / 350) ** Math.max(0, bright);
      dull.Q.value = 0.3;
      last = last.connect(dull);
    }
    last.connect(level).connect(panner).connect(this.#buses[bus]);
    return { name, bus, source, level, panner, out: panner, gain, rate };
  }

  /** Give way to a louder sound if there are too many. False if this one is the softest. */
  #makeRoom(name, { most = 3 }, gain) {
    const same = [...this.#voices].filter((voice) => voice.name === name);
    const full = same.length >= most ? same : this.#voices.size >= MOST_VOICES ? [...this.#voices] : null;
    if (!full) return true;
    const softest = full.reduce((a, b) => (b.gain < a.gain ? b : a));
    if (softest.gain > gain) return false;
    this.#stop(softest);
    return true;
  }

  /** The samples of a version of a sound, or null while they are still being made or fetched. */
  #bufferOf(name, turn) {
    if (!this.#buffers.has(name)) {
      const { file } = SOUNDS[name];
      const made = file ? null : this.#samples.of(name);
      if (!file && !made) return null;
      this.#buffers.set(name, made?.map((samples) => this.#toBuffer(samples)));
      if (file) this.#load(name, file);
    }
    const versions = this.#buffers.get(name);
    return versions ? versions[turn % versions.length] : null;
  }

  #toBuffer(samples) {
    const buffer = this.#context.createBuffer(1, samples.length, RATE);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  async #load(name, file) {
    try {
      const response = await fetch(file);
      this.#buffers.set(name, [await this.#context.decodeAudioData(await response.arrayBuffer())]);
    } catch (error) {
      console.warn(`The sound ${name} could not be loaded.`, error);
    }
  }
}
