const fs = require('fs'),
  { chromium } = require(process.cwd() + '/node_modules/playwright');
(async () => {
  fs.mkdirSync('test-results', { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
  const p = await b.newPage();
  let errors = [],
    log = [],
    current = '';
  p.on('pageerror', (e) => errors.push([current, e.message.slice(0, 150)]));
  await p.goto('http://127.0.0.1:4180/');
  await p.waitForSelector('main h1', { timeout: 15000 });
  for (let url of require(process.cwd() + '/specs/routes.json').filter((s) => s.startsWith('/tools/'))) {
    current = url;
    let result = await p.evaluate(async (u) => {
      const old = document.querySelector('main section')?.getAttribute('aria-label');
      history.pushState({}, '', u);
      dispatchEvent(new PopStateEvent('popstate'));
      const start = performance.now();
      for (;;) {
        await new Promise((r) => setTimeout(r, 18));
        const s = document.querySelector('main section[aria-label]');
        if (
          s &&
          s.getAttribute('aria-label') !== old &&
          !s.innerText.includes('Loading local tool') &&
          s.children.length
        ) {
          return [
            s.getAttribute('aria-label'),
            s.querySelectorAll('button,input,select,textarea,canvas').length,
            s.innerText.slice(0, 90),
            s.scrollWidth > s.clientWidth + 2,
          ];
        }
        if (performance.now() - start > 10000) return ['timeout'];
      }
    }, url);
    log.push([url, ...result]);
    if (log.length % 25 === 0) {
      console.log(log.length, errors.length);
      fs.writeFileSync('test-results/tool-check.json', JSON.stringify({ log, errors }));
    }
  }
  fs.writeFileSync('test-results/tool-check.json', JSON.stringify({ log, errors }));
  console.log('done', log.length, errors.length);
  await b.close();
  if (errors.length || log.some((row) => row[1] === 'timeout')) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
