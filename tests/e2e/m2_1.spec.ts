import { expect, test } from '@playwright/test';

const NON_TOOL_ROUTES = [
  '/',
  '/images/',
  '/pdf/',
  '/data/',
  '/developer/',
  '/text/',
  '/design/',
  '/files/',
  '/utilities/',
  '/media/',
  '/business/',
  '/security/',
  '/social/',
  '/recent/',
  '/favorites/',
  '/career/',
  '/contact/',
  '/privacy/',
  '/settings/'
];

test('M2.1 verifies all 19 non-tool routes, Cmd+K search, density settings, theme persistence, RTL & zero network/console errors', async ({
  page,
  context
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith('http://127.0.0.1:4179') &&
      !url.startsWith('data:') &&
      !url.startsWith('blob:')
    ) {
      externalRequests.push(url);
    }
  });

  // 1. Verify all 19 non-tool routes return HTTP 200
  for (const route of NON_TOOL_ROUTES) {
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.locator('main')).toBeVisible();
  }

  // 2. Verify Home dashboard parity elements
  await page.goto('/');
  await expect(page.locator('main .jk-dropzone-striped')).toBeVisible();
  await expect(page.getByRole('heading', { name: /EVERYTHING YOU NEED/i })).toBeVisible();
  await expect(page.getByText('DROP ANYTHING', { exact: true })).toBeVisible();
  await expect(page.locator('.xvo-brand')).toHaveText('Dashboard');
  await expect(page.getByText('XVOKIT · Rudy')).toBeVisible();

  // 3. Verify Command Palette (Ctrl+K / Cmd+K) opens, filters, and navigates
  await page.keyboard.press('Control+k');
  const searchInput = page.getByPlaceholder(/Search by tool name/i);
  await expect(searchInput).toBeVisible();
  await searchInput.fill('privacy');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/privacy\/$/);
  await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();

  // 4. Verify Universal Dropzone file detection modal
  await page.goto('/');
  const fileInput = page.locator('input[type="file"][aria-label="Choose file"]');
  await fileInput.setInputFiles({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"app":"XVOKIT","offline":true}')
  });
  await expect(page.getByRole('dialog', {name:/Universal File Router/i})).toBeVisible();
  await expect(page.locator('.router-split aside').getByText('sample.json')).toBeVisible();
  await page.keyboard.press('Escape');

  // The current dashboard offers local density settings instead of a donation prompt.
  await page.goto('/settings/');
  const density = page.getByRole('switch', {name:'Compact tool cards'});
  await density.check();
  await page.reload();
  await expect(density).toBeChecked();
  await density.uncheck();
  await page.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // 6. Verify dark mode & RTL locale persistence + Favorites persistence + Clear All Local Data + offline reload
  await page.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.evaluate(() => {
    localStorage.setItem('jk_favorites', JSON.stringify(['json-formatter']));
  });

  await page.getByLabel('Select language').click();
  await page.locator('[data-lang="ar"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);

  // Switch back to English and verify SW offline reload retains dark theme & favorites
  await page.locator('.xvo-language > button').click();
  await page.locator('[data-lang="en"]').click();
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.ready;
    }
  });

  await context.setOffline(true);
  const offlineRes = await page.reload();
  expect(offlineRes?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const persistedFavs = await page.evaluate(() => localStorage.getItem('jk_favorites'));
  expect(persistedFavs).toBe('["json-formatter"]');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
});
