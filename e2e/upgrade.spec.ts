import { expect, test, type Page } from '@playwright/test';
import { seed, skipToStop, doStop } from './help.ts';
const tap = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).tap();
async function start(p: Page, mode = 'easy') {
  await seed(p, { mode });
  await p.addInitScript(() => Object.assign(DeviceOrientationEvent, { requestPermission: async () => 'denied' }));
  await p.goto('/?coarse&debug');
  await tap(p, 'Player 1, dog');
}
test('route illustrations and mission buttons scale to small screens', async ({ page: p, browserName }) => {
  await start(p);
  for (const vehicle of ['Fire Truck', 'Airplane']) {
    await p.setViewportSize({ width: 960, height: 600 });
    await tap(p, vehicle);
    const art = p.locator('.cartography');
    await expect(art).toBeVisible();
    if (browserName === 'chromium') {
      await p.addStyleTag({
        content: '#readout,.atlas .tiles{visibility:hidden!important}.cartography{width:640px;height:128px;left:10%;top:5%}',
      });
      await expect(art).toHaveScreenshot(vehicle === 'Airplane' ? 'islands.png' : 'city.png', {
        animations: 'disabled',
        maxDiffPixelRatio: 0.018,
      });
      await p
        .locator('style')
        .last()
        .evaluate((n) => n.remove());
    }
    for (const [width, height] of [
      [844, 390],
      [390, 844],
      [1024, 768],
      [740, 540],
    ] as const) {
      await p.setViewportSize({ width, height });
      const nodes = p.locator('.level, .resume');
      await expect(nodes).toHaveCount(11);
      expect(
        await nodes.evaluateAll((list) =>
          list.every((n) => {
            const b = n.getBoundingClientRect();
            return (
              b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1 && b.width >= 44 && b.height >= 44
            );
          }),
        ),
      ).toBeTruthy();
    }
    await tap(p, 'Back');
  }
});
test('hard fire crew connects the hydrant and pump and checks the windows', async ({ page: p }) => {
  await start(p, 'hard');
  await tap(p, 'Crew Base');
  await tap(p, 'Make a mission');
  for (let i = 0; i < 3; i++) await p.locator('.choice').filter({ hasText: 'Place' }).locator('button').tap();
  await tap(p, 'Go!');
  await skipToStop(p);
  await doStop(p);
  await tap(p, 'Check the windows');
  await expect(p.getByRole('button', { name: 'You did it!' })).toBeVisible();
  await expect.poll(() => p.evaluate(() => Object.keys((window as unknown as { report: () => object }).report()))).toContain('fire');
});
test('explorers can get into either vehicle and step out', async ({ page: p }) => {
  await start(p);
  await tap(p, 'Crew Base');
  for (const [location, name] of [
    ['Fire station', 'Climb in'],
    ['Airport', 'Cockpit'],
  ] as const) {
    await tap(p, location);
    await tap(p, name);
    await expect(p.getByText('Tap to step out')).toBeVisible();
    await tap(p, 'Look around');
    await expect(p.getByText('Tap to step out')).toBeVisible();
    await tap(p, 'Look around');
    await tap(p, name);
    await expect(p.getByText(/Find all three/)).toBeVisible();
    await tap(p, 'Back');
  }
});

test('truck and plane sample mixes use their own levels and duck under speech', async ({ page: p }) => {
  await seed(p);
  await p.addInitScript(() => {
    const log = new Set<number>();
    Object.assign(window, { gains: log });
    const native = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, start, time) {
      if (time === 0.12 || time === 0.05) log.add(Math.round(value * 10000));
      return native.call(this, value, start, time);
    };
  });
  await p.goto('/?coarse');
  await p.locator('.hold').evaluate((el) => (el as HTMLButtonElement).click());
  await tap(p, 'More settings');
  const values = () => p.evaluate(() => Array.from((window as unknown as { gains: Set<number> }).gains));
  await tap(p, 'Hear driving mix');
  await expect.poll(values).toEqual(expect.arrayContaining([420, 1700, 2800]));
  await p.getByLabel('effects volume').fill('0.5');
  await tap(p, 'Hear flight mix');
  await expect.poll(values).toEqual(expect.arrayContaining([1235, 637]));
  await tap(p, 'Hear driving mix');
  await expect.poll(values).toContain(850);
});

