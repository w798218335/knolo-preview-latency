import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { parseCSV, explain, ms, windowDetail } from '../lib/analysis.mjs'
import { root, traces, read } from '../lib/knolo.mjs'

const [story = 'harbor', schedule = 'lead', id = '02', reference = 'previous'] = process.argv.slice(2)
const slug = story + '-' + schedule
const local = story === 'csv'
if (!local && !traces.includes(slug)) {
  throw new Error('Choose harbor or jade and lead, paired or batch. Or use csv <path> <item>.')
}
const csv = readFileSync(local ? schedule : join(root, 'traces', slug + '.csv'))
if (!local) {
  const report = JSON.parse(read(join(root, 'evidence', slug, 'analysis.json')))
  if (createHash('sha256').update(csv).digest('hex') !== report.csvSha256) {
    throw new Error('The CSV differs from the exported table.')
  }
  console.log('Export from', report.query, '\nSource object', report.objectId)
} else {
  console.log('Local input, outside the published pack')
}
const run = parseCSV(csv.toString('utf8'))
const x = explain(run, id)
const w = windowDetail(run, id, reference)
console.log('\nItem', id, '→', x.decision, 'at', ms(x.at), 'ms from queue start')
console.log('Calls', x.first.number, 'and', x.second.number, 'with', x.between.length, 'in between')
console.log('First arrival to next send for this item', ms(x.wait), 'ms')
console.log('\nFrom', w.from ? 'decision ' + w.from.id : 'queue start', 'at', ms(w.left), 'ms')
const labels = {
  pass1: 'First call for this item',
  other: 'Calls for other items',
  outside: 'Time outside calls before the last arrival',
  pass2: 'Second call for this item',
  finish: 'Last arrival to decision'
}
for (const [key, time] of Object.entries(w.totals)) {
  console.log('  ' + labels[key].padEnd(44), ms(time).padStart(12), 'ms')
}
console.log('  ' + 'Total in this window'.padEnd(44), ms(w.right - w.left).padStart(12), 'ms')
