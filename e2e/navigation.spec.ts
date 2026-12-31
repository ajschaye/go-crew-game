import { expect, test } from '@playwright/test';
import { seed } from './help.ts';

test('yellow circle leads from the firefighter to the car and back in both views', async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1024, height: 620 });
  await seed(page);
  await page.goto('/?coarse&debug');
  const control = (name: string) => page.getByRole('button', { name, exact: true });
  const arrow = control('Walk to the yellow circle');
  const path = page.locator('.way-area polyline');
  const span = () =>
    path.evaluate((el) => {
      const pts = (el as SVGPolylineElement).points;
      const from = pts.getItem(0),
        goal = pts.getItem(pts.length - 1);
      return { x: from.x, y: from.y, endX: goal.x, endY: goal.y, dx: goal.x - from.x };
    });
  const check = async (direction: number) => {
    await expect(arrow).toBeVisible();
    await expect
      .poll(() =>
        arrow.evaluate((el) => new DOMMatrix(getComputedStyle(el.firstElementChild!).transform).a).then((v) => v * direction),
      )
      .toBeGreaterThan(0.88);
    const box = (await arrow.boundingBox())!;
    const { x, y, endX, endY, dx } = await span();
    const { width, height } = page.viewportSize()!;
    expect(box.y).toBeGreaterThan(60);
    expect(box.y + box.height).toBeLessThan(height - 76);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThan(width);
    expect((box.x + box.width / 2 - x) * direction).toBeGreaterThan(24);
    expect(Math.abs(box.x + box.width / 2 - x)).toBeLessThan(Math.abs(dx) / 2);
    expect(Math.min(x, endX)).toBeGreaterThan(36);
    expect(Math.max(x, endX)).toBeLessThan(width - 36);
    expect(Math.max(y, endY)).toBeLessThan(height - 105);
  };
  for (const n of [
    'Player 1, dog',
    'Crew Base',
    'Practice',
    'Cutters',
    'Control Firefighter',
    'Walk here',
    'Open the truck',
    'Get the tool',
  ])
    await control(n).tap();
  await expect(control('Walk here')).toBeVisible();
  await expect.poll(async () => (await span()).dx).toBeGreaterThan(550);
  await expect.poll(async () => (await span()).endX).toBeLessThan(930);
  await check(1);
  const close = await span();
  await control('Zoom out').tap();
  await expect.poll(async () => (await span()).dx).toBeLessThan(close.dx * 0.78);
  await check(1);
  await arrow.tap();
  const door = control('Open the door');
  await expect(door).toBeVisible();
  await expect(arrow).toBeHidden();
  const action = (await door.boundingBox())!;
  expect(action.y + action.height).toBeLessThan(610);
  expect(action.y).toBeGreaterThan(close.endY + 40);
  for (const n of ['Open the door', 'Open the door', 'Help them out']) await control(n).tap();
  await expect(control('Walk here')).toBeVisible();
  await check(-1);
  await control('Zoom in').tap();
  await expect.poll(async () => (await span()).dx).toBeLessThan(-410);
  await check(-1);
  await arrow.tap();
  await expect(control('Sit here')).toBeVisible();
  await expect(arrow).toBeHidden();
});
