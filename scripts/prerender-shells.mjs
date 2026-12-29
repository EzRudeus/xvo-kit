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
const SITE_ORIGIN = 'https://xvokit.vercel.app';

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('[prerender] dist-web/index.html not found. Run vite build first.');
  process.exit(1);
}

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const routes = ["/all-tools/","/flow/","/notes/","/whiteboard/","/transfer/"].concat(JSON.parse(fs.readFileSync(path.join(rootDir, 'specs', 'routes.json'), 'utf8')));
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
      title: dict?.meta?.homeTitle?.replaceAll('XVO Kit','XVOKIT') || 'XVOKIT — 564 Free Offline Browser Tools',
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
  const label =
    dict?.categories?.[pageKey]?.name ||
    dict?.nav?.[pageKey] ||
    dicts.en?.categories?.[pageKey]?.name ||
    dicts.en?.nav?.[pageKey] ||
    titleCaseSlug(pageKey);
  return {
    title: `${label} — XVOKIT`,
    description: `${label} on XVOKIT — 564 free browser tools.`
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
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title.replaceAll('549','564').replaceAll('ToolBox','XVOKIT').replace('548+', '564'))}</title>`);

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
    `<meta property="og:title" content="${escapeHtml(title.replaceAll('549','564').replaceAll('ToolBox','XVOKIT').replace('548+', '564'))}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${SITE_ORIGIN}/og.png" />`,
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
// Cache common UI before specialist PDF and typesetting data.
const startup = [...precacheUrls].sort((a,b)=>Number(a.startsWith('/tex/'))-Number(b.startsWith('/tex/')));
fs.writeFileSync(path.join(distDir,'offline-assets.json'), JSON.stringify(precacheUrls))
const swSource = `const CACHE_NAME = 'xvo-kit-${Date.now()}';
const PRECACHE_URLS = ${JSON.stringify(startup)};
const versions = ${JSON.stringify(fingerprints)};
let saving;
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
    async function take() {
      while(missing.length) {
        const url=missing.shift();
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
    const workers=/2g|3g/.test(self.navigator.connection?.effectiveType || '') ? 2 : 5;
    await Promise.all(Array.from({length:workers},take));
    if(failed.length) await cache.put('/__pending',new Response(JSON.stringify(failed)));
    else if(retry) await cache.delete('/__pending');
    await cache.put('/__asset_versions',new Response(JSON.stringify(versions)));
    if(!await cache.match('/index.html')) throw Error('Missing offline shell');

  })().finally(()=>{saving=undefined});
  return saving;
}
self.addEventListener('install', event=>{
  event.waitUntil(fillLibrary().then(()=>self.skipWaiting()));
});
self.addEventListener('message',event=>{
  if(event.data==='retry-library') event.waitUntil(fillLibrary(true));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('xvo-kit-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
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
        });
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
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        const shell = await caches.match('/index.html');
        return shell || Response.error();
      })
  );
});
`;

fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');
console.log(`[prerender] Emitted ${shellCount} HTML shells, 404.html, .nojekyll, and sw.js (${startup.length} startup entries).`);
