import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
test('switch locale on an open editor and preserve the input', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tools/word-counter/');
  const text = page.locator('main textarea').first();
  await text.fill('three small words');
  for (const [i, code] of [
    'hi',
    'ar',
    'ur',
    'de',
    'es',
    'fr',
    'pt',
    'bn',
    'zh',
    'ja',
    'ru',
    'en',
  ].entries()) {
    const width = [390, 768, 1366][i % 3];
    await page.setViewportSize({ width, height: 855 });
    await page.locator('.xvo-language > button').click();
  await page.locator('[data-lang="' + code + '"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('html')).toHaveAttribute(
      'dir',
      ['ar', 'ur'].includes(code) ? 'rtl' : 'ltr',
    );
    await expect(text).toHaveValue('three small words');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width + 1,
    );
  }
  expect(errors).toEqual([]);
});
test('image compressor exports a decodable image of the same size', async ({ page }) => {
  await page.goto('/tools/image-compress/');
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 80;
    c.height = 40;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#23684e';
    ctx.fillRect(0, 0, 80, 40);
    return c.toDataURL().split(',')[1];
  });
  await page
    .locator('main input[type=file]')
    .first()
    .setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  const downloaded = page.waitForEvent('download');
  await page
    .getByRole('button', { name: /Download \(/ })
    .first()
    .click();
  const file = await downloaded;
  const bytes = await (await import('node:fs/promises')).readFile(await file.path());
  expect(
    await page.evaluate(async (arr) => {
      const img = await createImageBitmap(new Blob([new Uint8Array(arr)]));
      return [img.width, img.height];
    }, Array.from(bytes)),
  ).toEqual([80, 40]);
});
test('open threshold image and reference photo editor', async ({ page }) => {
  await page.goto('/tools/threshold-image/');
  await expect(page.locator('main section[aria-label] input[type=file]').first()).toBeAttached();
  await page.goto('/hi/tools/photo-editor/');
  await expect(page.locator('main input[type=file]').first()).toBeAttached();
});

test('Flow compares a batch without downloading until requested', async ({ page }) => {
  test.setTimeout(90000);
  const downloads: string[] = [];
  page.on('download', (item) => downloads.push(item.suggestedFilename()));
  await page.goto('/');
  await page.getByRole('button', { name: 'XVO Flow', exact: true }).click();
  const modal = page.locator('.xvo-space');
  await modal.locator('input[type=file]').setInputFiles(['public/logo.png', 'public/icons/192.png']);
  await modal.locator('select').selectOption('png');
  await expect(modal.getByText('Save image')).toBeVisible({ timeout: 20000 });
  await modal.getByText(/Process all/).click();
  await expect(modal.getByText(/Batch finished/)).toBeVisible({ timeout: 20000 });
  await modal.getByText('Pack results').click();
  await expect(modal.getByText('Save ZIP')).toBeVisible();
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [540, 720],
    [720, 540],
    [884, 1104],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
  }
  expect(downloads).toEqual([]);
});

test('workspace routes survive reload and status follows the last tool section', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 360, height: 780 });
  for (const slug of [
    'flow',
    'notes',
    'whiteboard',
    'transfer',
    'tools/word-counter',
    'tools/http-client',
  ]) {
    await page.goto('/' + slug + '/');
    const footer = page.locator('.kit-status');
    await expect(footer).toBeVisible();
    await expect(footer).toHaveCount(1);
    expect(await footer.evaluate((el) => el.nextElementSibling === null)).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
    if (slug === 'transfer' || slug === 'tools/http-client')
      await expect(footer).not.toContainText('nothing uploaded');
  }
});

test('Related menu fits mobile and links to other tools in the category', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/tools/photo-editor/');
  const trigger = page.locator('.xvo-related-toggle');
  const menu = page.locator('.xvo-related-list');
  await trigger.click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(menu.locator('strong')).toHaveCount(6);
  await expect(menu).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.locator('button').first().click();
  await expect(page).toHaveURL(/\/tools\/image-crop\/$/);
  await expect(menu).toBeHidden();
  await page.goto('/contact/');
  await expect(page.locator('a[href^="mailto:"]')).toBeVisible();
  await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
});
