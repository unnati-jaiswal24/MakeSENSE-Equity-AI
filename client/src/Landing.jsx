import HeroRibbons from './HeroRibbons'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  FileCheck2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonLink, CompanyCard, Footer } from './components'
import { IncomeChart } from './charts'
import { companies, demoSeries } from './researchService'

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
const process = [
  [
    'Select a company',
    'Find an Indian listed company and choose the financial period.',
  ],
  [
    'Collect and analyze',
    'Gather financial information and compare reported performance.',
  ],
  [
    'Verify findings',
    'Check calculations, source references and report content.',
  ],
  [
    'Generate your report',
    'Review the results in a structured research report.',
  ],
]

function DashboardPreview() {
  return (
    <div className="preview card overflow-hidden">
      <div className="preview-head">
        <div>
          <div className="eyebrow">Report preview</div>
          <h2>Meridian Demo Co.</h2>
        </div>
        <span className="pill">Illustrative</span>
      </div>
      <div className="preview-metrics">
        <div>
          <span>Total income</span>
          <strong>₹120 cr</strong>
        </div>
        <div>
          <span>Net profit</span>
          <strong>₹18 cr</strong>
        </div>
        <div>
          <span>Income growth</span>
          <strong className="positive">
            <ArrowUpRight size={15} /> 20%
          </strong>
        </div>
      </div>
      <div className="chart-heading">
        <strong>Total income</strong>
        <span>INR crore</span>
      </div>
      <IncomeChart data={demoSeries} compact />
      <div className="preview-insight">
        <BookOpen size={19} />
        <div>
          <strong>Example insight</strong>
          <p>
            Income and profit both rose 20% in this sample. The profit margin
            stayed at 15%.
          </p>
        </div>
      </div>
    </div>
  )
}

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
            <h1>
              Research Smarter. Understand Better. Invest Informed.
            </h1>
            <p>
              Analyze companies, understand financial performance, uncover
              potential risks and explore evidence-backed insights — all in one
              place.
            </p>
            <div className="actions">
              <ButtonLink to="/research">Start Research</ButtonLink>
              <ButtonLink to="/#companies" secondary>
                Explore Companies
              </ButtonLink>
            </div>
          </div>
          <DashboardPreview />
        </div>
      </section>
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
      <section className="section band" id="how-it-works">
        <div className="wrap">
          <div className="section-heading">
            <div className="eyebrow">How it works</div>
            <h2>Four steps to a research report</h2>
          </div>
          <ol className="grid-four steps">
            {process.map(([title, description], index) => (
              <li key={title}>
                <span className="step-no">{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section wrap" id="companies">
        <div className="section-heading">
          <div className="eyebrow">Company directory</div>
          <h2>Explore Indian companies</h2>
          <p>
            Choose a company to preview the research workflow using illustrative
            data.
          </p>
        </div>
        <div className="grid-three">
          {companies.map((company) => (
            <CompanyCard company={company} key={company.ticker} />
          ))}
        </div>
      </section>
      <section className="section band" id="about">
        <div className="wrap why-grid">
          <div>
            <div className="eyebrow">Why MakeSENSE</div>
            <h2>Understand the evidence behind each finding</h2>
          </div>
          <ul>
            {[
              'Evidence-backed insights',
              'Transparent financial calculations',
              'Independent verification',
              'Clear explanations for beginners',
            ].map((item) => (
              <li key={item}>
                <ShieldCheck size={20} />
                {item}
              </li>
            ))}
          </ul>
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
