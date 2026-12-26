const $ = id => document.getElementById(id)
const node = (tag, text, css) => {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (css) el.className = css
  return el
}
const ui = {
  mast: ['The second preview', '第二条预览等了多久'],
  import: ['Open a CSV', '导入 CSV 文件'],
  story: ['Story', '故事'],
  harbor: ['Letters from Fog Harbor', '雾港来信'],
  jade: ['After Rain on Wangxian Bridge', '雨过望仙桥'],
  local: ['Your file', '本地文件'],
  schedule: ['Order of calls', '调用顺序'],
  lead: ['Finish the first item early', '先做完第一条'],
  paired: ['Keep each pair together', '每条连续处理两次'],
  batch: ['Two full passes', '先全部处理一遍，再处理第二遍'],
  item: ['Item', '修改意见'],
  seconds: ['s', '秒'],
  previous: ['Since last decision', '从上次处理完成算起'],
  prior: ['Since last preview', '从上次可以预览算起'],
  origin: ['From start', '从队列启动算起'],
  interval: ['Where the time went', '时间用在了哪里'],
  pass1: ['First call', '本条第一次调用'],
  pass2: ['Second call', '本条第二次调用'],
  other: ['Other items', '其他意见的调用'],
  outside: ['Between calls', '调用外的间隔'],
  finish: ['Final review', '末次返回后的处理'],
  compare: ['What could a reader see by then?', '到这个时刻，读者能看到几条预览？'],
  preview: ['Preview available', '可以预览'],
  hold: ['Held for review', '等待复核'],
  source: ['Where the numbers come from', '这些数字来自哪里'],
  proof: ['Inspect the Knolo query and byte ranges', '查看 Knolo 查询和实际读取的字节范围'],
  all: ['Inspect the calls', '逐次查看调用记录'],
  save: ['Save calls', '导出调用记录'],
  breakdown: ['Save decisions', '导出逐条分析'],
  format: ['How to read your own trace', '怎样分析自己的记录'],
  formatnote: [
    'Use one serial worker. Keep a numeric item ID identical on both rows. The first pass leaves the last two fields empty. For pass two, record the decision time and write preview or hold. All times are milliseconds from a shared start with up to two decimals.',
    '同一时间只处理一次调用。每条意见用两行记录。两行填写相同的数字编号。第一行的最后两列留空。第二行填入处理完成时间。可以预览时在末列填 preview。需要复核时填 hold。所有时间都从同一起点开始计算。单位为毫秒，最多保留两位小数。'
  ],
  privacy: [
    'The example above uses the first pair from Harbor. Choose Open a CSV to replace the chart with your own data. The page reads the file in this tab and makes no network requests. Imported rows have no Knolo receipt.',
    '上面两行来自《雾港来信》的第一条意见。点击页面顶部的“导入 CSV 文件”即可换成自己的记录。浏览器只在当前页面读取文件。页面不会上传数据。本地导入的记录没有 Knolo 回执。'
  ],
  footer: ['The second preview   /   Apache-2.0', '第二条预览等了多久  /  Apache-2.0'],
  top: ['Back to top', '回到顶部'],
  call: ['Call', '调用次序'], pass: ['Pass', '第几次处理'], sent: ['Start (ms)', '开始（毫秒）'],
  arrived: ['Arrival (ms)', '返回（毫秒）'], ready: ['Ready (ms)', '完成（毫秒）'],
  decision: ['Decision', '处理结果'], start: ['Queue start', '队列启动']
}
let zh = document.documentElement.lang.startsWith('zh')
const query = new URLSearchParams(location.search)
if (['en', 'zh'].includes(query.get('lang'))) zh = query.get('lang') === 'zh'
const t = k => ui[k][zh ? 1 : 0]
const lang = (a,b) => zh ? b : a
const seconds = ticks => (ticks / 100000).toFixed(2)
const millis = ticks => ms(ticks) + lang(' ms', ' 毫秒')
const nameOf = id => lang('Item ' + id, '第 ' + id + ' 条')
let origin = 'previous'
let at = null
let local = null
let selection = '02'
const builtins = Object.fromEntries(Object.entries(catalogue.runs).map(([key, entry]) => [key, parseCSV(entry.csv)]))
const own = () => $('story').value === 'local'
const key = () => $('story').value + '-' + $('order').value
const run = () => own() ? local.run : builtins[key()]
const files = () => own() ? [['local', local.run]] :
    ['lead','paired','batch'].map(s => [s, builtins[$('story').value + '-' + s]])
