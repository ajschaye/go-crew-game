import { expect, type Page, test } from '@playwright/test';
import { doStop, openLevel, seed, skipToStop } from './help.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap();
/** Holds a button down for as long as a grown-up would. */
async function hold(page: Page, ms: number) {
  const box = (await page.getByRole('button', { name: 'Grown-ups: hold' }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
const noTilt = (page: Page) => page.addInitScript(() => {
  Object.assign(DeviceOrientationEvent, { requestPermission: async () => 'denied' });
});

test('each child picks a picture and finds it again after a restart', async ({ page }) => {
  await page.goto('/?coarse');
  await press(page, 'Player 1, new');
  await press(page, 'lion');
  await expect(page.getByRole('button', { name: 'Fire Truck' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Airplane' })).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Player 2, new');
  await expect(page.getByRole('button', { name: 'lion' })).toBeDisabled();
  await press(page, 'star');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Player 1, lion' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Player 2, star' })).toBeVisible();
});

test('finishing a level opens the next one, for that game only, and it is saved', async ({ page }) => {
  await noTilt(page);
  await seed(page);
  await page.goto('/?debug&coarse');
  await openLevel(page);
  await skipToStop(page);
  await doStop(page);
  await expect(page.getByRole('button', { name: 'You did it!' })).toBeVisible();
  await press(page, 'Home');
  await expect(page.getByRole('button', { name: 'Level 1, done' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Level 2, open' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Level 3, locked' })).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Airplane');
  await expect(page.getByRole('button', { name: 'Level 1, open' })).toBeVisible();
  await page.reload();
  await press(page, 'Player 1, dog');
  await press(page, 'Fire Truck');
  await expect(page.getByRole('button', { name: 'Level 2, open' })).toBeVisible();
});

test('a level with two stops goes on after the first', async ({ page }) => {
  await noTilt(page);
  await seed(page, { done: 3 });
  await page.goto('/?debug&coarse');
  await openLevel(page, 'Fire Truck', 4);
  await expect(page.locator('.goal')).toContainText('Stop 1 of 2');
  await skipToStop(page);
  await doStop(page);
  await expect(page.getByRole('button', { name: 'Good job!' })).toBeVisible();
  await press(page, 'Go!');
  await expect(page.locator('.goal')).toContainText('○○○○  Stop 2 of 2');
  await skipToStop(page);
  await doStop(page);
  await expect(page.getByRole('button', { name: 'You did it!' })).toBeVisible();
});

test('the plane lands at an airport', async ({ page }) => {
  await noTilt(page);
  await seed(page);
  await page.goto('/?debug&coarse');
  await openLevel(page, 'Airplane');
  await skipToStop(page);
  await doStop(page);
  await press(page, 'Next');
  await expect(page.locator('.lives')).toContainText('Level 2');
});

test('the child walks the firefighter by touch, and aims the water', async ({ page }) => {
  await noTilt(page);
  await seed(page);
  await page.goto('/?debug&coarse');
  await openLevel(page);
  await skipToStop(page);
  await press(page, 'Control Firefighter');
  type Job = { x: number; mode: string; index: number; aim: object | null };
  const job = () => page.evaluate(() => ({ ...(window as unknown as { job: () => Job }).job() }));
  const before = await job();
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width * 0.7, height * 0.72);
  await expect.poll(async () => (await job()).x - before.x).toBeGreaterThan(1);
  await page.evaluate(() => Object.assign((window as unknown as { job: () => Job }).job(), { index: 1, mode: 'spray' }));
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await expect.poll(async () => (await job()).aim).not.toBeNull();
  await page.mouse.up();
  await expect.poll(async () => (await job()).aim).toBeNull();
  await press(page, 'Stop');
  await expect(page.getByRole('button', { name: 'Stopped' })).toBeVisible();
  await press(page, 'Home');
  await expect(page.getByRole('button', { name: 'Level 1, open' })).toBeVisible();
});

test('a locked level does not start', async ({ page }) => {
  await seed(page);
  await page.goto('/?coarse');
  await openLevel(page, 'Fire Truck', 5);
  await expect(page.locator('.hud')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Level 1, open' })).toBeVisible();
});

test('one hit restarts the level when the setting says so', async ({ page }) => {
  await noTilt(page);
  await seed(page, { done: 2, settings: { hits: 1 } });
  await page.goto('/?coarse');
  // Nobody steers, so this level hits a car within seconds.
  await openLevel(page, 'Fire Truck', 3);
  await expect(page.getByRole('button', { name: 'Crash!' })).toBeVisible({ timeout: 30_000 });
  await press(page, 'Try again');
  await expect(page.locator('.lives')).toContainText('❤️');
  await press(page, 'Stop');
  await press(page, 'Home');
  await expect(page.getByRole('button', { name: 'Level 3, open' })).toBeVisible();
});

test('a quick tap does not open the grown-up settings, and holding does', async ({ page }) => {
  await page.goto('/?debug&coarse');
  await hold(page, 200);
  await page.waitForTimeout(1300);
  await expect(page.getByRole('button', { name: 'Player 1, new' })).toBeVisible();
  await hold(page, 1500);
  await expect(page.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '3 hits' })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Quick');
  await press(page, '1 hit');
  await expect(page.locator('#readout')).toContainText('full at 16');
  await page.reload();
  await hold(page, 1500);
  await expect(page.getByRole('button', { name: 'Quick' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '1 hit' })).toHaveAttribute('aria-pressed', 'true');
});

test('erasing a player asks twice', async ({ page }) => {
  await seed(page, { done: 4 });
  await page.goto('/?coarse');
  await hold(page, 1500);
  await page.getByRole('button', { name: /Erase player 1/ }).tap();
  await page.getByRole('button', { name: /Tap again/ }).tap();
  await press(page, 'Back');
  await expect(page.getByRole('button', { name: 'Player 1, new' })).toBeVisible();
});

test('words are read aloud from recordings when tapped, and not when sound is off', async ({ page }) => {
  await page.addInitScript(() => {
    const said: number[] = [];
    Object.assign(window, { said });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      said.push(this.buffer!.duration);
      start.apply(this, when);
    };
  });
  await seed(page);
  await page.goto('/?coarse');
  const said = () => page.evaluate(() => (window as unknown as { said: number[] }).said);
  await page.getByRole('button', { name: 'Who is playing?' }).tap();
  await expect.poll(async () => (await said()).length).toBe(1);
  expect((await said())[0]).toBeGreaterThan(0.5);
  await hold(page, 1500);
  await page.getByRole('group', { name: 'Sound' }).getByRole('button', { name: 'Off' }).tap();
  await press(page, 'Back');
  await page.getByRole('button', { name: 'Who is playing?' }).tap();
  await page.waitForTimeout(500);
  expect(await said()).toHaveLength(1);
});

for (const [name, size] of Object.entries({
  duo: { width: 951, height: 537 }, 'ipad mini': { width: 1133, height: 670 }, 'ipad mini upright': { width: 744, height: 1000 },
})) {
  test(`every button is fully on the screen: ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await seed(page, { done: 3 });
    await page.goto('/?coarse');
    const check = async () => {
      for (const b of await page.getByRole('button').all()) {
        const box = (await b.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width);
        expect(box.y + box.height).toBeLessThanOrEqual(size.height);
      }
    };
    await check();
    await hold(page, 1500);
    await check();
    await press(page, 'Back');
    await press(page, 'Player 2, new');
    await check();
    await press(page, 'Back');
    await press(page, 'Player 1, dog');
    await check();
    await press(page, 'Airplane');
    await check();
  });
}
