import HeroRibbons from './HeroRibbons'
import {
  ArrowRight,
  ChartNoAxesCombined,
  FileCheck2,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonLink, Footer } from './components'
import CompanyShowcase from './CompanyShowcase'
import CompanyMarquee from './CompanyMarquee'

const features = [
  [
    ScanSearch,
    'AI-Powered Company Research',
    'Analyze company reports and disclosures.',
  ],
  [
    ChartNoAxesCombined,
    'Financial Analysis',
    'Understand growth, profitability and financial trends.',
  ],
  [
    ShieldAlert,
    'Risk Identification',
    'Discover potential financial and business risks backed by evidence.',
  ],
  [
    FileCheck2,
    'Verified Research Reports',
    'Generate structured reports with source references and validation.',
  ],
]
export default function Landing() {
  return (
    <>
      <section className="hero">
        <HeroRibbons />
        <div className="wrap hero-grid">
          <div>
            <div className="eyebrow hero-kicker">
              <span /> Equity research for NSE &amp; BSE
            </div>
            <h1>NEW TO INVESTING?</h1>
            <p>
              Understand companies and explore the world of investing with AI.
            </p>
            <div className="actions">
              <ButtonLink to="/explore-companies">Explore Companies</ButtonLink>
            </div>
          </div>
          <CompanyShowcase />
        </div>
      </section>
      <CompanyMarquee />
      <section className="section wrap">
        <div className="section-heading">
          <div className="eyebrow">Research tools</div>
          <h2>From financial reports to clear insights</h2>
        </div>
        <div className="grid-four">
          {features.map(([Icon, title, description]) => (
            <article className="card feature" key={title}>
              <span className="tile">
                <Icon size={22} />
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap section">
        <div className="final-cta">
          <h2>Your Next Research Journey Starts Here.</h2>
          <Link className="button" to="/research">
            Start Analyzing <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <Footer />
    </>
  )
}
