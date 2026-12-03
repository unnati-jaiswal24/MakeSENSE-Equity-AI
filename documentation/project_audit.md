# MakeSENSE Equity AI: guardrails and evaluation audit

Audit date: 2026-12-03. Scope: the React Research form, Express research endpoints, Python LangGraph workflow, local filing fixtures, optional Gemini Writer/Reviewer, document check, and PDFKit output. The backend supports ten filing-backed companies plus the synthetic DEMO sample.

## Authentication and report ownership

- Signup normalizes email and bcrypt-hashes the password; PostgreSQL enforces unique email. Login errors are generic and authentication routes are rate-limited.
- A signed 10-minute JWT carries user and session IDs and is checked against the active PostgreSQL session on every protected request. React keeps the access token in memory; a rotating HttpOnly refresh cookie restores a session after reload. Refresh token hashes, usage state, and expiration are stored per device; concurrent attempts are atomic and reuse revokes that session.
- `GET /api/research/companies` and the synthetic `DEMO` PDF remain public. Filing-backed generation requires authentication, then persists the validated PDF and metadata to the authenticated owner. History, saved-state changes, report details, and direct PDF downloads all query by report ID and session owner. Missing and foreign report IDs return 404.
- Dashboard totals, Recent Analyses, and Saved Reports are API-backed. Old browser previews are not copied into account history. The private report PDF is stored as PostgreSQL bytes.
- CORS uses an exact origin allow-list. Refresh/logout require a matching `Origin`; refresh cookies are HttpOnly and SameSite=Lax (Secure in production). See [`authentication-and-4nf.md`](authentication-and-4nf.md) for the schema diagram, candidate keys, FDs, MVD/4NF reasoning, and token flow.
- The follow-up migration `20261203130000_session_refresh_history_and_saved_reports` decomposes refresh-token history into one row per issued token and adds account timestamps/saved state. Prisma 7 generates a CommonJS client for Express.
- `npm run test:integration` validates only loopback PostgreSQL URLs, creates/uses `makesense_test`, applies migrations, and runs auth/ownership tests. It does not reset or migrate `makesense_dev`.

## Guardrails and Evaluations

| Guardrail | Where it runs | What it checks | Failure behavior | Regression test |
|---|---|---|---|---|
| Request size and JSON shape | `server/src/app.js`, `researchRoutes.js` | Strict JSON, 8 KiB limit, symbol/query types, four-digit integer year, `light`/`dark` PDF theme | 400 for malformed/invalid input; 413 for oversized body | `server/tests/api.test.js`: malformed JSON, oversized body, invalid symbol/year/theme |
| Company and year selection | `server/langgraph/graph.py:retrieve_company`, `filing_data.py` | Catalog symbol exists and selected ending year has supported data | Structured error; no report or PDF | `server/tests/test_graph.py`; `api.test.js`: unknown company/year |
| Filing provenance | `server/langgraph/filing_data.py:load_company` | Each numeric fact matches company ID, fiscal year end, consolidated basis, INR, HTTPS source, locator, label, and normalized amount; missing values require a reason | Loader rejects the filing and graph stops before report generation | `server/tests/test_filing_integrity.py`; `server/evaluation/smoke_filings.py` |
| Calculation and comparability | `graph.py:filing_metrics`, `verify_report` | Adjacent-year YoY uses the prior fiscal year; two-year change is separately calculated; breaks suppress affected comparisons; zero denominators/missing prior values remain `null` | Required latest income/profit missing: no report. Non-required missing metrics or a broken comparison: report may continue with unavailable metrics | `server/tests/test_graph.py`, `test_ai_guardrails.py`; evaluation cases for missing denominator and HDFC merger break |
| Draft citations and claim checks | `graph.py:review_report`, `draft_validation.py` | Unique supplied citations, same company and selected periods, verified basis/source, supported numbers/years, trend direction, and instruction-like or disallowed claims | Local check requests one revision; a second rejection blocks AI text and the PDF | `server/tests/test_ai_guardrails.py`: fabricated figure, wrong trend, missing citation, mixed company/year, and injected instructions |
| Model Reviewer and revision bound | `llm_reviewer.py`, `graph.py:review_report` | Reviewer response schema/verdict; the reviewer cannot override local rejection; one revision maximum | Timeout, malformed response, rejection after one revision, or provider error fails closed with a safe API error; no AI narrative reaches PDF | `server/tests/test_ai_guardrails.py`: mocked reviewer pass/revise, timeout, malformed output |
| Deterministic mode | `graph.py:draft_report` | With `MAKESENSE_AI_DRAFT` disabled, no Gemini call is made and the verified rules-based report remains available | Deterministic report continues; no AI narrative is labeled as generated | `server/tests/test_ai_guardrails.py`: Gemini-disabled path |
| Document/evidence validation | `documentCheckAgent.js`, `pdfInspector.js` | Report fields and, when present, AI evidence IDs, company, year, basis, locator, and source URL | HTTP 422 before renderer; no PDF attachment | `server/tests/pdfInspector.test.js`, `researchRoutes.test.js` |
| Workflow and renderer failures | `researchWorkflow.js`, `researchRoutes.js` | Python subprocess timeout/output cap, workflow status, PDF renderer completion | Safe 503 JSON response; no partial/false PDF download; server logs error class only | `server/tests/researchRoutes.test.js`; subprocess caps are code-reviewed, not waited out in tests |
| Frontend recovery and selection | `Workspace.jsx`, `researchApi.js` | Loading disables duplicate clicks; keyed company/year panel aborts on replacement; response checks abort before state update; PDF theme is separate from site theme | Obsolete response is ignored; actionable API errors remain retryable | `client/src/researchApi.test.js`: cancellation; `server/tests/api.test.js`: selected year and separate PDF themes |
| One-page PDF output | `pdfGenerator.js` and API route | A4 media box, one page, citations/theme-specific filename, valid response type | Renderer errors return JSON error instead of attachment | `server/tests/api.test.js`: public DEMO themes; `auth.integration.js`: stored filing-backed PDF and owner download |