const cssFor = value => 'var(--' + value + ')'

function labelPage() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = t('mast')
  $('lang').textContent = zh ? 'English' : '中文'
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(el.dataset.i)
  $('refs').setAttribute('aria-label', t('interval'))
  $('cursor').setAttribute('aria-label', t('compare'))
  $('template').textContent = catalogue.runs['harbor-lead'].csv.split('\n').slice(0, 3).join('\n')
}

function drawSlice() {
  const r = run()
  const x = explain(r, selection)
  const w = windowDetail(r, selection, origin)
  const span = w.right - w.left
  const fromName = w.from ? nameOf(w.from.id) : t('start')
  const fromText = w.from ? lang('after item ' + w.from.id, '从第 ' + w.from.id + ' 条完成算起') :
    lang('from queue start', '从队列启动算起')
  $('context').textContent = nameOf(x.id) + '   /   ' + t(x.decision)
  $('headline').textContent = x.decision === 'preview'
    ? lang('Time to preview ' + fromText, fromText + '，又等了多久才可以预览？')
    : lang('Time to a hold ' + fromText, fromText + '，多久后确定需要复核？')
  $('elapsed').textContent = seconds(span)
  $('elapsed').classList.toggle('long', seconds(span).length > 6)
  const a = x.first.number, b = x.second.number, n = x.between.length
  const seq = lang('This item used calls ' + a + ' and ' + b + '. ',
    '这条意见用了第 ' + a + ' 次和第 ' + b + ' 次调用。')
  const count = n
    ? lang('The worker handled ' + n + ' other ' + (n === 1 ? 'call' : 'calls') + ' in between. ',
        '两次调用中间，模型又处理了 ' + n + ' 次其他调用。')
    : lang('The two ran back to back. ', '两次调用紧挨着执行。')
  const waited = lang('The second pass started ' + millis(x.wait) + ' after the first response.',
    '第一次返回后，程序等了 ' + millis(x.wait) + ' 才发起第二次调用。')
  $('line').textContent = seq + count + waited
  $('left').textContent = fromName + ' · ' + millis(w.left)
  $('right').textContent = nameOf(x.id) + ' · ' + millis(w.right)
  for (const btn of $('refs').querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', String(origin === btn.dataset.ref))
  }
  $('strip').replaceChildren()
  $('hint').textContent = lang('Choose a segment to read its start, end and duration.', '点选一段时间，即可查看起止时间和持续时长。')
  for (const s of w.segments) {
    const share = 100 * (s.end - s.start) / span
    const label = s.call ? t('call') + ' ' + s.call.number + ' · ' + nameOf(s.call.id) + ' · ' +
      t('pass') + ' ' + s.call.pass : t(s.kind)
    const detail = label + '   /   ' + ms(s.start) + ' → ' + millis(s.end) + '   /   ' + millis(s.end - s.start)
    const btn = node('button', share > 4 && s.call ? s.call.number : '')
    btn.style.width = share + '%'
    btn.style.backgroundColor = cssFor(s.kind)
    btn.dataset.kind = s.kind
    btn.title = detail
    btn.setAttribute('aria-label', detail)
    const show = () => { $('hint').textContent = detail }
    btn.onclick = btn.onfocus = btn.onmouseenter = show
    $('strip').append(btn)
  }
  $('ledger').replaceChildren()
  for (const [category, ticks] of Object.entries(w.totals)) {
    const block = node('div', null, 'amount')
    const marker = node('i')
    marker.style.background = cssFor(category)
    const label = node('span', t(category))
    label.prepend(marker)
    block.append(label, node('b', ms(ticks)))
    $('ledger').append(block)
  }
  $('check').textContent = Object.values(w.totals).map(ms).join(' + ') + ' = ' + millis(span)
}

