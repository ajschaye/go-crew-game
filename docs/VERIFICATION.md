# Go Crew! 2 verification

## Earlier production release

The production branch was fast-forwarded from `2fdace6` to `9eeb4b1`. [GitHub run 52868137383](https://github.com/ajschaye/go-crew-game/actions/runs/52868137383) passed. Vercel assigned [the public game](https://go-crew-game.vercel.app/) to deployment `dpl_H8STso1rZcq7gE7rR97UbdrjBYZd`. The JavaScript, stylesheet and service worker matched the release build.

For the save check, an isolated Chromium context first served the earlier release files on the production origin and seeded two synthetic version 3 profiles. With interception removed, the browser loaded the public release. The saved Easy and Hard progress, yellow arrow, wider camera and hose interaction were checked there. This did not touch the family’s browser data.

## Walking and camera update

The public game moved to `7fc287d` for walking guidance and `acf3f8c` for aircraft framing. The [original touch test](https://github.com/ajschaye/go-crew-game/actions/runs/52874787992) tapped a fixed screen position that moved closer to the firefighter after reframing. The revised test taps open ground relative to the firefighter’s feet, checks that the walk covers more than one unit and waits for the firefighter to stop before aiming the hose.

The camera tests project the rim of every walking circle in both views at six phone and tablet sizes. They also check that the plane door stays below the top controls. Browser checks cover zoom during the stop, asking the arrow to walk to the car and return, and walking back from the far edge of the airport in portrait orientation. Recheck with the physical Safari toolbars on each device.

## Go Crew! 2 checks

Check [GitHub Actions](https://github.com/ajschaye/go-crew-game/actions?query=branch%3Amain) for the test results of each production commit.

- `e2e/equipment.spec.ts` tests the truck, door, passenger, bandages, balcony, pump, hydrant, airport door and baggage equipment with touch input. The ladder test supplies the hose aim, and the pet and family tests start at their special steps.
- `tests/followup.test.ts` checks the airport task matrix, traffic light release, audio locations, voice coverage and crowd movement.
- `e2e/upgrade.spec.ts` checks the gear room, terminal, cabin, replay controls, late airport signals, advanced fire checks, and map and equipment bay pixels. Set `VERIFY_FILM=1` in Chromium to require a working media encoder during the replay check.
- With a local build running on port 4173, `node scripts/soak.mjs trip-report.csv` checks 12 alternating trips. Set `CREW_SOAK_SECONDS` and `CREW_SOAK_CYCLES` to change the session. Reports include JavaScript heap after explicit garbage collection, graphics resource peaks and page errors. The reduced-resolution software renderer cannot establish real-device frame rates.
- On each physical device, check the diagnostics for each phase, repeat in both orientations with Safari toolbars visible, and compare the voice to the engine, pump and siren through the speakers.


The family’s numbered plan and 12 extras are indexed in [the item review](WISHLIST.md). This page covers the nine original review concerns. Software browser results are separate from checks requiring a family device.

| Family concern | What the game includes | Evidence and remaining checks |
| --- | --- | --- |
| Real device speed | Automatic resolution and shadow changes, Speed mode, smaller low-resolution sky maps, local frame report | `tests/preview.test.ts` checks frame calculations. Check sustained frame rate, battery and temperature on each physical device. |
| Sound mix | Separate sliders, voice sample, four-second driving mix and quieter background under recorded dialogue | `e2e/home.spec.ts` checks recordings, mute and sample controls. Loudness and clarity still need listening on the family devices. |
| Repetitive stops | Special calls, up to three custom stops, role swaps, ten harbor routes, two training games and rotating airport requests | `e2e/base.spec.ts` and `e2e/patrol.spec.ts` exercise examples. `tests/preview.test.ts` checks that both craft can steer to every route target. |
| Hard airport play | Luggage matching, physical bag tags, gate checks, cart requests and fueling | `e2e/base.spec.ts` covers a hard holiday flight and an incorrect lost-item choice followed by a correct one. Difficulty for each child still needs playtesting. |
| Stop code | Airport assets and movement are in `airfield.ts`. Street incidents are in `streetCall.ts`. Extra tasks are in `bonus.ts`. Partner actions and handheld equipment have separate modules. | `tests/job.test.ts` covers job rules. Browser scenarios exercise the truck, hose, balcony, crash and airport. |
| Download and offline use | Versioned local cache, range requests for sound and a self-contained HTML build | `e2e/storage.spec.ts` checks the cached site offline. First use of the hosted version still needs a connection. |
| Errors and stalls | In-memory frame times, slow frames, peak drawing work, graphics resets and error counts under More settings | No remote reports or child identifiers. A tab crash or reload clears these figures. |
| Lost progress | Backup and restore for both picture slots, validation, warnings, smaller progress-only save on quota errors | `tests/save.test.ts`, `tests/preview.test.ts` and `e2e/storage.spec.ts` cover migration, rejected files, quota errors and restore. Different origins do not synchronize. |
| Accessibility | Touch steering, tilt check, motion and flashing controls, shape cues, repeated instructions, direct balloon taps and balloon assist | `e2e/tilt.spec.ts`, `e2e/home.spec.ts` and `e2e/patrol.spec.ts` cover simulated steering, input and shape choices. Child usability and assistive technology checks on real devices remain open. |

## Finding the next circle

Open **Crew Base → Practice → Cutters**. Walk to the truck and take the tool. The arrow should point right from your firefighter, with dots leading to the car. In both camera views the entire circle should be visible above the action button. Tap the arrow, open the door twice, then help the passenger. Check that the arrow now points left toward the truck and tap it to return. Check that changing zoom does not cancel the walk. Repeat **Practice → Bags** in portrait. The route rules are in `tests/wayfinder.test.ts` and touch scenarios are in `e2e/navigation.spec.ts` and `e2e/upgrade.spec.ts`.

## Double check of the 435 items

A second pass read the code behind the list, played stops in a browser and looked at pictures of the drives. It found and fixed these faults:

- **Drives:** scenery and toy cars stood on the runway after takeoff, a green lamp filled the screen on the way out of the garage, the news stand stood in a stoop, steam left the street in bends, and the truck blinked behind "Try again".
- **Stops:** the driver of the crashed car stood in the closed car, the rescued person kept calling for help, the hero turned away at the end, and airport vehicles drove through walls.
- **Sound:** the button names spoke over the horn and chime, later calls fell back to the device voice, and the bakery owner had a man's voice.
- **Devices:** a picture held at 30 frames a second, as in Low Power Mode, was made blurry for nothing. Shadows did not come back after a drop. The screen lock was lost after switching apps. A new release waited for every window to close.

`tests/polish.test.ts` covers the rules that can be checked without a picture. The fall in software frame rate in `trips.csv` did not come back: five truck drives in one tab stayed at 17.6 to 17.8 frames a second, and geometry, texture and heap figures stayed level. After blocks behind the camera were skipped, the same street fell from about 308,000 to 191,000 triangles. No physical device was used.

## Repeated trips

On the follow-up game build, 12 alternating sorties ran in a single Chromium tab in 4.41 minutes with at least 18 seconds of accelerated travel on each trip. No page errors or WebGL errors were logged. The peak texture count after warmup was 85 on the truck route and 46 in the airplane. The JavaScript heap after each return and explicit garbage collection was 11.41 MiB on the first return, 12.28 MiB on the tenth, 12.30 MiB on the eleventh and 12.29 MiB on the last. This short run cannot rule out a slow leak over hours. [Raw trip data](trips.csv)

Real WebKit tests on Linux use simulated input. Its orientation event constructor throws, so the tilt test supplies an event with the same angle properties when needed. That fallback is confined to the test. The browser still runs the game’s permission request, sensor listener, calibration and steering. No test has run on physical Apple devices yet.


On preview commit `18ba302`, one Chromium tab alternated six truck and six airplane free rides over 8.69 minutes. Each ran for at least 40 seconds, advancing the route by an extra four meters per animation frame. No page errors were observed. After returning to Crew Base and requesting garbage collection, the JavaScript heap was 11.28 MiB on the first cycle, peaked at 11.86 MiB and ended at 11.83 MiB. This was software rendering at reduced resolution and frequency. The test cannot rule out slower leaks, track native graphics memory or predict battery life.

## Where to try the additions

- **Crew Base → Rescue boat** or **Helicopter** starts the three-raft lesson. Finish it to choose the next route. Each vehicle has its own record for each picture and difficulty.
- **Crew Base → Fire station → Target practice** and **Crew Base → Airport → Load the carts** start the two training games.
- **Crew Base → Take turns → Two** lets the children choose two jobs. Make a favorite to replay the same sequence later.
- **Grown-ups → More settings** contains the tilt check, sound samples, frame report and local backup controls. Hold the Grown-ups button on the first screen.

## What the automated checks mean

Browser tests run at a simulated iPad viewport. They use synthetic motion events and some advance the drive or move actors to a marker. Most use reduced rendering. These tests check behavior and cannot measure the frame rate or touch accuracy of a physical iPad or iPhone. See [the preview guide](GO-CREW-2.md) for commands and the device checklist.
