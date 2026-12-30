// Snima prikaz u pravom Chrome-u: node scripts/snimi.mjs izlaz_dir '<json>'
// json: [{ ime, url, w, h, dpr, js, cekaj }]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const [dir, spec] = process.argv.slice(2)
const OSNOVA = process.env.OSNOVA ?? 'http://localhost:5187'
mkdirSync(dir, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
let greske = 0
const strane = new Map()
for (const s of JSON.parse(spec)) {
  const kljuc = `${s.url}|${s.w}|${s.h}|${s.dpr ?? 1}|${s.mobilni ?? ''}`
  let p = strane.get(kljuc)
  if (!p) {
    const ctx = await b.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr ?? 1, hasTouch: !!s.mobilni, isMobile: !!s.mobilni })
    p = await ctx.newPage()
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { greske++; console.log(`[${m.type()}]`, m.text().slice(0, 900)) } })
    p.on('pageerror', (e) => { greske++; console.log('[pageerror]', String(e).slice(0, 600)) })
    await p.goto(OSNOVA + s.url)
    await p.waitForFunction('window.spremno === true', null, { timeout: 40000 }).catch(() => console.log('nije spremno:', s.url))
    strane.set(kljuc, p)
  }
  if (s.js) { const r = await p.evaluate(s.js); if (r !== undefined && r !== null) console.log(s.ime, JSON.stringify(r)) }
  await p.waitForTimeout(s.cekaj ?? 900)
  await p.screenshot({ path: `${dir}/${s.ime}.png` })
}
await b.close()
console.log('gotovo, poruka o greškama:', greske)
