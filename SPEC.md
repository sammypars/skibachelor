# Spec: physics, graphics and rider overhaul (gap-fill)

Size: **full**.

## What's already there (kept, not rebuilt)

The brief is generic; this game already has most of it: gravity along the
real snow normal, carve vs skid with edge grip limits, ballistic air with
spin/flip angular momentum, landing judging (Stomped / Cased / Knuckled /
Overshot / Hand drag / Butt check), camera shake and FOV kick, ski tracks,
snow spray, PCF soft shadows fitted to the view, hemisphere fill, ACES tone
mapping, exp fog, snow grain and glints, and a skinned rider with two skis,
poles, goggles, IK hands and pole plants. Rewriting those would throw away
tuned, working code. This spec fills the real gaps.

## Out of scope / never touched

Map data and placement: `src/data/**`, `src/world/**`, and the geometry or
placement code in `src/render/{parks,lifts,buildings,trees,race,lakes,peaks,region,people}.js`.
Controls and key bindings stay as they are.

## Criteria

**Map intact**
- AC-1: No file under `src/data/` or `src/world/` changes, and the world check prints the same thing as before.
  Check: `git diff --name-only HEAD -- src/data src/world` is empty, and `npm run check` output matches `check-before.txt` in the scratchpad line for line except the `built in N ms` timing.

**Tuning in one place**
- AC-2: A new `src/tuning.js` exports `PHYSICS`, `CAMERA`, `FX` and `LIGHTING` objects; `ski.js`, `ski-fx.js` and the new effects read their numbers from it (no duplicated literals for the same values).
  Check: `grep -n "from './tuning.js'" src/ski.js src/ski-fx.js` finds both; `grep -nE "^const (MU_SNOW|SIDECUT_R|EDGE_MAX|CDA_TUCK) =" src/ski.js` finds nothing.

**Physics**
- AC-3: Landings lose speed in proportion to how badly the skis meet the slope (impact into the snow), smoothly rather than by thresholds: a slope-matched landing keeps ≥ 95% of tangential speed, a heavy flat one loses noticeably more.
  Check: in the browser, call the exposed landing-loss function for impact 2 m/s and 10 m/s at 15 m/s tangential; first keeps ≥ 0.95, second keeps ≤ 0.85.
- AC-4: Input buffering: Space released up to 0.15 s before touchdown still pops on landing; a pop tapped up to 0.1 s after the skis leave the snow off a lip still counts as a takeoff pop.
  Check: code read of the buffer timers in `ski.js`, plus the browser test of AC-3's hook firing a buffered pop.
- AC-5: Lift towers, lift terminals, lodge buildings and race gates are solid: skiing into one at > 6 m/s crashes ("Lift tower!", "Building!", "Gate!"); below that you're stopped and pushed out, not snagged. Uses the existing world coordinates only.
  - Decision (2026-12-09, owner): keep race gates soft (slap, shake, 8% speed loss, no crash) and lift terminals non-solid so loading and unloading stay clear. Towers and buildings stay solid as written.
  Check: in the browser, place the skier 3 m from a lift tower heading into it at 12 m/s, step 1 s, and `lastCrash` names it; repeat at 3 m/s and the skier ends outside the tower's radius, not crashed.
- AC-6: No micro-airs from terrain seams: riding straight down a groomed run for 20 s at speed produces zero takeoffs with airtime < 0.08 s.
  Check: in the browser, a scripted 20 s straight run counts short-air events; count is 0.

**Graphics and atmosphere**
- AC-7: Post-processing: subtle bloom on bright highlights (sun glints, lenses) through an EffectComposer, on by default on desktop, off by default on touch devices, with a toggle in the Rider panel's settings. Tone mapping and colour output still look the same with bloom off.
  Check: screenshot with bloom on and off; `window.__mtb.post.enabled` reflects the toggle.
- AC-8: Snow lighting responds to micro-relief: close-up snow gets a bump/normal perturbation from the existing detail noise, so low sun shows grain in the shading (not only in albedo).
  Check: close-up screenshot at a low sun angle shows lit/shaded grain; shader contains the normal perturbation.
- AC-9: Drifting snow and wind: a light field of wind-blown flakes around the camera while skiing, and speed streaks that fade in above ~18 m/s. Both capped in particle count from `FX`.
  Check: screenshot while skiing fast shows both; particle buffers sized from `FX`.
- AC-10: Camera shake is smooth (noise-based, decaying), not per-frame random jitter, and also fires on obstacle hits.
  Check: code read; shake offset uses a time-continuous noise function.
- AC-11: Readability: the rider gets a faint rim light so they separate from bright snow in flat light.
  Check: screenshot of the rider against snow.

**Rider animation**
- AC-12: Counter-rotation and angulation in carves: the upper body faces down the fall line while the skis carve across it, scaled by edge angle and speed (not only in skids).
  Check: in the browser, mid-carve `ski` pose params show non-zero `twist` toward the fall line; screenshot shows it.
- AC-13: Knee/hip flex follows load: crouch deepens with g-load in compressions and with steepness, extends over rollers.
  Check: pose `crouch` correlates with `gLoad` over a 10 s scripted run (logged samples).
- AC-14: Secondary motion: jacket hem, gaiter/hood (when down) and pack sway on a spring driven by acceleration and airspeed, and settle when stopped.
  Check: screenshots stopped vs fast; the spring state is non-zero at speed and ~0 at rest.

**Nothing broken**
- AC-15: The game loads with no console errors; ski a run, hit a park jump, ride a lift, open the Rider panel, fly the drone.
  Check: browser run of each, `read_console_messages onlyErrors` empty, screenshots.
- AC-16: Frame time doesn't regress badly: average frame time while skiing within 20% of before.
  Check: measure 300 frames before and after in the browser on the same view.
- AC-17: README documents the new pieces and `src/tuning.js`.
  Check: read README.

## How checking runs

The tester subagent can't drive a browser, so it runs the git, grep and
`npm run check` items and reads code; I run the browser checks myself and
look at every screenshot.
