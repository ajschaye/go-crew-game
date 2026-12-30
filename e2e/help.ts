import type { Page } from '@playwright/test';

/** Starts with one player who never has to restart, unless a test asks for something else. */
export const seed = (page: Page, { done = 0, settings = {}, mode = 'easy' }: { done?: number; settings?: object; mode?: string } = {}) =>
  page.addInitScript(([d, s, m]) => {
    // Only the first load, so a test can check what the game itself saved.
    if (localStorage.getItem('go-crew.save')) return;
    localStorage.setItem('go-crew.save', JSON.stringify({
      version: 3,
      players: [{ picture: 'dog', mode: m, done: { truck: d, plane: 0 } }, null],
      settings: { feel: 'gentle', hits: 0, timer: false, sound: true, seenSetup: true, ...(s as object) },
    }));
  }, [done, settings, mode] as const);

export async function openLevel(page: Page, game = 'Fire Truck', level = 1): Promise<void> {
  await page.getByRole('button', { name: 'Player 1, dog' }).tap();
  await page.getByRole('button', { name: game }).tap();
  await page.getByRole('button', { name: `Level ${level},` }).tap();
}

/** Fills the tanks and clears the road ahead, so a test reaches the stop soon. Needs `?debug` in the address. */
export async function skipToStop(page: Page): Promise<void> {
  type Drive = { tanks: number; distance: number; phase: string; stopAt: number | null; traffic: { cars: { meet: number }[] } };
  await page.waitForFunction(() => (window as unknown as { drive: () => Drive | undefined }).drive()?.distance);
  await page.evaluate(() => {
    const d = (window as unknown as { drive: () => Drive }).drive();
    d.tanks = 99;
    d.traffic.cars = [];
  });
  // Straight to the last few metres, once the game has chosen where the stop is.
  await page.waitForFunction(() => {
    const d = (window as unknown as { drive: () => Drive }).drive();
    if (d.stopAt === null) return false;
    d.traffic.cars = [];
    d.distance = Math.max(d.distance, d.stopAt - 12);
    return true;
  });
}

type Job = { mode: string; index: number; x: number; z: number; time: number; steps: { id: string; at: { x: number; z: number } }[]; fires: { x: number; y: number; life: number }[]; aim: { x: number; y: number } | null };
const job = (page: Page) => page.evaluate(() => {
  const j = (window as unknown as { job: () => Job | undefined }).job();
  return j ? { mode: j.mode, index: j.index } : null;
});

/** Takes over the crew member and does every step of a stop. Puts them at each marker, then presses the real button. */
export async function doStop(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Control/ }).tap();
  for (;;) {
    const now = await job(page);
    if (!now || now.mode === 'done') return;
    if (now.mode === 'walk') {
      await page.evaluate(() => {
        const j = (window as unknown as { job: () => Job }).job();
        Object.assign(j, j.steps[j.index]!.at);
      });
      await page.locator('.act').tap();
    } else {
      await page.evaluate(() => {
        const j = (window as unknown as { job: () => Job }).job();
        // No need to watch people walk, or to wait for every flame.
        if (j.mode === 'watch') j.time = 99;
        for (const fire of j.fires.slice(1)) if (j.mode === 'spray') fire.life = 0;
        const [fire] = j.fires;
        if (j.mode === 'spray' && fire) j.aim = { x: fire.x, y: fire.y + 0.8 };
      });
      await page.waitForTimeout(100);
    }
  }
}
