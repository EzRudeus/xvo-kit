import { expect, test } from '@playwright/test';

test('Excel, PDF and settings share the same desktop card bounds', async ({ page }) => {
  await page.goto('/tools/xlsx-to-pdf/');
  await page.getByText('Load sample', { exact: true }).click();
  await expect(page.locator('.sheet-paper canvas')).toBeVisible();
  for (const width of [1440, 1024, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const cards = page.locator('.sheet-columns > section, .sheet-layout > aside');
    const [workbook, pdf, settings] = await cards.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().toJSON())
    );
    for (const card of [pdf, settings]) {
      expect(Math.abs(card.width - workbook.width)).toBeLessThan(1);
      if (width >= 1024) {
        expect(card.top).toBe(workbook.top);
        expect(card.bottom).toBe(workbook.bottom);
      }
    }
    if (width < 1024) {
      expect(settings.top).toBeGreaterThan(pdf.bottom);
    } else {
      const [left, right] = await page.locator('.sheet-grid, .sheet-paper').evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().top)
      );
      expect(left).toBe(right);
    }
  }
});
