import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ButtonLink, CompanyCard, EmptyState, ErrorState, Footer } from './components'
import { findCompanies } from './researchService'
import { useAuth } from './AuthContext'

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
  return <AuthForm mode="signup" />
}

export function Login() {
  return <AuthForm mode="login" />
}

function AuthForm({ mode }) {
  const signup = mode === 'signup'
  const { user, signIn, signUp } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const returnPath = location.state?.from
  const destination = typeof returnPath === 'string' && returnPath.startsWith('/') && !returnPath.startsWith('//')
    ? returnPath
    : '/dashboard'

  if (user) return <Navigate to={destination} replace />

  return (
    <PublicPage
      title={signup ? 'Get Started' : 'Welcome back'}
      description={signup ? 'Create an account to generate and keep private research reports.' : 'Sign in to continue to your private research workspace.'}
    >
      <form className="card form-card auth-form" onSubmit={async (event) => {
        event.preventDefault()
        setError('')
        if (signup && password !== confirmation) {
          setError('The passwords do not match.')
          return
        }
        setLoading(true)
        try {
          if (signup) await signUp({ email, password })
          else await signIn({ email, password })
          navigate(destination, { replace: true })
        } catch (failure) {
          setError(failure.message || 'Authentication could not be completed.')
        } finally {
          setLoading(false)
        }
      }}>
        <label>
          Email address
          <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={10} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {signup && <label>
          Confirm password
          <input type="password" autoComplete="new-password" required minLength={10} maxLength={72} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        </label>}
        {error && <ErrorState>{error}</ErrorState>}
        <button className="button" type="submit" disabled={loading}>
          {loading ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
        </button>
        <p className="auth-switch">
          {signup ? 'Already have an account?' : 'New to MakeSENSE?'}{' '}
          <Link to={signup ? '/login' : '/signup'}>{signup ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </form>
      <p className="auth-sample-link">Want to explore first? <Link to="/sample">Open the public sample report</Link></p>
    </PublicPage>
  )
}
