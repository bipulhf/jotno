import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  resolve: { alias: { '~': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 3000, proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: false } } },
  plugins: [tanstackStart(), viteReact(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Fewer, larger chunks for the code every screen needs: under mobile throttling each request is a
        // round trip. Lazy libraries (charts, QR, crop editor, viewers) are left to automatic chunking.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 4 },
            { name: 'tanstack', test: /node_modules[\\/]@tanstack[\\/]/, priority: 3 },
            // route definitions (not their split-off components, which carry a `?tsr-split` query)
            { name: 'routes', test: (id) => /[\\/]src[\\/]routes[\\/]/.test(id) && !id.includes('?'), priority: 2 },
            {
              name: 'core',
              test: (id) =>
                /[\\/]src[\\/](lib|i18n|hooks)[\\/]/.test(id) && !/(qr|emergency-images|image[\\/]|\.json)/.test(id),
              priority: 1,
            },
          ],
        },
      },
    },
  },
})
