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
        content: '.atlas .tiles{visibility:hidden!important}.cartography{width:640px;height:128px;left:10%;top:5%}',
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
