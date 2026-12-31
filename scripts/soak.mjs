import { chromium } from '@playwright/test';
import fs from 'node:fs';
const seconds = Number(process.env.CREW_SOAK_SECONDS ?? 40);
const cycles = Number(process.env.CREW_SOAK_CYCLES ?? 12);
if (!Number.isFinite(seconds) || seconds < 10 || !Number.isInteger(cycles) || cycles < 4)
  throw Error('Use at least four 10 second runs');
const b = await chromium.launch({ executablePath: process.env.CREW_BROWSER, args: ['--enable-unsafe-swiftshader'] });
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, deviceScaleFactor: 1 });
  const perf = await p.context().newCDPSession(p);
  const tap = async (name) => p.getByRole('button', { name, exact: true }).tap();
  let errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /THREE|WebGL|shader/i.test(m.text())) errors.push(m.text().slice(0, 420));
  });
  p.setDefaultTimeout(60000);
  await p.addInitScript(() => {
    localStorage.setItem(
      'go-crew.save',
      JSON.stringify({
        version: 4,
        players: [{ picture: 'dog', done: { truck: 10, plane: 10 }, mode: 'easy' }, null],
        settings: { seenSetup: true, hits: 3 },
        options: { quality: 'Auto' },
      }),
    );
    Object.assign(DeviceOrientationEvent, { requestPermission: async () => 'denied' });
  });
  await p.goto('http://localhost:4173/?coarse&debug');
  await tap('Player 1, dog');
  await tap('Crew Base');
  const path = process.argv[2] ?? 'trip-report.csv';
  fs.writeFileSync(
    path,
    'cycle,vehicle,frames,seconds,software_fps,peak_geometries,peak_textures,simulated_distance_m,js_heap_after_return_and_gc_MB,page_errors\n',
  );
  const t = Date.now();
  for (let cycle = 1; cycle <= cycles; cycle++) {
    const air = cycle % 2 === 0,
      vehicle = air ? 'plane' : 'truck';
    await tap('Free ride');
    if (air) await tap('Plane');
    await tap('Go!');
    await p.waitForFunction((vehicle) => window.report()[vehicle]?.frames >= 8, vehicle);
    const results = await p.evaluate(
      async ([vehicle, duration]) => {
        const t0 = performance.now();
        do {
          await new Promise(requestAnimationFrame);
          window.drive().distance += 4;
        } while (performance.now() - t0 < duration * 1000);
        const { frames, seconds, geometries, textures } = window.report()[vehicle];
        return [frames, seconds.toFixed(1), (frames / seconds).toFixed(1), geometries, textures, Math.round(window.drive().distance)];
      },
      [vehicle, seconds],
    );
    await tap('Stop');
    await tap('Home');
    await p.getByRole('button', { name: 'Free ride', exact: true }).waitFor();
    await p.waitForTimeout(400);
    await perf.send('HeapProfiler.collectGarbage');
    const usage = await perf.send('Runtime.getHeapUsage');
    const row = [cycle, vehicle, ...results, (usage.usedSize / 1048576).toFixed(2), errors.length].join(',');
    fs.appendFileSync(path, row + '\n');
    console.log(row);
  }
  console.log('minutes', ((Date.now() - t) / 60000).toFixed(2), 'errors', errors.slice(0, 8));
  if (errors.length) throw Error(errors[0]);
} finally {
  await b.close();
}