function position() {
  $('clock').textContent = seconds(at) + ' ' + t('seconds')
  $('cursor').value = at
  const group = files()
  const width = Number($('cursor').max)
  const report = []
  group.forEach(([order, r], index) => {
    const row = $('plot').children[index]
    const shown = r.items.filter(x => x.at <= at && x.decision === 'preview').length
    const held = r.items.filter(x => x.at <= at && x.decision === 'hold').length
    row.querySelector('.past').style.width = 100 * at / width + '%'
    row.lastElementChild.textContent = lang(shown + ' shown · ' + held + ' held', shown + ' 条可看 · ' + held + ' 条复核')
    report.push([order, shown])
  })
  const hint = lang('Drag the time control to change the cutoff.', '拖动滑块可以改变查看时刻。')
  $('readout').textContent = hint + lang(' Select a row name to inspect that run.', '点击左侧的名称可以切换记录。')
  if (report.length === 1) $('readout').textContent = hint
}

function drawPlot() {
  const group = files()
  const end = Math.max(1, ...group.map(([, r]) => r.duration))
  $('plot').replaceChildren()
  $('cursor').max = end
  $('max').textContent = seconds(end) + ' ' + t('seconds')
  for (const [order, r] of group) {
    const row = node('div', null, 'trackrow')
    const label = node('button', t(order))
    label.setAttribute('aria-pressed', String(own() || order === $('order').value))
    if (own()) label.disabled = true
    else label.onclick = () => { $('order').value = order; render(false) }
    const path = node('div', null, 'track')
    path.append(node('div', null, 'past'))
    for (const x of r.items) {
      const point = node('span', null, x.decision === 'hold' ? 'sq' : 'dot')
      point.style.left = 100 * x.at / end + '%'
      point.title = nameOf(x.id) + ' · ' + t(x.decision) + ' · ' + millis(x.at)
      point.setAttribute('aria-hidden', 'true')
      path.append(point)
    }
    row.append(label, path, node('span'))
    $('plot').append(row)
  }
  $('scope').textContent = own()
    ? lang('Only your current file is shown.', '这里只显示你导入的文件。')
    : lang('Each row comes from one separate run. Readiness means the local check finished. The plot does not measure screen paint or whether the suggested edit was correct.',
      '每一行都来自一次单独运行。程序完成本地检查后就记录时间。这里没有测量页面绘制时间。图上的圆点也不能说明改稿正确。')
  position()
}

