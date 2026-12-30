import { expect, type Page, test } from '@playwright/test';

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

/** Sends one tilt to the right in degrees, whatever way the test browser says its screen is turned. */
const tilt = (page: Page, degrees: number) =>
  page.evaluate((d) => {
    const angle = screen.orientation.angle;
    const at = { 0: [0, d], 90: [d, 0], 180: [0, -d], 270: [-d, 0] }[angle]!;
    dispatchEvent(new DeviceOrientationEvent('deviceorientation', { beta: at[0]!, gamma: at[1]! }));
  }, degrees);

const truckX = async (page: Page) => Number(await page.locator('#view').getAttribute('data-x'));

/** Taps GO while the sensor is already sending, as on a real device. */
async function start(page: Page, held: number) {
  await page.goto('/');
  await page.locator('#go').tap();
  await expect(async () => {
    await tilt(page, held);
    await expect(page.locator('#menu')).toBeHidden({ timeout: 100 });
  }).toPass();
}

test('tilting steers, starting from how the device is held', async ({ page }) => {
  await permission(page, 'granted');
  await start(page, 8);
  await expect(page.locator('#notice')).toBeHidden();
  await page.waitForTimeout(400);
  expect(await truckX(page)).toBe(0);
  await tilt(page, 30);
  await expect.poll(() => truckX(page)).toBeGreaterThan(2);
  await tilt(page, -30);
  await expect.poll(() => truckX(page)).toBeLessThan(-2);
});

test('holding a side steers when tilt is refused', async ({ page }) => {
  await permission(page, 'denied');
  await page.goto('/');
  await page.locator('#go').tap();
  await expect(page.locator('#notice')).toBeVisible();
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width * 0.9, height / 2);
  await page.mouse.down();
  await expect.poll(() => truckX(page)).toBeGreaterThan(2);
  await page.mouse.move(width * 0.1, height / 2);
  await expect.poll(() => truckX(page)).toBeLessThan(-2);
  await page.mouse.up();
});

test('turning or folding the screen pauses, and GO sets straight ahead again', async ({ page }) => {
  await permission(page, 'granted');
  await start(page, 0);
  await page.setViewportSize({ width: 700, height: 1000 });
  await expect(page.locator('#menu')).toBeVisible();
  await tilt(page, 15);
  const before = await truckX(page);
  await page.locator('#go').tap();
  await expect(page.locator('#menu')).toBeHidden();
  await page.waitForTimeout(400);
  expect(await truckX(page)).toBe(before);
});
