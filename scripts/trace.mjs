import assert from 'node:assert/strict'
import { join, relative, resolve, sep, dirname, basename, isAbsolute } from 'node:path'
import { mkdirSync, readFileSync, realpathSync, lstatSync, cpSync, writeFileSync } from 'node:fs'
import { build, root, isolated, json, read, sha256 } from '../lib/knolo.mjs'
import { collect, prove, sameQuery } from '../lib/evidence.mjs'
import { canonicalCSV, localSource, readingGap, summary } from '../lib/local.mjs'

const usage = [
  'npm run trace -- make input.csv ../new-folder',
  'npm run trace -- read ../new-folder [expected-image-sha256]'
].join('\n')

function bounded(file, maximum = 2 * 1024 * 1024) {
  const info = lstatSync(file)
  assert(info.isFile() && info.size <= maximum, 'Expected a regular file of at most ' + maximum + ' bytes')
  return readFileSync(file)
}

function outputFolder(path) {
  const dir = resolve(path)
  const output = join(realpathSync(dirname(dir)), basename(dir))
  const rel = relative(realpathSync(root), output)
  assert(rel.startsWith('..' + sep) || isAbsolute(rel), 'Choose a new folder outside this checkout')
  return output
}

function derived({ run, report }) {
  const analysis = { ...report, longestPreviewGap: readingGap(run) }
  return { 'analysis.json': json(analysis), 'summary.md': summary(analysis) }
}

async function make(input, target) {
  const output = outputFolder(target)
  const csv = canonicalCSV(bounded(input, 256 * 1024).toString('utf8'))
  const sources = localSource(csv)
  await isolated(async client => {
    const stage = join(client.home, 'result')
    const pack = join(stage, 'pack')
    const pin = await build(pack, sources)
    await collect(client, pack, result => {
      assert.equal(result.csv, csv, 'MCP returned different timing rows')
      const files = {
        'query.receipt.json': read(result.proof), 'verify.json': result.verify,
        'cite.json': result.cite, 'calls.csv': result.csv, ...derived(result)
      }
      for (const [name, text] of Object.entries(files)) {
        writeFileSync(join(stage, name), text)
      }
    }, sources)
    // Reserve a new leaf only after the image and receipt are complete.
    mkdirSync(output, { mode: 0o700 })
    cpSync(stage, output, { recursive: true, force: false, errorOnExist: true })
    console.log('Created the trace folder. Keep this image SHA-256 separately:')
    console.log(pin.byteSha256)
    console.log(read(join(stage, 'summary.md')))
  })
}

async function review(input, expected) {
  await isolated(async client => {
    const folder = join(client.home, 'received')
    const pack = join(folder, 'pack')
    mkdirSync(pack, { recursive: true })
    // Take a private snapshot of just the required files. Never use a sender's
    // MCP configuration or copy unrelated files from the received directory.
    for (const name of ['pack/skills.v5', 'pack/pin.json', 'pack/policy.json',
      'calls.csv', 'query.receipt.json', 'cite.json', 'verify.json', 'analysis.json', 'summary.md']) {
      writeFileSync(join(folder, name), bounded(join(input, name)))
    }
    const get = name => read(join(folder, name))
    const csv = get('calls.csv')
    assert.equal(canonicalCSV(csv), csv, 'Expected the normalized call table')
    const image = join(pack, 'skills.v5')
    const digest = sha256(readFileSync(image))
    if (expected) assert.equal(digest, expected, 'Image differs from the supplied SHA-256')
    const pin = JSON.parse(get('pack/pin.json'))
    assert.equal(digest, pin.byteSha256, 'Image differs from its pin')
    const policy = JSON.parse(read(join(root, 'pack', 'policy.json')))
    assert.deepEqual(JSON.parse(get('pack/policy.json')), policy, 'Unexpected reader policy')
    const original = prove(client, join(folder, 'query.receipt.json'), image, pin)
    assert.deepEqual(original.bundle.policy, policy, 'Receipt used a different policy')
    assert.equal(original.verify, get('verify.json'), 'CLI verification output changed')
    assert.equal(original.cite, get('cite.json'), 'CLI citation changed')
    await collect(client, pack, result => {
      sameQuery(original.bundle.receipt, result.bundle.receipt)
      assert.equal(result.csv, csv, 'MCP rows differ from calls.csv')
      for (const [name, text] of Object.entries(derived(result))) {
        assert.equal(text, get(name), name + ' differs from the recomputed result')
      }
    }, localSource(csv))
    console.log(expected ? 'Matched the independent image digest.' : 'Used the digest in the received folder.')
    console.log('Replayed the query and recomputed the intervals from the full MCP read.')
    console.log(get('summary.md'))
  })
}

const [command, first, second, extra] = process.argv.slice(2)
if (!first || extra !== undefined) throw new Error(usage)
if (command === 'make' && second) await make(first, second)
else if (command === 'read' && (second === undefined || /^[a-f0-9]{64}$/.test(second))) {
  await review(first, second)
} else throw new Error(usage)
