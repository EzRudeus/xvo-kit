import { test, expect } from '@playwright/test';

test('first visit installs the library and a previously unopened tool runs offline', async ({ page, context }) => {
  test.setTimeout(120000);
  await page.goto('/');
  const missing = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const urls: string[] = await (await fetch('/offline-assets.json')).json();
    const checks = await Promise.all(urls.map(async url => (await caches.match(url)) ? null : url));
    return checks.filter(Boolean);
  });
  expect(missing).toEqual([]);
  await context.setOffline(true);
  await page.goto('/tools/sql-sandbox/');
  await page.getByRole('button', { name: 'Run SQL' }).click();
  await expect(page.locator('.studio [role=status]')).toContainText('Finished', { timeout: 15000 });
  await expect(page.locator('.studio td').first()).toBeVisible({ timeout: 15000 });
});

test('daily planner accepts a task on a narrow screen', async ({ page }) => {
  await page.setViewportSize({width: 320, height: 800});
  await page.goto('/tools/daily-planner/');
  await page.locator('.studio [name=name]').fill('Call');
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByLabel('Complete Call').check();
  await page.reload();
  await expect(page.getByLabel('Complete Call')).toBeChecked();
});
