# MakeSENSE Equity AI

MakeSENSE is an academic equity-research demo for Indian listed companies. The research API supports filing-backed reports for ten companies and a clearly labeled synthetic `DEMO` fixture. A bounded Python LangGraph workflow validates filing provenance, calculates comparable metrics, and can optionally send a cited draft through Gemini Writer and Reviewer. The React app also provides local illustrative previews. The filing catalog is a fixed local dataset; there is no live filing or market-data retrieval.

## Current capabilities

- Search a filing-backed company catalog in the React/Vite frontend.
- Create an account, sign in, restore a session after reload, and sign out.
- Generate and persist private filing-backed PDF reports, with Light/Dark PDF themes.
- Review recent and saved reports from PostgreSQL; report metadata and PDF bytes are scoped to the owning user.
- Try a separate public `DEMO` PDF flow; it is synthetic and is not added to account history.
- Validate company, period, reporting basis, citation provenance, normalized amounts, and calculations in LangGraph.
- Keep missing metrics unavailable and withhold comparisons across marked comparability breaks.
- Optionally run cited Gemini Writer → deterministic claim checks → Gemini Reviewer, with at most one revision.
- Check the report and AI citations before PDF rendering; fail closed on unreviewed text or renderer errors.

The `DEMO` values are synthetic. Other backend reports use the audited filing records and sources stored in `server/fixtures/filingFinancialData.json`; this catalog is not refreshed at request time. The homepage showcase and local preview cards remain illustrative.

## Architecture

```text
React + Vite ── signup/login ── Express auth ── PostgreSQL
       │                           │               ├─ users and device sessions
       │                           │               └─ owned reports and PDF bytes
       └── protected dashboard ────┘
                    │
POST /api/research ── auth/session ── bounded Python process ── LangGraph
                                              │                  ├─ retrieve filing facts
                                              │                  ├─ calculate + verify metrics
                                              │                  └─ optional cited AI checks
                                              └─ PDFKit ◀──── document/evidence validation
```

The subprocess is limited to eight seconds in deterministic mode and 60 seconds when Gemini drafting is enabled; stdout is capped at 1 MiB and LangGraph recursion at 20 steps. Session and report ownership are enforced in Express before data is returned. See [`documentation/architecture.md`](documentation/architecture.md), [`documentation/authentication-and-4nf.md`](documentation/authentication-and-4nf.md), and [`documentation/filing-coverage.md`](documentation/filing-coverage.md).

## Technology

- Frontend: React 19, React Router, Vite, Recharts, Lucide.
- API and PDF: Node.js, Express 5, Prisma 7, PostgreSQL, PDFKit.
- Authentication: bcryptjs password hashing, signed JWT access tokens, rotating HttpOnly refresh cookies.
- Workflow: Python 3.10+ and LangGraph.
- Evaluation: pytest and a deterministic Python evaluation runner.

## Setup

Prerequisites: Node.js 20.19+ or 22.12+, PostgreSQL, Python 3.10+, pip.

Install and run the frontend:

```bash
cd client
npm ci
npm run dev
```

Install and run the API (in another terminal):

```bash
cd server
npm install
# If server/.env does not exist yet, copy .env.example to .env. Preserve an existing DATABASE_URL.
npx prisma generate
npm run migrate:deploy
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm start
```

Set `DATABASE_URL` to the local `makesense_dev` database and set `JWT_ACCESS_SECRET` in `server/.env` to at least 32 random bytes. `CLIENT_ORIGIN` must match the frontend origin. Keep `.env` out of commits and logs. `PORT` defaults to `3000`; `PYTHON_BIN` defaults to `python3`. Deterministic reports require no AI key. To enable Gemini drafts, also set `MAKESENSE_AI_DRAFT=1` and `GEMINI_API_KEY`; Gemini failures block PDF delivery. If Python uses a virtual environment, activate it or set `PYTHON_BIN` to its interpreter.

Request the sample PDF:

```bash
curl --fail -X POST http://localhost:3000/research \
  -H 'Content-Type: application/json' \
  -d '{"symbol":"DEMO"}' \
  -o DEMO-equity-research.pdf
```

`GET /api/research/companies` is public. `POST /api/research` accepts `{ "symbol": "TCS", "financialYear": 2026, "theme": "dark" }`; filing-backed generation requires a valid access token. It saves the validated PDF to the owner’s report history and returns an `X-Report-Id`. The `DEMO` sample is intentionally public and is not persisted. `theme` may be `light` or `dark`, independently of the website theme. Auth endpoints are `/api/auth/signup`, `/login`, `/refresh`, `/me`, and `/logout`; private history and PDF endpoints are under `/api/reports`. See the API/session guide in [`documentation/authentication-and-4nf.md`](documentation/authentication-and-4nf.md).

## Tests and evaluation

From the repository root, with LangGraph and pytest installed:

```bash
env MAKESENSE_AI_DRAFT=0 python3 -m pytest -q server/tests
python3 -m server.evaluation.run_evaluation
env MAKESENSE_AI_DRAFT=0 PYTHON_BIN=python3 npm --prefix server test
npm --prefix client test
npm --prefix client run build
env PYTHON_BIN=python3 npm --prefix server run test:integration
python3 -m server.evaluation.smoke_filings
npm --prefix server run report
```

The evaluation runner forces Gemini off and writes deterministic results to `server/evaluation/evaluation_results.json`. The 22-case suite includes 19 applicable checks; provider outages are N/A there because they are covered with mocked Writer/Reviewer failures in pytest. The offline smoke script checks all 10 companies across their three configured financial years. These runs do not contact Gemini or live financial APIs. See `documentation/project_audit.md` for the guardrail-to-test table and limitations.

For the Python test dependency, install `server/requirements-dev.txt` in the same virtual environment.

The integration runner reads the local `server/.env`, verifies the configured PostgreSQL host is loopback, creates/uses only `makesense_test`, applies migrations there, and runs auth/report ownership tests. It never resets `makesense_dev` and refuses hosted database URLs.

The report command builds `documentation/project_report.pdf` from the latest raw evaluation results. Frontend checks:

```bash
cd client
npm test
npm run build
```

## Project materials

- [`documentation/project_audit.md`](documentation/project_audit.md) records verified implementation, gaps, and the work checklist.
- [`documentation/project_report.md`](documentation/project_report.md) is the concise technical report; the PDF is in `documentation/project_report.pdf`.
- [`demo/demo_script.md`](demo/demo_script.md) contains a 4–6 minute walkthrough based on the current app.
- Team names and role descriptions are retained from the original README and were confirmed for inclusion by the project owner.

## Known limitations

- Financial filings are a curated local dataset, not live retrieval; future filing updates need revalidation.
- Gemini drafting is optional and disabled by default. No live Gemini evaluation has been run; tests use mocked model responses.
- Local previews and the homepage showcase are illustrative and separate from verified filing-backed PDFs.
- The deterministic narrative checks catch citations, explicit numbers, years, and trend direction; they are not a full semantic entailment system for every qualitative statement.
- Intent routing is conservative keyword logic, not a trained classifier.
- The optional smoke check verifies local catalog behavior, not that every source PDF remains available online or that filing facts are accurate beyond the existing audit.

This academic demo is for research and education, not a recommendation to buy, sell, or hold any security.
