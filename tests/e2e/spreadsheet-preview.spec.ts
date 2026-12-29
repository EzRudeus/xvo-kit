import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';

test('Excel edits update the preview and export the selected paper size', async ({ page }) => {
  await page.goto('/tools/xlsx-to-pdf/');
  const preview = page.locator('.sheet-paper canvas');
  const pixels = () => preview.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await expect(page.locator('.sheet-grid img')).toHaveCount(6);
  const before = await pixels();
  await page.getByLabel('B2', { exact: true }).fill('Morning');
  await expect.poll(async () => (await pixels()) !== before).toBe(true);
  await page.getByRole('combobox', { name: 'Orientation' }).selectOption('landscape');
  await page.getByRole('combobox', { name: 'Paper size' }).selectOption('letter');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const pdf = await PDFDocument.load(await readFile(await (await pending).path()));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getSize()).toEqual({ width: 792, height: 612 });
});
