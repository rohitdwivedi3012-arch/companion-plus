// One-off: writes the small config files and icons. Run with `node scripts/files.mjs`.
import { writeFileSync as w, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { plus } from '../src/art.js'
mkdirSync('public', { recursive: true })
const json = (f, o) => w(f, JSON.stringify(o, null, 2) + '\n')
json('public/manifest.webmanifest', {
  name: 'Companion+', short_name: 'Companion+', description: 'A daily health companion.', id: '/', start_url: '/', display: 'standalone',
  background_color: '#d9ece6', theme_color: '#d9ece6',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
})
json('vercel.json', {
  $schema: 'https://openapi.vercel.sh/vercel.json', framework: 'vite',
  rewrites: [{ source: '/admin', destination: '/index.html' }],
  headers: [{ source: '/(.*)', headers: [
    { key: 'Content-Security-Policy', value: "default-src 'self'; connect-src 'self' https://*.supabase.co; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" },
    { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'no-referrer' },
  ] }, { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }],
})
const logo = (x, y, w) => plus().replace('<svg class="logo"', `<svg x="${x}" y="${y}" width="${w}" height="${w}"`)
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#d9ece6"/>${logo(96, 96, 320)}</svg>`
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="M38 12h20v26h26v20H58v26H38V58H12V38h26z" fill="#fff"/></svg>`
w('public/icon.svg', icon)
const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage()
for (const [f, s, n] of [['icon-192', icon, 192], ['icon-512', icon, 512], ['icon-180', icon, 180], ['badge', badge, 96]]) {
  await p.setViewportSize({ width: n, height: n })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${s}`)
  await p.screenshot({ path: `public/${f}.png`, omitBackground: true })
}
await b.close()
