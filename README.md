# AQUEDUCT — Water Delivery Mayhem

A browser driving game about getting a moving load of water through winding mountain roads. This folder contains the ready-to-serve game. The entry point is [index.html](./index.html). Everything needed to play ships here, including Three.js, fonts, procedural models, shaders and synthesized sound. There is no build step, runtime CDN, login or server-side game process.

## First delivery

Start with the Water Bug at the Waterworks. You already have **165.75 L** in a 195 L open tank. The green marker points to Meadow Farm, 220 m ahead. Aim to deliver at least **92 L**. The smooth route follows the paved road over the bridge. The amber dashed line on the map takes you down a rougher shortcut.

1. Accelerate with **W**. Tap **A/D** for small corrections. Slow down before the bend and leave room for the water to surge forward.
2. Stop inside the green ring using **Space**. Keep the rear outlet within reach of the green pump. With a long trailer, pull the cab beyond the ring.
3. Press **E** to connect, then **F** to unload. The hose releases automatically on completion. Use the on-screen speed control for 5× pumping. Blue pumps refill you the same way.
4. Open the Workshop for new tanks, baffles and upgrades. Career unlocks equipment after the first job and adds regions and vehicles with successful jobs. Credits record earnings. Unlocks depend on completed jobs, so there is no need to spend them.

Click **Drive** or the green mode name to change modes. **Routes** controls region, seed, weather and engineering test selection. Free Play gives immediate access to the complete fleet and all tuning controls.

## Controls

| Input | Action |
| --- | --- |
| W / S | Drive, brake or reverse |
| A / D | Steer |
| Space | Parking brake |
| Shift | Boost and low-speed traction assist on difficult ground |
| E / F | Connect or release the hose, start or pause the pump |
| Q / X | Choose or activate arcade equipment. X repairs damage when power-ups are off |
| C / T / V | Cycle cameras, toggle tank cutaway, toggle tank monitor |
| H / M / L | Engineering data, map, headlights |
| R | Recover with the current load |
| B / Esc | Workshop prompt or pause |
| Drag / scroll | Orbit and zoom in the workshop and orbit view |

Remap keys in Settings. Gamepad driving uses the left stick and triggers. A brakes, B boosts, X connects, Y pumps, the bumpers change view and recover, and Start pauses. Menus work with a mouse or touch. Use Pause → Transfer between tanks to shift a stationary multi-compartment load. E stops the transfer early.

## Events

- **Career Delivery** rewards delivered volume, retention, time and condition. Miss the target time and you can still finish for reduced points.
- **Water Rush Grand Prix** adds 0.8 seconds for each percentage point lost. An opponent finishing later can beat you. The remaining field runs forward until the result is decided.
- **Maximum Retention** requires 70% of the original load. Watch the moving barriers.
- **Splash Stunts** scores jumps, landings, lean and sideways slides. Keep 25% to finish.
- **Fill the Pool** races rival crews to 1.8 starting loads. Keep following the next marker, alternating delivery and refill stops.
- **Reservoir Rescue** needs three deliveries in 150 seconds. Automatic portions leave enough for later stops. Pause to switch to manual control.
- **Mountain Marathon** spans 2.2 km with one intermediate refill.
- **Tanker Ball** rewards the most water remaining after 75 seconds in the arena.
- **Hydro Engineering Trials** includes automatic braking at 100 m, slalom, hill, side slope and rough road tests. Repeat the same trial, region, seed and weather with another build and compare results in Records.
- **Endless Delivery** streams successive deliveries and refill stops. Finish the run from Pause.
- **Free Play** allows arbitrary builds, fill fractions, liquid density, gravity, damping, wind and other tuning. Draining the tank from Pause is counted separately from delivered water.

Optional power-ups are fictional arcade effects. Switch them on in Settings for the Grand Prix, stunts, pool, arena, endless or free play events. Q selects among 15 effects and X uses one. They include timed boosts, emergency refills, water recovery and repairs.

## Performance and storage

Use Chrome with WebGL 2 and hardware acceleration. Medium graphics and Balanced liquid detail are the defaults. Start with Low and Performance on slower integrated GPUs. The tank monitor draws the scene a second time. Turn it off first if performance drops. Adaptive resolution is independent of the 120 Hz physics step. Actual frame rate depends on the device.

Three local save slots use IndexedDB. Each slot keeps its latest replay in OPFS when available, with IndexedDB fallback. Replay frames capture about ten samples per simulated second and retain roughly the last five to six minutes. You can step, scrub, slow down, orbit, use a cutaway, capture a PNG or record WebM where supported. Select Save replay while paused or finish a run. Clearing this site's browser storage removes saves. Private or restricted sessions can use in-memory play.

## Simulation and scope

- [physics.js](src/physics.js) tracks liters per compartment. Liquid mass in kilograms equals liters times density in kg/L. Damped gravity-wave modes respond to measured acceleration, pitch, roll and suspension disturbances. Sampling the deformed surface gives the liquid centroid. Surface overflow and leak rates reduce actual volume. Fluid reaction and combined mass distribution feed into the vehicle step.
- [session.js](src/session.js) handles sources, pumps, destinations, appearance-independent scoring, driver AI and replay samples. The water ledger balances incoming water against remaining, delivered, drained, leaked and spilled liters, less recovered water.
- [world.js](src/world.js) constructs deterministic streamed terrain, roads, trails, scenery, shadows and weather. The vehicle modules generate original assemblies from common chassis and cab parts. [tank.js](src/tank.js) deforms water from the same simulation the truck uses. [audio.js](src/audio.js) generates the sound layers through Web Audio.
- This is a stylized procedural game with reduced rigid-body and modal water physics. Graphics use WebGL 2, simplified environment reflections, refraction and wetness. Damage uses a shared integrity value and leaks. The regions reuse road and service-station systems. The game does not include a WebGPU renderer, full part detachment, independently simulated flexible bags, interactive shop machinery, a manual road editor or synchronized split-screen replay comparison.

## Optional developer checks

The tests use modern Node only for development. No development tools are required to play. Run from the repository root with Node 22.18+.

```sh
node tests/physics.mjs
node tests/world.mjs
node tests/delivery.mjs
```

The delivery suite uses steering and throttle on the introductory, stunt, retention and rescue roads and controlled checkpoints for several longer transfer tests. Tests cannot establish a frame rate on a particular Chromebook.

Three.js r180 is included under its [MIT license](vendor/THREE-LICENSE.txt). Barlow Condensed and Inter are distributed under their respective [Barlow](vendor/BARLOW-LICENSE.txt) and [Inter](vendor/INTER-LICENSE.txt) Open Font Licenses.
