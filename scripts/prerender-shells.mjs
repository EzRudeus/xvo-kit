import { writeRelease } from './release-history.mjs';
import { toolPreloads } from './tool-preloads.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const spreadsheetPdf = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/i18n/spreadsheet-pdf.json'), 'utf8'));
const distDir = path.join(rootDir, 'dist-web');
const preloads = await toolPreloads(rootDir, JSON.parse(fs.readFileSync(path.join(distDir, '.vite/manifest.json'), 'utf8')));
console.log('[prerender] Preloading UI for', preloads.size, 'tools');
const site = new URL(process.env.VITE_SITE_ORIGIN || 'https://xvokit.vercel.app');
if (site.protocol !== 'https:') throw Error('VITE_SITE_ORIGIN needs HTTPS');
const SITE_ORIGIN = site.origin;

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('[prerender] dist-web/index.html not found. Run vite build first.');
  process.exit(1);
}

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const routes = ["/desk/","/all-tools/","/flow/","/notes/","/whiteboard/","/transfer/"].concat(JSON.parse(fs.readFileSync(path.join(rootDir, 'specs', 'routes.json'), 'utf8')));
const extraLocales = JSON.parse(fs.readFileSync(path.join(rootDir, 'specs', 'locales.json'), 'utf8'));
const allLocales = ['en', ...extraLocales];
const RTL_LOCALES = new Set(['ar', 'ur']);

function loadEnglishToolMeta() {
  const toolsDir = path.join(rootDir, 'src', 'i18n', 'tools');
  const merged = {};
  if (!fs.existsSync(toolsDir)) return merged;
  for (const file of fs.readdirSync(toolsDir).sort()) {
    if (!file.endsWith('.json')) continue;
    const data = JSON.parse(fs.readFileSync(path.join(toolsDir, file), 'utf8'));
    Object.assign(merged, data);
  }
  return merged;
}

const regional = JSON.parse(fs.readFileSync(path.join(rootDir,'src/i18n/regional.json'),'utf8'));
function loadLocaleDict(locale) {
  if(regional[locale])return regional[locale];
  const p = path.join(rootDir, 'src', 'i18n', 'locales', `${locale}.json`);
  if (!fs.existsSync(p)) return null;
  try {
    const dict = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (locale === 'en') {
      return {
        ...dict,
        tools: {
          ...loadEnglishToolMeta(),
          ...(dict.tools || {})
        }
      };
    }
    return dict;
  } catch {
    return null;
  }
}

const dicts = Object.fromEntries(allLocales.map((loc) => [loc, loadLocaleDict(loc)]));

