import { test, expect } from '@playwright/test';

test('passport photo presets, transparency and comparison', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/tools/passport-photo-maker/');
  const editor = page.locator('.passport');
  await editor.getByRole('button', { name: 'Transparent' }).click();
  const panels = editor.locator('.photo-layout > section');
  await expect(panels).toHaveCount(3);
  const heights = await panels.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
  expect(new Set(heights).size).toBe(1);
  expect((await editor.locator('.photo-frame').boundingBox())?.width).toBeGreaterThan(150);
  const dimensions = await editor.locator('.photo-frame img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    context.drawImage(img, 0, 0);
    return [img.naturalWidth, img.naturalHeight, context.getImageData(0, 0, 1, 1).data[3]];
  });
  expect(dimensions).toEqual([413, 531, 0]);
  await editor.getByRole('button', { name: 'Compare' }).click();
  const slider = editor.getByRole('slider', { name: 'Split position' });
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('51');
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('sample expenses remain isolated from the personal ledger', async ({ page }) => {
  await page.goto('/tools/monthly-expenses/');
  await page.getByRole('button', { name: 'Try sample' }).click();
  await page.getByLabel('Edit Electricity').click();
  await page.locator('#monthly-form [name=amount]').fill('125');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.ledger-sheet')).toContainText('125.00');
  expect(await page.evaluate(() => localStorage.getItem('jk_monthly_expenses_v1'))).toBeNull();
});

test('background removal uses the image divider', async ({ page }) => {
  await page.goto('/tools/remove-background/');
  await page.getByTestId('load-sample-btn').click();
  const slider = page.locator('.filter-wipe input');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('49');
  await expect(page.getByText('Before / After Split')).toHaveCount(0);
});
