import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * Moves the stylesheet from the head to just after the opening frame in index.html. The browser
 * paints what comes before a stylesheet without waiting for it, and the app script still waits.
 */
const paintBeforeStyles = {
  name: 'paint-before-styles',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const sheets = html.match(/[ \t]*<link rel="stylesheet"[^>]*>\n?/g) ?? []
      return sheets.reduce((page, tag) => page.replace(tag, ''), html).replace('</body>', () => `${sheets.join('')}</body>`)
    },
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), paintBeforeStyles],
  server: { port: 5173 },
  build: {
    // The Content-Security-Policy in vercel.json allows fonts from this origin only, not data: URLs.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    rolldownOptions: {
      output: {
        // Libraries change less often than app code, so ship them as separate cacheable files.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 2 },
            { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
})
