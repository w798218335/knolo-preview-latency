import { columns, parseCSV, ms, windowDetail } from './analysis.mjs'

// Only round-trip fields accepted by the serial trace parser. Keep the mapping
// in memory so IDs (even numeric ticket numbers) stay on the producer's side.
export function canonicalCSV(text) {
  const { calls, items } = parseCSV(text)
  const decisions = new Map(items.map(item => [item.id, item]))
  const numbers = new Map()
  const lines = [columns]
  for (const { id, number, start, end, pass } of calls) {
    if (!numbers.has(id)) numbers.set(id, numbers.size + 1)
    const result = pass === 2 ? decisions.get(id) : null
    lines.push([
      number, numbers.get(id), pass, ms(start), ms(end),
      result ? ms(result.at) : '', result ? result.decision : ''
    ].join(','))
  }
  return lines.join('\n') + '\n'
}

export function localSource(csv) {
  const source = [
    '# Local queue schedule',
    '',
    'Each item requires two serial calls. Times are elapsed milliseconds.',
    'A preview is visible. A hold is a decision awaiting human review.',
    'Item numbers follow the order of first appearance in this run.',
    '',
    '~~~csv', csv.trimEnd(), '~~~', ''
  ].join('\n')
  return new Map([['local-queue', source]])
}

// Do not count startup or time after the last visible result as a gap
// between previews. A hold inside a gap does not reset the reader's clock.
export function readingGap(run) {
  let prior
  let largest
  for (const item of run.items) {
    if (item.decision !== 'preview') continue
    if (prior) {
      const length = item.at - prior.at
      if (!largest || length > largest.length) largest = { item, length }
    }
    prior = item
  }
  if (!largest) return null
  const { item, length } = largest
  const { from, left, right, totals } = windowDetail(run, item.id, 'preview')
  const held = run.items.slice(run.items.indexOf(from) + 1, run.items.indexOf(item))
  return {
    fromItem: from.id, toItem: item.id, startMs: ms(left), endMs: ms(right),
    gapMs: ms(length), holdsInside: held.map(x => x.id),
    targetCallsMs: ms(totals.pass1 + totals.pass2),
    otherCallsMs: ms(totals.other), outsideCallsMs: ms(totals.outside + totals.finish)
  }
}

export function summary(report) {
  const g = report.longestPreviewGap
  const lines = [
    '# Wait between visible results', '',
    report.calls + ' serial calls. ' + report.previews + ' previews. ' + report.holds + ' holds.',
    '', 'First preview from queue start: ' +
      (report.firstPreviewMs === null ? 'none.' : report.firstPreviewMs + ' ms.'), ''
  ]
  if (g) {
    lines.push(
      '## Longest gap between consecutive previews', '',
      'Item ' + g.fromItem + ' at ' + g.startMs + ' ms to item ' + g.toItem + ' at ' + g.endMs + ' ms.',
      'Items held for review inside this interval: ' + (g.holdsInside.join(', ') || 'none') + '.',
      '', '| What happened during the wait | Milliseconds |', '|:---|---:|',
      '| Calls for item ' + g.toItem + ' inside the interval | ' + g.targetCallsMs + ' |',
      '| Calls for other items | ' + g.otherCallsMs + ' |',
      '| Time outside calls, including local review | ' + g.outsideCallsMs + ' |',
      '| Total | ' + g.gapMs + ' |', ''
    )
  } else {
    lines.push('At least two previews are needed to measure a gap.', '')
  }
  lines.push(
    'Open [calls.csv](calls.csv) in the standalone explorer. Select “Since last preview” as the starting point.',
    '', 'The [query receipt](query.receipt.json) covers the search. The reader separately fetches the full object and [recomputes the intervals](analysis.json).', ''
  )
  return lines.join('\n')
}
