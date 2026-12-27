import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import assert from 'node:assert/strict'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const traces = ['harbor', 'jade'].flatMap(story =>
  ['lead', 'paired', 'batch'].map(order => story + '-' + order))
export const read = file => readFileSync(file, 'utf8')
export const json = value => JSON.stringify(value, null, 2) + '\n'
export const sha256 = data => createHash('sha256').update(data).digest('hex')
const bin = (pkg, command) => join(root, 'node_modules', '@knolo', pkg, 'bin', command + '.mjs')

// Set both the working directory and the child home. Do not inherit any
// application settings, access tokens, editor state or MCP configuration.
export async function isolated(task) {
  const home = mkdtempSync(join(tmpdir(), 'second-preview-'))
  const options = {
    cwd: home,
    env: {
      PATH: process.env.PATH, HOME: home, USERPROFILE: home, TMPDIR: home,
      XDG_CONFIG_HOME: join(home, 'config'), XDG_CACHE_HOME: join(home, 'cache'),
      NO_COLOR: '1', LANG: 'C'
    }
  }
  const run = (pkg, cmd) => (...args) => execFileSync(
    process.execPath, [bin(pkg, cmd), ...args], { ...options, encoding: 'utf8', timeout: 45000 })
  try {
    return await task({
      home, options,
      cli: run('cli', 'knolo'),
      box: run('box', 'knolo-box')
    })
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

export function publishedSources() {
  return new Map(traces.map(slug => [slug, read(join(root, 'source', slug, 'SKILL.md'))]))
}

export function build(destination, sources = publishedSources()) {
  return isolated(({ home, box, cli }) => {
    const config = join(home, 'box.config.json')
    const skills = join(home, 'skills')
    const empty = join(home, 'managed-skills')
    mkdirSync(empty)
    for (const [slug, markdown] of sources) {
      assert(/^[a-z]+-[a-z]+$/.test(slug), 'Expected a two-word schedule name')
      const directory = join(skills, slug)
      mkdirSync(directory, { recursive: true })
      writeFileSync(join(directory, 'SKILL.md'), markdown)
    }
    box('init', '--config', config, '--skills', skills, '--managed-skills', empty, '--agent', 'publisher')
    box('build', '--config', config)
    const out = join(home, '.knolo', 'box')
    const { scopes } = JSON.parse(read(join(out, 'pins.json')))
    assert.deepEqual(Object.keys(scopes), ['skills'])
    const { sha256: byteSha256, stateRoot } = scopes.skills
    const image = join(out, 'skills.v5')
    cli('verify', image)
    assert.equal(sha256(readFileSync(image)), byteSha256)
    const pin = { byteSha256, stateRoot }
    mkdirSync(destination, { recursive: true })
    for (const file of ['skills.v5', 'policy.json']) {
      const bytes = readFileSync(join(out, file))
      assert(!bytes.includes(home), 'Refusing to embed a local path')
      copyFileSync(join(out, file), join(destination, file))
    }
    writeFileSync(join(destination, 'pin.json'), json(pin))
    return pin
  })
}

export function mount({ home, cli }, directory) {
  const image = join(directory, 'skills.v5')
  const pin = JSON.parse(read(join(directory, 'pin.json')))
  assert.equal(sha256(readFileSync(image)), pin.byteSha256, 'Image differs from pin')
  const config = join(home, 'knolo-mcp.json')
  const audit = join(home, 'audit')
  mkdirSync(audit)
  cli('mount', 'add', 'sha256:' + pin.byteSha256, '--path', image,
    '--config', config, '--policy', join(directory, 'policy.json'), '--agent', 'receiver',
    '--id', 'skills', '--audit-dir', audit)
  return { config, audit, pin, image }
}

// One request at a time. Ignore notifications, reject a failed tool call,
// and close the child before its temporary home is removed.
export async function withMCP({ options }, config, visit) {
  const child = spawn(process.execPath, [bin('mcp', 'knolo-mcp'), '--config', config],
    { ...options, stdio: ['pipe', 'pipe', 'inherit'] })
  const exited = once(child, 'close')
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const timer = setTimeout(() => child.kill('SIGKILL'), 90000)
  let id = 0
  const send = msg => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n')
  async function request(method, params) {
    send({ id: ++id, method, params })
    for (;;) {
      const { value, done } = await lines.next()
      if (done) throw new Error('MCP closed during ' + method)
      const message = JSON.parse(value)
      if (message.id !== id) continue
      if (message.error) throw new Error(message.error.message)
      if (message.result?.isError) throw new Error(message.result.content[0].text)
      return message.result
    }
  }
  try {
    await request('initialize', {
      protocolVersion: '2025-11-25',
      clientInfo: { name: 'second-preview', version: '1.0.0' },
      capabilities: {}
    })
    send({ method: 'notifications/initialized' })
    return await visit(async (name, args) => {
      const raw = await request('tools/call', { name, arguments: args })
      return raw.structuredContent ?? JSON.parse(raw.content[0].text)
    })
  } finally {
    child.stdin.end()
    await exited
    clearTimeout(timer)
  }
}