test('a new service worker release keeps both local profiles', async ({ page: p, context }) => {
  // Exercise the real service worker on a landscape phone. A cold cache contains all models and voice clips.
  test.setTimeout(180_000);
  await p.setViewportSize({ width: 740, height: 390 });
  // Seed the previous cache and saves before installing the new release at the same origin.
  await p.goto('/?coarse');
  await p.evaluate(async () => {
    localStorage.setItem(
      'go-crew.save',
      JSON.stringify({
        version: 3,
        players: [
          { picture: 'dog', done: { truck: 6, plane: 4 } },
          { picture: 'rocket', mode: 'hard', doneHard: { plane: 5, truck: 3 } },
        ],
        settings: { seenSetup: true },
      }),
    );
    const cache = await caches.open('go-crew-old-test');
    await cache.put('/old.txt', new Response('earlier release'));
  });
  await p.goto('/');
  await p.waitForFunction(() => document.documentElement.dataset.offline === 'ready' && navigator.serviceWorker.controller !== null);
  expect(await p.evaluate(() => caches.has('go-crew-old-test'))).toBe(false);
  await context.setOffline(true);
  await p.reload();
  await tap(p, 'Player 1, dog');
  await tap(p, 'Fire Truck');
  await expect(p.getByRole('button', { name: 'Level 6, done' })).toBeVisible();
  await tap(p, 'Back');
  await tap(p, 'Back');
  await tap(p, 'Player 2, rocket');
  await tap(p, 'Airplane');
  await expect(p.getByRole('button', { name: 'Level 5, done' })).toBeVisible();
});

test('repeated drives reuse graphics resources over a long route', async ({ page: p }) => {
  test.setTimeout(210000);
  await start(p);
  await tap(p, 'Crew Base');
  await tap(p, 'Free ride');
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const peaks: number[] = [];
  for (let repeat = 0; repeat < 3; repeat++) {
    await tap(p, 'Go!');
    await p.waitForFunction(
      () => (window as unknown as { report: () => { truck?: { frames: number } } }).report().truck?.frames! >= 3,
    );
    const peak = await p.evaluate(async () => {
      const w = window as unknown as {
        drive: () => { distance: number };
        report: () => { truck: { geometries: number; textures: number } };
      };
      for (let i = 0; i < 100; i++) {
        await new Promise(requestAnimationFrame);
        w.drive().distance += 18;
      }
      const info = w.report().truck;
      return info.geometries + info.textures;
    });
    peaks.push(peak);
    await tap(p, 'Stop');
    await tap(p, 'Home');
    if (repeat < 2) await tap(p, 'Free ride');
  }
  expect(errors).toEqual([]);
  expect(peaks[0]).toBeGreaterThan(1);
  expect(peaks[2]).toBeLessThan(peaks[0]! * 1.18);
});

test('yellow circle arrow guides a walk and zoom stays through the stop', async ({ page: p }) => {
  await p.setViewportSize({ width: 844, height: 390 });
  await start(p);
  for (const n of ['Crew Base', 'Practice', 'Hose', 'Control Firefighter']) await tap(p, n);
  const arrow = p.getByRole('button', { name: 'Walk to the yellow circle' });
  await expect(arrow).toBeVisible();
  const center = () => arrow.evaluate((el) => el.getBoundingClientRect().left);
  const x = await center();
  await tap(p, 'Zoom out');
  await expect.poll(async () => Math.abs((await center()) - x)).toBeGreaterThan(5);
  await tap(p, 'Stop');
  await expect(arrow).toBeHidden();
  await tap(p, 'Go!');
  await expect(p.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await arrow.tap();
  await expect(p.getByRole('button', { name: 'Open the truck' })).toBeVisible();
  await expect(arrow).toBeHidden();
  await tap(p, 'Open the truck');
  await tap(p, 'Get the hose');
  await expect(arrow).toBeVisible();
  await tap(p, 'Walk here');
  await tap(p, 'Spray the fire');
  await expect(arrow).toBeHidden();
  await tap(p, 'Zoom in');
  await expect(p.getByRole('button', { name: 'Zoom out' })).toBeVisible();
});

test('airport yellow circle stays reachable from the far edge on a portrait phone', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await start(p);
  for (const n of ['Crew Base', 'Practice', 'Bags', 'Control Crew']) await tap(p, n);
  const arrow = p.getByRole('button', { name: 'Walk to the yellow circle' });
  await expect(arrow).toBeVisible();
  // From the far end of the apron, follow the player and point left across the screen.
  await p.evaluate(() => Object.assign((window as unknown as { job: () => { x: number; z: number } }).job(), { x: 1, z: 6 }));
  await expect.poll(() => arrow.evaluate((el) => el.getBoundingClientRect().left)).toBeGreaterThan(180);
  await expect
    .poll(() => arrow.evaluate((el) => new DOMMatrix(getComputedStyle(el.firstElementChild!).transform).a < -0.98))
    .toBeTruthy();
  const box = await arrow.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThan(60);
  expect(box!.y + box!.height).toBeLessThan(760);
  await arrow.tap();
  await expect(p.getByRole('button', { name: 'Open the door' })).toBeVisible();
  await expect(arrow).toBeHidden();
});

