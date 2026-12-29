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

test('Dashboard stays on one navbar row and returns to home', async ({ page }) => {
  await page.goto('/tools/monthly-expenses/');
  const nav = page.locator('.xvo-nav');
  const dashboard = nav.getByRole('button', { name: 'Dashboard', exact: true });
  await expect(dashboard).toHaveText('Dashboard');

  for (const width of [1440, 941, 940, 768, 541, 540, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    const size = await nav.evaluate(bar => ({
      height: bar.getBoundingClientRect().height,
      overflow: bar.scrollWidth - bar.clientWidth,
      labelSize: parseFloat(getComputedStyle(bar.querySelector('.xvo-brand')!).fontSize)
    }));
    expect(size.height, 'Navbar height at ' + width).toBeLessThanOrEqual(width <= 540 ? 56 : 60);
    expect(size.overflow, 'Navbar overflow at ' + width).toBe(0);
    expect(size.labelSize, 'Dashboard label at ' + width).toBeGreaterThanOrEqual(14);
  }

  await dashboard.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
  await expect(dashboard).toHaveAttribute('aria-current', 'page');
});
