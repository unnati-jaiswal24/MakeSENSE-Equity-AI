const PDFDocument = require('pdfkit')

const margin = 38
const palette = {
  navy: '#122940', text: '#252D35', muted: '#4F5D68', rule: '#D9E0E5',
  panel: '#F1F5F8', blue: '#345C82', green: '#276244',
  amber: '#79501F', white: '#FFFFFF',
}
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const signed = value => Number.isFinite(value) ? `${value > 0 ? '+' : ''}${number.format(value)}%` : 'Unavailable'
const amount = value => Number.isFinite(value) ? `${number.format(value)} cr` : 'Unavailable'
const fy = year => `FY ${year}`
const growth = (prior, latest) =>
  Number.isFinite(prior) && Number.isFinite(latest) && prior !== 0 ? (latest - prior) / prior * 100 : null

function text(doc, value, x, y, width, { size = 9.5, fill = palette.text, bold = false, align = 'left' } = {}) {
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(fill)
  doc.text(value, x, y, { width, align, lineGap: 1.5 })
}

function rule(doc, y) {
  doc.moveTo(margin, y).lineTo(doc.page.width - margin, y).lineWidth(0.55).stroke(palette.rule)
}

function heading(doc, label, y, width) {
  rule(doc, y)
  text(doc, label, margin, y + 8, width, { size: 11, bold: true, fill: palette.navy })
}

function shortenOverview(doc, value, width) {
  doc.font('Helvetica').fontSize(9.5)
  const words = value.trim().split(/\s+/)
  if (doc.heightOfString(value, { width, lineGap: 1.5 }) <= 27) return value
  while (words.length && doc.heightOfString(words.join(' ') + '…', { width, lineGap: 1.5 }) > 27) words.pop()
  return words.join(' ') + '…'
}

function metric(doc, x, width, label, value, detail, fill) {
  doc.rect(x, 204, width, 52).fill(palette.panel)
  text(doc, label, x + 10, 211, width - 20, { size: 9, fill: palette.muted })
  text(doc, amount(value), x + 10, 224, width - 20, { size: 15, fill: palette.navy, bold: true })
  text(doc, detail, x + 10, 242, width - 20, { size: 8.5, fill })
}

function chart(doc, periods, key, title, x, width, fill) {
  text(doc, title, x, 339, width, { size: 9.5, fill: palette.navy, bold: true })
  const values = periods.map(period => period[key]).filter(Number.isFinite)
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const target = ((high - low) || 1) / 3
  const magnitude = 10 ** Math.floor(Math.log10(target))
  const step = ([1, 2, 2.5, 5, 10].find(value => value * magnitude >= target) || 10) * magnitude
  const floor = Math.floor(low / step)
  const ceil = Math.max(Math.ceil(high / step), floor + 1)
  const left = x + 38
  const plotWidth = width - 41
  const top = 365
  const bottom = 425
  const yOf = value => bottom - (value / step - floor) / (ceil - floor) * (bottom - top)
  const zero = yOf(0)

  for (let tick = floor; tick <= ceil; tick++) {
    const y = yOf(tick * step)
    doc.moveTo(left, y).lineTo(left + plotWidth, y).lineWidth(tick === 0 ? 0.7 : 0.4).stroke(palette.rule)
    text(doc, number.format(tick * step), x, y - 4, 34, { size: 7.5, fill: palette.muted, align: 'right' })
  }

  const group = plotWidth / periods.length
  const bar = Math.min(33, group * 0.56)
  periods.forEach((period, index) => {
    const value = period[key]
    const center = left + (index + 0.5) * group
    const available = Number.isFinite(value)
    const y = available ? yOf(value) : zero
    if (available && value !== 0) {
      doc.rect(center - bar / 2, Math.min(y, zero), bar, Math.abs(y - zero)).fill(fill)
    }
    const label = available ? number.format(value) : 'N/A'
    const labelY = value < 0 && available && y + 12 <= bottom ? y + 2 : Math.min(y, zero) - 11
    text(doc, label, center - group / 2, labelY, group, { size: 8, bold: true, align: 'center' })
    text(doc, fy(period.year), center - group / 2, bottom + 6, group, { size: 8, fill: palette.muted, align: 'center' })
  })
}

function list(doc, items, x, y, width, numbered = false) {
  items.forEach((item, index) => text(doc, `${numbered ? index + 1 + '.' : '•'}  ${item}`, x, y + index * 13, width))
}

function outlookFor(metrics, synthetic) {
  if (![metrics.revenueGrowth, metrics.profitGrowth, metrics.debtChange].every(Number.isFinite)) {
    return ['Insufficient Data', 'The comparison is missing one or more inputs needed to assess the financial trend.']
  }
  if (metrics.revenueGrowth > 0 && metrics.profitGrowth > 0 && metrics.debtChange <= 0) {
    return ['Cautiously Positive', 'Revenue and net profit rose without an increase in debt. Confirm whether the improvement can continue.']
  }
  if (metrics.revenueGrowth < 0 || metrics.profitGrowth < 0 || metrics.debtChange > 0) {
    return ['Caution', 'At least one indicator weakened. Review the year-over-year changes and check what drove them.']
  }
  return ['Insufficient Data', synthetic
    ? 'The sample does not show a clear improvement across the indicators.'
    : 'The available indicators do not establish a clear financial trend.']
}

