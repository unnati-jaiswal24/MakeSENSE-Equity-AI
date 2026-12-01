function ratio(numerator, denominator) {
  return denominator === 0 ? null : numerator / denominator
}

module.exports = function financialMetrics(previous, current) {
  return {
    revenueGrowth: ratio((current.revenue - previous.revenue) * 100, previous.revenue),
    profitMargin: ratio(current.profit * 100, current.revenue),
    debtToEquity: ratio(current.debt, current.equity)
  }
}