test('walk inside the station, terminal and passenger cabin and inspect equipment', async ({ page: p }) => {
  await start(p);
  await tap(p, 'Crew Base');
  for (const [place, room, tool, message] of [
    ['Fire station', 'Gear room', 'Rescue cutters', 'crumpled car'],
    ['Airport', 'Terminal', 'Boarding pass', 'where to board'],
    ['Airport', 'Cabin', 'Seat belt', 'fastened'],
  ] as const) {
    await tap(p, place);
    await tap(p, room);
    await tap(p, tool);
    await expect(p.locator('.repeat')).toContainText(message);
    await tap(p, 'Outside');
    await expect(p.locator('.repeat')).toContainText('Find all three');
    await tap(p, 'Back');
  }
});
test('replay can pause and resume after the bakery rescue', async ({ page: p }) => {
  await start(p);
  for (const n of ['Crew Base', 'Practice', 'Hose']) await tap(p, n);
  await doStop(p);
  await tap(p, 'Replay');
  const replay = p.locator('.reel');
  if (process.env.VERIFY_FILM) await expect(replay.locator('video')).toBeVisible();
  await expect(replay.locator('img')).toBeVisible();
  await tap(p, 'Pause replay');
  await tap(p, 'Play replay');
  await tap(p, 'Done');
  await expect(replay).toHaveCount(0);
});
test('later gate follows the marshaller, stops, escorts riders and inspects plane', async ({ page: p }) => {
  await start(p, 'hard');
  for (const n of ['Crew Base', 'Make a mission', 'Plane']) await tap(p, n);
  for (let i = 1; i < 9; i++) await p.locator('button[aria-label^="📍"]').tap();
  await tap(p, 'Go!');
  await skipToStop(p);
  await tap(p, 'Control Crew');
  await tap(p, '9');
  await tap(p, '▶');
  await expect(p.locator('.goal')).toContainText('Guide left');
  await tap(p, '◀');
  await expect(p.locator('.goal')).toContainText('2 / 2');
  await tap(p, '◀');
  await expect(p.locator('.goal')).toContainText('Stop at the line');
  for (const n of ['✋', 'Move the stairs', '🚌']) await tap(p, n);
  await expect(p.locator('.goal')).toHaveText('Open the door');
  await p.evaluate(() => {
    const job = (window as unknown as { job: () => { index: number; steps: unknown[] } }).job();
    job.index = job.steps.length - 1;
  });
  await tap(p, 'Fill the tank');
  await tap(p, '🛞');
  await expect(p.locator('.goal')).toContainText('Check the wing');
  await tap(p, '✈️');
  await tap(p, 'Close the cargo door');
  await tap(p, '✓');
  await expect(p.locator('.goal')).toHaveText('Close the door');
});
test('hard high-rise fire needs three safety checks before the final all clear', async ({ page: p }) => {
  await start(p, 'hard');
  for (const n of ['Crew Base', 'Make a mission']) await tap(p, n);
  for (let i = 1; i < 7; i++) await p.locator('button[aria-label^="📍"]').tap();
  await tap(p, 'Go!');
  await skipToStop(p);
  await tap(p, 'Control Firefighter');
  await p.evaluate(() => {
    const job = (
      window as unknown as { job: () => { index: number; mode: string; steps: unknown[]; fires: { life: number }[] } }
    ).job();
    job.index = job.steps.length;
    job.mode = 'done';
    job.fires.forEach((f) => (f.life = 0));
  });
  await tap(p, '🏠');
  await expect(p.locator('.goal')).toContainText('Check the shop');
  await tap(p, '🥐');
  await expect(p.locator('.goal')).toContainText('Check the apartment');
  await tap(p, '🪟');
  await expect(p.locator('.goal')).toContainText('Check the roof');
  await tap(p, '🏠');
  await tap(p, 'Check the windows');
  await expect(p.getByRole('button', { name: 'You did it!' })).toBeVisible();
});

