const fixture = require('../../fixtures/companyFinancialData.json')

module.exports = function researchAgent(symbol) {
  return symbol === fixture.symbol ? structuredClone(fixture) : null
}
