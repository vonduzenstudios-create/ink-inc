const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'KeyZ', 'KeyK'],
  tipLeft: ['KeyQ'],
  tipRight: ['KeyE'],
};
const BOUND = new Set(Object.values(KEYS).flat());
const STICK_DEADZONE = 0.35;

/** Keyboard and gamepad, read once per fixed step. */
export class PlayerInput {
  constructor(target = window) {
    this.held = new Set();
    this.order = 0; // which of left/right was pressed last
    this.jumpQueued = false;
    this.upQueued = false;
    this.padJump = false;
    this.padUp = false;
    this.target = target;

    this.onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!BOUND.has(event.code)) return;
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (KEYS.left.includes(event.code)) this.order = -1;
      if (KEYS.right.includes(event.code)) this.order = 1;
      if (KEYS.jump.includes(event.code)) this.jumpQueued = true;
      if (KEYS.up.includes(event.code)) this.upQueued = true;
    };
    this.onKeyUp = (event) => this.held.delete(event.code);
    this.onBlur = () => this.held.clear();
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  isDown(action) {
    return KEYS[action].some((code) => this.held.has(code));
  }

  /** Presses are queued, so one that falls between two steps is never lost. */
  read() {
    const pad = this.readPad();
    const left = this.isDown('left') || pad.x < 0;
    const right = this.isDown('right') || pad.x > 0;
    const intent = {
      x: left && right ? this.order : Number(right) - Number(left),
      up: this.isDown('up') || pad.up,
      down: this.isDown('down') || pad.down,
      jumpHeld: this.isDown('jump') || pad.jump,
      jumpPressed: this.jumpQueued || (pad.jump && !this.padJump),
      upPressed: this.upQueued || (pad.up && !this.padUp),
      lean: this.lean(pad),
    };
    this.jumpQueued = false;
    this.upQueued = false;
    this.padJump = pad.jump;
    this.padUp = pad.up;
    return intent;
  }

  /** How far to tip the page, from -1 (left side down) to 1. Triggers can tip it part of the way. */
  lean(pad) {
    const lean = Number(this.isDown('tipRight')) - Number(this.isDown('tipLeft'));
    return lean || pad.lean;
  }

  readPad() {
    const pad = navigator.getGamepads?.().find((p) => p?.mapping === 'standard');
    if (!pad) return { x: 0, up: false, down: false, jump: false, lean: 0 };
    const [stickX, stickY] = pad.axes;
    const pressed = (index) => pad.buttons[index]?.pressed ?? false;
    const left = pressed(14) || stickX < -STICK_DEADZONE;
    const right = pressed(15) || stickX > STICK_DEADZONE;
    return {
      x: Number(right) - Number(left),
      up: pressed(12) || stickY < -0.6,
      down: pressed(13) || stickY > 0.6,
      jump: pressed(0),
      lean: (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0),
    };
  }

  dispose() {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
  }
}
