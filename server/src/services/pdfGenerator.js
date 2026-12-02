const PDFDocument = require('pdfkit')

const width = 595.28
const height = 841.89
const left = 37
const content = width - 2 * left
const color = {
  black: '#050505', ink: '#F2F2F2', muted: '#B7B7B7', line: '#292929',
  blue: '#23518D', green: '#3A8447', mint: '#6ACB85', amber: '#F1A468',
  positive: '#0B1A13', caution: '#1A130A',
}
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const percent = value => value === null ? 'Unavailable' : `${value > 0 ? '+' : ''}${number.format(value)}%`
const amount = value => `INR ${number.format(value)} Cr`
const fy = year => `FY${String(year).slice(-2)}`
const change = (a, b) => a ? (b - a) / a * 100 : null

function text(doc, value, x, y, options = {}) {
  const { size = 9, fill = color.ink, bold = false, w = content } = options
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(fill)
    .text(value, x, y, { width: w, lineGap: 2 })
}

function divider(doc, y) {
  doc.moveTo(left, y).lineTo(width - left, y).lineWidth(0.55).stroke(color.line)
}

function section(doc, label, y) {
  divider(doc, y)
  text(doc, label, left, y + 10, { bold: true, size: 10 })
}

function badge(doc, label, x, y, w, positive) {
  doc.roundedRect(x, y, w, 14, 6).fill(positive ? color.positive : color.caution)
  text(doc, label, x + 6, y + 3, { size: 7, bold: true, fill: positive ? color.mint : color.amber, w: w - 10 })
}

function chart(doc, periods) {
  const x = left + 52
  const top = 322
  const plotHeight = 118
  const bottom = top + plotHeight
  const plotWidth = content - 55
  const values = periods.flatMap(period => [period.revenue, period.profit])
  const minimum = Math.min(0, ...values)
  const maximum = Math.max(0, ...values)
  const step = Math.ceil((maximum - minimum || 4) / 4)
  const axisMin = Math.floor(minimum / step) * step
  const rows = Math.ceil((maximum - axisMin || 4) / step)
  const yOf = value => bottom - ((value - axisMin) / (rows * step)) * plotHeight
  const zero = yOf(0)
  for (let i = 0; i <= rows; i++) {
    const value = axisMin + i * step
    const y = yOf(value)
    doc.moveTo(x, y).lineTo(x + plotWidth, y).lineWidth(0.45).stroke(color.line)
    text(doc, number.format(value), left + 3, y - 4, { size: 7, fill: color.muted, w: 48 })
  }
  const group = plotWidth / periods.length
  const barWidth = Math.min(58, group * 0.36)
  periods.forEach((period, index) => {
    const center = x + group * (index + 0.5)
    for (const [value, barX, fill] of [[period.revenue, center - barWidth - 2, color.blue], [period.profit, center + 2, color.green]]) {
      const y = yOf(value)
      const barHeight = Math.abs(y - zero)
      if (barHeight) doc.roundedRect(barX, Math.min(y, zero), barWidth, barHeight, Math.min(4, barHeight / 2)).fill(fill)
    }
    text(doc, fy(period.year), center - 12, bottom + 6, { size: 8, w: 54 })
  })
  for (const [offset, fill, label] of [[0, color.blue, 'Revenue'], [78, color.green, 'Net profit']]) {
    const legendX = width / 2 - 72 + offset
    doc.circle(legendX, 468, 3).fill(fill)
    text(doc, label, legendX + 8, 464, { size: 8, fill: color.muted, w: 70 })
  }
}

function list(doc, items, x, y, w, numbered = false) {
  items.forEach((item, index) => {
    text(doc, `${numbered ? index + 1 + '.' : '•'}  ${item}`, x, y + index * 12, { size: 8.5, w })
  })
}

