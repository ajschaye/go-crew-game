# Go Crew!

A 3D web game for kids. Drive a fire truck through big-city streets, or fly a plane between airports. Tilt the
device to steer, collect what you need, then help people at each stop.

**Status:** Stage 1 of [the plan](docs/PLAN.md). The home screen, players, levels and settings work. The levels are short
stand-ins until Stage 2, and there is nothing to do at the end of them until Stage 3.

## Run it

You need Node 22.12 or later.

```sh
npm ci
npm run dev
```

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
- `src/skins.ts` names the two games, and `src/models.ts` holds their 3D shapes. The rest of the code treats both alike.
- `src/save.ts` holds players, progress and settings, all saved on the device only.
- `src/screens.ts` builds the menus, and `src/showroom.ts` draws the vehicles behind them.
- `src/play.ts` runs one visit to a level. `src/drive.ts` holds its rules, and `src/scene.ts` draws it.

## Licence

[MIT](LICENSE)
