import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/noto-sans';
import './styles/tokens.css';
import './styles/xvo.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/controls.css';
import { bootPreferences } from './state/preferences';
import { isExtensionRuntime, resolveAssetUrl } from './utils/assets';

import { getToolBySlug } from './tools/registry';
import { prepareTool } from './tools/tool-loader';

bootPreferences();
if (window.parent !== window && new URLSearchParams(location.search).get('panel') === '1') {
  document.documentElement.dataset.panel = 'true';
}

const requestedTool = (isExtensionRuntime() ? location.hash : location.pathname).match(/\/tools\/([^/?#]+)/)?.[1];
if (requestedTool) prepareTool(getToolBySlug(requestedTool), false);

if (
  import.meta.env.PROD &&
  !isExtensionRuntime() &&
  typeof __BUILD_TARGET__ !== 'undefined' &&
  __BUILD_TARGET__ === 'web' &&
  'serviceWorker' in navigator
) {
  let nextPause = 0;
  const prioritize = (event: Event) => {
    if (Date.now() < nextPause || !(event.target instanceof Element) ||
        !event.target.closest('.tool-workspace, .flow-grid')) return;
    nextPause = Date.now() + 800;
    navigator.serviceWorker.controller?.postMessage('tool-busy');
  };
  for (const type of ['input','pointerdown','drop']) {
    document.addEventListener(type,prioritize,{passive:true,capture:true});
  }
  window.addEventListener('load', () => {
    const retry = () => navigator.serviceWorker.controller?.postMessage('retry-library');
    navigator.serviceWorker.addEventListener('controllerchange', retry);
    window.addEventListener('online', retry);
    navigator.serviceWorker.register(resolveAssetUrl('sw.js')).then(() => navigator.serviceWorker.ready).then(reg => reg.active?.postMessage('retry-library')).catch(() => {
      // Service worker registration is best-effort
    });
  });
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
