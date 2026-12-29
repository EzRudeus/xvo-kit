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
