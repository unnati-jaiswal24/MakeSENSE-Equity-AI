// Inspect the structured report before passing it to the PDF renderer.
module.exports = function pdfInspector(report) {
  const findings = []
  const [previous, current] = report.years
  if (!report.company?.trim() || !report.symbol?.trim()) findings.push('Company identity is required')
  if (!report.source?.trim()) findings.push('Source reference is required')
  if (report.currency !== 'INR' || report.unit !== 'crore') findings.push('Expected source amounts in INR crore')
  if (!Number.isInteger(previous) || current !== previous + 1) findings.push('Expected two consecutive financial years')

  if (!report.overview?.trim()) findings.push('Company overview is required')
  if (report.periods?.length !== 2 || !report.periods.every((period, index) =>
    period.year === report.years[index] && Number.isFinite(period.revenue) && Number.isFinite(period.profit)
  )) findings.push('Expected two financial periods with revenue and profit')

  if (!report.quoteDate?.trim() || report.quotes?.length !== 2 ||
      !['NSE', 'BSE'].every(exchange => report.quotes.some(quote =>
        quote.exchange === exchange && quote.identifier?.trim() &&
        Number.isFinite(quote.close) && quote.close > 0
      ))) findings.push('Expected dated mock closing prices for NSE and BSE')

  for (const metric of ['revenueGrowth', 'profitGrowth', 'profitMargin', 'debtChange', 'debtChangePercent', 'debtToEquity']) {
    const value = report.metrics[metric]
    if (value !== null && !Number.isFinite(value)) findings.push(`Invalid report metric: ${metric}`)
  }
  return findings
}
