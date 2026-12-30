import { test, expect } from '@playwright/test';
import { seed } from './help.ts';
import { readFile } from 'node:fs/promises';

test('cold reload offline can reach all bundled assets and play a range of audio', async ({ page, context }) => {
  await seed(page);
  await page.goto('/');
  await page.waitForFunction(
    () => document.documentElement.dataset.offline === 'ready' && navigator.serviceWorker.controller !== null,
  );
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Player 1, dog' })).toBeVisible();
  const stats = await page.evaluate(async () => {
    const name = (await caches.keys()).find((n) => n.startsWith('go-crew-'))!;
    const files = await (await caches.open(name)).keys();
    for (const file of files) {
      const response = await fetch(file.url);
      if (!response.ok || !(await response.blob()).size) throw Error(file.url);
    }
    const response = await fetch('/music/truck.mp3', { headers: { Range: 'bytes=0-3' } });
    return { total: files.length, status: response.status, bytes: (await response.blob()).size };
  });
  expect(stats.total).toBeGreaterThan(100);
  expect(stats.status).toBe(206);
  expect(stats.bytes).toBe(4);
});

test('a parent can download a local backup and restore both slots', async ({ page }) => {
  await seed(page, { done: 5 });
  await page.goto('/?coarse');
  await page.locator('.hold').evaluate((el) => (el as HTMLButtonElement).click());
  await page.getByRole('button', { name: 'More settings' }).tap();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save backup' }).tap();
  const file = await download;
  const backup = JSON.parse(await readFile(await file.path(), 'utf-8'));
  expect(backup.players[0].done.truck).toBe(5);
  expect(backup.version).toBe(4);
  backup.players[1] = { picture: 'rocket', mode: 'hard', done: { plane: 3 } };
  const upload = page.locator('input[type="file"]');
  await upload.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":4}') });
  await expect(page.locator('.advanced .tip')).toContainText('Could not restore');
  page.once('dialog', (dialog) => dialog.accept());
  await upload.setInputFiles({ name: 'family.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByRole('button', { name: 'Player 2, rocket' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Player 1, dog' })).toBeVisible();
});
