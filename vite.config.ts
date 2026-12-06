import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'ChiTieu - Quản lý chi tiêu',
        short_name: 'ChiTieu',
        lang: 'vi',
        start_url: '/',
        display: 'standalone',
        background_color: '#f2f4f1',
        theme_color: '#16212b',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
