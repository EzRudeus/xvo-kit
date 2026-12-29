import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';

test.use({ serviceWorkers: 'block' });

for (const [timezoneId, expected] of Object.entries({
  'Asia/Kolkata': 'en', 'America/New_York': 'en', 'Asia/Shanghai': 'zh',
  'Asia/Tokyo': 'ja', 'Europe/Rome': 'it',
})) {
  test('first visit and override in ' + timezoneId, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, timezoneId, locale: 'de-DE', viewport: {width: 320, height: 800} });
    await page.goto('/');
    const button = page.locator('.xvo-language > button');
    await expect(button).toContainText(expected.toUpperCase());
    await button.click();
    await expect(page.getByRole('menuitemradio')).toHaveCount(30);
    await page.locator('[data-lang="sv"]').click();
    await expect(page).toHaveURL(/\/sv\/$/);
    await page.reload();
    await expect(button).toContainText('SV');
    await expect(page.locator('html')).toHaveAttribute('lang','sv');
    await page.close();
  });
}

test('CSV sheet selection, live scaling and PDF export', async ({ page }) => {
  await page.goto('/tools/xlsx-to-pdf/');
  const files = ['first','second'].map(name => ({name:name+'.csv',mimeType:'text/csv',
    buffer:Buffer.from('A,B,C,D,E,F,G,H\n'+ '1,2,3,4,5,6,7,8\n'.repeat(90))}));
  await page.getByLabel('Additional spreadsheets').setInputFiles(files);
  await expect(page.getByLabel('Worksheet')).toHaveValue('0');
  await expect(page.locator('.sheet-list button')).toHaveCount(2);
  const action = (name:string) => page.getByRole('button',{name,exact:true});
  await action('None').click();
  await expect(action('Download PDF')).toBeDisabled();
  await action('All').click();
  await action('100%').click();
  await expect(action('Next page')).toBeEnabled();
  await action('Fit page').click();
  await expect(action('Next page')).toBeDisabled();
  await action('Wide').click();
  await action('Off').click();
  await page.getByLabel('Row and column headings').check();
  const download = page.waitForEvent('download');
  await action('Download PDF').click();
  const doc=await PDFDocument.load(await readFile(await (await download).path()));
  expect(doc.getPageCount()).toBe(2);
  expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
});

for(const slug of ['image-compress','image-optimizer','image-compare']){
  test(slug+' comparison and download',async ({page})=>{
    await page.goto('/tools/'+slug+'/');
    const pair=slug==='image-compare';
    await page.getByRole('button',{name:pair?'Load Sample Pair':'Load Sample Image',exact:true}).first().click();
    const slider=page.getByRole('slider',{name:'Split position'});
    await slider.press('Home');
    await expect(slider).toHaveValue('0');
    await slider.press('End');
    await expect(slider).toHaveValue('100');
    if(!pair)await page.getByRole('button',{name:'JPEG',exact:true}).click();
    const pending=page.waitForEvent('download');
    await page.getByRole('button',{name:pair?'Export Split PNG':/^Download \(/}).first().click();
    const file=await readFile(await (await pending).path());
    expect(file.subarray(0,2).toString('hex')).toBe(pair?'8950':'ffd8');
  });
}

test('compressor comparison spans the panel and accepts drags away from the handle', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await page.goto('/tools/image-compress/');
  await page.getByRole('button', { name: 'Load Sample Image' }).click();
  const slider = page.getByRole('slider', { name: 'Split position' });
  const compressor = page.getByTestId('compress-result');
  await expect(compressor.getByText('Savings', { exact: true })).toBeVisible();
  const [box, settings] = await compressor.locator('.compare-range, .output-settings').evaluateAll(
    elements => elements.map(el => el.getBoundingClientRect().toJSON())
  );
  expect(box.top).toBeCloseTo(settings.top, 0);
  expect(box.height).toBeCloseTo(settings.height, 0);
  const selected = page.locator('.compression button[aria-pressed=true]').first();
  await expect(selected).toHaveCSS('text-decoration-line','none');
  await page.mouse.move(box.x + box.width * .2, box.y + box.height * .85);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height * .85, {steps: 8});
  await page.mouse.up();
  await expect(slider).toHaveValue('80');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('79');
});

test('comparison handle stays fully visible at either end of the image', async ({page}) => {
  await page.goto('/tools/image-compress/');
  await page.getByRole('button', {name: 'Load Sample Image'}).click();
  const slider = page.getByRole('slider', {name: 'Split position'});
  for (const key of ['Home', 'End']) {
    await slider.press(key);
    await expect(slider).toHaveValue(key === 'Home' ? '0' : '100');
    const stage = (await slider.boundingBox())!;
    const knob = (await page.locator('.image-wipe > i svg').boundingBox())!;
    expect(knob.x).toBeGreaterThanOrEqual(stage.x);
    expect(knob.x + knob.width).toBeLessThanOrEqual(stage.x + stage.width);
  }
});

for (const slug of ['image-effects', 'image-palette', 'color-extractor']) {
  test(slug + ' sample fills the desktop preview panel', async ({ page }) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/tools/' + slug + '/');
    await page.getByTestId('load-sample-btn').click();
    const preview = page.locator('.filter-wipe');
    await expect(preview).toBeVisible();
    const gap = await preview.evaluate(el =>
      el.parentElement!.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
    );
    expect(gap).toBeLessThan(21);
  });
}
