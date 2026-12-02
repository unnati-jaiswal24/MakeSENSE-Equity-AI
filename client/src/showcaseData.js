import { companies } from './researchService'

// Fictional financial scenarios remain available for the existing demo flow.
const scenarios = [
  { ticker: 'HDFCBANK', mark: 'HDFC', price: 1420.50, previousClose: 1400, marketCap: 1080000, profit: 41200, revenue: [146000, 162000, 179000] },
  { ticker: 'RELIANCE', mark: 'RIL', price: 1188.25, previousClose: 1200, marketCap: 1610000, profit: 68500, revenue: [720000, 776000, 821000] },
  { ticker: 'TCS', mark: 'TCS', price: 3485.75, previousClose: 3440, marketCap: 1260000, profit: 44700, revenue: [190000, 209000, 227000] },
]

const companyImages = {
  HDFCBANK: {
    image: '/images/head_office.jpg',
    imageAlt: 'HDFC Bank head office in Mumbai',
    imageCredit: 'HDFC Bank media kit',
    imageSource: 'https://homeloans.hdfc.bank.in/press-release/media-kit',
  },
  RELIANCE: {
    image: 'https://rilstaticasset.akamaized.net/sites/default/files/2024-02/RCP-mumbai.jpg',
    imageAlt: 'Reliance Corporate Park in Navi Mumbai',
    imageCredit: 'Reliance Industries media kit',
    imageSource: 'https://www.ril.com/news-media/resource-center/media-kit/rcp-navi-mumbai',
  },
  TCS: {
    image: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/TCS_SIPCOT_Building.jpg/1280px-TCS_SIPCOT_Building.jpg',
    imageAlt: 'TCS SIPCOT office building in Chennai',
    imageCredit: 'Naveen.kumar.kotta · Wikimedia Commons · CC BY-SA 4.0',
    imageSource: 'https://commons.wikimedia.org/wiki/File:TCS_SIPCOT_Building.jpg',
  },
  INFY: {
    image: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Infosys_Mysore_Campus.jpg/1280px-Infosys_Mysore_Campus.jpg',
    imageAlt: 'Library building at the Infosys campus in Mysore',
    imageCredit: "L'Astorina · Wikimedia Commons · CC BY 4.0",
    imageSource: 'https://commons.wikimedia.org/wiki/File:Infosys_Mysore_Campus.jpg',
  },
  ICICIBANK: {
    image: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Icici-bandra_kurla_complex.png/1280px-Icici-bandra_kurla_complex.png',
    imageAlt: 'ICICI Bank headquarters at Bandra Kurla Complex in Mumbai',
    imageCredit: 'Sumedh · Wikimedia Commons · CC BY 3.0',
    imageSource: 'https://commons.wikimedia.org/wiki/File:Icici-bandra_kurla_complex.png',
  },
  SBIN: {
    image: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/SBI_HQ_in_Mumbai.jpg/960px-SBI_HQ_in_Mumbai.jpg',
    imageAlt: 'State Bank of India headquarters at Nariman Point in Mumbai',
    imageCredit: 'Digamber · Wikimedia Commons · CC0',
    imageSource: 'https://commons.wikimedia.org/wiki/File:SBI_HQ_in_Mumbai.jpg',
  },
}

const scenariosByTicker = new Map(scenarios.map(({ ticker, revenue, ...sample }) => [
  ticker,
  {
    ...sample,
    date: '2025-03-31',
    series: revenue.map((income, index) => ({ year: 'FY' + (23 + index), income })),
  },
]))

export const showcaseData = companies.map((company) => ({
  company,
  ...companyImages[company.ticker],
  ...scenariosByTicker.get(company.ticker),
}))
