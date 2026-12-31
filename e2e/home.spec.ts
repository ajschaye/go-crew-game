import { expect, type Page, test } from '@playwright/test';
import { doStop, openLevel, seed, skipToStop } from './help.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap();
/** Holds the grown-up button, for a moment or, as a grown-up would, until it opens. A slow machine can take a while to notice. */
async function hold(page: Page, ms?: number) {
  const button = page.getByRole('button', { name: 'Grown-ups: hold' });
  // The next screen can have a button with the same name, so this follows the one that is held.
  const held = (await button.elementHandle())!;
  const box = (await held.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  if (ms) await page.waitForTimeout(ms);
  else await held.waitForElementState('hidden');
  await page.mouse.up();
}
const noTilt = (page: Page) => page.addInitScript(() => {
  Object.assign(DeviceOrientationEvent, { requestPermission: async () => 'denied' });
});

test('each child picks a picture and finds it again after a restart', async ({ page }) => {
  await page.goto('/?coarse');
  // A parent sees how to set up the device first, and only once.
  await expect(page.getByText('Lock the rotation')).toBeVisible();
  await press(page, 'Done');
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
  await press(page, 'Check the windows');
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
  type Job = { x: number; time: number; moving: boolean; to: object | null; mode: string; index: number; aim: object | null };
  const job = () => page.evaluate(() => ({ ...(window as unknown as { job: () => Job }).job() }));
  // Once the cab exit finishes, the route starts at the firefighter's boots.
  // Aim across open pavement relative to the walker, who can be off-center.
  await expect.poll(async () => (await job()).time).toBeGreaterThan(1.6);
  const before = await job();
  const { width, height } = page.viewportSize()!;
  const feet = await page.locator('.way-area polyline').evaluate((line) => {
    const { x, y } = (line as SVGPolylineElement).points.getItem(0);
    return { x, y };
  });
  const tapX = Math.min(width - 24, feet.x + height * 0.26);
  const tapY = feet.y + height * 0.06;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [tapX, tapY] as const)).toBe('view');
  await page.touchscreen.tap(tapX, tapY);
  await expect.poll(async () => (await job()).x - before.x).toBeGreaterThan(1);
  await expect.poll(job).toMatchObject({ moving: false, to: null, mode: 'walk' });
  await page.evaluate(() => Object.assign((window as unknown as { job: () => Job }).job(), { index: 2, mode: 'spray' }));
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

test('a rescue goes from the hose to the ladder to first aid, and the people in the scene do the talking', async ({ page }) => {
  await noTilt(page);
  await seed(page, { done: 2 });
  await page.goto('/?debug&coarse');
  await openLevel(page, 'Fire Truck', 3);
  await skipToStop(page);
  const heard = page.evaluate(() => new Promise<string[]>((done) => {
    const lines = new Set<string>();
    const watch = setInterval(() => {
      const bubble = document.querySelector<HTMLElement>('.bubble');
      if (bubble && !bubble.hidden) lines.add(bubble.textContent!);
      if (document.querySelector('.panel:not([hidden])')?.textContent?.includes('You did it!')) {
        clearInterval(watch);
        done([...lines]);
      }
    }, 30);
  }));
  await doStop(page);
  await expect(page.getByRole('button', { name: 'You did it!' })).toBeVisible();
  expect((await heard).join()).toContain('You saved me!');
});

test('hard mode has its own levels, and easy mode keeps what was done', async ({ page }) => {
  await seed(page, { done: 4 });
  await page.goto('/?coarse');
  await hold(page);
  await press(page, 'Hard');
  await press(page, 'Back');
  await press(page, 'Player 1, dog');
  await press(page, 'Fire Truck');
  await expect(page.getByRole('button', { name: 'Level 1, open' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Level 2, locked' })).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Back');
  await hold(page);
  await press(page, 'Easy');
  await press(page, 'Back');
  await press(page, 'Player 1, dog');
  await press(page, 'Fire Truck');
  await expect(page.getByRole('button', { name: 'Level 5, open' })).toBeVisible();
});

for (const game of ['Fire Truck', 'Airplane']) test(`a small child can drive on and on, and only holding gets out: ${game}`, async ({ page }) => {
  await noTilt(page);
  await seed(page);
  await page.goto('/?debug&coarse');
  await press(page, 'Little kids');
  await press(page, game);
  type Little = { distance: number; phase: string; x: number; traffic: { tanks: { at: number; x: number; got: boolean }[] } };
  const far = () => page.evaluate(() => (window as unknown as { drive: () => Little | undefined }).drive()?.distance ?? 0);
  await expect.poll(far).toBeGreaterThan(20);
  await expect.poll(async () => {
    await page.evaluate(() => {
      const d = (window as unknown as { drive: () => Little }).drive();
      const next = d.traffic.tanks.find((t) => !t.got && t.at > d.distance);
      if (next) Object.assign(d, { x: next.x, distance: next.at - 1 });
    });
    return page.locator('.balloons').textContent();
  }).toContain('🎈🎈');
  await page.touchscreen.tap(400, 400);
  await hold(page, 200);
  await expect(page.locator('.balloons')).toBeVisible();
  await hold(page);
  await expect(page.getByRole('button', { name: 'Player 1, dog' })).toBeVisible();
});

test('a child can walk with a thumb instead of tapping', async ({ page }) => {
  await noTilt(page);
  await seed(page, { settings: { walk: 'thumb' } });
  await page.goto('/?debug&coarse');
  await openLevel(page);
  await skipToStop(page);
  await press(page, 'Control Firefighter');
  const x = () => page.evaluate(() => (window as unknown as { job: () => { x: number } }).job().x);
  const before = await x();
  await page.mouse.move(150, 500);
  await page.mouse.down();
  await page.mouse.move(210, 500);
  await expect.poll(x).toBeGreaterThan(before + 1);
  await expect(page.locator('.stick')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.stick')).toBeHidden();
  // Releasing a drag across the arrow must leave the choice of direction to the child.
  expect(await page.evaluate(() => (window as unknown as { job: () => { to: unknown } }).job().to)).toBeNull();
  await press(page, 'Walk to the yellow circle');
  await expect(page.getByRole('button', { name: 'Open the truck' })).toBeVisible();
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
  await press(page, 'Done');
  await hold(page, 200);
  await page.waitForTimeout(1300);
  await expect(page.getByRole('button', { name: 'Player 1, new' })).toBeVisible();
  await hold(page);
  await expect(page.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '3 hits' })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Quick');
  await press(page, '1 hit');
  await expect(page.locator('#readout')).toContainText('full at 16');
  await page.reload();
  await hold(page);
  await expect(page.getByRole('button', { name: 'Quick' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '1 hit' })).toHaveAttribute('aria-pressed', 'true');
});

test('erasing a player asks twice', async ({ page }) => {
  await seed(page, { done: 4 });
  await page.goto('/?coarse');
  await hold(page);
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
  await hold(page);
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
    await hold(page);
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

test('grown-ups can test sound and steering and reject damaged progress',async({page})=>{
 await noTilt(page);
 await seed(page);await page.goto('/?coarse');
 await hold(page); await press(page,'More settings');
 await press(page,'Hear driving mix');await expect(page.locator('.advanced')).toContainText('Engine, siren and voice');
 await press(page,'Test tilt');await expect(page.locator('.advanced')).toContainText('Tilt unavailable');
 const previous=await page.evaluate(()=>localStorage.getItem('go-crew.save'));
 await page.locator('input[type=file]').setInputFiles({name:'corrupt.json',mimeType:'application/json',buffer:Buffer.from('{"version":4,"players":[null,null],"settings":{}}')});
 await expect(page.locator('.advanced')).toContainText('Could not restore');
 expect(await page.evaluate(()=>localStorage.getItem('go-crew.save'))).toBe(previous);
});
