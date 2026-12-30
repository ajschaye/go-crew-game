import type { Page } from '@playwright/test';

/** Starts with one player who never has to restart, unless a test asks for something else. */
export const seed = (page: Page, { done = 0, settings = {} }: { done?: number; settings?: object } = {}) =>
  page.addInitScript(([d, s]) => {
    // Only the first load, so a test can check what the game itself saved.
    if (localStorage.getItem('go-crew.save')) return;
    localStorage.setItem('go-crew.save', JSON.stringify({
      version: 3,
      players: [{ picture: 'dog', done: { truck: d, plane: 0 } }, null],
      settings: { feel: 'gentle', hits: 0, timer: false, sound: true, ...(s as object) },
    }));
  }, [done, settings] as const);

export async function openLevel(page: Page, game = 'Fire Truck', level = 1): Promise<void> {
  await page.getByRole('button', { name: 'Player 1, dog' }).tap();
  await page.getByRole('button', { name: game }).tap();
  await page.getByRole('button', { name: `Level ${level},` }).tap();
}

/** Fills the tanks and clears the road ahead, so a test reaches the stop soon. Needs `?debug` in the address. */
export async function skipToStop(page: Page): Promise<void> {
  type Drive = { tanks: number; distance: number; phase: string; traffic: { cars: { meet: number }[] } };
  await page.waitForFunction(() => (window as unknown as { drive: () => Drive | undefined }).drive()?.distance);
  await page.evaluate(() => {
    const d = (window as unknown as { drive: () => Drive }).drive();
    d.tanks = 99;
    d.traffic.cars = d.traffic.cars.filter((c) => c.meet < d.distance + 5);
  });
}
