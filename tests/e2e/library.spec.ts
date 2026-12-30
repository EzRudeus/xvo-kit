import { test, expect } from '@playwright/test';

test('first visit installs the library and a previously unopened tool runs offline', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          await navigator.serviceWorker.ready;
          const key = (await caches.keys()).filter((k) => k.startsWith('xvo-kit-')).pop();
          return !!key && !(await caches.match('/__pending', { cacheName: key }));
        }),
      { timeout: 90000 },
    )
    .toBe(true);
  const missing = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const urls: string[] = await (await fetch('/offline-assets.json')).json();
    const checks = await Promise.all(urls.map(async (url) => ((await caches.match(url)) ? null : url)));
    return checks.filter(Boolean);
  });
  expect(missing).toEqual([]);
  await context.setOffline(true);
  await page.goto('/tools/sql-sandbox/');
  await page.getByRole('button', { name: 'Run SQL' }).click();
  await expect(page.getByRole('status', {name: 'Query execution'})).toContainText('Finished', { timeout: 15000 });
  await expect(page.locator('.studio td').first()).toBeVisible({ timeout: 15000 });
});

test('daily planner accepts a task on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/tools/daily-planner/');
  await page.locator('.studio [name=name]').fill('Call');
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByLabel('Complete Call').check();
  await page.reload();
  await expect(page.getByLabel('Complete Call')).toBeChecked();
});

test('an interrupted library update keeps the previous cache until a successful retry', async ({
  browser,
}) => {
  const { createServer } = await import('node:http');
  const { readFile } = await import('node:fs/promises');
  const sw = (await readFile('dist-web/sw.js', 'utf8'))
    .replace(/const PRECACHE_URLS = .*;/, 'const PRECACHE_URLS = ["/index.html","/tex/example.js","/assets/example.js"];')
    .replace(/const SHELL = .*;/, 'const SHELL = ["/index.html"];');
  let interrupted = true;
  const requests: string[] = [];
  const server = createServer((req, res) => {
    if (req.url?.endsWith('example.js')) requests.push(req.url);
    if (req.url === '/sw.js') {
      res.setHeader('Content-Type', 'application/javascript');
      res.end(sw);
    } else if (req.url === '/assets/example.js' && interrupted) {
      res.writeHead(503);
      res.end();
    } else res.end('ok');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error();
  const page = await browser.newPage();
  try {
    await page.goto('http://127.0.0.1:' + address.port);
    await page.evaluate(async () => {
      const old = await caches.open('xvo-kit-old');
      await old.put('/index.html', new Response('old'));
      await navigator.serviceWorker.register('/sw.js');
      (await navigator.serviceWorker.ready).active!.postMessage('retry-library');
    });
    await expect
      .poll(() => page.evaluate(async () => (await (await caches.match('/__pending'))?.json())?.length))
      .toBe(1);
    expect(requests).toEqual(['/assets/example.js', '/tex/example.js']);
    expect(await page.evaluate(() => caches.has('xvo-kit-old'))).toBe(true);
    interrupted = false;
    await page.evaluate(() => navigator.serviceWorker.controller!.postMessage('retry-library'));
    await expect.poll(() => page.evaluate(() => caches.has('xvo-kit-old'))).toBe(false);
    expect(await page.evaluate(async () => (await caches.match('/assets/example.js'))?.text())).toBe('ok');
  } finally {
    await page.close();
    server.close();
  }
});

test('repair recovers a missing asset without losing preferences', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/settings/');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await expect.poll(()=>page.evaluate(async()=>{
    const name=(await caches.keys()).filter(k=>k.startsWith('xvo-kit-')).pop();
    return !!name && !(await caches.match('/__pending',{cacheName:name}));
  }),{timeout:90000}).toBe(true);
  const asset=await page.evaluate(async()=>{
    const name=(await caches.keys()).filter(k=>k.startsWith('xvo-kit-')).pop()!;
    const urls:string[]=await (await fetch('/offline-assets.json')).json();
    const url=urls.find(u=>u.startsWith('/assets/')&&u.endsWith('.js'))!;
    if(!await (await caches.open(name)).delete(url))throw Error('Missing baseline asset');
    localStorage.setItem('jk_notes','keep this');
    return url;
  });
  await page.getByText('Repair offline tools',{exact:true}).click();
  await expect(page.getByText(/Offline library checked/)).toBeVisible({timeout:30000});
  expect(await page.evaluate(async url=>!!(await caches.match(url)),asset)).toBe(true);
  expect(await page.evaluate(()=>localStorage.getItem('jk_notes'))).toBe('keep this');
});
