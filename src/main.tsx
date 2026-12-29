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

const requestedTool = (isExtensionRuntime() ? location.hash : location.pathname).match(/\/tools\/([^/?#]+)/)?.[1];
if (requestedTool) prepareTool(getToolBySlug(requestedTool), false);

if (
  import.meta.env.PROD &&
  !isExtensionRuntime() &&
  typeof __BUILD_TARGET__ !== 'undefined' &&
  __BUILD_TARGET__ === 'web' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    const retry = () => navigator.serviceWorker.controller?.postMessage('retry-library');
    window.addEventListener('online', retry);
    navigator.serviceWorker.register(resolveAssetUrl('sw.js')).then(retry).catch(() => {
      // Service worker registration is best-effort
    });
  });
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