test('rendered equipment bay matches its 3D baseline', async ({ page: p, browserName }) => {
  test.skip(browserName !== 'chromium', 'The baseline uses Chromium SwiftShader.');
  await p.setViewportSize({ width: 800, height: 500 });
  await start(p);
  for (const name of ['Crew Base', 'Fire station', 'Gear room']) await tap(p, name);
  await expect(p.locator('.repeat')).toContainText('Pick something');
  // The low-cost test renderer draws one frame in twelve. Wait through two draws.
  await p.evaluate(async () => {
    for (let i = 0; i < 25; i++) await new Promise(requestAnimationFrame);
  });
  await p.addStyleTag({ content: '#ui,#readout{visibility:hidden!important}' });
  await expect(p.locator('#view')).toHaveScreenshot('equipment-bay.png', {
    animations: 'disabled',
    maxDiffPixelRatio: 0.045,
    threshold: 0.22,
  });
});

test('touch the shutter and spray the burning window in the wide view', async ({ page: p }) => {
  await p.setViewportSize({ width: 1152, height: 700 });
  await start(p);
  for (const name of ['Crew Base', 'Practice', 'Hose', 'Control Firefighter', 'Zoom out']) await tap(p, name);
  // These taps hit the actual 3D view, without setting actor positions or aim.
  await tap(p, 'Walk to the yellow circle');
  await expect(p.getByRole('button', { name: 'Open the truck' })).toBeVisible();
  // Wait until the firefighter has reached the compartment and the chase camera settles.
  await p.waitForFunction(() => {
    const j = (window as unknown as { job: () => { moving: boolean; time: number } }).job();
    return !j.moving && j.time > 2.1;
  });
  await p.touchscreen.tap(354, 359);
  await expect(p.getByRole('button', { name: 'Get the hose' })).toBeVisible();
  await tap(p, 'Get the hose');
  await tap(p, 'Walk here');
  await tap(p, 'Spray the fire');
  await p.waitForFunction(() => {
    const j = (window as unknown as { job: () => { mode: string; time: number } }).job();
    return j.mode === 'spray' && j.time > 1.5;
  });
  await p.mouse.move(607, 385);
  await p.mouse.down();
  try {
    await p.waitForFunction(
      () => {
        const j = (window as unknown as { job: () => { fires: { life: number }[] } | undefined }).job();
        return j && j.fires[0]!.life <= 0;
      },
      null,
      { timeout: 15000 },
    );
  } finally {
    await p.mouse.up();
  }
});

for (const [lesson, mode] of [
  ['Cutters', 'hard'],
  ['Ladder', 'easy'],
] as const) {
  test(lesson + ' rescue uses real walking and both bandages', async ({ page: p }) => {
    test.setTimeout(180000);
    await start(p, mode);
    await tap(p, 'Crew Base');
    if (lesson === 'Cutters') {
      await tap(p, 'Special calls');
      await tap(p, 'Storm rescue');
      await skipToStop(p);
    } else {
      await tap(p, 'Practice');
      await tap(p, lesson);
    }
    for (const name of ['Control Firefighter', 'Walk here', 'Open the truck']) await tap(p, name);
    if (lesson === 'Cutters') {
      await tap(p, 'Move the tree');
      await tap(p, 'Get the tool');
      await tap(p, 'Check the cones');
      await tap(p, 'Walk here');
      for (let i = 0; i < 3; i++) await tap(p, 'Open the door');
    } else {
      await tap(p, 'Get the hose');
      await tap(p, 'Walk here');
      await tap(p, 'Spray the fire');
      // Feed the nozzle a target until each flame goes out. Let the real fire timer run.
      await p.waitForFunction(
        () => {
          type Flame = { x: number; y: number; life: number };
          const job = (window as unknown as { job: () => { mode: string; fires: Flame[]; aim: { x: number; y: number } } }).job();
          if (job.mode !== 'spray') return job.mode === 'walk' && !job.fires.some((f) => f.life > 0);
          const fire = job.fires.find((f) => f.life > 0);
          if (fire) job.aim = { x: fire.x, y: fire.y + 0.8 };
          return false;
        },
        null,
        { timeout: 45000 },
      );
      for (const name of ['Walk here', 'Get the air tank', 'Walk here', 'Get in the bucket', 'Bucket view', 'Fast forward'])
        await tap(p, name);
    }
    await tap(p, 'Help them out');
    if (lesson === 'Ladder') {
      await tap(p, 'Bucket view');
      await tap(p, 'Fast forward');
    }
    for (const name of ['Walk here', 'Sit here', 'First aid', 'First aid']) await tap(p, name);
    await expect(p.getByRole('button', { name: 'You did it!' })).toBeVisible();
  });
}
