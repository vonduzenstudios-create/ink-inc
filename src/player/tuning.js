// Every number that shapes how the player feels. Metres, seconds, kilograms.

export const BODY = {
  halfWidth: 0.25,
  halfHeight: 0.8,
  cornerRadius: 0.1,
  mass: 60,
};

const JUMP_HEIGHT = 2.5;
const JUMP_TIME_TO_APEX = 0.36;

export const MOVE = {
  runSpeed: 7,
  groundAccel: 62,
  groundBrake: 78,
  groundTurn: 115,
  airAccel: 46,
  airBrake: 22,
  airTurn: 70,

  // Highest acceleration while leaning on something movable. Multiplied by the
  // player's mass, this is the strongest push the player can give.
  pushAccel: 18,

  jumpSpeed: (2 * JUMP_HEIGHT) / JUMP_TIME_TO_APEX,
  gravity: (2 * JUMP_HEIGHT) / JUMP_TIME_TO_APEX ** 2,
  fallGravityScale: 1.3,
  apexGravityScale: 0.55, // held jump, near the top
  apexSpeed: 1.8,
  jumpCut: 0.42, // upward speed kept when jump is released early
  maxFallSpeed: 18,
  coyoteTime: 0.09,
  jumpBuffer: 0.12,

  maxSlope: 50 * (Math.PI / 180),
  stepHeight: 0.28,
  stickDistance: 0.2,
  stickSpeed: 4,
  throwSpeed: 5, // rising faster than this, the player leaves a moving object that stops

  wallSlideSpeed: 2.2,
  wallSlideFastSpeed: 6.5, // holding down
  wallSlideBrake: 60,
  wallJumpX: 7.6,
  wallJumpY: 12.4,
  // Jumping off the same wall again without touching anything else gives this
  // much of the height speed, so one wall alone can't be climbed.
  wallJumpRepeat: 0.6,
  wallJumpLock: 0.15,
  wallCoyoteTime: 0.1,

  // Ledge height above the player's centre while hanging.
  hangReach: 0.95,
  grabRangeUp: 0.12,
  grabRangeDown: 0.3,
  grabCooldown: 0.25,
  climbTime: 0.4,
};
