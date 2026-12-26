import { join } from 'node:path'
import { writeFileSync, mkdirSync } from 'node:fs'
import { root, read, traces, sha256 } from '../lib/knolo.mjs'
import { parseCSV, windowDetail, ms, explain } from '../lib/analysis.mjs'

const load = (...parts) => read(join(root, ...parts))
const runs = {}
for (const slug of traces) {
  const evidence = file => JSON.parse(load('evidence', slug, file + '.json'))
  const { query, objectId, searchBytes, getBytes, csvSha256 } = evidence('analysis')
  const { receiptId } = evidence('verify')
  const { bundleSha256 } = evidence('cite')
  const csv = load('traces', slug + '.csv')
  if (sha256(csv) !== csvSha256) throw new Error('Changed CSV ' + slug)
  runs[slug] = { query, objectId, searchBytes, getBytes, csv, csvSha256, receiptId, bundleSha256 }
}
const pin = JSON.parse(load('pack', 'pin.json'))
const data = JSON.stringify({ pin, runs }).replaceAll('<', '\\u003c')
const page = load('web', 'frame.html')
  .replace('/* CSS */', () => load('web', 'style.css'))
  .replace('/* ANALYSIS */', () => load('lib', 'analysis.mjs').replace(/^export /gm, ''))
  .replace('/* SOURCE_DATA */', () => data)
  .replace('/* APP */', () => load('web', 'app.js'))
const dir = join(root, 'docs')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'index.html'), page)

// A still chart for readers viewing the repository without opening HTML.
const lead = parseCSV(runs['harbor-lead'].csv)
const item = explain(lead, '02')
const w = windowDetail(lead, '02')
const seconds = ticks => (ticks / 100000).toFixed(2)
const fill = { pass1: '#d4552d', other: '#176962', outside: '#afb7b6', pass2: '#a33818', finish: '#605083' }
const pos = n => 48 + 1008 * (n - w.left) / (w.right - w.left)
const calls = w.segments.map(s => {
  const x = pos(s.start)
  const width = pos(s.end) - x
  const label = s.call ? `<text x="${x + width/2}" y="238" fill="white" font-size="17" text-anchor="middle">${s.call.number}</text>` : ''
  return `<rect x="${x}" y="190" width="${width}" height="84" fill="${fill[s.kind]}" stroke="#faf9f3" stroke-width="1"/>${label}`
}).join('\n')
const comparison = [['lead', 'Finish the first item early'], ['paired', 'Keep each pair together'], ['batch', 'Two full passes']].map(([key, text], i) => {
  const r = parseCSV(runs['harbor-' + key].csv)
  const [a,b] = r.items
  const y = 465 + i * 52
  const pos = n => 375 + 650 * n / 4000000
  return `<text x="48" y="${y+6}" font-size="19">${text}</text>
  <path d="M375 ${y} H1025" stroke="#cad2cb" stroke-width="2"/>
  <path d="M${pos(a.at)} ${y} H${pos(b.at)}" stroke="#176962" stroke-width="5"/>
  <circle cx="${pos(a.at)}" cy="${y}" r="6" fill="#faf9f3" stroke="#176962" stroke-width="3"/>
  <circle cx="${pos(b.at)}" cy="${y}" r="8" fill="#b63e15"/>
  <text x="${pos(b.at)}" y="${y-14}" font-size="17" font-weight="600" text-anchor="middle" fill="#9d351c">${seconds(b.at)} s</text>`
}).join('\n')
writeFileSync(join(dir, 'interval.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="1104" height="658" viewBox="0 0 1104 658" role="img" aria-labelledby="title desc">
<title id="title">Where ${seconds(w.right-w.left)} seconds went between two previews</title>
<desc id="desc">Calls ${item.first.number} and ${item.second.number} belong to item 02. The ${item.between.length} other calls occupied ${ms(w.totals.other)} milliseconds. The lower chart compares the first two previews under three schedules.</desc>
<rect width="1104" height="658" fill="#faf9f3"/>
<g fill="#1c2929" font-family="Arial, Helvetica, sans-serif">
<text x="48" y="47" font-size="16" letter-spacing="2" font-weight="bold" fill="#176962">LETTERS FROM FOG HARBOR   /   ITEM 02</text>
<text x="46" y="110" font-size="46" font-family="Georgia, serif">The next preview took ${seconds(w.right-w.left)} seconds.</text>
<text x="48" y="169" font-size="18">Item 01 · ${ms(w.left)} ms</text>
<text x="1056" y="169" font-size="18" text-anchor="end">Item 02 · ${ms(w.right)} ms</text>
${calls}
<rect x="48" y="301" width="15" height="15" fill="#d4552d"/>
<text x="75" y="315" font-size="18">Item 02 · ${ms(w.totals.pass1+w.totals.pass2)} ms</text>
<rect x="331" y="301" width="15" height="15" fill="#176962"/>
<text x="358" y="315" font-size="18">${item.between.length} other calls · ${ms(w.totals.other)} ms</text>
<rect x="710" y="301" width="15" height="15" fill="#605083"/>
<text x="737" y="315" font-size="18">Gaps and review · ${ms(w.totals.outside+w.totals.finish)} ms</text>
<path d="M48 352H1056" stroke="#aebdb9"/>
<text x="48" y="395" font-size="23" font-weight="bold">When the first two previews became available</text>
<text x="1056" y="394" text-anchor="end" font-size="16" fill="#586664">Seconds since queue start</text>
${comparison}
<text x="48" y="627" fill="#586664" font-size="16">One serial run per order. The open circle marks the first preview. The solid circle marks the second.</text>
</g></svg>\n`)
console.log('Wrote docs/index.html and docs/interval.svg')
