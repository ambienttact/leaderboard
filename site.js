const get = (selector) => document.querySelector(selector)
const number = new Intl.NumberFormat('en-US')
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const splits = ['mean', 'web', 'ego', 'tv', 'vad']
const sort = { key: 'mean', direction: -1 }

async function readData(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Could not load ${path}`)
  return response.json()
}

function cell(row, text, className) {
  const node = row.insertCell()
  node.textContent = text
  if (className) node.className = className
  return node
}

function renderRankings(entries) {
  const omega = get('[name="omega"]:checked').value
  const category = get('#category').value
  const query = get('#search').value.trim().toLowerCase()
  const rows = entries
    .filter((entry) => !category || entry.category === category)
    .filter((entry) => `${entry.model} ${entry.harness}`.toLowerCase().includes(query))
    .sort((a, b) => sort.direction * (a.scores[omega][sort.key] - b.scores[omega][sort.key])
      || a.model.localeCompare(b.model) || a.harness.localeCompare(b.harness))

  for (const header of document.querySelectorAll('[data-column]')) {
    const active = header.dataset.column === sort.key
    header.removeAttribute('aria-sort')
    if (active) header.setAttribute('aria-sort', sort.direction === -1 ? 'descending' : 'ascending')
    header.querySelector('span').textContent = active ? (sort.direction === -1 ? '↓' : '↑') : ''
  }
  const body = get('#ranking-rows')
  body.replaceChildren()
  if (!rows.length) cell(body.insertRow(), 'No configurations match these filters.').colSpan = 8
  let previousScore
  let rank = 0
  rows.forEach((entry, index) => {
    const row = body.insertRow()
    const score = entry.scores[omega][sort.key]
    if (score !== previousScore) rank = index + 1
    previousScore = score
    cell(row, rank, 'rank')
    const modelUrl = entry.modelUrl
    const model = cell(row, modelUrl ? '' : entry.model, 'model-name')
    if (modelUrl) {
      const link = document.createElement('a')
      link.href = modelUrl
      link.target = '_blank'
      link.rel = 'noopener'
      link.textContent = entry.model
      model.append(link)
    }
    if (entry.releaseLabel || entry.evidence) {
      const detail = document.createElement('small')
      detail.textContent = entry.releaseLabel || ''
      if (entry.evidence) {
        const evidence = document.createElement('a')
        evidence.href = entry.evidence
        evidence.textContent = 'Evidence'
        evidence.setAttribute('aria-label', `Evidence for ${entry.model} ${entry.version}`)
        if (entry.releaseLabel) detail.append(' · ')
        detail.append(evidence)
      }
      model.append(detail)
    }
    cell(row, entry.harness, 'harness')
    for (const split of splits) {
      cell(row, entry.scores[omega][split].toFixed(2), split === 'mean' ? 'primary-score' : '')
    }
  })
}

function svgElement(tag, attributes, content) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
  if (content !== undefined) element.textContent = content
  return element
}

function formatCost(value, kind) {
  if (value === null) return 'Not reported'
  return kind === 'time' ? `${number.format(value)} s/example` : `${number.format(value)} tokens`
}

function renderChart(target, points, kind) {
  const tokens = kind === 'tokens'
  const readout = document.createElement('p')
  readout.className = 'chart-readout'
  readout.setAttribute('role', 'status')
  const hint = 'Hover over or select a point to see its model and measurements.'
  readout.textContent = hint
  const plot = document.createElement('div')
  target.replaceChildren(plot, readout)
  let selected = null
  let hovered = null

  function showPoint(point) {
    if (!point) {
      readout.textContent = hint
      return
    }
    const label = document.createElement('strong')
    label.textContent = point.model
    const cost = point.value === null ? 'Timing not reported' : formatCost(point.value, kind)
    readout.replaceChildren(label, ` · ${point.score.toFixed(2)} Mean PAUC-F · ${cost}`)
  }

  function draw(width) {
    const unknown = points.some((point) => point.value === null)
    const left = 63
    const right = width - (unknown ? 82 : 20)
    const top = 35
    const bottom = width < 480 ? 205 : 270
    const chart = svgElement('svg', {
      viewBox: `0 0 ${width} ${bottom + 55}`, class: 'chart', role: 'group',
      'aria-label': tokens ? 'Mean PAUC-F versus API tokens' : 'Mean PAUC-F versus inference time',
    })
    const add = (tag, attrs, content) => chart.appendChild(svgElement(tag, attrs, content))
    const costs = points.filter((point) => point.value !== null).map((point) => point.value)
    const timeMax = Math.ceil(Math.max(...costs) / 100) * 100
    const tokenMin = Math.floor(Math.log10(Math.min(...costs)))
    const tokenMax = Math.ceil(Math.log10(Math.max(...costs)))
    const x = (value) => right - (right - left) * (tokens
      ? (Math.log10(value) - tokenMin) / (tokenMax - tokenMin)
      : value / timeMax)
    const scores = points.map((point) => point.score)
    const minScore = Math.floor((Math.min(...scores) - 3) / 5) * 5
    const maxScore = Math.ceil((Math.max(...scores) + 3) / 5) * 5
    const y = (value) => bottom - (value - minScore) / (maxScore - minScore) * (bottom - top)

    add('text', {
      transform: `translate(14 ${(top + bottom) / 2}) rotate(-90)`,
      'text-anchor': 'middle', 'font-weight': 650,
    }, 'PAUC-F (higher →)')
    for (let value = minScore; value <= maxScore; value += 5) {
      add('line', { x1: left, y1: y(value), x2: right, y2: y(value), stroke: '#dae5ef' })
      add('text', { x: left - 9, y: y(value) + 4, 'text-anchor': 'end' }, value)
    }
    const ticks = tokens
      ? Array.from({ length: tokenMax - tokenMin + 1 }, (_, i) => 10 ** (tokenMin + i))
      : [0, timeMax / 4, timeMax / 2, timeMax * 3 / 4, timeMax]
    for (const value of ticks) {
      add('text', { x: x(value), y: bottom + 19, 'text-anchor': 'middle' }, compact.format(value))
    }
    add('text', { x: (left + right) / 2, y: bottom + 42, 'text-anchor': 'middle' },
      tokens ? 'Total API tokens (log scale, fewer →)' : 'Seconds per example (faster →)')
    if (unknown) {
      add('line', { x1: right + 14, x2: right + 14, y1: top, y2: bottom, stroke: '#dae5ef', 'stroke-dasharray': '4 3' })
      add('text', { x: right + 48, y: bottom + 19, 'text-anchor': 'middle' }, 'No timing')
    }

    for (const point of points) {
      const position = point.value === null ? right + 48 : x(point.value)
      const button = add('g', {
        class: point.jev ? 'chart-point jev' : 'chart-point',
        transform: `translate(${position} ${y(point.score)})`,
        tabindex: 0, role: 'button', 'aria-pressed': String(selected === point),
        'aria-label': `${point.model}, ${point.score.toFixed(2)} Mean PAUC-F, ${formatCost(point.value, kind)}`,
      })
      button.append(svgElement('circle', { r: 14, fill: 'transparent' }),
        svgElement('circle', { r: 5.5, class: 'marker' }))
      const select = () => {
        selected = selected === point ? null : point
        for (const other of points) {
          other.control.setAttribute('aria-pressed', String(selected === other))
          other.row.toggleAttribute('data-selected', selected === other)
        }
        showPoint(selected)
      }
      button.addEventListener('pointerenter', () => { hovered = point; showPoint(point) })
      button.addEventListener('pointerleave', () => { hovered = null; showPoint(selected) })
      button.addEventListener('focus', () => showPoint(point))
      button.addEventListener('blur', () => showPoint(hovered || selected))
      button.addEventListener('click', select)
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          select()
        }
      })
      point.control = button
    }
    plot.replaceChildren(chart)
  }

  draw(Math.max(240, plot.clientWidth))
  const resize = new ResizeObserver(([entry]) => {
    const width = Math.max(240, Math.floor(entry.contentRect.width))
    if (plot.firstElementChild.viewBox.baseVal.width !== width) draw(width)
  })
  resize.observe(plot)
}

function renderEfficiency(entries, measurements) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  for (const [kind, records] of Object.entries(measurements)) {
    const body = get(`#${kind}-rows`)
    const points = records.map((record) => ({
      ...record,
      score: byId.get(record.rankingId).scores['0.5'].mean,
    })).sort((a, b) => b.score - a.score)
    for (const point of points) {
      point.row = body.insertRow()
      cell(point.row, point.jev ? 'BLIP-Live-Jev' : point.model, 'model-name')
      cell(point.row, point.backend)
      cell(point.row, point.score.toFixed(2), 'primary-score')
      cell(point.row, point.value === null ? 'Not reported' : number.format(point.value))
    }
    renderChart(get(`#${kind === 'time' ? 'time' : 'token'}-chart`), points, kind)
  }
}

async function start() {
  const [seed, jev, submissions, efficiency] = await Promise.all([
    readData('./data/table-6.json'),
    readData('./data/jev-results.json'),
    readData('./data/submissions.json'),
    readData('./data/efficiency.json'),
  ])
  const entries = [...seed, ...jev, ...submissions]
  const render = () => renderRankings(entries)
  get('#search').addEventListener('input', render)
  get('#category').addEventListener('change', render)
  for (const input of document.querySelectorAll('[name="omega"]')) input.addEventListener('change', render)
  for (const button of document.querySelectorAll('[data-sort]')) {
    button.addEventListener('click', () => {
      const key = button.dataset.sort
      sort.direction = sort.key === key ? -sort.direction : -1
      sort.key = key
      render()
    })
  }
  render()
  renderEfficiency(entries, efficiency)
}

start().catch((error) => {
  console.error(error)
  const message = get('#load-error')
  message.textContent = 'Leaderboard data could not load. Serve this directory through an HTTP server and reload.'
  message.hidden = false
})
