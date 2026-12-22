// Every number that shapes how the player feels. Metres, seconds, kilograms.

export const BODY = {
  halfWidth: 0.25,
  halfHeight: 0.8,
  crouchHeight: 0.74, // from the feet to the top while crouched. Fits a hole as wide as the correction fluid's brush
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

  crouchSpeed: 2.6,
  crouchAccel: 40,
  crouchSlide: 15, // braking while sliding, from crouching at a run
  crouchSlideTurn: 45, // the same while steering against it
  crouchHop: 0.2, // room above the head that a jump while crouched needs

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
  stepOverHeight: 0.5, // how far up to step onto a line drawn through the feet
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

  // On a rope. Lengths are from the player's centre up to their hands.
  ropeReach: 0.6, // on one that hangs
  crossReach: 0.95, // under one that is tied at both ends
  ropeGrabX: 0.42, // how far to the side they can grab one
  ropeGrabSpeed: 4, // rising faster than this, they only grab one if up is held
  ropeCooldown: 0.35,
  ropeUpSpeed: 3.2,
  ropeDownSpeed: 5.5,
  crossSpeed: 3.6,
  ropePump: 9, // how hard they can swing it, in metres per second squared
  ropeJump: 0.85, // share of a normal jump when letting go of one
  tightJump: 1, // the same from under a tight one, just enough to land on top of it
  ropeJumpX: 2.5, // speed added to the side
  bandJump: 0.75, // share of a normal jump off a tight one that is at rest
};
