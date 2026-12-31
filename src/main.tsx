import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-ext-600.css';
import '@fontsource/cinzel/latin-ext-700.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-ext-400.css';
import '@fontsource/plus-jakarta-sans/latin-ext-500.css';
import '@fontsource/plus-jakarta-sans/latin-ext-600.css';
import '@fontsource/plus-jakarta-sans/latin-ext-700.css';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Prevent third-party translators or browser extensions from crashing React's
// commitDeletionEffectsOnFiber with NotFoundError when text nodes are wrapped or moved.
if (typeof Node === 'function' && Node.prototype) {
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    newNode: T,
    referenceNode: Node | null,
  ): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      return originalInsertBefore.call(this, newNode, null) as T;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}

// Notify app cleanly when a new PWA version is ready instead of force-reloading mid-game
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        window.dispatchEvent(
          new CustomEvent('chrystmaze:sw-update', {
            detail: { apply: () => void updateSW(true) },
          }),
        );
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

// Recover gracefully if a lazy-loaded chunk fails after a new deployment
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  window.dispatchEvent(
    new CustomEvent('chrystmaze:sw-update', {
      detail: { apply: () => window.location.reload() },
    }),
  );
});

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
