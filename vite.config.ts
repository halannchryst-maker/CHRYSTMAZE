import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-32x32.png',
          'favicon-48x48.png',
          'apple-touch-icon.png',
          'assets/chrystmaze_icon.jpg',
        ],
        manifest: {
          id: '/',
          name: 'ChrystMaze: Find the Way. Escape the Maze',
          short_name: 'ChrystMaze',
          description: 'Jeu d’action et d’exploration en labyrinthe procédural avec 7 héros, pouvoirs actifs, bulles spéciales et plusieurs décors.',
          theme_color: '#080c17',
          background_color: '#080c17',
          display: 'standalone',
          orientation: 'landscape',
          start_url: '/',
          scope: '/',
          lang: 'fr',
          categories: ['games', 'action', 'adventure'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,webp,svg,woff,woff2,mp3}'],
          globIgnores: ['android-assets/**', 'splash-*.png', 'assets/aistudio/**', 'assets/sounds/music/**', 'assets/sounds/*.zip', 'src/assets/**'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          ignoreURLParametersMatching: [/^v$/],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/assets\/sounds\/music\/.*\.mp3$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'chrystmaze-music-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Exclude build-time Android source assets & unreferenced chat uploads from dist/
      // (and therefore from the Capacitor Android APK web payload) without deleting them from public/.
      {
        name: 'strip-non-web-dist-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const targets = [
            path.join(distDir, 'android-assets'),
            path.join(distDir, 'splash-landscape.png'),
            path.join(distDir, 'splash-portrait.png'),
            path.join(distDir, 'assets', 'aistudio'),
            path.join(distDir, 'assets', 'sounds', 'Chrystmaze-audio.zip'),
          ];
          for (const target of targets) {
            if (fs.existsSync(target)) {
              fs.rmSync(target, {recursive: true, force: true});
            }
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules')) {
              if (id.includes('lucide-react')) return 'vendor-icons';
              if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
              return 'vendor';
            }
            if (id.includes('/src/game/heroCampaigns') || id.includes('/src/game/heroDecors')) {
              return 'game-lore';
            }
            if (id.includes('/src/game/levels') || id.includes('/src/game/biomes') || id.includes('/src/game/evolution')) {
              return 'game-content';
            }
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
