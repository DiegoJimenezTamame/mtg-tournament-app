// npm run build. The look, the panels and the Ouphe come
// from Ouphe Collector and are in shared ("@"); what is only for tournaments is in src ("~").
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import autoprefixer from 'autoprefixer'
import tailwindcss from 'tailwindcss'
import { defineConfig } from 'vite'
import { oldColors, oldStyles } from './old-browsers.mjs'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const gradle = here('./android/app/build.gradle')
const version = existsSync(gradle) ? readFileSync(gradle, 'utf8').match(/versionName "([^"]+)"/)[1] : '1.0'


export default defineConfig(({ mode }) => ({
  root: here('.'),
  base: './',   // the players' page doesn't live at the root of its site
  logLevel: 'error',
  // The page also opens on TVs and phones from about 2017 on. The app has a current browser inside and doesn't need it.
  plugins: [react(), oldColors(), mode !== 'app' && legacy({ targets: ['chrome >= 47', 'safari >= 11', 'ios >= 11', 'firefox >= 60'], modernPolyfills: true, additionalLegacyPolyfills: ['whatwg-fetch'] })],
  css: { postcss: { plugins: [tailwindcss({ config: here('./tailwind.config.cjs') }), autoprefixer(), oldStyles()] } },
  define: { __VERSION__: JSON.stringify(version), __BUILD__: JSON.stringify(process.env.GITHUB_RUN_NUMBER || '') },
  build: { ...(mode === 'app' && { target: 'es2022' }), cssTarget: ['chrome61', 'safari11'], outDir: here('./dist'), emptyOutDir: true },
  resolve: {
    alias: [
      { find: '@/lib/i18n', replacement: here('./src/lib/i18n.js') },
      { find: '@/components/mtg/ManaSymbol', replacement: here('./src/components/ManaSymbol.jsx') },
      { find: '@/api/base44Client', replacement: here('./src/stand/base44Client.js') },
      { find: '@/lib/profile', replacement: here('./src/stand/profile.js') },
      { find: '@/lib/scanner', replacement: here('./src/stand/scanner.js') },
      { find: '@/lib/translate', replacement: here('./src/stand/translate.js') },
      { find: '@/lib/deckStore', replacement: here('./src/stand/deckStore.js') },
      { find: '@/lib/localStore', replacement: here('./src/stand/localStore.js') },
      { find: '@/throws', replacement: here('./src/throws') },
      { find: '@', replacement: here('./shared') },
      { find: '~', replacement: here('./src') },
    ],
  },
}))
