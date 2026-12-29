import { toolPreloads } from './tool-preloads.mjs';
import fs from 'node:fs';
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

function loadLocaleDict(locale) {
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
      title: dict?.meta?.homeTitle?.replaceAll('XVO Kit','XVOKIT') || 'XVOKIT — 550 Free Offline Browser Tools',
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
        `Free offline ${name} running directly in your browser with XVOKIT. Nothing leaves your device.`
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
    description: `${label} on XVOKIT — 550 private, 100% offline browser tools.`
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
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title.replaceAll('549','550').replaceAll('ToolBox','XVOKIT').replace('548+', '550'))}</title>`);

  const seoBlock = [
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title.replaceAll('549','550').replaceAll('ToolBox','XVOKIT').replace('548+', '550'))}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${SITE_ORIGIN}/og.png" />`,
    hreflangs
  ].join('\n    ');

  // Remove existing meta description / canonical if present in base template before injecting
  html = html.replace(/<meta\s+name="description"[^>]*>/gi, '');
  html = html.replace(/<link\s+rel="canonical"[^>]*>/gi, '');
  html = html.replace(/<\/head>/i, `    ${seoBlock}\n  </head>`);
  return html;
}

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
const precacheUrls = ['/', '/index.html', '/404.html', '/xvo.svg', '/favicon.ico', '/playground.html', '/initial-theme.js', '/manifest.webmanifest'];
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  for (const f of fs.readdirSync(assetsDir)) {
    precacheUrls.push(`/assets/${f}`);
  }
}

const startup = precacheUrls;
fs.writeFileSync(path.join(distDir,'offline-assets.json'), JSON.stringify(precacheUrls))
const swSource = `const CACHE_NAME = 'xvo-kit-${Date.now()}';
const PRECACHE_URLS = ${JSON.stringify(startup, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('message',event=>{
  if(event.data!=='save-library'||!event.ports.length)return;
  const port=event.ports[0];
  event.waitUntil((async()=>{
    try{
      const urls=await (await fetch('/offline-assets.json',{cache:'no-store'})).json();
      const cache=await caches.open(CACHE_NAME);
      for(let i=0;i<urls.length;i+=3){
        await Promise.all(urls.slice(i,i+3).map(async url=>{if(!await cache.match(url))await cache.add(url)}));
        port.postMessage(Math.min(100,Math.floor((i+3)*100/urls.length)));
      }
    }catch{port.postMessage(-1)}
  })());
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
    url.pathname === '/playground.html' ||
    url.pathname === '/xvo.svg' ||
    url.pathname === '/favicon.ico' ||
    url.pathname === '/logo.png' ||
    url.pathname === '/og.png';

  if (isStatic) {
    event.respondWith(
      caches.match(req).then((cached) => {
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
