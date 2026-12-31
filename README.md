# Go Crew!

See the [Go Crew! 2 family guide](docs/GO-CREW-2.md) for Crew Base, the new controls, local saves and device checks.

A 3D web game for kids. Drive a fire truck through big-city streets, or fly a plane between airports. Tilt the
device to steer, collect what you need, then help people at each stop.

Pick a picture and tap **Crew Base** to try the rescue boat, helicopter, station and hangar games, practice stops, and custom missions with up to three stops. Personal gear, badges and the latest six rescue photos stay on the device. See the [original plan](docs/PLAN.md) for the first three stages.

Both games have ten levels in an easy and a hard mode. At each stop
the child and a partner put out a fire, save somebody with the ladder, help after a crash, or look after an airplane. There is
also an endless drive for the smallest children.

## Run it

You need Node 22.12 or later.

```sh
npm ci
npm run dev
```

Use `npm run portable` to build a single file at `portable/Go-Crew-2.html`. This embeds game assets and skips service worker installation. Browsers may restrict motion or saving for files opened directly. Use [the live game](https://go-crew-game.vercel.app/) for tilt controls on a tablet.

Add `?debug` to the address to see the tilt readings and frame rate. On a computer, steer with the left and right arrow keys. Tilt needs a phone or tablet and an HTTPS address, so test it
on the Vercel site.

| Command | What it does |
|---|---|
| `npm run typecheck` | Checks types |
| `npm test` | Runs the unit tests |
| `npm run build` | Writes the site to `dist/` |
| `npm run e2e` | Runs the browser tests against the last build |

## Where things are

- `src/input/tilt.ts` turns the device's angles into steering. The sensitivity settings are here.
- `src/input/steering.ts` asks for permission and falls back to touch when there is no tilt.
- `src/skins.ts` names the two games, and `src/models.ts` puts their 3D models together. The rest of the code treats both alike.
- `src/save.ts` holds players, progress and settings, all saved on the device only.
- `src/screens.ts` builds the menus, and `src/showroom.ts` draws the vehicles behind them.
- `src/levels.ts` holds the whole difficulty curve. After a change, run `npm test`, which drives every level.
- `src/traffic.ts` lays out the traffic and tanks so that one lane is always open. `src/drive.ts` holds the other rules.
- `src/play.ts` runs one visit to a level. `src/scene.ts` draws it, with the streets and land from `src/places.ts`.
- `src/job.ts` holds the rules of a stop: the steps, and where the crew member can walk. `src/arrival.ts` draws it, with
  people from `src/person.ts`, and fire, smoke and water from `src/effects.ts`.
- `src/sky.ts` paints the sky and lights everything with it. `src/assets.ts` loads the models and surfaces.
- `art/` holds the scripts that make those models and surfaces. See [art/README.md](art/README.md).
- `src/phrases.ts` lists the recorded lines. After a change, run `scripts/voice.py` to record it again.
- `src/little.ts` is the endless drive for small children, with balloons and rainbows from `src/party.ts`.
- `src/ladder.ts` moves the truck's ladder, and `src/gear.ts` makes the tools, bags and baggage belt.
- `src/audio.ts` plays voices and music and makes the siren, engines and other sounds. `scripts/music.py` composes the music.

## Licence

[MIT](LICENSE). The voice clips in `public/voice` were made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), a voice
model under the Apache 2.0 licence. The music is original. Three.js is under MIT. The people and their movements come from CC0 sources, listed in
[art/README.md](art/README.md).
