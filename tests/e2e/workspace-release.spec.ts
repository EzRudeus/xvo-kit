import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
test('five detailed changes match the release feed', async ({ page }) => {
  await page.goto('/changelog.html');
  const changes = (await (await page.request.get('/version.json')).json()).changes;
  expect(changes.length).toBe(5);
  await expect(page.locator('article')).toHaveCount(5);
  for (const [i, change] of changes.entries()) {
    await expect(page.locator('article').nth(i)).toContainText(change.version);
    expect(change.details.length).toBeGreaterThan(10);
    await expect(page.locator('article p').nth(i)).toHaveText(change.details);
  }
});
test('credit-weighted GPA survives reload and undo', async ({ page }) => {
  await page.goto('/tools/gpa-calculator/');
  const studio = page.locator('.studio');
  for (const row of [
    ['Math', '3', '4'],
    ['Art', '1', '2'],
  ]) {
    for (const [i, name] of ['name', 'a', 'b'].entries())
      await studio.locator('[name=' + name + ']').fill(row[i]);
    await studio.getByText('Add course').click();
  }
  await expect(studio).toContainText('3.50 / 4.00');
  await studio.getByText('Undo').click();
  await page.reload();
  await expect(studio).toContainText('4.00 / 4.00');
});
test('SQL plan and isolated query sessions', async ({ page }) => {
  await page.goto('/tools/sql-sandbox/');
  await page.getByText('Explain plan', { exact: true }).click();
  await expect(page.locator('.studio table')).toContainText('SCAN');
  await page.locator('.studio textarea').fill('select 42');
  await page.getByText('+ New query').click();
  await expect(page.locator('.studio textarea:visible')).not.toHaveValue('select 42');
  await page.getByText('Query 1', { exact: true }).click();
  await expect(page.locator('.studio textarea:visible')).toHaveValue('select 42');
});
test('large passport prints paginate', async ({ page }) => {
  await page.goto('/tools/passport-photo-maker/');
  await page.getByLabel('Photo size').selectOption('Custom');
  for (const label of ['Width (mm)', 'Height (mm)']) {
    const field = page.getByLabel(label, { exact: true });
    await field.fill('100');
    await field.press('Tab');
  }
  await page.getByText('A4 preview · 3 pages').click();
  await expect(page.locator('.passport-sheet img')).toHaveCount(2);
  const download = page.waitForEvent('download');
  await page.getByText('Download A4 PDF', { exact: true }).click();
  const { PDFDocument } = await import('pdf-lib');
  const { readFile } = await import('node:fs/promises');
  const pdf = await PDFDocument.load(await readFile(await (await download).path()));
  expect(pdf.getPageCount()).toBe(3);
});
test('responsive release layouts', async ({ page }) => {
  test.setTimeout(120000);
  for (const route of [
    'changelog.html',
    'tools/gpa-calculator/',
    'tools/passport-photo-maker/',
    'tools/monthly-expenses/',
    'tools/sql-sandbox/',
  ]) {
    await page.goto('/' + route);
    await page.locator('article.change,.studio,.passport,.ledger-sheet').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375, 390, 768, 1024, 1366, 1920]) {
      await page.setViewportSize({ width, height: 850 });
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth), route + ' ' + width)
        .toBeLessThanOrEqual(width);
      if (process.env.CAPTURE)
        await page.screenshot({
          path: '/tmp/kit-' + route.split('/').filter(Boolean).pop() + '-' + width + '.png',
        });
    }
  }
});

test('planner records, study cards and inventory', async ({ page }) => {
  test.setTimeout(60000);
  const studio = page.locator('.studio');
  for (const slug of ['kanban-board', 'flashcards', 'study-planner', 'inventory-manager']) {
    await page.goto('/tools/' + slug + '/');
    await studio.locator('[name=name]').fill('Example');
    if (slug === 'flashcards') await studio.locator('[name=answer]').fill('Sample answer');
    if (slug === 'study-planner' || slug === 'inventory-manager') await studio.locator('[name=a]').fill('3');
    if (slug === 'inventory-manager') await studio.locator('[name=b]').fill('4');
    await studio.locator('form button.primary').click();
    await expect(studio.getByText('Example', { exact: true })).toBeVisible();
    if (slug === 'flashcards') {
      await studio.getByText('Reveal').click();
      await expect(studio).toContainText('Sample answer');
    }
    if (slug === 'kanban-board') {
      await studio.getByLabel('Move Example').selectOption('2');
      await expect(studio).toContainText('1 of 1 complete');
    }
    if (slug === 'inventory-manager') await expect(studio).toContainText('Low stock');
    if (slug === 'study-planner') await expect(studio).toContainText('3 minutes remaining');
  }
});
test('log filters and form fields stay local', async ({ page }) => {
  await page.goto('/tools/log-viewer/');
  await page.getByLabel('Log text').fill('INFO Started\nWARN Retry\nERROR Failed');
  await page.getByLabel('Severity').selectOption('WARN');
  await expect(page.locator('.studio pre')).toHaveText('WARN Retry');
  await page.goto('/tools/form-builder/');
  await page.getByLabel('Field label').fill('Contact name');
  await page.getByText('Add field', { exact: true }).click();
  await expect(page.getByLabel('Contact name')).toBeVisible();
});

test('keyboard search keeps the active result visible and opens pasted tool links locally', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto('/');
  await expect(page.locator('.xvo-brand')).toBeAttached();
  await page.keyboard.press('Control+k');
  const dialog = page.locator('dialog[open]');
  const input = dialog.locator('input');
  const results = dialog.locator('.jk-scroll-area button');
  await input.fill('pdf');
  await input.press('ArrowUp');
  await expect(results.last()).toHaveAttribute('aria-current', 'true');
  await expect(results.last()).toBeInViewport({ ratio: 0.99 });
  await input.press('ArrowDown');
  await expect(results.first()).toBeInViewport({ ratio: 0.99 });
  await input.fill('https://xvokit.vercel.app/tools/word-counter/?source=share#preview');
  await input.press('Enter');
  await expect(page).toHaveURL('/tools/word-counter/');
});

test('tool desk switches between mounted tools and shares only their IDs', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.goto('/desk/#tabs=word-counter,json-formatter');
  const tools=page.locator('.desk iframe:visible');
  await expect(tools).toHaveCount(2);
  const text=page.frameLocator('iframe[title="Word Counter"]').locator('textarea').first();
  await text.fill('private draft');
  await page.getByRole('button',{name:'Split view'}).click();
  await page.locator('.desk input').fill('sql sandbox');
  await page.locator('.desk input').press('Enter');
  await expect(tools).toHaveCount(1);
  await page.locator('.desk-tab').first().locator('button').first().click();
  await expect(text).toHaveValue('private draft');
  await page.getByText('Copy tool list link').click();
  await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toMatch(/\/desk\/#tabs=word-counter,json-formatter,sql-sandbox$/);
});

test('autosave requires permission and deleted drafts stay deleted',async ({page})=>{
  await page.goto('/notes/');
  const notes=page.getByLabel('Notes',{exact:true});
  await notes.fill('test note');
  expect(await page.evaluate(()=>localStorage.getItem('jk_notes'))).toBeNull();
  page.once('dialog', d=>d.accept());
  await page.getByLabel('Autosave this session').check();
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('jk_notes'))).toBe('test note');
  await page.reload();
  await page.getByRole('button',{name:'Restore',exact:true}).click();
  await expect(notes).toHaveValue('test note');
  await page.getByText('Delete saved draft').click();
  expect(await page.evaluate(()=>localStorage.getItem('jk_notes'))).toBeNull();
});
