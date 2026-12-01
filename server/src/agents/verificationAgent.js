function matches(value, numerator, denominator) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return false
  if (denominator === 0) return value === null
  if (!Number.isFinite(value)) return false
  return Math.abs(value * denominator - numerator) <= 1e-9 * Math.max(1, Math.abs(numerator))
}

module.exports = function verificationAgent({ periods: [previous, current] }, metrics) {
  const checks = {
    revenueGrowth: matches(metrics.revenueGrowth, current.revenue * 100 - previous.revenue * 100, previous.revenue),
    profitMargin: matches(metrics.profitMargin, current.profit * 100, current.revenue),
    debtToEquity: matches(metrics.debtToEquity, current.debt, current.equity)
  }

  return Object.keys(checks).filter(metric => !checks[metric])
    .map(metric => `Calculation mismatch: ${metric}`)
}