function render(doc, report) {
  const { periods, metrics } = report
  const current = periods.at(-1)
  const first = periods[0]
  const debtLabel = metrics.debtChange < 0 ? 'Reduced' : metrics.debtChange > 0 ? 'Increased' : 'Unchanged'
  const favorable = metrics.revenueGrowth > 0 && metrics.profitGrowth > 0 && metrics.debtChange < 0

  doc.rect(0, 0, width, height).fill(color.black)
  doc.roundedRect(27, 10, width - 54, height - 20, 9).lineWidth(0.7).stroke(color.line)
  text(doc, 'MAKESENSE EQUITY AI · BEGINNER RESEARCH', left, 22, { size: 8, fill: color.muted })
  badge(doc, 'DEMO DATA', width - left - 65, 19, 65, false)
  text(doc, report.company, left, 40, { size: 19, bold: true })
  text(doc, `${report.symbol} · ${report.industry || 'Company research'} · Illustrative ${fy(first.year)}–${fy(current.year)}`, left, 64, { fill: color.muted, size: 8 })
  text(doc, 'A simple guide to understanding this company before considering an investment.', left, 81)

  section(doc, '01 · What does this company do?', 105)
  text(doc, report.overview, left, 135, { w: content - 12 })

  section(doc, '02 · How financially healthy is it?', 168)
  const metricsRow = [
    [`${fy(current.year)} Revenue`, amount(current.revenue), percent(metrics.revenueGrowth), metrics.revenueGrowth > 0],
    [`${fy(current.year)} Profit`, amount(current.profit), percent(metrics.profitGrowth), metrics.profitGrowth > 0],
    ['Total debt', amount(current.debt), debtLabel, metrics.debtChange < 0],
  ]
  metricsRow.forEach(([label, value, detail, positive], index) => {
    const x = left + 5 + index * content / 3
    text(doc, label, x, 200, { size: 8.5, fill: color.muted, w: content / 3 - 10 })
    text(doc, value, x, 214, { size: 12, bold: true, w: content / 3 - 10 })
    badge(doc, detail, x, 231, 68, positive)
  })
  text(doc, 'What does this tell us?', left, 253, { bold: true })
  text(doc, `Year over year, revenue changed ${percent(metrics.revenueGrowth)}, net profit ${percent(metrics.profitGrowth)}, and debt ${percent(metrics.debtChangePercent)}.`, left, 268)

  section(doc, '03 · Is the company growing?', 290)
  text(doc, 'Illustrative financial figures, INR crore.', left, 313, { size: 8, fill: color.muted })
  chart(doc, periods)
  list(doc, [
    `Revenue change from ${fy(first.year)} to ${fy(current.year)}: ${percent(change(first.revenue, current.revenue))}.`,
    `Net profit change over the same period: ${percent(change(first.profit, current.profit))}.`,
    `Latest profit margin: ${percent(metrics.profitMargin).replace('+', '')}.`,
  ], left + 5, 485, content - 10)

  section(doc, '04 · What are the positive signs and risks?', 527)
  const positives = [
    metrics.revenueGrowth > 0 && 'Growing revenue',
    metrics.profitGrowth > 0 && 'Rising net profit',
    metrics.debtChange < 0 && 'Declining debt',
  ].filter(Boolean)
  const panel = (x, fill, label, items, positive) => {
    const w = (content - 8) / 2
    doc.roundedRect(x, 554, w, 65, 6).fill(fill)
    badge(doc, label, x + 7, 560, 105, positive)
    list(doc, items, x + 9, 580, w - 18)
  }
  panel(left, color.positive, 'Positive signs', positives.length ? positives : ['No improvement in the displayed metrics'], true)
  panel(left + (content + 8) / 2, color.caution, 'Risks to investigate', ['Industry competition', 'Sustainability of growth', 'Valuation and cash flow unavailable'], false)

  section(doc, '05 · Investment Outlook', 630)
  doc.roundedRect(left, 657, content, 56, 6).fill(color.positive)
  text(doc, favorable ? 'Cautiously positive sample trend' : 'More evidence needed', left + 9, 665, { bold: true, fill: color.mint, w: content - 18 })
  text(doc, 'Assessment: Illustrated figures alone cannot support an investment decision. Check valuation, cash flow, and competitive position using company filings.', left + 9, 680, { size: 8, w: content - 18 })

  section(doc, '06 · What should a beginner check next?', 723)
  list(doc, ['Is the current share price reasonable compared with earnings?', 'Can the company maintain its profit growth?', 'How does it compare with competitors?', 'What are the major risks in its industry?'], left, 748, content, true)
  divider(doc, 799)
  text(doc, 'Method: Ratios calculated from synthetic fixture data. Outlook is rules-based, not live AI analysis. Educational example only, not investment advice.', left, 807, { size: 7, fill: color.muted })
}

module.exports = function pdfGenerator(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: 'MakeSENSE Beginner Equity Research' } })
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.once('error', reject)
    doc.once('end', () => resolve(Buffer.concat(chunks)))
    render(doc, report)
    doc.end()
  })
}
