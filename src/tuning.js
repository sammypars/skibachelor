// Every number worth tuning for how skiing feels and looks, in one place.
// Physics is SI (m, s, kg, rad). Change a value, reload the page.

export const PHYSICS = {
  G: 9.81,
  MASS: 80, // kg, rider and kit
  RHO: 1.0, // air density at 2,000 m
  CDA_STAND: 0.55, // drag area, m^2
  CDA_TUCK: 0.25,
  MU_SNOW: 0.045, // ski base on groomed snow
  MU_RAIL: 0.07, // ski base on steel / UHMW
  MU_LAT_HOLD: 0.75, // sideways grip with the skis held lightly on edge
  MU_LAT_EDGE: 1.35, // ... fully edged and pressured
  MU_SCRAPE: 0.72, // skis sideways in a hockey stop
  MU_BUTTER: 0.12, // flat base pivoting on the snow
  SIDECUT_R: 16, // ski sidecut radius (m)
  EDGE_MAX: 1.05, // ~60 degrees of edge
  EDGE_RATE: 3.2, // how fast the skis roll onto edge (1/s): tap for a gentle turn, hold to tighten
  PIVOT_RATE: 2.3, // steering the skis round at low speed (rad/s)
  BUTTER_RATE: 4.4,
  COM: 0.9, // centre of mass above the feet (m)
  // Rotation in the air is angular momentum L = I * w, set at takeoff and
  // conserved: the body can only change how fast it turns by changing shape
  // (inertia I relative to standing). Tucked tight it turns faster, arms out
  // slower.
  SPIN_POP: 4.6, // rad/s of spin a full wind-up throws (a flat pop gets you round about 270)
  FLIP_POP: 7.2, // rad/s of flip a full pop throws
  I_TUCK: 0.85, // knees up, arms in
  I_SPOT: 0.95, // spotting is mostly opening up: it can't add much
  I_GRAB: 0.85,
  I_OPEN: 1.6, // arms and legs spread
  ARM_TORQUE: 1.4, // rad/s^2: with no wind-up, arms can start a lazy turn
  ARM_MAX: 1.1,
  SUBSTEPS: 4,
  LIFT_REACH: 28, // how close to a bottom terminal to board (m)

  // Landings. The snow stops the speed into it; the impulse that does that
  // also drags on the speed along it (Coulomb friction over the impact), and
  // past what the knees can soak up a heavy hit costs more. A landing that
  // matches the slope has almost no speed into the snow, so it keeps its
  // flow; flat or steep mismatches bleed speed in proportion.
  LAND_MU: 0.15, // tangential speed lost per m/s of impact
  LAND_KNEES: 6, // m/s of impact the legs absorb without extra loss
  LAND_HEAVY: 0.06, // extra loss per (m/s past the knees)^2
  LAND_KEEP_MIN: 0.4, // never lose more than this share in one touchdown

  // Input forgiveness.
  POP_BUFFER: 0.15, // s: Space released this long before touchdown still pops on landing
  COYOTE: 0.1, // s: Space released this long after rolling off a lip still pops

  // Solid things on the map: lift towers, buildings, race gates.
  RIDER_R: 0.35, // rider's collision radius (m)
  TOWER_R: 0.55, // lift tower base radius (m)
  GATE_R: 0.05, // race gate pole radius (m)
  CRASH_INTO: 6, // m/s of speed straight into a solid thing that knocks you down
  GATE_SLOW: 0.92, // speed kept clipping a hinged gate pole
};

export const CAMERA = {
  FOV_BASE: 58,
  FOV_SPEED: 0.4, // degrees per m/s
  FOV_MAX_KICK: 16,
  BACK: 5.2, // distance behind the rider (m)
  BACK_SPEED: 0.1, // ... plus this per m/s
  BACK_MAX: 3.5,
  HEIGHT: 2.0,
  SHAKE_DECAY: 6, // 1/s
  SHAKE_FREQ: 17, // Hz of the shake noise
  SHAKE_LAND: 0.028, // shake per m/s of landing impact
  SHAKE_MAX: 0.4, // m
  SHAKE_HIT: 0.35, // shake from running into something
  SPEED_BUZZ: 0.012, // faint high-speed buzz (m) at 30 m/s
};

export const FX = {
  SPRAY_MAX: 700, // snow spray particles
  TRACK_POINTS: 900, // ski track points kept before the oldest are reused
  FLAKES: 1400, // wind-blown snow around the camera
  FLAKE_BOX: 36, // m: size of the box of flakes that follows the camera
  WIND: [2.4, -0.7, 1.1], // m/s, world space
  STREAKS: 160, // speed lines
  STREAK_FROM: 18, // m/s where speed lines start to show
  STREAK_FULL: 32, // m/s where they're at full strength
};

export const LIGHTING = {
  EXPOSURE: 0.95,
  BLOOM: true, // default on desktop (off on touch devices); the Rider panel can change it
  BLOOM_STRENGTH: 0.32,
  BLOOM_RADIUS: 0.55,
  BLOOM_THRESHOLD: 0.93, // lit snow sits at 0.85-0.92 luminance: below this it would all glow and haze the rider
  SNOW_BUMP: 0.3, // strength of the close-up snow micro-relief in the shading
  SNOW_BUMP_RANGE: 70, // m from the camera where it fades out
  RIM: 0.35, // rim light on the rider against bright snow
  RIM_COLOR: [0.85, 0.92, 1.0],
};