function render(doc, report) {
  const width = doc.page.width - margin * 2
  const { periods, metrics } = report
  const [first, latest] = [periods[0], periods.at(-1)]
  const period = first.year === latest.year ? fy(latest.year) : `${fy(first.year)}–${latest.year}`
  const source = report.source || 'Unavailable'
  const synthetic = report.synthetic ?? /^Synthetic fixture:/i.test(source)
  const debt = metrics.debtChange
  const debtLabel = !Number.isFinite(debt) ? 'Change unavailable' : debt < 0 ? 'Decreased' : debt > 0 ? 'Increased' : 'Unchanged'
  const cardWidth = (width - 18) / 3

  doc.rect(0, 0, doc.page.width, doc.page.height).fill(palette.white)
  doc.rect(margin, 33, width, 2).fill(palette.navy)
  text(doc, 'MAKESENSE EQUITY AI', margin, 43, width, { size: 9, bold: true, fill: palette.navy })
  if (synthetic) text(doc, 'DEMO DATA', margin, 43, width, { size: 8.5, bold: true, fill: palette.amber, align: 'right' })
  text(doc, 'BEGINNER EQUITY RESEARCH', margin, 57, width, { size: 8.5, fill: palette.blue })
  text(doc, report.company, margin, 71, width, { size: 25, fill: palette.navy, bold: true })
  text(doc, `${report.symbol} / ${report.industry || 'Industry unavailable'} / Reporting period: ${period}`, margin, 103, width, { fill: palette.muted })
  text(doc, 'A beginner’s guide to the business, its performance, and what to investigate next.', margin, 119, width)

  heading(doc, '01 — What does this company do?', 140, width)
  text(doc, shortenOverview(doc, report.overview || 'Business overview unavailable.', width), margin, 158, width)

  heading(doc, '02 — How financially healthy is it?', 185, width)
  metric(doc, margin, cardWidth, `${fy(latest.year)} revenue`, latest.revenue, `${signed(metrics.revenueGrowth)} YoY`, metrics.revenueGrowth > 0 ? palette.green : palette.text)
  metric(doc, margin + cardWidth + 9, cardWidth, `${fy(latest.year)} net profit`, latest.profit, `${signed(metrics.profitGrowth)} YoY`, metrics.profitGrowth > 0 ? palette.green : palette.text)
  metric(doc, margin + 2 * (cardWidth + 9), cardWidth, `${fy(latest.year)} total debt`, latest.debt, debtLabel, debt < 0 ? palette.green : debt > 0 ? palette.amber : palette.text)
  text(doc, 'What does this tell us?', margin, 264, width, { bold: true, fill: palette.navy })
  text(doc, `Year over year, revenue changed ${signed(metrics.revenueGrowth)}, net profit changed ${signed(metrics.profitGrowth)}, and debt change was ${signed(metrics.debtChangePercent)}. These changes describe performance, while valuation requires more evidence.`, margin, 279, width)

  heading(doc, '03 — Is the company growing?', 307, width)
  text(doc, 'INR crore / separate scales', margin, 317, width, { size: 8, fill: palette.muted, align: 'right' })
  const chartWidth = (width - 20) / 2
  chart(doc, periods, 'revenue', 'Revenue', margin, chartWidth, palette.blue)
  chart(doc, periods, 'profit', 'Net profit', margin + chartWidth + 20, chartWidth, palette.green)
  list(doc, [
    `Revenue change across the reporting period: ${signed(growth(first.revenue, latest.revenue))}.`,
    `Net profit change across the same period: ${signed(growth(first.profit, latest.profit))}.`,
    `Latest net profit margin: ${Number.isFinite(metrics.profitMargin) ? number.format(metrics.profitMargin) + '%' : 'Unavailable'}.`,
  ], margin, 448, width)

  heading(doc, '04 — What are the positive signs and risks?', 495, width)
  const signs = [
    metrics.revenueGrowth > 0 && 'Revenue rose year over year.',
    metrics.profitGrowth > 0 && 'Net profit rose year over year.',
    debt < 0 && 'Total debt fell.',
  ].filter(Boolean)
  text(doc, 'Positive signs', margin, 521, chartWidth, { bold: true, fill: palette.green })
  list(doc, signs.length ? signs : ['No improvement confirmed in these metrics.'], margin, 539, chartWidth)
  const riskX = margin + chartWidth + 20
  text(doc, 'Risks to investigate', riskX, 521, chartWidth, { bold: true, fill: palette.amber })
  list(doc, [
    debt > 0 ? 'Debt increased; check repayment capacity.' : 'Review debt and repayment capacity.',
    'Check whether earnings growth can persist.',
    'Cash flow and valuation are unavailable.',
  ], riskX, 539, chartWidth)

  heading(doc, '05 — AI Investment Outlook', 584, width)
  const [classification, explanation] = outlookFor(metrics, synthetic)
  doc.rect(margin, 608, width, 62).fill(palette.panel)
  text(doc, classification, margin + 10, 615, width - 20, { size: 12, bold: true, fill: palette.navy })
  text(doc, synthetic ? 'Rules-based demo assessment' : 'Rules-based assessment', margin + 10, 617, width - 20, { size: 8, align: 'right', fill: palette.muted })
  text(doc, explanation + ' This assessment does not include valuation or peer comparisons.', margin + 10, 634, width - 20)

  heading(doc, '06 — What should a beginner check next?', 682, width)
  list(doc, [
    'Is the share price reasonable relative to earnings?',
    'What could help or hurt future profit growth?',
    'How does the business compare with competitors?',
    'Which industry risks could affect the business?',
  ], margin, 708, width, true)

  rule(doc, 766)
  text(doc, `Source: ${source} / ${period} / ${synthetic ? 'Synthetic dataset' : 'Non-demo dataset'}`, margin, 775, width, { size: 8, fill: palette.muted, bold: true })
  text(doc, 'Method: Year-over-year growth compares with the immediately preceding fiscal year. Charts use separate scales.\nLimitations: No valuation, cash-flow, or peer analysis. For education only; not investment advice.', margin, 790, width, { size: 8, fill: palette.muted })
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
