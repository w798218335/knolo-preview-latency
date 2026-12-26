// One tick = 0.01 ms. Keep the precision of the measured endpoints.
// This module also runs in the static explorer.
export const columns = 'call,item,pass,sent_ms,arrived_ms,ready_ms,decision'
export const ms = ticks => (ticks / 100).toFixed(2)

function ticks(value, row) {
  if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(value)) {
    throw new Error('Row ' + row + ' requires unsigned times in ms with at most two decimals.')
  }
  const [whole, fraction = ''] = value.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export function csvFromText(text) {
  const data = text.split(/\r?\n~~~csv\r?\n/)
  if (data.length !== 2 || !/\r?\n~~~\s*$/.test(data[1])) {
    throw new Error('Expected one complete CSV block.')
  }
  return data[1].replace(/\r?\n~~~\s*$/, '') + '\n'
}

export function parseCSV(source) {
  const lines = source.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  if (lines.shift() !== columns) throw new Error('Required header is ' + columns)
  if (!lines.length || lines.length > 2000) throw new Error('Provide 1 to 1,000 complete pairs.')
  const calls = []
  const first = new Map()
  const items = []
  let cursor = 0
  for (const [i, line] of lines.entries()) {
    const row = i + 2
    const fields = line.split(',')
    const [n, id, pass, sent, arrived, ready, decision] = fields
    const fail = message => { throw new Error('Row ' + row + ' — ' + message) }
    if (fields.length !== 7 || n !== String(i + 1)) fail('Use seven columns and consecutive calls starting at 1.')
    if (!/^\d{1,6}$/.test(id) || !/^[12]$/.test(pass)) fail('Use a numeric item ID and pass 1 or 2.')
    const start = ticks(sent, row)
    const end = ticks(arrived, row)
    if (start < cursor || end < start) fail('Timestamps must increase along a single serial worker.')
    const call = { number: i + 1, id, pass: Number(pass), start, end }
    if (pass === '1') {
      if (first.has(id) || ready || decision) fail('Pass one needs a new item and two empty final columns.')
      first.set(id, call)
      cursor = end
    } else {
      if (!first.get(id) || !['preview', 'hold'].includes(decision)) {
        fail('Pass two needs one earlier first pass and a preview or hold decision.')
      }
      const at = ticks(ready, row)
      if (at < end) fail('The result cannot be ready before the second arrival.')
      items.push({ id, first: first.get(id), second: call, at, decision })
      first.set(id, null)
      cursor = at
    }
    calls.push(call)
  }
  if (first.size !== items.length) throw new Error('Every item needs one pass of each kind.')
  return { calls, items, duration: cursor }
}

export function explain(run, id) {
  const index = run.items.findIndex(item => item.id === id)
  if (index === -1) throw new Error('Unknown item ID ' + id)
  const item = run.items[index]
  const { first, second, at } = item
  const work = call => call.end - call.start
  const between = run.calls.slice(first.number, second.number - 1)
  const wait = second.start - first.end
  const busy = between.reduce((total, call) => total + work(call), 0)
  const finalize = at - second.end
  const parts = [first.start, work(first), busy, wait - busy, work(second), finalize]
  if (parts.some(n => n < 0) || parts.reduce((sum, x) => sum + x, 0) !== at) {
    throw new Error('Intervals do not partition the elapsed time.')
  }
  const previous = run.items[index - 1]
  const priorPreview = run.items.slice(0, index).findLast(row => row.decision === 'preview')
  return {
    ...item, between, wait, parts,
    previous, sinceDecision: at - (previous?.at ?? 0),
    priorPreview, sincePreview: at - (priorPreview?.at ?? 0)
  }
}

// Intersect calls with any selected ready-to-ready interval. An item's
// first pass can be entirely outside it. Never charge that pass twice.
export function windowDetail(run, id, type = 'previous') {
  const x = explain(run, id)
  if (!['origin', 'previous', 'preview'].includes(type)) throw new Error('Bad reference.')
  const from = type === 'origin' ? null : type === 'preview' ? x.priorPreview : x.previous
  const left = from?.at ?? 0
  const right = x.at
  const segments = []
  function add(kind, start, end, call) {
    const a = Math.max(left, start)
    const b = Math.min(right, end)
    if (b > a) segments.push({ kind, start: a, end: b, call })
  }
  let cursor = left
  for (const call of run.calls) {
    if (call.end <= left) continue
    if (call.start >= x.second.end && call.number > x.second.number) break
    add('outside', cursor, call.start)
    add(call.id === id ? 'pass' + call.pass : 'other', call.start, call.end, call)
    cursor = call.end
  }
  add('finish', x.second.end, right)
  const totals = { pass1: 0, other: 0, outside: 0, pass2: 0, finish: 0 }
  for (const seg of segments) totals[seg.kind] += seg.end - seg.start
  if (Object.values(totals).reduce((sum, x) => sum + x, 0) !== right - left) {
    throw new Error('Interval sum does not match the selected window.')
  }
  return { left, right, from, segments, totals }
}

export function summarize(run) {
  const { calls, items, duration } = run
  const previews = items.filter(x => x.decision === 'preview')
  return {
    calls: calls.length, decisions: items.length, previews: previews.length, holds: items.length - previews.length,
    firstDecisionMs: ms(items[0].at),
    firstPreviewMs: previews[0] ? ms(previews[0].at) : null,
    secondPreviewMs: previews[1] ? ms(previews[1].at) : null,
    lastDecisionMs: ms(duration)
  }
}
