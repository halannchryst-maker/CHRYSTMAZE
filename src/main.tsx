import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Force the official ChrystMaze tab icon to replace any stale cached browser favicon
const ensureOfficialFavicon = () => {
  const version = 'chrystmaze-2';
  const head = document.head;
  if (!head) return;

  const existingIcons = head.querySelectorAll('link[rel*="icon"]');
  existingIcons.forEach((node) => node.remove());

  const defs = [
    { rel: 'icon', type: 'image/png', sizes: '32x32', href: `/favicon-32x32.png?v=${version}` },
    { rel: 'icon', type: 'image/png', sizes: '48x48', href: `/favicon-48x48.png?v=${version}` },
    { rel: 'icon', type: 'image/png', sizes: '192x192', href: `/pwa-192x192.png?v=${version}` },
    { rel: 'shortcut icon', type: 'image/x-icon', sizes: '', href: `/favicon.ico?v=${version}` },
    { rel: 'apple-touch-icon', type: 'image/png', sizes: '180x180', href: `/apple-touch-icon.png?v=${version}` },
  ];

  for (const def of defs) {
    const link = document.createElement('link');
    link.rel = def.rel;
    if (def.type) link.type = def.type;
    if (def.sizes) link.sizes = def.sizes;
    link.href = def.href;
    head.appendChild(link);
  }
};

ensureOfficialFavicon();

// Register PWA service worker only in production; in dev, clear stale SW/caches
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onNeedRefresh() {
        window.location.reload();
      },
    });
  } else {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => void reg.unregister());
    }).catch(() => {});
    if ('caches' in window) {
      caches.keys().then((keys) => {
        keys.forEach((key) => void caches.delete(key));
      }).catch(() => {});
    }
  }
}

const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);

// Smoothly dismiss the branded pre-boot splash screen once the app mounts
const dismissBootSplash = () => {
  const splash = document.getElementById('boot-splash');
  if (!splash) return;
  splash.classList.add('boot-hidden');
  window.setTimeout(() => splash.remove(), 420);
};

window.requestAnimationFrame(() => {
  window.setTimeout(dismissBootSplash, 260);
});
