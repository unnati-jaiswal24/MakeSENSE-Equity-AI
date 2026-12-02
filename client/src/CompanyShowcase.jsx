import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { IncomeChart } from './charts'
import { showcaseData } from './showcaseData'

const companiesWithSampleData = showcaseData.filter(
  (entry) => Number.isFinite(entry.price) && entry.series?.length,
)
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const price = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function CompanyCard({ entry }) {
  const { company, image, imageAlt, imageCredit, imageSource, series } = entry
  const percentChange = ((entry.price - entry.previousClose) / entry.previousClose) * 100
  const firstRevenue = series[0].income
  const latestRevenue = series.at(-1).income
  const revenueGrowth = ((latestRevenue - firstRevenue) / firstRevenue) * 100
  const isPositive = percentChange >= 0

  return (
    <article className="showcase-card" aria-label={`${company.name} sample financial card`}>
      <div className="showcase-visual">
        <img
          className="showcase-image"
          src={image}
          alt={imageAlt}
          width="1280"
          height="960"
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
        <span className="showcase-sample-badge">Sample data</span>
      </div>
      <div className="showcase-copy">
        <div className="showcase-company-heading">
          <span className="showcase-mark" aria-hidden="true">{entry.mark}</span>
          <div className="showcase-company-name">
            <h2>{company.name}</h2>
            <p>NSE: {company.ticker} <span>·</span> BSE: {company.bse}</p>
          </div>
        </div>

        <div className="showcase-price-row">
          <div>
            <span className="showcase-label">Sample stock price</span>
            <strong className="showcase-price">₹{price.format(entry.price)}</strong>
          </div>
          <span className={`showcase-change ${isPositive ? 'positive' : 'negative'}`}>
            {isPositive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            {isPositive ? '+' : ''}{percentChange.toFixed(2)}%
          </span>
        </div>

        <dl className="showcase-metrics">
          <div><dt>Market cap</dt><dd>₹{inr.format(entry.marketCap)} Cr</dd></div>
          <div><dt>Revenue · {series.at(-1).year}</dt><dd>₹{inr.format(latestRevenue)} Cr</dd></div>
          <div><dt>Net profit</dt><dd>₹{inr.format(entry.profit)} Cr</dd></div>
        </dl>

        <div className="showcase-chart-section">
          <div className="showcase-chart-heading">
            <span>Revenue performance</span>
            <span>INR crore · illustrative</span>
          </div>
          <IncomeChart data={series} compact />
        </div>

        <p className="showcase-insight">
          <strong>Sample insight</strong>
          Revenue increased {revenueGrowth.toFixed(0)}% across the displayed years in this illustrative dataset.
        </p>
        <p className="showcase-data-date">Illustrative values dated {entry.date}. No live market feed or LLM analysis.</p>
        <a className="showcase-image-credit" href={imageSource} target="_blank" rel="noreferrer">
          Image: {imageCredit}
        </a>
      </div>
    </article>
  )
}

export default function CompanyShowcase() {
  const [index, setIndex] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const entry = companiesWithSampleData[index]

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', updatePreference)
    return () => preference.removeEventListener('change', updatePreference)
  }, [])

  useEffect(() => {
    if (reducedMotion || companiesWithSampleData.length < 2) return undefined
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % companiesWithSampleData.length)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [reducedMotion])

  useEffect(() => {
    const nextEntry = companiesWithSampleData[(index + 1) % companiesWithSampleData.length]
    if (!nextEntry?.image) return
    const nextImage = new window.Image()
    nextImage.src = nextEntry.image
  }, [index])

  if (!entry) return null
  return (
    <section className="showcase" aria-label="Sample company financial showcase" aria-roledescription="carousel">
      <div className="showcase-card-stage" aria-live="off">
        <CompanyCard key={entry.company.ticker} entry={entry} />
      </div>
    </section>
  )
}
