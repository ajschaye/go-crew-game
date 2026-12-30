# Go Crew!

A 3D web game for kids. Drive a fire truck through big-city streets, or fly a plane between airports. Tilt the
device to steer, collect what you need, then help people at each stop.

**Status:** Stage 0 of [the plan](docs/PLAN.md). This is a test drive for trying the tilt steering on real devices.

## Run it

You need Node 22.12 or later.

```sh
npm ci
npm run dev
```

On a computer, steer with the left and right arrow keys. Tilt needs a phone or tablet and an HTTPS address, so test it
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
- `src/drive.ts` holds the rules of the test drive, with no drawing.
- `src/scene.ts` draws it with Three.js.

## Licence

[MIT](LICENSE)
