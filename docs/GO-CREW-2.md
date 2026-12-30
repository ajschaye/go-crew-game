# Go Crew! 2 preview

## First trip

Pick a picture and tap **Fire Truck** or **Airplane**. **Continue** starts the next open level. On a tablet, hold the screen in your normal playing position while the game sets straight ahead. Tilt sideways to steer. If tilt is unavailable, hold the left or right side of the picture instead.

Tap **View** to look through the windscreen. At a stop, tap the ground or **Walk here**. When a button appears, tap it to do the job. Touch a burning window and keep your finger there until it goes out. A tap on a speech bubble repeats its line. **Fast forward** speeds up waits during a job. On the ladder, try **Bucket view**.

The original picture slots, easy and hard progress, default three hits, adult controls and endless **Little kids** game remain. Little kids can still tap for a horn or a chime and collect six balloons for a rainbow.

## Crew Base

Pick a picture, then tap the yellow **Crew Base** button below the two vehicles.

| Button | What to do |
| --- | --- |
| Rescue boat | Steer to three rafts and tap to throw the ring when alongside. |
| Helicopter | Align with each raft and use the winch. Height is automatic. |
| Special calls | Pick up the cat on a balcony, clear a tree at a rainy crash, or take a holiday flight. |
| Fire station | Walk to the tank, hose and cat. Tap **Look around** for the closer camera. |
| Airport | Find the two bags and cart at the hangar. |
| Practice | Jump directly into one of four jobs or practice steering without losing lives. |
| Make a mission | Choose a vehicle, call, place, sky and season. Tap **Make favorite** to keep one for this picture. |
| Take turns | One player drives. Pass the device to a second player to finish the job. The starting picture receives credit. |
| Free ride | Drive or fly without a finish line. **Stop** and **Home** take you back. |
| Badges | Check personal milestones and graduation from a ten-level campaign. |
| My gear | Select uniform color, airplane paint, engine number and steering feel. Missions unlock more choices. |
| My album | Open a picture from the latest six completed jobs. Replay on the win screen shows a short sequence of stills. |

Extra activities leave the original campaigns' level locks alone. The two harbor missions each have a three-raft route. The station and hangar are short searches in one area each. The mission maker combines existing routes and jobs. It stores no user text.

## Grown-ups

Hold **Grown-ups** on the first screen. **More settings** includes touch-only steering, balloon help, reduced motion and flashing, separate sound levels, graphics choices, a performance readout and local backup files. **Speed** reduces resolution and disables shadows. **Auto** adjusts to the device. **Detail** tolerates a lower frame rate before reducing quality.

- Each website address has its own browser storage. A preview starts fresh. Progress on the live address stays there. The game reads earlier saves on the same address.
- **Save backup** creates a local JSON file containing both pictures, settings, progress and game snapshots. **Restore backup** accepts this version's format and asks before replacing both slots. Keep that file private. Browser storage can be cleared by the operating system or private browsing.
- Offline play uses the installed website cache. Open the game online and check for **Ready for offline play** in More settings before disconnecting. Close all windows using an older build to allow an update. If the browser removes the cache, reconnect once.
- Existing lines retain their recorded voices. New instructions use an installed English speech voice when available. On devices without one, the new labels still appear. No accounts, microphone, camera, analytics or external speech service are needed.

## Checking a release

Use Node 22.12 or newer. Run the commands from the repository root.

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install --with-deps chromium webkit
npm run e2e
CREW_WEBKIT=1 npx playwright test --workers=1 -g 'each child|equipment persists|the plane lands|custom two-player|holding a side'
```

The browser tests use simulated input. Some tests advance travel or place a player at a marker using the debug interface. The offline test runs the built game with a service worker. Most other tests use a low-resolution renderer to keep software rendering practical.

For physical testing, try a cold launch on each family device, grant motion access, turn the screen, pause and resume, and check the neutral steering position. Compare traffic at the beginning of both campaigns and on the later rainy and night routes. Check that a young player can identify the right pickup, reach a marker, aim the hose, and spot the airport matching cues. Check sound with the silent switch, screen lock, outside light, low power mode, and offline relaunch. Record sustained frame rate and heat during a long run with several stops. Desktop emulation does not measure these.

## Implementation notes

- The level rules stage stuck traffic and lane changes on hard. Easy flight 5 uses an adjusted repeatable route. The original truck progression is intact.
- Vehicle modeling changes live in `art/vehicles.py`. The truck and airplane in `public/models` are rebuilt GLBs. `src/motion.ts` drives their moving parts. `src/dispatch.ts`, `src/district.ts`, `src/incident.ts` and `src/bonus.ts` contain departure, scenery, response effects and later assignments.
- `src/base.ts`, `src/crew.ts` and `src/missions.ts` own the crew menu, local profile data and side-trip rules. `src/expedition.ts`, `src/depot.ts`, `src/fleet.ts` and `src/port.ts` build the four side environments. `src/replay.ts` reads only the game's own canvas.
- The build separates Three.js from game code and generates a content-versioned cache in `dist/sw.js`. It serves only bundled assets and supports audio range requests. Serve the site at the root of an HTTPS origin or on localhost.
- The title illustration is generated artwork. The playable scenes use real-time Three.js models. All existing music and voice files remain intact.
