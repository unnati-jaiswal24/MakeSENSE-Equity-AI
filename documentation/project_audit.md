# MakeSENSE Equity AI: implementation audit

Audit date: 2026-12-02. Scope: repository source and configuration, excluding generated dependencies and build output.

## Verified architecture

| Layer | Implemented behavior |
|---|---|
| Frontend | React 19/Vite single-page app with public company information pages and a demo workspace. `researchService.js` stores report previews and saved IDs in `localStorage`; a separate `researchApi.js` action calls the Express API to retrieve the supported synthetic PDF. |
| API | Express 5 exposes `POST /research`; it validates request types and body size, then invokes a Python workflow subprocess. |
| Workflow | Added code-based Python LangGraph `StateGraph` with typed state, conditional routing, and an acyclic path: input validation → intent classification → fixture retrieval → calculations → independent arithmetic/source verification. It is bounded by a 20-step graph recursion limit and an 8-second Express subprocess timeout. |
| Data | The API loads one local synthetic `DEMO` record from `server/fixtures/companyFinancialData.json`. No market feed, annual-report service, database, external financial source, or LLM provider is configured. |
| Analysis | Revenue growth, profit growth, profit margin, debt change, debt change percentage, and debt-to-equity are derived from the two fixture periods. The verifier independently recomputes those formulas. |
| Report | JavaScript document validation checks identity, periods, source, units, quotes, and metric types; PDFKit renders a one-page beginner research sheet with a synthetic-data disclaimer and transparent no-LLM limitation. |
| Errors | Graph handles invalid and unsupported input, unknown fixture symbols, missing/malformed metrics, and source mismatch. Express applies JSON parsing limits and returns bounded JSON errors. |

## Previously present, now clarified

The initial README described an eight-stage autonomous multi-agent workflow and broad external financial retrieval. Those capabilities were not present in the inspected source. It also listed team attributions without supporting contribution records. Current documentation corrects those claims and marks the attributions unverified pending team confirmation.

## Tools and integrations

| Tool/integration | Purpose and input | Output/source | Error handling | Test status |
|---|---|---|---|---|
| Local fixture retrieval | Normalized symbol | JSON fixture file, only `DEMO` | Graph returns unavailable/error; malformed/missing file is handled | Workflow tests and evaluation run |
| Financial metric calculation | Two periods of revenue, profit, debt, equity | Growth %, profit margin %, debt/equity ratio | Rejects missing/malformed values; zero denominators become unavailable (`null`) | Unit tests and evaluation run |
| Metric/source verifier | Report and derived metrics | Findings or pass | Blocks conflicting source identity and mismatched arithmetic | Unit tests and evaluation run |
| Document check | Structured report | Pass/findings before rendering | HTTP 422 on failure | Reached by Express integration test |
| PDFKit renderer | Validated report | One-page A4 PDF buffer | Express returns generic 503 on rendering/workflow errors | One-page structure checked by Express integration test and rendered for visual inspection |
| LLM / external APIs | None implemented | None | Not applicable | Not applicable |

## Risks and failure points

- Data is fictional, single-company, and not timestamped as a market observation. It must never be described as verified/live financial information.
- The frontend's company directory and local preview generation use illustrative/local data; the backend PDF action is a separate synthetic fixture flow.
- Intent classification is a small keyword gate; unsupported/ambiguous language is not handled by an LLM.
- Python LangGraph is a required runtime dependency for the Express report route. If unavailable, the API fails closed with 503.
- No database, authentication, secret store, or third-party API credentials exist in this repository.
- The Express-to-Python process is bounded by wall time and output bytes, but it does not yet implement retries because the local workflow has no transient external calls.

## Security and guardrails

- JSON request limit: 8 KiB; symbol and query type/length/character validation occurs in the API/graph.
- Python child process gets an 8-second timeout and output cap; caller receives generic error text rather than environment details.
- Graph recursion limit: 20; current graph is acyclic and has no retry loop.
- Only the known synthetic fixture is returned. No fallback invents a company or missing metric.
- Data source is checked against the fixture label; derived calculations are independently recomputed.
- The report marks fixture values as fictional. No claim of live market pricing is supported.

## Implementation checklist

- [x] Inventory frontend, backend, fixture, API routes, graph, integrations, error handling, and existing test setup.
- [x] Add typed LangGraph workflow and connect the existing Express report endpoint.
- [x] Add bounded input/process execution and financial/source checks.
- [x] Add the frontend API layer for the supported backend PDF flow with loading/error/download handling.
- [x] Add reproducible Python workflow tests, Express endpoint tests, and a JSON evaluation set/runner.
- [x] Document the actual architecture, workflow and demo steps.
- [x] Generate the concise report and submission archive.
- [ ] Confirm team member contributions and provide/approve a real demo recording (external information/media not present in repository).

## Gaps before a production-grade research product

Live or licensed financial data with source timestamps; reliable source citation and conflict policy; natural-language/ambiguous-company resolution; comparison graph; provider integration and bounded LLM failure tests; persistence/authentication; recorded demo video.
