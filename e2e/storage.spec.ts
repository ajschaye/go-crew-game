import { test, expect } from '@playwright/test';
import { seed } from './help.ts';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

test('cold reload offline can reach all bundled assets and play a range of audio', async ({ page, context }) => {
  await seed(page);
  await page.goto('/');
  await page.waitForFunction(
    () => document.documentElement.dataset.offline === 'ready' && navigator.serviceWorker.controller !== null,
  );
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Player 1, dog' })).toBeVisible();
  // Reach a real offline menu, then check the files without competing with
  // continuous 3D rendering on the CI machine.
  await page.getByRole('button', { name: 'Player 1, dog' }).tap();
  await page.getByRole('button', { name: 'Crew Base' }).tap();
  await expect(page.getByRole('heading', { name: 'Crew Base' })).toBeVisible();
  const bundled = (await readdir('dist', { recursive: true, withFileTypes: true }))
    .filter((file) => file.isFile() && file.name !== 'sw.js')
    .map((file) => '/' + relative('dist', join(file.parentPath, file.name)).split(sep).join('/'))
    .sort();
  const stats = await page.evaluate(async () => {
    const name = (await caches.keys()).find((n) => n.startsWith('go-crew-'))!;
    const files = await (await caches.open(name)).keys();
    // Match the service worker's bounded concurrency during installation.
    for (let i = 0; i < files.length; i += 8) {
      await Promise.all(files.slice(i, i + 8).map(async (file) => {
        const response = await fetch(file.url);
        if (!response.ok || !(await response.blob()).size) throw Error(file.url);
      }));
    }
    const response = await fetch('/music/truck.mp3', { headers: { Range: 'bytes=0-3' } });
    const paths = files.map((file) => decodeURIComponent(new URL(file.url).pathname)).sort();
    return { paths, status: response.status, bytes: (await response.blob()).size };
  });
  expect(stats.paths.length).toBeGreaterThan(100);
  expect(stats.paths).toEqual(bundled);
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
