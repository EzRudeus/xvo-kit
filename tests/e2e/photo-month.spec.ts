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

test('quality updates retain the preview and keep the slider still until export is ready', async ({page})=>{
  await page.goto('/tools/image-compress/');
  await page.getByText('Load Sample Image', {exact:true}).first().click();
  const download = page.locator('.compression .download');
  await expect(download).toBeEnabled();
  const quality = page.getByLabel('Compression quality');
  await quality.scrollIntoViewIfNeeded();
  const state = await quality.evaluate(async (input: HTMLInputElement)=>{
    const img = document.querySelector<HTMLImageElement>('.image-wipe img')!;
    const top = input.getBoundingClientRect().top;
    const old = img.src;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'50');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await Promise.resolve();
    return {
      retained:old===img.src,
      shift:input.getBoundingClientRect().top-top,
      disabled:document.querySelector<HTMLButtonElement>('.compression .download')?.disabled,
      old,
    };
  });
  expect(state.retained).toBe(true);
  expect(state.shift).toBe(0);
  expect(state.disabled).toBe(true);
  await expect(download).toBeEnabled();
  await expect(page.locator('.image-wipe img').first()).not.toHaveAttribute('src',state.old);
  await expect(quality).toHaveValue('50');
  const split = page.getByLabel('Split position');
  await split.scrollIntoViewIfNeeded();
  const box=(await split.boundingBox())!;
  await page.mouse.move(box.x+20,box.y+40);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width+10,box.y+40,{steps:5});
  await page.mouse.up();
  await expect(split).toHaveValue('100');
  await split.press('ArrowLeft');
  await expect(split).toHaveValue('99');
});
