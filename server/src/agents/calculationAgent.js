const financialMetrics = require('../calculations/financialMetrics')

module.exports = function calculationAgent({ periods: [previous, current] }) {
  return financialMetrics(previous, current)
}