function titleCaseSlug(slug) {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getMetaForRoute(route, locale) {
  const dict = dicts[locale] || dicts.en;
  if (route === '/') {
    return {
      title: dict?.meta?.homeTitle?.replaceAll('XVO Kit','XVOKIT') || 'XVOKIT — 572 Free Offline Browser Tools',
      description:
        dict?.meta?.homeDescription ||
        'Edit images, work with PDFs and convert files in your browser. Network tools and paired transfers connect when you use them.'
    };
  }
  if (route.startsWith('/tools/')) {
    const slug = route.slice('/tools/'.length, -1);
    const toolEntry = slug === 'xlsx-to-pdf' ? spreadsheetPdf[locale] : dict?.tools?.[slug] || dicts.en?.tools?.[slug];
    const name = toolEntry?.name || titleCaseSlug(slug);
    return {
      title: `${name} — XVOKIT`,
      description:
        toolEntry?.shortDesc ||
        `Open ${name} in your browser with XVOKIT. No account needed.`
    };
  }
  const pageKey = route.replace(/^\/|\/$/g, '');
  if (pageKey === 'desk') return {
    title: 'Tool desk — XVOKIT',
    description: 'Open tools side by side and share the tool list without sending your files or inputs.'
  };
  const label =
    dict?.categories?.[pageKey]?.name ||
    dict?.nav?.[pageKey] ||
    dicts.en?.categories?.[pageKey]?.name ||
    dicts.en?.nav?.[pageKey] ||
    titleCaseSlug(pageKey);
  return {
    title: `${label} — XVOKIT`,
    description: `${label} on XVOKIT — 572 free browser tools.`
  };
}

function buildHreflangs(route) {
  const links = [`<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${route}" />`];
  for (const loc of allLocales) {
    const localizedRoute = loc === 'en' ? route : `/${loc}${route}`;
    links.push(`<link rel="alternate" hreflang="${loc}" href="${SITE_ORIGIN}${localizedRoute}" />`);
  }
  return links.join('\n    ');
}

function renderShellHtml(route, locale) {
  const dir = RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
  const localizedPath = locale === 'en' ? route : `/${locale}${route}`;
  const canonicalUrl = `${SITE_ORIGIN}${localizedPath}`;
  const { title, description } = getMetaForRoute(route, locale);
  const hreflangs = buildHreflangs(route);

  let html = template;
  if (preloads.has(route)) html = html.replace('</head>', preloads.get(route) + '\n  </head>');
  html = html.replace(/<html[^>]*>/i, `<html data-theme="dark" lang="${locale}" dir="${dir}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title.replaceAll('549','572').replaceAll('ToolBox','XVOKIT').replace('548+', '572'))}</title>`);

  const schema = JSON.stringify({
    '@context':'https://schema.org', '@type':route.startsWith('/tools/')?'WebApplication':'WebPage',
    name:title.split(' — ')[0], description, url:canonicalUrl, inLanguage:locale,
    ...(route.startsWith('/tools/') ? {operatingSystem:'Any',applicationCategory:'UtilitiesApplication',
      offers:{'@type':'Offer',price:0,priceCurrency:'USD'}} : {})
  }).replaceAll('<','\\u003c');
  const seoBlock = [
    '<script type="application/ld+json">'+schema+'</script>',
    '<meta name="twitter:card" content="summary_large_image" />',
    privatePages.has(route)?'<meta name="robots" content="noindex,follow" />':'',
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title.replaceAll('549','572').replaceAll('ToolBox','XVOKIT').replace('548+', '572'))}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${SITE_ORIGIN}/og.png" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${SITE_ORIGIN}/og.png" />`,
    hreflangs
  ].join('\n    ');

  // Remove existing meta description / canonical if present in base template before injecting
  html = html.replace(/<meta\s+name="description"[^>]*>/gi, '');
  html = html.replace(/<link\s+rel="canonical"[^>]*>/gi, '');
  html = html.replace(/<\/head>/i, `    ${seoBlock}\n  </head>`);
  const links = route==='/all-tools/' ? routes.filter(p=>p.startsWith('/tools/')).map(p=>
    '<a href="'+(locale==='en'?'':'/'+locale)+p+'">'+escapeHtml(getMetaForRoute(p,locale).title.split(' — ')[0])+'</a>').join(' · ') : '<a href="'+(locale==='en'?'':'/'+locale)+'/all-tools/">All tools</a>';
  return html.replace('<div id="root"></div>', '<div id="root"><noscript><h1>'+escapeHtml(title)+'</h1><p>'+escapeHtml(description)+'</p>'+links+'</noscript></div>');
}

const privatePages = new Set(['/settings/','/recent/','/favorites/']);
const urls = routes.filter(route=>!privatePages.has(route)).map(route=>'<url><loc>'+SITE_ORIGIN+route+'</loc></url>');
urls.push('<url><loc>'+SITE_ORIGIN+'/changelog.html</loc></url>');
writeRelease(rootDir,distDir);
fs.writeFileSync(path.join(distDir,'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>');
fs.writeFileSync(path.join(distDir,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+SITE_ORIGIN+'/sitemap.xml\n');
let shellCount = 0;
for (const locale of allLocales) {
  for (const route of routes) {
    const localizedRoute = locale === 'en' ? route : `/${locale}${route}`;
    const relDir = localizedRoute.replace(/^\/|\/$/g, '');
    const outFile = relDir ? path.join(distDir, relDir, 'index.html') : path.join(distDir, 'index.html');
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, renderShellHtml(route, locale), 'utf8');
    shellCount++;
  }
}

// SPA 404 fallback + .nojekyll for GitHub Pages
fs.copyFileSync(path.join(distDir, 'index.html'), path.join(distDir, '404.html'));
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

// Collect built asset URLs for precache manifest
const precacheUrls = ['/', '/index.html', '/404.html', '/xvo.svg', '/favicon.ico', '/logo.png', '/og.png', '/version.json', '/playground.html', '/initial-theme.js', '/manifest.webmanifest', '/changelog.html'];
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const f of fs.readdirSync(assetsDir)) {
    precacheUrls.push(`/assets/${f}`);
  }
}

const fingerprints = {};
for (const dir of ['tex','pdfjs','icons']) {
  const base = path.join(distDir,dir);
  if (!fs.existsSync(base)) continue;
  for (const file of fs.readdirSync(base,{recursive:true})) {
    const source=path.join(base,file);
    if (!fs.statSync(source).isFile()) continue;
    const url='/'+dir+'/'+file.split(path.sep).join('/');
    fingerprints[url]=createHash('sha256').update(fs.readFileSync(source)).digest('hex');
    precacheUrls.push(url);
  }
}
fs.writeFileSync(path.join(distDir,'offline-assets.json'), JSON.stringify(precacheUrls))
const shell = ['/index.html','/initial-theme.js',...new Set([...template.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1]))];
const swSource = `const CACHE_NAME = 'xvo-kit-${Date.now()}';
const PRECACHE_URLS = ${JSON.stringify(precacheUrls)};
const versions = ${JSON.stringify(fingerprints)};
const SHELL = ${JSON.stringify(shell)};
let saving;
let deferUntil = 0;
function fillLibrary(retry=false) {
  if (saving) return saving;
  saving=(async()=>{
    const cache=await caches.open(CACHE_NAME);
    const pending=retry && await cache.match('/__pending');
    if(retry && !pending) return;
    const prior=(await caches.keys()).filter(k=>k.startsWith('xvo-kit-') && k!==CACHE_NAME).pop();
    const old=prior && await caches.open(prior);
    const previous=await old?.match('/__asset_versions');
    const known=previous ? await previous.json() : {};
    const missing=retry ? await pending.json() : PRECACHE_URLS.slice();
    const failed=[];
    const existing=new Set((await cache.keys()).map(req=>new URL(req.url).pathname));
    async function take(queue) {
      while(queue.length) {
        // Let direct requests and active processing get ahead of background downloads.
        if (Date.now() < deferUntil) {
          await new Promise(resolve=>setTimeout(resolve,250));
          continue;
        }
        const url=queue.shift();
        try {
          if(!existing.has(url)) {
            const reuse=url.startsWith('/assets/') || (versions[url] && known[url]===versions[url]);
            const hit=reuse && await old?.match(url);
            if(hit) await cache.put(url,hit);
            else await cache.add(new Request(url,{priority:'low'}));
          }
        }catch{failed.push(url)}
      }
    }
    // Finish interactive tools before starting the much larger typesetting library.
    const connection=self.navigator.connection;
    const limited=connection?.saveData || /2g|3g/.test(connection?.effectiveType || '');
    const core=missing.filter(url=>!url.startsWith('/tex/'));
    const tex=missing.filter(url=>url.startsWith('/tex/'));
    await Promise.all(Array.from({length:limited ? 2 : 5},()=>take(core)));
    await Promise.all(Array.from({length:limited ? 1 : 2},()=>take(tex)));
    if(failed.length) await cache.put('/__pending',new Response(JSON.stringify(failed)));
    else await cache.delete('/__pending');
    await cache.put('/__asset_versions',new Response(JSON.stringify(versions)));
    if(!failed.length) {
      const keys=await caches.keys();
      await Promise.all(keys.slice(0,keys.indexOf(CACHE_NAME)).filter(k=>k.startsWith('xvo-kit-')).map(k=>caches.delete(k)));
    }

  })().finally(()=>{saving=undefined});
  return saving;
}
self.addEventListener('install', event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    try {
      await cache.addAll(SHELL);
      await cache.put('/__pending',new Response(JSON.stringify(PRECACHE_URLS)));
      await self.skipWaiting();
    } catch(error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='tool-busy') deferUntil=Date.now()+1500;
  if(event.data==='repair-library') event.waitUntil((async()=>{
    const reply=message=>event.ports[0]?.postMessage(message);
    try {
      if(saving) await saving;
      await fillLibrary();
      const cache=await caches.open(CACHE_NAME);
      const pending=await cache.match('/__pending');
      reply(pending?'Some assets are still unavailable. Check storage and retry.':'Offline library checked. Missing tools restored.');
    } catch {reply('Repair failed. Check storage and network access.')}
  })());
  if(event.data==='retry-library') event.waitUntil(fillLibrary(true));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isStatic =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/pdfjs/') ||
    url.pathname.startsWith('/tex/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/initial-theme.js' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/changelog.html' ||
    url.pathname === '/version.json' ||
    url.pathname === '/playground.html' ||
    url.pathname === '/xvo.svg' ||
    url.pathname === '/favicon.ico' ||
    url.pathname === '/logo.png' ||
    url.pathname === '/og.png';

  if (isStatic) {
    event.respondWith(
      caches.match(req,{cacheName:CACHE_NAME}).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        }).catch(async()=> (await caches.match(req)) || Response.error());
      })
    );
    return;
  }

  if (req.mode !== 'navigate') return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        const shell = await cache.match('/index.html');
        return shell || Response.error();
      })
  );
});
`;

fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');
console.log(`[prerender] Emitted ${shellCount} HTML shells, 404.html, .nojekyll, and sw.js (${precacheUrls.length} startup entries).`);
