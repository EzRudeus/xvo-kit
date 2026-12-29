import { expect, test } from '@playwright/test';

test('The dashboard ends with Privacy, About and the footer', async ({ page }) => {
  await page.goto('/');
  const faq = page.locator('.privacy-feature + .kit-faq:last-child');
  await expect(faq.getByRole('heading', { name: 'About XVOKIT' })).toBeVisible();
  await expect(page.locator('main + footer')).toBeVisible();
  await faq.locator('summary').first().click();
  await expect(faq.locator('details[open] p')).toBeVisible();
});

test('BMI actions stay together on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 840 });
  await page.goto('/tools/bmi-calculator/');
  const actions = page.locator('.tool-actions');
  await expect(actions.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
  const centers = await page.locator('.tool-actions button, .jk-topbar .jk-pill').evaluateAll(nodes =>
    nodes.map(node => {
      const rect = node.getBoundingClientRect();
      return rect.top + rect.height / 2;
    })
  );
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(3);
});
