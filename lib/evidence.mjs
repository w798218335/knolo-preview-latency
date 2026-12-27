import { mountKnowledgeImageV5 } from '@knolo/core'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { sha256, read, publishedSources, mount, withMCP } from './knolo.mjs'
import { csvFromText, parseCSV, summarize, explain, ms, windowDetail } from './analysis.mjs'

export function prove(client, file, image, pin) {
  const verify = client.cli('receipt', 'verify', file, '--pack', image)
  const cite = client.cli('receipt', 'cite', file, '--pack', image)
  const report = JSON.parse(verify)
  const citation = JSON.parse(cite)
  assert.equal(report.ok, true)
  assert.equal(report.integrity, 'record-and-replay')
  assert.equal(report.decision, 'allow')
  assert.equal(report.principal, 'box:reader')
  assert.equal(report.stateRoot, pin.stateRoot)
  assert.equal(report.byteSha256, pin.byteSha256)
  assert.deepEqual(citation.pack, pin)
  const bundle = JSON.parse(read(file))
  assert.equal(report.receiptId, bundle.receipt.receiptId)
  return { verify, cite, bundle, citation }
}

// A search result can stop halfway through a numeric field. Read through
// the authorized MCP interface. The independently mounted object supplies
// a byte length and a comparison target, never the input to the calculator.
async function readAll(call, hit, object) {
  const { imageId, objectId, stateRoot } = hit
  const expected = Buffer.from(object.bytes)
  const ranges = []
  const pages = []
  let cursor = 0
  while (cursor < expected.length) {
    const page = await call('knolo_get', { imageId, objectId, stateRoot, start: cursor })
    assert.equal(page.imageId, imageId)
    assert.equal(page.objectId, objectId)
    assert.equal(page.stateRoot, stateRoot)
    assert.equal(page.start, cursor)
    assert(page.end > cursor && page.end <= expected.length, 'Invalid page boundary')
    const bytes = Buffer.from(page.content)
    assert.deepEqual(bytes, expected.subarray(page.start, page.end))
    pages.push(bytes)
    ranges.push([page.start, page.end])
    cursor = page.end
  }
  const bytes = Buffer.concat(pages)
  assert.equal(bytes.subarray(hit.start, hit.end).toString(), hit.excerpt)
  return { content: bytes.toString('utf8'), ranges }
}

function describe(run) {
  const decisions = run.items.map(({ id }) => {
    const x = explain(run, id)
    const { totals } = windowDetail(run, id, 'previous')
    return {
      item: id, decision: x.decision, calls: [x.first.number, x.second.number],
      interveningCalls: x.between.length, waitBetweenPassesMs: ms(x.wait),
      elapsedMs: ms(x.at), sinceLastDecisionMs: ms(x.sinceDecision),
      windowMs: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, ms(v)]))
    }
  })
  return { ...summarize(run), decisionsByReadyTime: decisions }
}

// Compare stable query data. Query IDs, creation times and durations can differ.
export function sameQuery(before, after) {
  for (const key of ['stateRoot', 'query', 'queryResult', 'returned', 'authorization']) {
    assert.deepEqual(after[key], before[key], 'Recorded query differs at ' + key)
  }
}

export async function collect(client, directory, visit, sources = publishedSources()) {
  const { image, config, pin } = mount(client, directory)
  const mounted = mountKnowledgeImageV5(readFileSync(image))
  assert.equal(mounted.stateRoot, pin.stateRoot)
  assert.equal(mounted.objects.length, sources.size)
  await withMCP(client, config, async call => {
    const { results: [info] } = await call('knolo_verify', { imageId: 'skills' })
    assert.equal(info.valid, true)
    assert.equal(info.byteSha256, pin.byteSha256)
    assert.equal(info.stateRoot, pin.stateRoot)
    for (const [slug, source] of sources) {
      const query = slug.replace('-', ' ') + ' schedule'
      const search = await call('knolo_search', { query, imageIds: ['skills'], limit: 1 })
      assert.equal(search.hits.length, 1, 'Missing trace ' + slug)
      const [hit] = search.hits
      assert.equal(hit.match, 'all')
      assert.equal(hit.stateRoot, pin.stateRoot)
      const object = mounted.objects.find(o => o.id === hit.objectId)
      assert.equal(object?.meta?.path, 'skills/' + slug + '/SKILL.md')
      const proof = join(client.home, slug + '.receipt.json')
      client.cli('receipt', 'export', hit.receiptId, '--config', config, '--out', proof)
      const result = prove(client, proof, image, pin)
      const { receipt } = result.bundle
      assert.equal(receipt.query, query)
      assert.equal(receipt.receiptId, hit.receiptId)
      assert.deepEqual(receipt.returned, [{ objectId: hit.objectId, start: hit.start, end: hit.end }])
      const { content, ranges } = await readAll(call, hit, object)
      assert.equal(content.slice(content.indexOf('\n\n') + 2), source.trim(), 'Schedule differs from source')
      const csv = csvFromText(content)
      const run = parseCSV(csv)
      const report = {
        query, objectId: hit.objectId, stateRoot: hit.stateRoot,
        searchBytes: [hit.start, hit.end], getBytes: ranges, csvSha256: sha256(csv),
        ...describe(run)
      }
      visit({ slug, proof, ...result, csv, run, report })
    }
  })
}
