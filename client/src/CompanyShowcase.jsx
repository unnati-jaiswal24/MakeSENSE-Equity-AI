import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Pause, Play } from 'lucide-react'
import { IncomeChart } from './charts'
import { showcaseData } from './showcaseData'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })
const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const signed = new Intl.NumberFormat('en-IN', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})

export default function CompanyShowcase() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % showcaseData.length), 3000)
    return () => window.clearInterval(timer)
  }, [paused])

  const { company, mark, price, previousClose, marketCap, profit, date, series } = showcaseData[index]
  const change = (price - previousClose) / previousClose
  const Direction = change < 0 ? ArrowDownRight : ArrowUpRight
  const revenue = series.at(-1).income
  const growth = (revenue - series.at(-2).income) / series.at(-2).income

  return (
    <section className="preview card showcase" aria-label="Company showcase" aria-roledescription="carousel">
      <div className="showcase-controls">
        <span className="pill">Sample Data</span>
        <button
          className="icon-button showcase-toggle"
          type="button"
          aria-label={paused ? 'Play company rotation' : 'Pause company rotation'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      </div>
      <div className="showcase-frame" key={company.ticker} aria-live={paused ? 'polite' : 'off'}>
        <div className="showcase-identity">
          <span className="showcase-mark" aria-hidden="true">{mark}</span>
          <div><h2>{company.name}</h2><p>NSE: {company.ticker}</p></div>
        </div>
        <div className="showcase-price">
          <strong>{money.format(price)}</strong>
          <span><Direction size={16} aria-hidden="true" />{signed.format(change)}</span>
        </div>
        <p className="showcase-date">Simulated close · <time dateTime={date}>{dateFormat.format(new Date(date))}</time></p>
        <dl className="preview-metrics">
          <div><dt>Market cap</dt><dd>₹{whole.format(marketCap)} cr</dd></div>
          <div><dt>Revenue</dt><dd>₹{whole.format(revenue)} cr</dd></div>
          <div><dt>Net profit</dt><dd>₹{whole.format(profit)} cr</dd></div>
        </dl>
        <div className="chart-heading"><strong>Sample revenue</strong><span>INR crore</span></div>
        <IncomeChart data={series} compact />
        <div className="preview-insight">
          <p>Sample insight: Revenue rose {signed.format(growth).replace('+', '')} from FY24 to FY25 in this scenario.</p>
        </div>
      </div>
    </section>
  )
}
