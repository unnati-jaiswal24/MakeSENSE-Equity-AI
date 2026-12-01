const PDFDocument = require('pdfkit')

function format(value, suffix) {
  return value === null ? 'Unavailable' : `${value.toFixed(2)}${suffix}`
}

module.exports = function pdfGenerator(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument()
    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.once('error', reject)
    doc.once('end', () => resolve(Buffer.concat(chunks)))

    const [previous, current] = report.years
    doc.fontSize(20).text(`${report.company} (${report.symbol})`)
    doc.moveDown().fontSize(12).text(`Periods: FY${previous} and FY${current}`)
    doc.text(`Source amounts: ${report.currency} ${report.unit}`)
    doc.moveDown().text(`Revenue growth: ${format(report.metrics.revenueGrowth, '%')}`)
    doc.text(`FY${current} net profit margin: ${format(report.metrics.profitMargin, '%')}`)
    doc.text(`FY${current} debt-to-equity: ${format(report.metrics.debtToEquity, 'x')}`)
    doc.moveDown().text(`Source: ${report.source}`)
    doc.text('Academic demonstration using synthetic financial data.')
    doc.end()
  })
}
