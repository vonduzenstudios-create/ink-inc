import * as THREE from 'three';
import { emit } from '../core/events.js';
import { curve, line, throwAway } from './cards.js';
import { buildClassroom, DESK, SHOTS, SPOT } from './classroom.js';
import { Doodle } from './doodle.js';
import { title } from './letters.js';
import { HEIGHT, WIDTH } from './notebook.js';
import { grab, lookFrom, pictureFrom } from './landing.js';
import { openingScene, pageShot } from './opening.js';
import { between, mixShots } from './shots.js';
import './menu.css';

const LEFT = -21; // of the title
const WIDE = 41; // the title, right across the desk
const TALL = 1.35; // how much higher everything on the desk is drawn, because it is seen at a slant
const TITLE = 7.2; // its lower edge, above the notebook and the worksheet
const PIXELS = 38; // of a button for one unit of the desk
const MOST_LINES = 24; // that players can leave on the desk
const LEAVE = 1.45; // seconds from a click to the page
const ARRIVE = 1.3; // and from the game to the desk
const BACK = 1.9; // seconds in which the view moves back when the opening goes over into the first level
const AWAY = 7; // seconds after which the doodle finds something else to do

/** Where the list begins at some height. Less of the desk is in view the nearer it is. */
const leftOf = (y) => LEFT + 0.6 + (1.2 - y) * 0.42;

