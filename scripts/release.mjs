import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, build, isolated, json } from '../lib/knolo.mjs'
import { collect } from '../lib/evidence.mjs'

const pack = join(root, 'pack')
console.log('Built with knolo-box', await build(pack))
await isolated(client => collect(client, pack, ({ slug, proof, verify, cite, report, csv }) => {
  const dir = join(root, 'evidence', slug)
  mkdirSync(dir, { recursive: true })
  mkdirSync(join(root, 'traces'), { recursive: true })
  copyFileSync(proof, join(dir, 'query.receipt.json'))
  writeFileSync(join(dir, 'verify.json'), verify)
  writeFileSync(join(dir, 'cite.json'), cite)
  writeFileSync(join(dir, 'analysis.json'), json(report))
  writeFileSync(join(root, 'traces', slug + '.csv'), csv)
  console.log(slug, report.getBytes, report.decisions, 'decisions')
}))
