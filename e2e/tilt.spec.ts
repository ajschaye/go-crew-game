import { expect, type Page, test } from '@playwright/test';
import { openLevel, seed } from './help.ts';

/** Stands in for the iOS permission question. */
const permission = (page: Page, answer: 'granted' | 'denied') =>
  page.addInitScript((a) => {
    Object.assign(DeviceOrientationEvent, {
      requestPermission: async () => {
        if (!navigator.userActivation.isActive) throw new Error('not from a tap');
        return a;
      },
    });
  }, answer);

/**
 * Plays a sensor that sends 60 readings a second for an iPad held sideways, `pitch` degrees up from flat. This browser says
 * its screen is not turned, which is wrong for that grip, so the game has to work out the bottom edge by itself.
 */
const sensor = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { wheel: number; pitch: number };
    w.wheel = 0;
    w.pitch = 50;
    const rad = Math.PI / 180;
    // Desktop WebKit exposes the sensor interface but throws "Illegal constructor".
    // Keep the real permission, event dispatch, filtering and steering code under test.
    let constructible = true;
    try { new DeviceOrientationEvent('deviceorientation'); } catch { constructible = false; }
    setInterval(() => {
      const shake = (Math.random() - 0.5) * 1.5;
      const inPlane = Math.sin(w.pitch * rad);
      const right = inPlane * Math.sin((w.wheel + shake) * rad);
      const down = inPlane * Math.cos((w.wheel + shake) * rad);
      // The top of the iPad is on the player's left, so its own right edge is up and its own bottom edge is right.
      const beta = Math.asin(right) / rad;
      const gamma = Math.atan2(-down, Math.cos(w.pitch * rad)) / rad;
      dispatchEvent(constructible
        ? new DeviceOrientationEvent('deviceorientation', { beta, gamma })
        : Object.assign(new Event('deviceorientation'), { beta, gamma }));
    }, 16);
  });

const wheel = (page: Page, degrees: number) =>
  page.evaluate((d) => { (window as unknown as { wheel: number }).wheel = d; }, degrees);
const pitch = (page: Page, degrees: number) =>
  page.evaluate((d) => { (window as unknown as { pitch: number }).pitch = d; }, degrees);
const truckX = async (page: Page) => Number(await page.locator('#view').getAttribute('data-x'));
const near = (page: Page, x: number) => expect.poll(async () => Math.abs((await truckX(page)) - x)).toBeLessThan(0.7);

test('turning left and right again and again always moves the truck, and level brings it back', async ({ page }) => {
  await permission(page, 'granted');
  await seed(page);
  await page.goto('/?coarse');
  await sensor(page);
  await wheel(page, 6);
  await openLevel(page);
  await expect(page.locator('.notice')).toHaveText('Get the water!');
  await near(page, 0);
  for (let n = 0; n < 3; n++) {
    await wheel(page, 45);
    await near(page, 5);
    await wheel(page, -40);
    await near(page, -5);
  }
  await wheel(page, 6);
  await near(page, 0);
});

test('rocking the screen forward and back does not steer', async ({ page }) => {
  await permission(page, 'granted');
  await seed(page);
  await page.goto('/?coarse');
  await sensor(page);
  await openLevel(page);
  await expect(page.locator('.notice')).toHaveText('Get the water!');
  for (const degrees of [20, 80, 35]) {
    await pitch(page, degrees);
    await page.waitForTimeout(600);
    expect(Math.abs(await truckX(page))).toBeLessThan(0.7);
  }
});

test('a flat device is asked to be lifted before the drive starts', async ({ page }) => {
  await permission(page, 'granted');
  await seed(page);
  await page.goto('/?coarse');
  await sensor(page);
  await pitch(page, 4);
  await openLevel(page);
  await expect(page.locator('.notice')).toContainText('Lift the screen');
  await pitch(page, 50);
  await expect(page.locator('.notice')).toHaveText('Get the water!');
  await wheel(page, 40);
  await near(page, 5);
});

test('tilt takes over when the sensor starts late', async ({ page }) => {
  await permission(page, 'granted');
  await seed(page);
  await page.goto('/?coarse');
  await openLevel(page);
  await expect(page.locator('.notice')).toContainText('No tilt here');
  await sensor(page);
  await expect(page.locator('.notice')).toBeHidden();
  await wheel(page, 40);
  await near(page, 5);
});

test('holding a side steers when tilt is refused', async ({ page }) => {
  await permission(page, 'denied');
  await seed(page);
  await page.goto('/?coarse');
  await openLevel(page);
  await expect(page.locator('.notice')).toContainText('No tilt here');
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width * 0.9, height / 2);
  await page.mouse.down();
  await near(page, 5);
  await page.mouse.move(width * 0.1, height / 2);
  await near(page, -5);
  await page.mouse.up();
});

test('a finger the browser forgot does not hold the truck to one side', async ({ page }) => {
  await permission(page, 'denied');
  await seed(page);
  await page.goto('/?coarse');
  await openLevel(page);
  await expect(page.locator('.notice')).toContainText('No tilt here');
  const send = (type: string, id: number, side: number) =>
    page.locator('#view').dispatchEvent(type, { pointerId: id, isPrimary: true, clientX: side * page.viewportSize()!.width, bubbles: true });
  await send('pointerdown', 11, 0.9);
  await near(page, 5);
  await send('pointerdown', 12, 0.1);
  await near(page, -5);
  await send('pointerup', 12, 0.1);
  await page.waitForTimeout(700);
  await near(page, -5);
});

test('turning or folding the screen pauses, and GO sets straight ahead again', async ({ page }) => {
  await permission(page, 'granted');
  await seed(page);
  await page.goto('/?coarse');
  await sensor(page);
  await openLevel(page);
  await expect(page.locator('.notice')).toHaveText('Get the water!');
  await page.setViewportSize({ width: 700, height: 1000 });
  await expect(page.getByRole('button', { name: 'Stopped' })).toBeVisible();
  await wheel(page, 15);
  await page.getByRole('button', { name: 'Go!', exact: true }).tap();
  await expect(page.locator('.notice')).toHaveText('GO!');
  await near(page, 0);
});
