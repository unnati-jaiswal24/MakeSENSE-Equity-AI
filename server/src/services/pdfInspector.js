// Inspect the structured report before passing it to the PDF renderer.
module.exports = function pdfInspector(report) {
  const findings = []
  const [previous, current] = report.years
  if (!report.company?.trim() || !report.symbol?.trim()) findings.push('Company identity is required')
  if (!report.source?.trim()) findings.push('Source reference is required')
  if (report.currency !== 'INR' || report.unit !== 'crore') findings.push('Expected source amounts in INR crore')
  if (!Number.isInteger(previous) || current !== previous + 1) findings.push('Expected two consecutive financial years')

  for (const metric of ['revenueGrowth', 'profitMargin', 'debtToEquity']) {
    const value = report.metrics[metric]
    if (value !== null && !Number.isFinite(value)) findings.push(`Invalid report metric: ${metric}`)
  }
  return findings
}
