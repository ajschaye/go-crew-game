# Go Crew! plan

## Decisions

| Topic | Decision |
|---|---|
| Players | Two kids, ages 5 and 7, who are fine with losing, and a 2-year-old with a mode of their own. |
| Platform | Web browser, built with Three.js. No Unity. Models made in Blender. |
| Devices | iPad mini, and the 7.6-inch inner screen of the iPhone Duo. No keyboard. |
| Steering | Tilt the device left and right. No up and down. |
| Skins | Fire truck and airplane, on one shared engine |
| Levels | 10 per skin, each harder than the last, in an easy and a hard mode |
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
| At a stop | Fire, crash or ladder rescue | Airport |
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

## Easy and hard

A grown-up picks the mode for each child in the settings. Each mode keeps its own progress. The fire truck was too easy and the
airplane a little too hard, so the two games start from different places.

| | Easy | Hard |
|---|---|---|
| Fire truck | The first version | About twice as much traffic, a quicker pace, and more that is slow, stuck or cuts across. A flame that is not quite out grows back. |
| Airplane | About a third less traffic than the first version, and a slower pace | About half as much traffic again as the first version, and a slightly quicker pace |

## Little kids

One endless drive for the smallest children, in either vehicle. Everybody makes way, balloons pop, and every six balloons
bring a rainbow. A tap is the horn. There is nothing to lose, no stop and nothing to read. Only holding the grown-up button ends it.

## Arrival scenes

The player walks freely by tapping, or with a thumb control that a grown-up can turn on. A glowing marker shows the next step.
A partner looks after themselves and does a part of the same job. The people in the scene do the talking, each with their own
voice, and their words show over their heads.

- **Fire:** open the truck, get the hose, spray until the fire is out. The partner works the pump, then helps with the hose.
- **Rescue:** somebody is stuck on a balcony away from the fire. Put out the fire, put on an air tank, and ride up in the ladder's bucket
  while the partner works the ladder. Bring the person down and give first aid. The air tank is only worn here.
- **Crash:** open the truck, get the jaws of life while the partner puts out cones, open the door, bring the person out, use the first aid
  kit. No ambulance. People look shaken, with no blood.
- **Airport:** open the door, help passengers off, start the conveyor belt and move the bags to the baggage car. If another stop
  follows, new bags ride up the belt and new passengers board before takeoff. At the last stop everyone gets off.

## Levels

The numbers are in `src/levels.ts`, as the first version had them. The time is for a drive that misses no tanks.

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

## Sound

The siren is on for the whole drive and quieter at a stop. The engine follows the speed. Each game, the stops and the little kids'
drive have their own music. All of it steps back while somebody talks. Music and sound can be turned off separately.

## Controls on iPad and iPhone

- iOS asks for permission before a page can read tilt. It needs HTTPS and a tap, so the Go button asks for it.
- A web page cannot lock screen rotation on iOS. Tilting could flip the screen, so the first screen tells a parent how to
  turn on rotation lock and put the game on the home screen. The settings can show it again.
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

**After Stage 3: what the kids said.** Easy and hard modes, the ladder rescue, a partner, voices in the scene, the baggage belt, a bigger
airport, passengers in the windows, engine sounds and music, and the little kids' drive.

Left out on purpose: flying up and down, and ambulances.
