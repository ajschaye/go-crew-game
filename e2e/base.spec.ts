import { test, expect, type Page } from '@playwright/test';
import { seed, skipToStop, doStop } from './help.ts';

const tap = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).tap();
async function club(p: Page, mode = 'easy') {
  await seed(p, { mode });
  await p.addInitScript(() => {
    Object.assign(DeviceOrientationEvent, { requestPermission: async () => 'denied' });
  });
  await p.goto('/?coarse&debug');
  await tap(p, 'Player 1, dog');
  await tap(p, 'Crew Base');
}

test('equipment persists, free flight uses the cockpit and returns to base', async ({ page: p }) => {
  await club(p);
  await tap(p, 'My gear');
  await tap(p, '7');
  await p.getByRole('group', { name: 'Airplane' }).getByRole('button', { name: 'Red' }).tap();
  await tap(p, 'Back');
  await tap(p, 'Free ride');
  await tap(p, 'Plane');
  await tap(p, 'Sunset');
  await tap(p, 'Holiday');
  await tap(p, 'Make favorite');
  await tap(p, 'Go!');
  await expect(p.locator('.lives')).toHaveText('Free ride');
  await tap(p, 'View');
  await expect(p.locator('.dashboard')).toContainText('KT');
  await tap(p, 'Stop');
  await tap(p, 'Home');
  await expect(p.getByRole('button', { name: 'Play my favorite' })).toBeVisible();
  await tap(p, 'My gear');
  await expect(p.getByRole('button', { name: '7', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('practice goes directly to the hose and saves no campaign progress', async ({ page: p }) => {
  await club(p);
  await tap(p, 'Practice');
  await tap(p, 'Hose');
  await doStop(p);
  await tap(p, 'Home');
  await tap(p, 'Badges');
  await expect(p.locator('.base')).toContainText('4 out');
  const progress = await p.evaluate(() => JSON.parse(localStorage.getItem('go-crew.save')!).players[0]);
  expect(progress.done.truck).toBe(0);
  expect(progress.stats.missions).toBe(1);
});
test('custom two-player turns dispatch the requested emergency', async ({ page: p }) => {
  await club(p);
  await tap(p, 'Take turns');
  await tap(p, 'Crash');
  await tap(p, 'Go!');
  await skipToStop(p);
  await expect(p.locator('.panel')).toContainText('Your turn');
  await expect(p.locator('.panel')).toContainText('Car crash!');
  await tap(p, 'Control Firefighter');
  await tap(p, 'Walk here');
  await expect(p.locator('.act')).toHaveText('Open the truck');
});
for (const activity of ['Fire station', 'Airport'])
  test(activity + ' lets the player walk to all three objects', async ({ page: p }) => {
    await club(p);
    await tap(p, activity);
    await expect(p.locator('.status')).toContainText('Find all three');
    const { width, height } = p.viewportSize()!;
    let n = 0;
    for (const part of [0.24, 0.5, 0.76]) {
      await p.touchscreen.tap(width * part, height * 0.62);
      n++;
      if (n < 3) await expect(p.locator('.status')).toContainText('Found • ' + n);
    }
    await expect(p.locator('.panel')).toContainText('You found them all');
  });
for (const activity of ['Helicopter', 'Rescue boat'])
  test(activity + ' has a working three-person rescue', async ({ page: p }) => {
    await club(p);
    await tap(p, activity);
    await expect(p.locator('.status')).toContainText('Reach the raft');
    for (const x of [-4, 4, -2]) {
      await p.evaluate((x) => {
        (window as unknown as { drive: () => { x: number } }).drive().x = x;
      }, x);
      const save = p.getByRole('button', { name: activity === 'Helicopter' ? 'Lower the winch' : 'Throw the ring' });
      await expect(save).toBeVisible({ timeout: 30000 });
      await save.tap();
      await expect(p.locator('.status')).not.toContainText('Help them aboard');
    }
    await expect(p.locator('.panel')).toContainText('All three safe');
  });

test('hard holiday flight checks the gate, cargo tags, fuel and replay', async ({ page: p }) => {
  await club(p, 'hard');
  await tap(p, 'Special calls');
  await tap(p, 'Holiday flight');
  await skipToStop(p);
  await tap(p, 'Control Crew');
  await expect(p.locator('.goal')).toContainText('gate 8');
  await tap(p, '9');
  await expect(p.locator('.goal')).toContainText('gate 8');
  await tap(p, '8');
  const task = p.locator('.task');
  await expect(p.locator('.goal')).toHaveText('Open the door');
  for (const label of ['Open the door', 'Start the ramp']) {
    await expect(p.locator('.goal')).toHaveText(label);
    if (await task.getByRole('button', { name: 'Walk here' }).isVisible()) await tap(p, 'Walk here');
    await tap(p, label);
    await tap(p, 'Fast forward');
  }
  await expect(p.locator('.goal')).toHaveText('Find the star bag');
  await tap(p, '★');
  await expect(p.locator('.goal')).not.toHaveText('Find the star bag');
  if (await task.getByRole('button', { name: 'Walk here' }).isVisible()) await tap(p, 'Walk here');
  for (const tag of ['▲', '★', '♥']) {
    await expect(p.locator('.goal')).toContainText(tag);
    await tap(p, tag);
  }
  await expect(p.locator('.goal')).toContainText('Fill the tank');
  await tap(p, 'Fill the tank');
  await expect(p.locator('.goal')).toHaveText('Close the door');
  if (await task.getByRole('button', { name: 'Walk here' }).isVisible()) await tap(p, 'Walk here');
  await tap(p, 'Close the door');
  await tap(p, 'Replay');
  await expect(p.locator('.reel img')).toBeVisible();
  await tap(p, 'Done');
  await tap(p, 'Home');
  await tap(p, 'My album');
  await expect(p.locator('.album img')).toHaveCount(1);
});

for (const name of ['Cat on the balcony', 'Storm rescue']) {
  test(name + ' plays through to the album', async ({ page: p }) => {
    await club(p);
    await tap(p, 'Special calls');
    await tap(p, name);
    await skipToStop(p);
    await doStop(p);
    await expect(p.getByRole('button', { name: 'You did it!' })).toBeVisible();
    await tap(p, 'Home');
    await tap(p, 'My album');
    await expect(p.locator('.photo')).toHaveCount(1);
    await tap(p, 'Mission 1');
    await expect(p.locator('.full-photo')).toBeVisible();
  });
}