### Failure and fallback behavior

- Invalid requests, unknown companies/years, invalid filing provenance, verifier mismatches, missing required latest revenue/profit, and document-check failures block the PDF.
- Missing non-critical figures, zero denominators, missing historical comparatives, and flagged merger/restatement comparisons remain unavailable rather than being replaced with zero. The report may continue if the required latest income and profit facts are present.
- When Gemini is disabled, the deterministic report is the normal mode. When Gemini is enabled, writer/reviewer timeouts, malformed output, unsupported claims, missing citations, or an unresolved revision block the PDF. There is no silent AI-to-deterministic fallback.
- Express has an 8-second subprocess limit in deterministic mode and 60 seconds in AI mode, plus a 1 MiB stdout cap. Process and PDF errors return a generic 503; no partial PDF is sent. API logs retain only the error class, not provider text or credentials.
- The Writer and Reviewer receive source material as data and are instructed to ignore embedded instructions. A local check also rejects common instruction-injection wording in the produced takeaway.

### Repeatable test commands and current results

Run from the repository root. Set `PYTHON_BIN` to the interpreter where `server/requirements.txt` and `requirements-dev.txt` are installed if it is not `python3`.

```bash
env MAKESENSE_AI_DRAFT=0 python3 -m pytest -q server/tests
env MAKESENSE_AI_DRAFT=0 PYTHON_BIN=python3 npm --prefix server test
npm --prefix client test
env PYTHON_BIN=python3 npm --prefix server run test:integration
python3 -m server.evaluation.run_evaluation
python3 -m server.evaluation.smoke_filings
```

Latest verified run: 36 Python tests passed; 23 server/API tests passed; 13 frontend tests passed; the isolated PostgreSQL integration test passed after applying both migrations to `makesense_test`. The deterministic evaluation passed 19/19 applicable cases out of 22 total (3 live integration-outage cases are not evaluated by that offline runner) with 100% expected-intent routing and 6.097 ms mean in-process graph latency. The separate offline smoke check passed all 30 company-year pairs across ten companies.

Writer/Reviewer outcomes in pytest use mocked Python functions; the API tests explicitly set `MAKESENSE_AI_DRAFT=0`. The evaluation runner also forces deterministic mode. No test or live evaluation called Gemini or a financial API, and no live Gemini quality result is claimed.

### Remaining gaps

- Filing facts are curated local records; the application does not refresh or re-fetch issuer documents at request time. Smoke success does not revalidate source URLs or independently audit the stored values.
- Draft validation checks explicit citations, numbers, years, financial trend direction, instruction patterns, and selected unsupported language. It is not a general semantic entailment system; subtle unsupported qualitative statements may require a stronger rule engine or independent fact-grounding model.
- The frontend test exercises AbortSignal propagation. The keyed component and stale-response check are inspected in source, but there is no browser-level test that changes company/year during a live request.
- Gemini tests mock timeouts, malformed output, revisions, and review outcomes. Provider authentication, service latency, and real model grounding have not been tested live.
- These checks establish behavior against the local dataset; they do not establish investment advice quality or current market accuracy.
