import { test, expect, type Page } from '@playwright/test';
import { seed, skipToStop } from './help.ts';

type State = { index: number; count: number; time: number; moving: boolean; to: unknown; mode: string; steps: { id: string }[] };
type Session = Window & { job: () => State | undefined };
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const walk = (p: Page) => button(p, 'Walk to the yellow circle').tap();

async function practice(p: Page, lesson: string) {
  await seed(p);
  await p.setViewportSize({ width: 1024, height: 620 });
  await p.goto('/?debug&coarse');
  for (const n of ['Player 1, dog', 'Crew Base', 'Practice', lesson, lesson === 'Bags' ? 'Control Crew' : 'Control Firefighter'])
    await button(p, n).tap();
}

// Real taps on the canvas. Only read job state to wait for the model to finish
// walking and to ensure that each individual tap advanced the right step.
async function touch(p: Page, step: string, x: number, y: number) {
  await test.step('Touch ' + step, async () => {
    await p.waitForFunction(
      (id) => {
        const j = (window as unknown as Session).job();
        return j && j.mode === 'walk' && !j.moving && !j.to && j.time > 1.5 && j.steps[j.index]?.id === id;
      },
      step,
      { timeout: 20000 },
    );
    await expect(p.locator('.task .act')).toBeVisible();
    await expect.poll(() => p.evaluate(([a, b]) => document.elementFromPoint(a!, b!)?.id, [x, y])).toBe('view');
    await p.touchscreen.tap(x, y);
    await p.waitForFunction(
      (id) => {
        const j = (window as unknown as Session).job();
        return !j || j.mode !== 'walk' || j.steps[j.index]?.id !== id || j.time < 1.5;
      },
      step,
      { timeout: 6000 },
    );
  });
}

test('tap equipment and the passenger through the entire crash call', async ({ page: p }) => {
  await practice(p, 'Cutters');
  await walk(p);
  await touch(p, 'open', 512, 275);
  await touch(p, 'tool', 510, 290);
  await walk(p);
  await touch(p, 'door', 532, 272);
  await touch(p, 'door', 532, 272);
  await touch(p, 'help', 535, 265);
  await walk(p);
  await touch(p, 'seat', 510, 295);
  await touch(p, 'aid', 438, 290);
  await touch(p, 'aid', 438, 290);
  await expect(p.getByRole('heading', { name: /You did it!/ })).toBeVisible();
});

test('tap equipment at the airport from the aircraft door to the baggage belt', async ({ page: p }) => {
  await practice(p, 'Bags');
  await walk(p);
  await touch(p, 'off', 442, 163);
  await button(p, 'Fast forward').tap();
  await touch(p, 'ramp', 512, 277);
  await button(p, 'Fast forward').tap();
  for (let i = 0; i < 3; i++) await touch(p, 'bags', 510, 318);
  await button(p, 'Zoom out').tap();
  await touch(p, 'close', 483, 178);
  await expect(p.getByRole('heading', { name: /You did it!/ })).toBeVisible();
});

test('tap equipment from hose to air tank and help a person from the raised bucket', async ({ page: p }) => {
  test.setTimeout(180000);
  await practice(p, 'Ladder');
  await walk(p);
  await touch(p, 'open', 512, 275);
  await touch(p, 'hose', 512, 280);
  await walk(p);
  await touch(p, 'spray', 512, 280);
  // Keep the stream on the next burning window as the real spray timer runs.
  await p.waitForFunction(
    () => {
      type Fire = { x: number; y: number; life: number };
      const j = (window as unknown as Session).job() as State & { fires: Fire[]; aim: { x: number; y: number } };
      if (j.mode !== 'spray') return j.mode === 'walk' && j.steps[j.index]?.id === 'tank';
      const f = j.fires.find((v) => v.life > 0);
      if (f) j.aim = { x: f.x, y: f.y + 0.8 };
      return false;
    },
    null,
    { timeout: 45000 },
  );
  await walk(p);
  await touch(p, 'tank', 512, 273);
  await walk(p);
  await touch(p, 'bucket', 512, 280);
  await button(p, 'Bucket view').tap();
  await button(p, 'Fast forward').tap();
  await touch(p, 'save', 512, 310);
  await button(p, 'Fast forward').tap();
  await walk(p);
  await touch(p, 'seat', 510, 295);
  await touch(p, 'aid', 438, 290);
  await touch(p, 'aid', 438, 290);
  await expect(p.getByRole('heading', { name: /You did it!/ })).toBeVisible();
});

test('tap equipment to connect a hydrant and start the truck pump', async ({ page: p }) => {
  await seed(p);
  await p.setViewportSize({ width: 1024, height: 620 });
  await p.goto('/?debug&coarse');
  for (const name of ['Player 1, dog', 'Crew Base', 'Make a mission']) await button(p, name).tap();
  for (let i = 1; i < 4; i++) await p.locator('button[aria-label^="📍"]').tap();
  await button(p, 'Go!').tap();
  await skipToStop(p);
  await button(p, 'Control Firefighter').tap();
  await walk(p);
  await touch(p, 'open', 512, 275);
  for (const [label, x, y, next] of [
    ['Hook up the hose', 709, 287, 'Get the hose'],
    ['Start the pump', 245, 363, 'Spray the fire'],
  ] as const) {
    await expect(button(p, label)).toBeVisible();
    // The task timer pauses during a pump prompt. Wait for the camera
    // animation in render time before touching the newly framed tool.
    await p.evaluate(async () => {
      let elapsed = 0;
      let then = performance.now();
      while (elapsed < 1600) {
        const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
        elapsed += Math.min(250, now - then);
        then = now;
      }
    });
    await p.touchscreen.tap(x, y);
    await expect(p.locator('.goal')).toHaveText(next);
    if (next === 'Get the hose') await button(p, next).tap();
  }
  await expect(button(p, 'Walk here')).toBeVisible();
});

for (const [call, step, task, next] of [
  ['Cat on the balcony', 'save', 'Pick up the cat', 'Help them out'],
  ['Stranded family', 'aid', 'Bring the family together', 'First aid'],
] as const) {
  test('special call responds to ' + task, async ({ page: p }) => {
    await seed(p);
    await p.goto('/?debug&coarse');
    for (const n of ['Player 1, dog', 'Crew Base', 'Special calls', call]) await button(p, n).tap();
    await skipToStop(p);
    await button(p, 'Control Firefighter').tap();
    // Jump to the special step. Standard tools and walks are exercised above.
    await p.evaluate((id) => {
      const j = (window as unknown as Session).job()!;
      j.index = j.steps.findIndex((s) => s.id === id);
    }, step);
    await button(p, task).tap();
    await expect(p.locator('.goal')).toHaveText(next);
    await expect(button(p, task)).toBeHidden();
  });
}
