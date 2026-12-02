import { useState } from 'react'
import { ButtonLink, CompanyCard, EmptyState, Footer } from './components'
import { findCompanies } from './researchService'

function PublicPage({ title, description, children }) {
  return <>
    <section className="wrap section public-page">
      <header className="section-heading">
        <h1>{title}</h1>
        <p>{description}</p>
      </header>
      {children}
    </section>
    <Footer />
  </>
}

export function ExploreCompanies() {
  const [query, setQuery] = useState('')
  const companies = findCompanies(query)
  return (
    <PublicPage title="Explore Companies" description="Find an Indian listed company and open its research workspace.">
      <label className="directory-search">
        Search by company name or NSE/BSE ticker
        <input
          type="search"
          aria-label="Search companies by name, NSE ticker, or BSE code"
          placeholder="Try HDFC Bank, TCS, or 500180"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {companies.length ? (
        <div className="grid-three" aria-live="polite" aria-label={`${companies.length} matching companies`}>
          {companies.map((company) => <CompanyCard key={company.ticker} company={company} />)}
        </div>
      ) : <EmptyState title="No matching companies"><p>Try a company name, ticker, or BSE code.</p></EmptyState>}
    </PublicPage>
  )
}

const steps = [
  ['Select a company', 'Choose a listed company, reporting period, and financial reporting basis.'],
  ['Collect and analyze', 'Compare financial periods and review the company’s business and risks.'],
  ['Verify findings', 'The workflow checks calculations and report content before rendering a PDF.'],
  ['Review your report', 'Read the results and review their source references when available. Previews use illustrative figures.'],
]

export function HowItWorks() {
  return (
    <PublicPage title="How It Works" description="From company selection to a structured equity research report.">
      <ol className="grid-four steps">
        {steps.map(([title, description], index) => (
          <li className="card feature" key={title}>
            <span className="step-no" aria-hidden="true">{index + 1}</span>
            <h2>{title}</h2><p>{description}</p>
          </li>
        ))}
      </ol>
    </PublicPage>
  )
}

export function About() {
  return (
    <PublicPage title="About MakeSENSE" description="MakeSENSE Equity AI helps beginners understand listed Indian companies.">
      <div className="card feature">
        <h2>Research with context</h2>
        <p>MakeSENSE brings financial comparisons, plain-language explanations, and a verification workflow into one research workspace. The current company previews use illustrative financial data for education.</p>
      </div>
    </PublicPage>
  )
}

export function Signup() {
  return (
    <PublicPage title="Get Started" description="Explore the research workflow in the sample workspace.">
      <div className="card feature">
        <h2>Try a sample report</h2>
        <p>Account registration is unavailable in the sample workspace. You can explore companies and save sample reports in this browser.</p>
        <ButtonLink to="/dashboard">Open research workspace</ButtonLink>
      </div>
    </PublicPage>
  )
}
