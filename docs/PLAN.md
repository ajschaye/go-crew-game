# Go Crew! plan

## Decisions

| Topic | Decision |
|---|---|
| Players | Two kids, ages 5 and 7. They are fine with losing. |
| Platform | Web browser, built with Three.js. No Unity. Models made in Blender. |
| Devices | iPad mini, and the 7.6-inch inner screen of the iPhone Duo. No keyboard. |
| Steering | Tilt the device left and right. No up and down in the first version. |
| Skins | Fire truck and airplane, on one shared engine |
| Levels | 10 per skin, each harder than the last |
| Look | Realistic, age appropriate, no blood |
| Reading | Very basic words in both skins. Tapping a word reads it aloud in a recorded, natural voice, so the 5-year-old can play too. |
| Site and repo | `go-crew-game.vercel.app`, `ajschaye/go-crew-game`, private |

## One engine, two skins

The engine owns movement, tilt, collisions, pickups, stops, tasks, levels and saving. A skin is data plus models: its
vehicle, scenery, traffic, pickup, sounds and list of tasks. The engine never checks which skin is running.

| | Fire truck | Airplane |
|---|---|---|
| Place | New York City style streets | Sky between airports |
| Vehicle | New York style quint (pump, water tank, hoses, ladder) in red and white, with Go Crew markings and no FDNY name or badge | Passenger plane, passengers visible behind the pilot |
| Traffic | Most cars pull over for the siren; some are slow or stuck | Other planes to fly around |
| Pickup | Water tanks | Fuel tanks |
| At a stop | Fire or crash | Airport |
| You control | Firefighter | Crew member |

## Rules

- **Moving:** the vehicle goes forward by itself. The player steers around obstacles.
- **Pickups:** each leg needs a set number of tanks before its stop. The stop appears only once the player
  has enough, so missing tanks means a longer drive and never a dead end.
- **Hits:** a parent setting with three choices: 1 hit restarts the level, 3 hits (the default), or no limit.
- **Losing:** the level restarts from its beginning, even after the first stop.
- **Progress:** one slot for each child, found by a picture they pick. No names. Saved on that device only.
- **Timer:** off by default, with a setting to turn it on. It counts up and never ends a level.
- **Grown-up settings:** open by holding a button, so a quick tap does not reach them.
- **Stops:** one in early levels, two or three in later ones.

## Arrival scenes

The player walks freely, with a thumb control. A glowing marker shows the next step.

- **Fire:** tap "Control Firefighter", get the hose, spray until the fire is out.
- **Crash:** tap "Control Firefighter", get the jaws of life, open the door, bring the person out, use the first aid
  kit. No ambulance for now. People look shaken, with no blood.
- **Airport:** park, open the door, help passengers off, unload luggage. If another stop follows, new passengers and
  their luggage board before takeoff. At the last stop everyone gets off.

## Levels

The numbers are in `src/levels.ts`. The time is for a drive that misses no tanks.

| Level | Stops | Tanks per leg | Weather | What is new | Time |
|---|---|---|---|---|---|
| 1 | 1 | 3 | Day | Most traffic pulls over | 26 s |
| 2 | 1 | 4 | Day | More traffic | 27 s |
| 3 | 1 | 5 | Day | Stuck vehicles in the outer lanes | 28 s |
| 4 | 2 | 4 | Day | Two stops | 50 s |
| 5 | 2 | 5 | Day | Vehicles that change lanes | 53 s |
| 6 | 2 | 6 | Night | Night | 55 s |
| 7 | 2 | 6 | Rain | Rain | 53 s |
| 8 | 3 | 6 | Day | Three stops | 78 s |
| 9 | 3 | 7 | Rain | Heavy traffic | 80 s |
| 10 | 3 | 8 | Night | Everything together | 81 s |

A test drives every course without a hit, moving across the road slowly enough for a child to copy.

## Controls on iPad and iPhone

- iOS asks for permission before a page can read tilt. It needs HTTPS and a tap, so the Go button asks for it.
- A web page cannot lock screen rotation on iOS. Tilting could flip the screen, so a parent screen will explain how to
  turn on rotation lock.
- On the iPhone Duo's inner screen, the browser's screen angle is a quarter turn away from the tilt sensor's. The game
  works out which edge is the bottom from gravity instead.
- Tilt sets a place across the road, so a level device brings the vehicle back to the middle.
- The game sets "straight ahead" from how the device is held at the start of each level. The grown-up settings
  offer Gentle, Medium (the default) and Quick steering, and the choice is saved on the device.
- If tilt is refused or missing, holding the left or right side of the screen steers instead.
- The iPhone Duo folds. The game is laid out for the inner screen only. Folding it in the middle of a level pauses
  the game.

## Stages

**Stage 0: Setup.** Three.js project, tests, and a Vercel site with a test page where tilting moves a box.
Done when it works on the real iPad mini and iPhone Duo.

**Stage 1: Home screen.** Both vehicles in 3D, tap to pick. Level picker with locked and finished levels, saved
progress, and parent settings for hits, timer, sound and tilt.
Done when a skin and level can be picked and progress survives a restart.

**Stage 2: Driving and flying.** Chase camera, tilt, traffic, tanks, hits and restart, stops. Shapes made in code
first, then Blender models once it is fun.
Done when all 10 courses can be finished in both skins, with a placeholder at each stop.

**Stage 3: Arrival scenes.** Fire, crash and airport, with sound, basic words and celebrations.
Done when all 20 levels play from the home screen to the finish on both devices.

The biggest risk is realistic models running smoothly on a tablet and phone. Stage 2 sets a size budget for models
and tests on the real devices before all the art is made.
