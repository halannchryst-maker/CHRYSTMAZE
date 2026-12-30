import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register PWA service worker for offline play & automatic updates
if ('serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(<App />);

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
