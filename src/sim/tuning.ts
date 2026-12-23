/**
 * Every number that shapes the feel of the game lives here. Units are metres, seconds and degrees.
 * Jumps are authored as *heights*; launch velocities are derived, so level metrics stay exact while tuning.
 */
export const DEFAULTS = {
  // Run
  runSpeed: 9,
  groundAccel: 62,
  groundDecel: 52,
  turnRateSlow: 1700,
  turnRateFast: 640,
  overspeedDecel: 11,
  skidDecel: 62,
  skidAngle: 125,
  slopeInfluence: 0.35,

  // Jump
  gravity: 37,
  fallGravity: 1.45,
  cutGravity: 2.9,
  apexSpeed: 2.4,
  apexGravity: 0.5,
  maxFall: 27,
  jumpHeight: 2.5,
  jumpHeight2: 3.3,
  jumpHeight3: 5,
  chainWindow: 0.2,
  slopeLaunch: 0.6,
  liftLaunch: 0.4,

  // Air
  airAccel: 34,
  airDecel: 13,
  airOverspeedDrag: 1.5,
  airTurnRate: 480,

  // Forgiveness
  coyoteTime: 0.1,
  jumpBuffer: 0.13,
  footRadius: 0.27,
  wallCoyote: 0.14,
  wallReach: 0.3,
  ledgeGrab: 1,
  cornerCorrection: 1,

  // Slide & long jump
  slideFriction: 6.5,
  slideGravity: 30,
  slideSteer: 105,
  slideMax: 23,
  slideBoost: 1.5,
  longJumpSpeed: 14.5,
  longJumpHeight: 1.7,
  longJumpGravity: 0.62,

  // Acrobatics
  backflipHeight: 4.8,
  sideflipHeight: 4.2,
  diveSpeed: 14,
  diveLift: 5.2,
  rolloutHeight: 1.1,
  poundDelay: 0.2,
  poundSpeed: 34,
  poundJumpHeight: 5.6,

  // Poncho glide
  glideFall: 2.6,
  glideSpeed: 10.5,
  glideAccel: 22,

  // Rails
  railSpeed: 15,
  railMax: 25,
  railGravity: 20,
  railJumpHeight: 2.3,
  railHop: 8,
  railReach: 0.9,

  // Wall run
  wallRunSpeed: 11.5,
  wallRunTime: 1.15,
  wallRunLift: 3.4,
  wallRunGravity: 7,
  wallKickHeight: 2.5,
  wallKickPush: 8,

  // Tumbleweed roll
  rollSpeed: 12,
  rollMax: 30,
  rollGravity: 36,
  rollSteer: 135,
  rollDrag: 1.6,
  rollBounce: 0.75,
  rollJumpHeight: 2.2,

  // Bounce chain
  bounceHeight: 3,
  bounceBonus: 0.3,
  bounceAssist: 1,

  // Planets
  gravityTurn: 400,

  // Lasso
  lassoRange: 10.5,
  ropeLength: 5.2,
  swingGravity: 30,
  swingPump: 13,
  swingAngle: 68,
  swingJumpHeight: 2.2,

  // Walls
  wallSlideSpeed: 3.2,
  wallJumpHeight: 3,
  wallJumpPush: 9,
  wallJumpLock: 0.17,
};

export type Tuning = typeof DEFAULTS;
export type TuningKey = keyof Tuning;

type Meta = [key: TuningKey, label: string, min: number, max: number, step: number, hint: string];

