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

  // On ice, which also pulls them down its slopes.
  iceAccel: 10,
  iceBrake: 1.2,
  iceTurn: 14,
  iceTopSpeed: 17,
  iceGravity: 20,
  glideBrake: 1.5, // in the air, for the speed that they took along from ice

  crouchSpeed: 2.6,
  crouchAccel: 40,
  crouchSlide: 15, // braking while sliding, from crouching at a run
  crouchSlideTurn: 45, // the same while steering against it
  crouchHop: 0.2, // room above the head that a jump while crouched needs

  // Highest acceleration while leaning on something movable with the chest, such as part of what
  // they stand on. See PUSH for the hands.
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

// Under water, with a diving helmet. Metres and seconds.
export const SWIM = {
  walkSpeed: 4.4,
  speed: 5, // to the side
  accel: 16,
  rises: 4.6, // while jump or up is held
  dives: 5, // while down is held
  sinks: 1.5, // while nothing is
  liftAccel: 26,
  leap: 0.8, // share of a normal jump as they come out of the water with jump held
};

// Holding their breath in helium.
export const BREATH = {
  lasts: 6, // seconds in pure helium. Half as much of it leaves them twice as long
  thin: 0.1, // share of helium that they don't notice
  returns: 2, // seconds of air until all of it is back
};

// Pushing loose things by hand. Metres, seconds and newtons.
export const PUSH = {
  force: 1400, // the strongest push. It fades to nothing at topSpeed, so heavy things go slowly
  topSpeed: 7,
  reach: 0.4, // how far from the chest a thing can be for them to start pushing
  stretch: 0.9, // how far they reach in under one that leans over them
  armLength: 0.28, // how much of that they keep while walking behind something
  gap: 0.12, // between their chest and what hangs over
  follow: 10, // how fast they get back to that, per second
  low: 0.1, // the hands go between these heights above the feet
  high: 1.25,
  comfort: 0.75, // where the hands are drawn if the thing reaches that high
  facing: 0.6, // how squarely a surface has to face them, as a cosine
  // On a flat side both hands get a grip. That keeps it from toppling forward and takes some weight off.
  handsApart: 0.2,
  flat: 0.995, // how alike the surface is at both hands, as a cosine. Big wheels are not flat
  steady: 1500, // newton metres
  tipping: 8, // how fast it can tip to lie flat, per second
  carry: 350, // newtons, but never more than carryShare of its weight
  carryShare: 0.5,
  // Something that moves slower than stuckSpeed for a while is heaved over: the hands go up
  // along it, and lift as well as push.
  stuckSpeed: 0.25,
  patience: 0.8,
  heaveSpeed: 0.7,
  lift: 0.6, // radians
};