/** The CSS transform that puts an element of some size over four corners: top left, top right, bottom right and bottom left. */
export function pinned(w, h, [a, b, c, d]) {
  const [dx1, dx2, dx3] = [b.x - c.x, d.x - c.x, a.x - b.x + c.x - d.x];
  const [dy1, dy2, dy3] = [b.y - c.y, d.y - c.y, a.y - b.y + c.y - d.y];
  const whole = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / whole;
  const k = (dx1 * dy3 - dx3 * dy1) / whole;
  const m = [
    (b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w,
    (d.x - a.x + k * d.x) / h, (d.y - a.y + k * d.y) / h, 0, k / h,
    0, 0, 1, 0,
    a.x, a.y, 0, 1,
  ];
  return `matrix3d(${m.map((v) => Number(v.toFixed(9))).join(',')})`;
}

/**
 * The start menu: the kid's desk, with the game's name and what there is to do written on the wood.
 * A doodle lives there. It runs to whatever is pointed at, and leaps onto lines that players draw.
 * The game goes on where it was if the menu was opened from it.
 */
export class StartMenu {
  #game;
  #classroom = null;
  #art = null;
  #items = [];
  #drawn = [];
  #line = null; // that is being drawn: { points, mesh }
  #pointer = { x: 0, y: 0 };
  #sway = { x: 0, y: 0 };
  #leaving = null; // { age, next }
  #hasRun = false; // whether there is a run to go back to
  #age = 0;
  #bored = 0;
  #isNew = true; // nothing was played yet. Until then there is a worksheet in the place of the notebook
  #photo = null; // the size of the picture of the game on the notebook, if there is one
  #wanted = null; // the item that is pointed at
  #isMuted = false;

  constructor(game) {
    this.#game = game;
    this.layer = document.createElement('div');
    this.layer.className = 'start-menu';
    this.layer.setAttribute('role', 'group');
    this.layer.setAttribute('aria-label', 'Show Your Work start menu');
    this.layer.addEventListener('pointermove', (e) => this.#move(e));
    this.layer.addEventListener('pointerdown', (e) => this.#press(e));
    for (const type of ['pointerup', 'pointercancel']) this.layer.addEventListener(type, () => this.#lift());
  }

  get isOpen() {
    return this.#game.theater.isOn && this.#game.theater.scene === this.scene;
  }

  /** @param hasRun true if a level is being played, which the menu then goes back to */
  open({ hasRun = false } = {}) {
    const { theater, view } = this.#game;
    const picture = hasRun ? takePicture(view) : null;
    this.#build();
    const { notebook } = this.#classroom;
    this.#classroom.reset();
    this.#classroom.gray.room = 0.75;
    this.#hasRun = hasRun;
    this.#age = 0;
    this.#leaving = null;
    this.layer.classList.remove('leaving');
    const { levels, progress } = this.#game;
    this.#isNew = !hasRun && [null, levels[0].id].includes(progress.place) && levels.every(({ id }) => progress.best(id) === null);
    notebook.root.visible = !this.#isNew;
    this.#classroom.worksheet.visible = this.#isNew;
    if (picture) {
      this.#photo = { high: notebook.show(picture.texture, picture.aspect), aspect: picture.aspect };
      notebook.open(2);
      notebook.reach = 1;
    } else this.#photo = null;
    this.#label();
    this.scene = {
      root: this.#classroom.root,
      camera: this.#classroom.camera,
      canSkip: false,
      layer: this.layer,
      update: (t, dt) => this.#update(dt),
      hums: () => (this.#line?.speed > 0.05 ? { pen: { gain: 0.25 + 0.75 * Math.min(1, this.#line.speed / 14), rate: 0.9 } } : {}),
      onKey: (e) => this.#onKey(e),
      dispose: () => {
        this.#lift();
        this.#art.root.visible = false;
      },
    };
    this.#art.root.visible = true;
    theater.show(this.scene);
    if (!theater.isCalm && hasRun) emit('sound', { name: 'page' });
    // For the keyboard, without a ring around it until a key is used.
    this.#items[0].button.focus({ preventScroll: true, focusVisible: false });
  }


  /** Go to a level through the notebook, or back to the run that is waiting. */
  start(index = null) {
    if (this.#leaving) return;
    const { theater } = this.#game;
    if (index === null && this.#hasRun) this.#leave(() => theater.close());
    else if (this.#isNew && !index) this.newGame();
    else if (this.#isNew) this.#fade(() => theater.close(() => this.#game.turnTo(index)));
    else this.#leave(() => theater.close(() => this.#game.turnTo(index ?? this.#nextLevel)));
  }

  /** Go down into the notebook to something other than a level. */
  leaveFor(next) {
    if (!this.#leaving) this.#leave(() => this.#game.theater.close(next));
  }

  /**
   * Begin at the first level: the opening shows how it all began, and the page that the kid draws on
   * becomes the level. Skipping it goes to the level right away. Nothing that was earned is lost.
   */
  newGame() {
    if (this.#leaving) return;
    this.#fade(async () => {
      const game = this.#game;
      const { theater, view, visuals } = game;
      const { isCalm } = theater;
      game.startOver();
      const scene = openingScene(this.#classroom, { calm: isCalm, getPicture: (place) => pictureFrom(game, place) });
      this.#art.root.visible = false;
      if (!isCalm) {
        // The line under the doodle is on the level's page, too, until its ground is drawn.
        const line = scene.line();
        line.position.set(game.player.feet.x, game.player.feet.y, 1);
        visuals.sketch.begin(line);
      }
      const hasEnded = await theater.show(scene);
      if (theater.scene !== scene) return;
      if (!hasEnded || isCalm) await scene.leave();
      if (theater.scene !== scene) return;
      const { landing } = scene;
      theater.close(() => {
        if (isCalm) {
          view.snap(game.player.position, game.level.bounds, 1);
          return;
        }
        lookFrom(game, landing);
        view.arrive(BACK);
        document.body.classList.add('arriving');
        setTimeout(() => document.body.classList.remove('arriving'), 1500);
      });
    });
  }

  /** Where the player left off, or else the first level that isn't finished yet, or the last one. */
  get #nextLevel() {
    const { levels, progress } = this.#game;
    const place = levels.findIndex(({ id }) => id === progress.place);
    if (place >= 0) return place;
    const next = levels.findIndex(({ id }) => progress.best(id) === null);
    return next < 0 ? levels.length - 1 : next;
  }

  #build() {
    if (this.#classroom) return;
    this.#classroom = buildClassroom();
    const root = new THREE.Group();
    root.position.z = 0.12;
    this.#classroom.onDesk.add(root);
    const name = title('SHOW YOUR WORK', DESK);
    const scale = WIDE / name.userData.width;
    name.scale.set(scale, scale * TALL, 1);
    name.position.set(LEFT, TITLE, 0);
    name.rotation.z = 0.012;
    root.add(name);
    const top = Doodle.ledge(LEFT + 0.8, LEFT + WIDE - 1, (x) => TITLE + 4 * scale * TALL + 0.15 + (x - LEFT) * 0.012);

    const game = this.#game;
    const add = (y, high, wide, act, isSmall = false, x = leftOf(y)) => {
      const button = document.createElement('button');
      button.type = 'button';
      if (isSmall) button.className = 'small';
      button.addEventListener('click', () => !this.#leaving && act());
      this.layer.append(button);
      const under = line(curve([[x, y], [x + wide * 0.4, y - 0.12], [x + wide * 0.75, y + 0.08], [x + wide, y - 0.05]]), { width: isSmall ? 0.09 : 0.15, color: isSmall ? 0x8a6a3f : 0x141416 });
      const mark = line(curve([[x, y - 0.32], [x + wide * 0.5, y - 0.5], [x + wide * 0.96, y - 0.3]]), { width: 0.16, color: 0xd23b2e });
      root.add(under, mark);
      this.#items.push({ button, x, y, high, wide, mark, art: [under, mark], shown: 0, ledge: Doodle.ledge(x + 0.5, x + wide - 0.4, y + 0.08), rest: x + wide - 1.3 });
      return button;
    };
    this.buttons = {
      play: add(1.2, 2.8, 20, () => this.start()),
      fresh: add(-1.9, 2.8, 9, () => this.newGame(), false, leftOf(-1.9) + 12.2),
      levels: add(-1.9, 2.8, 11, () => game.contents.open(game.index)),
      ...(game.openMaker && { maker: add(-5, 2.8, 14.5, () => game.openMaker()) }),
      catalog: add(game.openMaker ? -8.1 : -5, 2.8, 12, () => game.catalog.open()),
    };
    const low = game.openMaker ? -10.6 : -7.8;
    this.buttons.sound = add(low, 1.8, 5.6, () => game.sound.panel.toggleMute(), true);

    const doodle = new Doodle({ scale: 1.9, tall: 1.2 });
    doodle.place(top, LEFT + 9.6);
    doodle.root.position.z = 1.2; // it runs over the notebook, too
    doodle.onStep = (name) => this.isOpen && emit('sound', { name, gain: name === 'step' ? 0.35 : 0.5 });
    root.add(doodle.root);
    this.#art = { root, name, top, doodle };
  }

  #label() {
    const { levels, sound, openMaker } = this.#game;
    const write = (button, text, note = '') => {
      const small = document.createElement('small');
      small.textContent = note;
      const words = document.createElement('span');
      words.textContent = text;
      button.replaceChildren(words, ...(note ? [small] : []));
    };
    const next = this.#hasRun ? this.#game.index : this.#nextLevel;
    const isNew = this.#isNew;
    for (const mesh of this.#items.find(({ button }) => button === this.buttons.fresh).art) mesh.visible = !isNew;
    this.buttons.fresh.hidden = isNew;
    write(this.buttons.play, this.#hasRun ? 'Keep playing' : isNew ? 'Play' : 'Continue', isNew ? '' : `${next + 1}. ${levels[next].name}`);
    write(this.buttons.levels, 'Levels');
    if (openMaker && this.buttons.maker) write(this.buttons.maker, 'Make a level');
    write(this.buttons.catalog, 'Catalog');
    write(this.buttons.fresh, 'New game');
    this.#isMuted = sound.panel.settings.muted;
    write(this.buttons.sound, `Sound: ${this.#isMuted ? 'off' : 'on'}`);
  }

  /** Down into the notebook, and then on. */
  #leave(next) {
    this.#leaving = { age: 0, seconds: this.#game.theater.isCalm ? 0.3 : LEAVE, next, isDive: true };
    this.layer.classList.add('leaving');
    emit('sound', { name: 'page' });
  }

  /** The writing fades, and the view stays on the desk. */
  #fade(next) {
    this.#leaving = { age: 0, seconds: 0.3, next, isDive: false };
    this.layer.classList.add('leaving');
  }

  #update(dt) {
    const classroom = this.#classroom;
    const { camera, notebook } = classroom;
    const { isCalm } = this.#game.theater;
    this.#age += dt;
    classroom.live(this.#age);
    const chalk = (this.#age * 0.12) % 1.3;
    classroom.board.writtenNow.userData.draw(Math.min(1, chalk));
    classroom.teacher.writer.pose(2.2 - Math.min(1, chalk) * 0.42, 0.35 + (chalk < 1 ? 0.08 * Math.sin(this.#age * 17) : 0));

    // The head turns a little after the mouse.
    const ease = 1 - Math.exp(-dt * 4);
    this.#sway.x += ((isCalm ? 0 : this.#pointer.x) - this.#sway.x) * ease;
    this.#sway.y += ((isCalm ? 0 : this.#pointer.y) - this.#sway.y) * ease;
    const { x, y } = this.#sway;
    const { desk } = classroom;
    let shot = { ...desk, eye: [desk.eye[0] + x * 0.9, desk.eye[1] - y * 0.7, desk.eye[2]], at: [desk.at[0] + x * 0.5, 0, desk.at[2] - Math.max(0, y) * 2.2] };

    const photo = this.#photo;
    const page = pageShot(camera.aspect, photo ? { high: photo.high * 0.97, wide: photo.high * photo.aspect * 0.97 } : {});
    if (photo && !isCalm && this.#age < ARRIVE && !this.#leaving) {
      const k = between(this.#age, 0, ARRIVE);
      shot = mixShots(page, shot, k);
      notebook.reach = 1 - between(this.#age, 0, ARRIVE * 0.45);
    } else if (photo && !this.#leaving) notebook.reach = 0;

    const going = this.#leaving;
    if (going) {
      going.age += dt;
      const k = going.age / going.seconds;
      if (going.isDive && !isCalm) {
        if (!photo) notebook.open(between(k, 0, 0.55));
        else notebook.reach = between(k, 0.6, 1);
        const over = { ...SHOTS.notebook, eye: SHOTS.notebook.eye.map((v, i) => (i === 1 ? v * Math.max(1, 1.2 / camera.aspect) : v)) };
        shot = k < 0.5 ? mixShots(shot, over, between(k, 0, 0.6)) : mixShots(mixShots(shot, over, between(k, 0, 0.6)), page, between(k, 0.4, 1));
      }
      if (k >= 1) {
        this.#leaving = null;
        classroom.look(shot);
        going.next();
        return;
      }
    }
    if (this.#isMuted !== this.#game.sound.panel.settings.muted) this.#label();
    classroom.look(shot);
    camera.updateMatrixWorld();
    this.#pin();
    this.#play(dt);
  }

  /** Lay the buttons on the desk. */
  #pin() {
    const { clientWidth: w, clientHeight: h } = this.layer;
    const { camera, onDesk } = this.#classroom;
    onDesk.updateWorldMatrix(true, false);
    const p = new THREE.Vector3();
    const seen = (x, y) => {
      onDesk.localToWorld(p.set(x, y, 0.12)).project(camera);
      return { x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h };
    };
    for (const { button, x, y, high, wide } of this.#items) {
      const [bw, bh] = [wide * PIXELS, (high * PIXELS) / TALL];
      button.style.width = `${bw}px`;
      button.style.height = `${bh}px`;
      button.style.transform = pinned(bw, bh, [seen(x, y + high), seen(x + wide, y + high), seen(x + wide, y), seen(x, y)]);
    }
  }

  /** What the doodle does, and the lines under the list. */
  #play(dt) {
    const { doodle, top, name } = this.#art;
    const wanted = this.#items.find(({ button }) => button.matches(':hover')) ?? this.#items.find(({ button }) => button.matches(':focus-visible')) ?? null;
    for (const item of this.#items) {
      item.shown += ((item === wanted ? 1 : 0) - item.shown) * (1 - Math.exp(-dt * 16));
      item.mark.userData.draw(item.shown < 0.02 ? 0 : item.shown);
    }
    if (wanted !== this.#wanted) {
      this.#wanted = wanted;
      doodle.gesture = null;
      if (wanted) {
        doodle.goTo(wanted.ledge, wanted.rest);
        emit('sound', { name: 'down', gain: 0.7 });
      }
      this.#bored = 0;
    }
    const was = doodle.isBusy;
    doodle.update(dt);
    if (was && !doodle.isBusy) this.#bored = 0;
    if (!doodle.isBusy) this.#bored += dt;
    if (wanted && !doodle.isBusy) doodle.gesture = 'wave';
    else if (this.#bored > AWAY) {
      this.#bored = 0;
      const places = [top, ...this.#items.filter(({ button }) => !button.hidden && !button.classList.contains('small')).map(({ ledge }) => ledge), ...this.#drawn.map(({ ledge }) => ledge).filter(Boolean)];
      const ledge = places[Math.floor(Math.random() * places.length)];
      doodle.goTo(ledge, ledge.x0 + Math.random() * (ledge.x1 - ledge.x0));
    }
    if (this.#line) this.#line.speed *= Math.exp(-dt * 12);
    // Letters give a little under its feet.
    for (const letter of name.userData.letters) {
      const x = LEFT + (letter.x + letter.width / 2) * name.scale.x;
      const isUnder = doodle.ledge === top && Math.abs(doodle.x - x) < (letter.width / 2 + 0.2) * name.scale.x;
      letter.press = (letter.press ?? 0) + ((isUnder ? 1 : 0) - (letter.press ?? 0)) * (1 - Math.exp(-dt * 18));
      letter.mesh.scale.set(1 + 0.03 * letter.press, 1 - 0.035 * letter.press, 1);
    }
  }

  /** The place on the desk under the mouse. */
  #deskAt({ clientX, clientY }) {
    const { left, top, width, height } = this.layer.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), this.#classroom.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return hit && { x: hit.x, y: -hit.z };
  }

  #isNotebook(p) {
    return !this.#isNew && p && Math.abs(p.x - SPOT.x) < WIDTH / 2 && Math.abs(p.y + SPOT.z) < HEIGHT / 2;
  }

  #move(e) {
    const { width, height, left, top } = this.layer.getBoundingClientRect();
    this.#pointer = { x: ((e.clientX - left) / width) * 2 - 1, y: 1 - ((e.clientY - top) / height) * 2 };
    const p = this.#deskAt(e);
    this.layer.classList.toggle('on-notebook', !this.#line && e.target === this.layer && Boolean(this.#isNotebook(p)));
    const { points } = this.#line ?? {};
    if (!points || !p || Math.abs(p.x) > 23.4 || p.y > 12.4 || p.y < -12.8) return;
    const last = points.at(-1);
    const far = Math.hypot(p.x - last[0], p.y - last[1]);
    if (far < 0.18) return;
    this.#line.speed = Math.min(40, this.#line.speed + far * 6);
    points.push([p.x, p.y]);
    this.#redraw();
  }

  #press(e) {
    if (e.target !== this.layer || e.button !== 0 || this.#leaving) return;
    const p = this.#deskAt(e);
    if (this.#isNotebook(p)) {
      this.start();
      return;
    }
    if (!p || Math.abs(p.x) > 23.4 || p.y > 12.4) return;
    if (e.isTrusted) this.layer.setPointerCapture(e.pointerId);
    this.#line = { points: [[p.x, p.y]], mesh: null, speed: 0 };
    emit('sound', { name: 'down' });
  }

  #redraw() {
    const { points, mesh } = this.#line;
    if (mesh) {
      mesh.removeFromParent();
      throwAway(mesh);
    }
    this.#line.mesh = line(points, { width: 0.2, z: 0.2 });
    this.#art.root.add(this.#line.mesh);
  }

  /** The line is finished. If it can be stood on, the doodle tries it out. */
  #lift() {
    const drawn = this.#line;
    this.#line = null;
    if (!drawn?.mesh) return;
    this.#drawn.push(drawn);
    if (this.#drawn.length > MOST_LINES) {
      const { mesh, ledge } = this.#drawn.shift();
      mesh.removeFromParent();
      throwAway(mesh);
      if (ledge && this.#art.doodle.ledge === ledge) this.#art.doodle.goTo(this.#art.top, LEFT + 9);
    }
    drawn.ledge = ledgeOf(drawn.points);
    if (!drawn.ledge) return;
    const { x0, x1 } = drawn.ledge;
    this.#art.doodle.gesture = null;
    this.#art.doodle.goTo(drawn.ledge, this.#art.doodle.x < (x0 + x1) / 2 ? x1 : x0);
    this.#bored = 0;
  }

  /** Arrow keys go through the list. Escape goes back to a run that is waiting. */
  #onKey(e) {
    const step = { ArrowDown: 1, KeyS: 1, ArrowRight: 1, ArrowUp: -1, KeyW: -1, ArrowLeft: -1 }[e.code];
    if (step) {
      e.preventDefault();
      const buttons = this.#items.map(({ button }) => button).filter(({ hidden }) => !hidden);
      const i = buttons.indexOf(document.activeElement);
      buttons[(i + step + buttons.length) % buttons.length].focus({ focusVisible: true });
    } else if (e.code === 'Escape' && this.#hasRun && !e.repeat) this.start();
    return true;
  }
}

/** The top of a drawn line, if it is long and level enough to walk on. */
function ledgeOf(points) {
  const xs = points.map(([x]) => x);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  if (x1 - x0 < 2.5) return null;
  const y = (x) => {
    let best = -Infinity;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i][0] < points[i - 1][0] ? [points[i], points[i - 1]] : [points[i - 1], points[i]];
      if (x < a[0] || x > b[0]) continue;
      best = Math.max(best, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1));
    }
    return best + 0.1;
  };
  return Doodle.ledge(x0 + 0.05, x1 - 0.05, (x) => y(Math.min(x1, Math.max(x0, x))));
}

/** What the game shows now, as a texture. */
function takePicture(view) {
  const { renderer, show } = view;
  view.show = null; // the opening may still be up
  view.render();
  view.show = show;
  const texture = grab(renderer);
  return { texture, aspect: texture.image.width / texture.image.height };
}