function drawSource() {
  $('proof').hidden = own()
  const r = run()
  if (own()) {
    $('lineage').textContent = lang('You supplied this CSV. It has no connection to the public receipts.', '记录来自你选择的本地文件。公开回执不覆盖这份文件。')
    $('pins').textContent = ''
  } else {
    const data = catalogue.runs[key()]
    const pages = data.getBytes.map(([a,b]) => '[' + a + ', ' + b + ')').join('  +  ')
    const to = data.searchBytes[1]
    const total = data.getBytes.at(-1)[1]
    $('lineage').textContent = lang(
      'One local run of Spark-X2.6-1.7B Q8_0 on Apple M5 produced ' + r.calls.length +
      ' call records for ' + r.items.length + ' editing requests. Each request needed two responses.',
      '这次本地运行使用了 Apple M5 和 Spark-X2.6-1.7B Q8_0 模型。' + r.items.length +
      ' 条意见各需要两次调用。程序总共记录了 ' + r.calls.length + ' 次调用。')
    $('proofnote').textContent = lang('The search returned ' + to + ' bytes. The full object takes ' + total +
      ' bytes. The query receipt covers retrieval of the search result. The replay script checks every additional read against the mounted image. The timing analysis runs separately.',
      '查询摘要有 ' + to + ' 字节。完整对象有 ' + total + ' 字节。回执记录了查询返回的范围。重放脚本另外逐段对照了知识包里的内容。时间分析单独计算。')
    const lines = [
      ['knolo_search', data.query], ['knolo_get', pages], ['objectId', data.objectId],
      ['receiptId', data.receiptId], ['bundleSha256', data.bundleSha256],
      ['byteSha256', catalogue.pin.byteSha256], ['stateRoot', catalogue.pin.stateRoot],
      ['CSV SHA-256', data.csvSha256]
    ]
    $('pins').textContent = lines.map(([key,value]) => key.padEnd(16) + value).join('\n')
  }
  const heading = node('tr')
  for (const k of ['call','item','pass','sent','arrived','ready','decision']) heading.append(node('th', t(k)))
  $('thead').replaceChildren(heading)
  $('tbody').replaceChildren()
  const items = new Map(r.items.map(i => [i.id,i]))
  for (const c of r.calls) {
    const x = items.get(c.id)
    const row = node('tr', null, c.id === selection ? 'selected' : '')
    const link = node('button', c.id)
    link.onclick = () => {
      selection = c.id
      render()
      document.querySelector('article').scrollIntoView()
      $('refs').querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
    row.append(node('td', c.number),node('td'))
    row.lastChild.append(link)
    row.append(node('td', c.pass),node('td', ms(c.start)),node('td', ms(c.end)),
      node('td', c.pass === 2 ? ms(x.at) : '—'),node('td', c.pass === 2 ? t(x.decision) : '—'))
    $('tbody').append(row)
  }
}

function render(resetClock = true) {
  labelPage()
  $('schedrow').hidden = own()
  const r = run()
  if (!r.items.some(x => x.id === selection)) selection = r.items[0].id
  $('item').replaceChildren(...r.items.map(x => new Option(x.id, x.id)))
  $('item').value = selection
  if (resetClock || at === null) at = r.items.find(x => x.id === selection).at
  drawSlice()
  drawPlot()
  drawSource()
}

function download(name, contents) {
  const anchor = node('a')
  const href = URL.createObjectURL(new Blob([contents], {type:'text/csv;charset=utf-8'}))
  anchor.href = href
  anchor.download = (own() ? 'local' : key()) + '-' + name + '.csv'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}
$('story').onchange = $('order').onchange = () => render()
$('item').onchange = () => { selection = $('item').value; render() }
$('lang').onclick = () => { zh = !zh; render(false) }
$('cursor').oninput = e => { at = Number(e.target.value); position() }
for (const btn of $('refs').querySelectorAll('button')) btn.onclick = () => {
  origin = btn.dataset.ref
  drawSlice()
}
$('import').onclick = () => $('file').click()
$('file').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  $('error').hidden = true
  try {
    if (file.size > 250000) throw new Error('File exceeds 250,000 bytes.')
    const csv = await file.text()
    const r = parseCSV(csv)
    local = {csv, run:r}
    const option = $('story').querySelector('[value=local]')
    option.disabled = option.hidden = false
    $('story').value = 'local'
    selection = r.items[Math.min(1, r.items.length - 1)].id
    render()
  } catch (err) {
    $('error').textContent = lang('File unavailable. ', '文件格式不符合要求。请查看下方示例。') + err.message
    $('error').hidden = false
    $('format').open = true
  } finally {
    e.target.value = ''
  }
}
$('save').onclick = () => download('calls', own() ? local.csv : catalogue.runs[key()].csv)
$('breakdown').onclick = () => {
  const r = run()
  const rows = ['item,decision,call_1,call_2,intervening_calls,pair_gap_ms,ready_ms,window,window_start_ms,window_end_ms,pass_1_ms,other_calls_ms,outside_ms,pass_2_ms,finish_ms,window_ms']
  for (const item of r.items) {
    const x = explain(r, item.id)
    const w = windowDetail(r, item.id, origin)
    rows.push([item.id, x.decision, x.first.number, x.second.number, x.between.length, ms(x.wait),
      ms(item.at), origin, ms(w.left), ms(w.right), ...Object.values(w.totals).map(ms), ms(w.right - w.left)].join(','))
  }
  download('decisions', rows.join('\n') + '\n')
}
render()
