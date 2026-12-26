import { join } from 'node:path'
import assert from 'node:assert/strict'
import { root, isolated, read, traces } from '../lib/knolo.mjs'
import { collect, prove } from '../lib/evidence.mjs'
import { ms, windowDetail } from '../lib/analysis.mjs'

const pack = join(root, 'pack')
const pin = JSON.parse(read(join(pack, 'pin.json')))
const original = new Map()
const data = (slug, name) => join(root, 'evidence', slug, name + '.json')

await isolated(async client => {
  for (const slug of traces) {
    const result = prove(client, data(slug, 'query.receipt'), join(pack, 'skills.v5'), pin)
    assert.equal(result.verify, read(data(slug, 'verify')))
    assert.equal(result.cite, read(data(slug, 'cite')))
    original.set(slug, result.bundle.receipt)
  }
  console.log('Verified the shipped query receipts and reproduced their citations.')
  await collect(client, pack, ({ slug, bundle, csv, report, run }) => {
    const old = original.get(slug)
    const fresh = bundle.receipt
    // IDs, creation times and durations are expected to vary across runs.
    for (const field of ['stateRoot', 'query', 'queryResult', 'returned', 'authorization']) {
      assert.deepEqual(fresh[field], old[field], slug + ' changed ' + field)
    }
    assert.deepEqual(report, JSON.parse(read(data(slug, 'analysis'))))
    assert.equal(csv, read(join(root, 'traces', slug + '.csv')))
    const gap = windowDetail(run, '02')
    console.log(slug.padEnd(15), report.calls, 'calls,', report.decisions, 'decisions,',
      report.getBytes.length, 'page(s). Item 01 to 02 in ms', ms(gap.right - gap.left))
  })
})
console.log('Recomputed all decisions from MCP reads. Published evidence was left in place.')