export const GROUPS: { name: string; items: Meta[] }[] = [
  { name: 'Run', items: [
    ['runSpeed', 'Top speed', 4, 16, 0.1, 'Full-stick ground speed, m/s'],
    ['groundAccel', 'Acceleration', 10, 150, 1, 'Tapers off as you near top speed'],
    ['groundDecel', 'Braking', 10, 150, 1, 'Applied when the stick is released'],
    ['turnRateSlow', 'Turn rate, slow', 200, 3000, 10, 'Degrees per second from standstill'],
    ['turnRateFast', 'Turn rate, fast', 100, 2000, 10, 'Degrees per second at top speed'],
    ['skidDecel', 'Skid braking', 10, 150, 1, 'Braking during a hard reversal'],
    ['skidAngle', 'Skid angle', 90, 180, 1, 'Reversals sharper than this skid'],
    ['overspeedDecel', 'Overspeed decay', 0, 60, 0.5, 'How fast bonus speed bleeds off when running'],
    ['slopeInfluence', 'Slope influence', 0, 1, 0.01, 'How much hills change run speed'],
  ] },
  { name: 'Jump', items: [
    ['jumpHeight', 'Jump 1 height', 0.5, 8, 0.1, 'Metres, held'],
    ['jumpHeight2', 'Jump 2 height', 0.5, 10, 0.1, 'Metres, held'],
    ['jumpHeight3', 'Jump 3 height', 0.5, 12, 0.1, 'Metres, held'],
    ['gravity', 'Rise gravity', 10, 90, 0.5, 'Higher is snappier; heights stay the same'],
    ['fallGravity', 'Fall multiplier', 0.5, 4, 0.05, 'Extra gravity on the way down'],
    ['cutGravity', 'Release multiplier', 1, 8, 0.1, 'Extra gravity when jump is let go early'],
    ['apexSpeed', 'Apex window', 0, 8, 0.1, 'Vertical speed that counts as the apex'],
    ['apexGravity', 'Apex gravity', 0.1, 1, 0.05, 'Hang at the apex while jump is held'],
    ['maxFall', 'Terminal speed', 8, 60, 0.5, 'Fastest fall, m/s'],
    ['chainWindow', 'Chain window', 0, 0.6, 0.01, 'Time after landing to chain the next jump'],
    ['slopeLaunch', 'Slope launch', 0, 1, 0.05, 'Uphill speed added to a jump'],
    ['liftLaunch', 'Lift launch', 0, 1, 0.05, 'Rising platform speed added to a jump'],
  ] },
  { name: 'Air control', items: [
    ['airAccel', 'Acceleration', 0, 120, 1, 'Steering force in the air'],
    ['airDecel', 'Drag, no input', 0, 80, 1, 'Braking with the stick released'],
    ['airOverspeedDrag', 'Overspeed drag', 0, 20, 0.5, 'Decay above run speed'],
    ['airTurnRate', 'Facing rate', 0, 1500, 10, 'Degrees per second'],
  ] },
  { name: 'Forgiveness', items: [
    ['coyoteTime', 'Coyote time', 0, 0.4, 0.01, 'Jump after leaving a ledge'],
    ['jumpBuffer', 'Jump buffer', 0, 0.4, 0.01, 'Jump pressed before landing'],
    ['footRadius', 'Foot radius', 0, 0.36, 0.01, 'How far off an edge you can stand'],
    ['wallCoyote', 'Wall coyote', 0, 0.4, 0.01, 'Wall jump after leaving a wall'],
    ['wallReach', 'Wall reach', 0, 1, 0.01, 'Wall jump before touching a wall'],
    ['ledgeGrab', 'Ledge grab', 0, 1, 1, '0 off, 1 on'],
    ['cornerCorrection', 'Corner correction', 0, 1, 1, 'Slip around ceiling corners'],
  ] },
  { name: 'Slide & long jump', items: [
    ['slideFriction', 'Slide friction', 0, 30, 0.5, 'Speed lost per second'],
    ['slideGravity', 'Slope pull', 0, 60, 1, 'Downhill acceleration'],
    ['slideSteer', 'Slide steering', 0, 360, 5, 'Degrees per second'],
    ['slideMax', 'Slide top speed', 10, 40, 0.5, 'm/s'],
    ['slideBoost', 'Entry boost', 0, 8, 0.1, 'Speed gained entering a slide'],
    ['longJumpSpeed', 'Long jump speed', 8, 30, 0.1, 'm/s'],
    ['longJumpHeight', 'Long jump height', 0.5, 5, 0.1, 'Metres'],
    ['longJumpGravity', 'Long jump gravity', 0.2, 1.5, 0.01, 'Lower is floatier'],
  ] },
  { name: 'Acrobatics', items: [
    ['backflipHeight', 'Backflip height', 1, 12, 0.1, 'Metres'],
    ['sideflipHeight', 'Side flip height', 1, 12, 0.1, 'Metres'],
    ['diveSpeed', 'Dive speed', 6, 30, 0.1, 'm/s'],
    ['diveLift', 'Dive lift', 0, 15, 0.1, 'Upward kick, m/s'],
    ['rolloutHeight', 'Rollout height', 0.2, 4, 0.1, 'Metres'],
    ['poundDelay', 'Pound wind-up', 0, 0.6, 0.01, 'Seconds'],
    ['poundSpeed', 'Pound speed', 10, 60, 1, 'm/s'],
    ['poundJumpHeight', 'Pound jump height', 1, 12, 0.1, 'Metres'],
  ] },
  { name: 'Poncho glide', items: [
    ['glideFall', 'Sink rate', 0.5, 10, 0.1, 'Metres lost per second'],
    ['glideSpeed', 'Glide speed', 3, 20, 0.1, 'm/s'],
    ['glideAccel', 'Steering', 0, 80, 1, 'How hard the stick turns a glide'],
  ] },
  { name: 'Rails', items: [
    ['railSpeed', 'Cruising speed', 6, 30, 0.5, 'Speed on a level rail, m/s'],
    ['railMax', 'Top speed', 10, 45, 0.5, 'm/s'],
    ['railGravity', 'Slope pull', 0, 60, 1, 'How much hills speed you up and slow you down'],
    ['railJumpHeight', 'Jump height', 0.5, 6, 0.1, 'Metres'],
    ['railHop', 'Side hop', 2, 16, 0.5, 'Sideways speed when jumping to another rail'],
    ['railReach', 'Catch distance', 0.2, 2.5, 0.1, 'How far off a rail you can land, metres'],
  ] },
  { name: 'Wall run', items: [
    ['wallRunSpeed', 'Speed', 6, 25, 0.5, 'm/s along the wall'],
    ['wallRunTime', 'Time', 0, 4, 0.05, 'Seconds before you slip. 0 turns it off'],
    ['wallRunLift', 'Lift', 0, 10, 0.1, 'Upward speed at the start'],
    ['wallRunGravity', 'Gravity', 0, 40, 1, 'How fast the run sags'],
    ['wallKickHeight', 'Kick height', 0.5, 6, 0.1, 'Metres'],
    ['wallKickPush', 'Kick push', 2, 16, 0.5, 'Speed away from the wall'],
  ] },
  { name: 'Tumbleweed roll', items: [
    ['rollSpeed', 'Flat speed', 6, 25, 0.5, 'm/s on level ground'],
    ['rollMax', 'Top speed', 10, 45, 0.5, 'm/s'],
    ['rollGravity', 'Slope pull', 0, 80, 1, 'Acceleration downhill'],
    ['rollSteer', 'Steering', 20, 400, 5, 'Degrees per second'],
    ['rollDrag', 'Drag', 0, 15, 0.1, 'How fast extra speed fades'],
    ['rollBounce', 'Bounciness', 0, 1, 0.05, 'Speed kept when you hit a wall'],
    ['rollJumpHeight', 'Jump height', 0.5, 6, 0.1, 'Metres'],
  ] },
  { name: 'Bounce chain', items: [
    ['bounceHeight', 'Height', 0.5, 8, 0.1, 'Metres, holding jump'],
    ['bounceBonus', 'Chain bonus', 0, 1.5, 0.05, 'Extra metres for each bounce in a row'],
    ['bounceAssist', 'Aim assist', 0, 1, 1, 'Curve toward the next drone'],
  ] },
  { name: 'Planets', items: [
    ['gravityTurn', 'Turn rate', 60, 1000, 10, 'Degrees per second when gravity changes'],
  ] },
  { name: 'Lasso', items: [
    ['lassoRange', 'Range', 3, 20, 0.5, 'Farthest hook you can catch, metres'],
    ['ropeLength', 'Rope length', 2.5, 10, 0.1, 'The rope reels in to this, metres'],
    ['swingGravity', 'Swing gravity', 8, 70, 1, 'Higher swings faster'],
    ['swingPump', 'Pump', 0, 40, 1, 'How hard the stick drives the swing'],
    ['swingAngle', 'Widest swing', 30, 85, 1, 'Degrees from straight down'],
    ['swingJumpHeight', 'Launch height', 0.5, 6, 0.1, 'Metres, plus part of your upswing'],
  ] },
  { name: 'Walls', items: [
    ['wallSlideSpeed', 'Slide speed', 0, 15, 0.1, 'm/s'],
    ['wallJumpHeight', 'Jump height', 0.5, 8, 0.1, 'Metres'],
    ['wallJumpPush', 'Push-off', 2, 20, 0.1, 'm/s away from the wall'],
    ['wallJumpLock', 'Steering lock', 0, 0.6, 0.01, 'Seconds of reduced steering'],
  ] },
];

export const PRESETS: Record<string, Partial<Tuning>> = {
  Default: {},
  'Assists off': {
    coyoteTime: 0, jumpBuffer: 0, footRadius: 0.05, wallCoyote: 0, wallReach: 0.02,
    ledgeGrab: 0, cornerCorrection: 0, apexGravity: 1,
  },
  Floaty: { gravity: 20, fallGravity: 1.1, cutGravity: 2, apexGravity: 0.6, airAccel: 22, maxFall: 18, groundAccel: 35, groundDecel: 25 },
  Weighty: { gravity: 48, fallGravity: 1.8, apexGravity: 0.85, airAccel: 20, groundAccel: 34, groundDecel: 34, turnRateFast: 380, maxFall: 36 },
};
