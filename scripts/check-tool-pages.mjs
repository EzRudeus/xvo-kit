// Run against a local production preview. Never provide actual files or allow external requests.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const routes = JSON.parse(readFileSync('specs/routes.json', 'utf8')).filter((r) =>
  r.startsWith('/tools/'),
);
const origin = 'http://127.0.0.1:4179';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--no-proxy-server'],
});
const context = await browser.newContext({
  serviceWorkers: 'block',
  viewport: { width: 390, height: 800 },
});
const failures = [],
  overflow = [],
  external = new Set();
await context.route(/^https?:\/\/(?!127\.0\.0\.1:4179\/)/, (route) => {
  external.add(new URL(route.request().url()).hostname);
  return route.abort();
});
let next = 0;
async function scan() {
  const p = await context.newPage();
  await p.goto(origin);
  await p.waitForSelector('.xvo-brand', { state: 'attached' });
  while (next < routes.length) {
    const path = routes[next++];
    try {
      await p.evaluate((url) => {
        history.pushState(null, '', url);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, path);
      const tool = p.locator('[data-slug="' + path.split('/')[2] + '"].tool-workspace');
      await tool.waitFor({ timeout: 6000 });
      await tool.locator('.tool-loading').waitFor({ state: 'hidden', timeout: 7000 });
      const result = await tool.evaluate(async (el) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return {
          error: /Local execution error|Retry loading/.test(el.innerText),
          width: document.documentElement.scrollWidth - innerWidth,
        };
      });
      if (result.error) failures.push(path);
      if (result.width > 2) overflow.push([path, result.width]);
    } catch (error) {
      failures.push([path, error.message.slice(0, 100)]);
    }
  }
}
try {
  await Promise.all([scan(), scan()]);
  console.log(
    JSON.stringify({ total: routes.length, failures, overflow, external: [...external] }, null, 2),
  );
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
