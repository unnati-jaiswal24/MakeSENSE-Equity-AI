# MakeSENSE Equity AI - Technical Project Report

**Problem.** Indian-equity research often requires a reader to combine company and financial information, calculate ratios, and check the source behind each number. MakeSENSE is an academic demo for learners and early-stage researchers. Its current purpose is to show a transparent, checked report workflow. It does not yet address live market data, broad company coverage, or individualized recommendations. All report endpoint values are synthetic.

**Implemented system.** The presentation layer is React 19/Vite. Company discovery and local previews use illustrative/local data. A separate Research workspace action calls the existing `POST /research` endpoint for the supported synthetic `DEMO` PDF and presents open/download links. Express launches a bounded Python subprocess running a typed LangGraph `StateGraph`. Conditional routing validates input, classifies supported company research, reads the `DEMO` JSON fixture, calculates revenue growth, profit growth, profit margin, debt change, debt change percentage and debt-to-equity, and independently checks calculations and source identity. JavaScript document checks run before PDFKit renders a one-page beginner research sheet. There is no LLM provider, live API, database, checkpoint store, or external tool in the current build; the PDF labels its outlook as insufficient data and says no LLM interpretation was performed.

**Guardrails.** JSON bodies are capped at 8 KiB; graph text and symbol lengths and symbol characters are validated. Unsupported investment advice and comparisons stop before data retrieval. Unknown companies, incomplete financial periods and source mismatches stop report generation. Zero denominators become unavailable metrics. The API subprocess has an 8-second timeout and a 1 MiB output cap; LangGraph recursion is limited to 20 steps. The fixture source is labeled synthetic in the PDF. The graph is currently acyclic, so retry logic is unnecessary; no claim is made about LLM or external API recovery.

**Evaluation.** A deterministic 16-case JSON set covers valid research, financial calculations, unknown and malformed input, unsupported advice/comparison, missing metrics, conflicting source identity, oversized input and repeated requests. Thirteen cases are executable against the current code and three external API/LLM/tool outage cases are not applicable because those integrations do not exist. In the recorded run on 2026-12-02, all 13 applicable cases passed (100%). Intent routing accuracy was 100% for expected-intent cases. Mean in-process graph evaluation latency was 3.154 ms; it excludes Python process startup, HTTP and PDF rendering. Fourteen Python tests, five Express integration tests, and nine frontend API/search/preview tests passed. The Express tests include a generated PDF smoke test. These results measure deterministic behavior only, not financial accuracy against real markets or LLM groundedness. Raw graph results: `server/evaluation/evaluation_results.json`.

| Metric | Calculation | Measured result |
|---|---|---:|
| Workflow case pass rate | passing applicable cases / applicable cases | 13 / 13 = 100% |
| Intent routing accuracy | correct expected-intent cases / applicable cases with expected intent | 100% |
| Mean graph latency | mean local graph evaluation duration, ms | 3.154 ms |
| API / LLM / external-tool outage recovery | not measured; integrations absent | N/A |

**Team contributions.** Names and role descriptions below are retained from the project README and confirmed for inclusion by the project owner; this report does not independently audit individual commit history.

| Team member | Responsibilities | Contributions |
|---|---|---|
| Unnati Jaiswal | Agent orchestration, workflow and backend | Workflow and backend implementation |
| Vani Bansal | Financial data acquisition, normalization and data model | Data model and acquisition/normalization work |
| Sumayya Khan | Financial calculations and competitor analysis | Calculation and competitor analysis work |
| Prachi Chaurasiya | Verification, report generation and frontend | Verification, report and frontend work |

**Limitations and next steps.** The backend supports only a synthetic `DEMO` fixture. Local previews remain separate from the explicit backend PDF action. There is no implemented company comparison, natural-language company resolution, LLM, verified financial source, external data tool, or live timestamp. Add licensed data and source timestamps before making factual research claims; then test conflicts, outages and answer grounding against those real integrations. A demo script is prepared, but the project owner confirmed that no recording is available.
