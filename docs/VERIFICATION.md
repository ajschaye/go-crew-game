# Go Crew! preview verification

The family’s numbered plan and 12 extras are indexed in [the item review](WISHLIST.md). This page covers the nine original review concerns. Software browser results are separate from checks requiring a family device.

| Family concern | What the preview includes | Evidence and remaining checks |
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

## Repeated trips

On preview commit `18ba302`, one Chromium tab alternated six truck and six airplane free rides over 8.69 minutes. Each ran for at least 40 seconds, advancing the route by an extra four meters per animation frame. No page errors were observed. After returning to Crew Base and requesting garbage collection, the JavaScript heap was 11.28 MiB on the first cycle, peaked at 11.86 MiB and ended at 11.83 MiB. This was software rendering at reduced resolution and frequency. The test cannot rule out slower leaks, track native graphics memory or predict battery life.

## Where to try the additions

- **Crew Base → Rescue boat** or **Helicopter** starts the three-raft lesson. Finish it to choose the next route. Each vehicle has its own record for each picture and difficulty.
- **Crew Base → Fire station → Target practice** and **Crew Base → Airport → Load the carts** start the two training games.
- **Crew Base → Take turns → Two** lets the children choose two jobs. Make a favorite to replay the same sequence later.
- **Grown-ups → More settings** contains the tilt check, sound samples, frame report and local backup controls. Hold the Grown-ups button on the first screen.

## What the automated checks mean

Browser tests run at a simulated iPad viewport. They use synthetic motion events and some advance the drive or move actors to a marker. Most use reduced rendering. These tests check behavior and cannot measure the frame rate or touch accuracy of a physical iPad or iPhone. See [the preview guide](GO-CREW-2.md) for commands and the device checklist.
