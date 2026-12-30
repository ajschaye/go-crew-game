import { test, expect, type Page } from '@playwright/test';
import { seed } from './help.ts';
import { patrols, heading, taskName } from '../src/patrol.ts';
const tap = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).tap();
async function open(p: Page, hard = false) {
  await seed(p, { mode: hard ? 'hard' : 'easy' });
  await p.addInitScript(() => {
    Object.assign(DeviceOrientationEvent, { requestPermission: async () => 'denied' });
  });
  await p.goto('/?coarse&debug');
  await p.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('go-crew.save')!);
    data.players[0].stats = { boatDone: 5, heliHard: 9 };
    data.options = { still: true };
    localStorage.setItem('go-crew.save', JSON.stringify(data));
  });
  await p.reload();
  await tap(p, 'Player 1, dog');
  await tap(p, 'Crew Base');
}
for (const airport of [false, true]) {
  test('training in ' + (airport ? 'the hangar' : 'the station') + ' uses a new target each round', async ({ page }) => {
    await open(page);
    await tap(page, airport ? 'Airport' : 'Fire station');
    await tap(page, airport ? 'Load the carts' : 'Target practice');
    for (let i = 1; i <= 3; i++) {
      await expect(page.locator('.status')).toContainText(i + ' / 3');
      const tag = (await page.locator('.status').innerText()).match(/[♥★▲]/u)![0];
      await tap(page, tag === '★' ? '♥' : '★');
      await expect(page.locator('.status')).toContainText(i + ' / 3');
      await tap(page, tag);
    }
    await expect(page.locator('.panel')).toContainText(airport ? 'All bags loaded' : 'Targets clear');
    await tap(page, 'Crew Base');
    await tap(page, 'Badges');
    await expect(page.locator('.tile:not(.dim)').filter({ hasText: 'Ready to go' })).toBeVisible();
  });
}
for (const heli of [false, true]) {
  test((heli ? 'Helicopter' : 'Boat') + ' patrols unlock a route and count the right kind of help', async ({ page: p }) => {
    const level = heli ? 10 : 6;
    const route = patrols[level - 1]!;
    await open(p, heli);
    const craft = heli ? 'Helicopter' : 'Rescue boat';
    await tap(p, craft);
    await tap(p, route.title);
    await expect(p.locator('.status')).toContainText('1 / 3');
    for (let i = 0; i < 3; i++) {
      await expect(p.locator('.status')).toContainText(i + 1 + ' / 3', { timeout: 15000 });
      await p.evaluate((x) => ((window as unknown as { drive: () => { x: number } }).drive().x = x), heading(route, i, 0, heli));
      await tap(p, taskName(route.calls[i]!, heli));
      if (route.calls[i] === 'supply') {
        const tag = ['★', '♥', '▲'][(i + level) % 3]!;
        await tap(p, tag === '♥' ? '▲' : '♥');
        await expect(p.locator('.status')).toContainText(tag);
        await tap(p, tag);
      }
    }
    await expect(p.locator('.panel')).toContainText('Patrol complete!');
    await tap(p, 'Crew Base');
    await tap(p, craft);
    await expect(p.locator('.patrol').nth(level - 1)).toContainText('★');
    if (!heli) await expect(p.locator('.patrol').nth(level)).toBeEnabled();
    const stats = await p.evaluate(() => JSON.parse(localStorage.getItem('go-crew.save')!).players[0].stats);
    expect(stats.people).toBe(1);
    expect(stats.supplies).toBe(1);
    expect(heli ? stats.heliHard : stats.boatDone).toBe(level);
    expect(heli ? stats.heliDone : stats.boatHard).toBe(0);
  });
}
