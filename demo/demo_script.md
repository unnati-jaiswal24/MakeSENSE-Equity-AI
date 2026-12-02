# Demo walkthrough (4-6 minutes)

This script demonstrates only behavior that exists in the repository. Use the current app and backend; do not present preview values or the fixture PDF as live market information. No video recording is included.

## Prepare

1. Install/run the client and server using the root README.
2. Open the Vite URL and keep a terminal visible for the API request.
3. Ensure Python has LangGraph installed and `PYTHON_BIN` points to that interpreter if needed.
4. Use the synthetic `DEMO` fixture for the PDF example.

## Recording sequence and talking points

**0:00-0:35 - Problem and scope.** “MakeSENSE is an academic equity research demo. The current report workflow shows how input validation, calculated metrics, independent checks and report generation can be composed. It uses synthetic data, so it is not a market data product or investment adviser.”

**0:35-1:20 - Homepage and company directory.** On the homepage, observe the single company card rotate every three seconds and the image marquee scroll. Point out the company metrics and insights are sample-derived, not live or LLM-generated. On Explore Companies, search by a company name and ticker, then enter an unmatched term to show the empty state.

**1:20-2:05 - Local research preview.** Open `/dashboard`, then the Company Research workspace. Try submitting without a selected company to show native form validation, then create a preview for a company in the directory. Explain that it is stored in browser `localStorage`, records a creation date, and is not sent to LangGraph. The preview cannot download a PDF.

**2:05-3:20 - Actual LangGraph/API path.** Open the Research workspace at `/research` and click **Generate backend sample PDF**. Wait for the status message, then use **Open PDF** or **Download PDF**. This action sends the existing `{symbol: "DEMO"}` request through the Vite proxy to the Express API. Explain that the endpoint runs the bounded Python graph, returns a PDF only after its calculation/source and document checks, and uses synthetic sample values. If demonstrating from a terminal instead, run:

```bash
curl -X POST http://localhost:3000/research \
  -H 'Content-Type: application/json' \
  -d '{"symbol":"DEMO"}' -o /tmp/DEMO-equity-research.pdf
```

Explain that Express starts the bounded Python CLI; LangGraph validates and routes the symbol, loads the local fixture, calculates revenue growth (20%), profit margin (15%) and debt-to-equity (0.40x), verifies them, then hands the report to the document checker and PDF generator. Open the saved PDF and point out its fictional-data label and source.

**3:20-4:10 - Guardrail cases.** Run unknown-company and unsupported-comparison requests:

```bash
curl -i -X POST http://localhost:3000/research -H 'Content-Type: application/json' -d '{"symbol":"UNKNOWN"}'
curl -i -X POST http://localhost:3000/research -H 'Content-Type: application/json' -d '{"symbol":"DEMO","query":"Compare DEMO with another company"}'
```

Expected: unknown symbol returns 404; unsupported comparison returns 422 before PDF generation. Mention empty/malformed and oversized JSON tests, plus stop-on-missing-data/source mismatch tests.

**4:10-5:10 - Architecture and evaluation.** Show `documentation/architecture_diagram.mmd` and `documentation/workflow_diagram.mmd`. Run `python3 -m server.evaluation.run_evaluation`; report the measured result in `server/evaluation/evaluation_summary.md` and explain that API/LLM outage cases are N/A because those integrations are absent. The test set currently measures deterministic workflow guards, not live-data factuality.

**5:10-5:35 - Close and limitations.** Summarize the next steps: connect the UI to the report endpoint, add an approved financial data source with dates/citations, extend company coverage, then evaluate those integrations. State again that the current fixture is synthetic.

## Sample queries and expected behavior

| Request | Expected behavior |
|---|---|
| `{"symbol":"DEMO"}` | Three-page PDF from the synthetic fixture |
| `{"query":"Research DEMO financial metrics"}` | Same checked synthetic report |
| `{"symbol":"UNKNOWN"}` | Structured 404; no invented data |
| `{"symbol":"DEMO","query":"Compare DEMO with another company"}` | Structured 422; comparison unsupported |
| Empty request | Structured 400 |

The API/LLM failure demonstration is intentionally omitted because no such integration exists. The local Python graph/metric/source failure guards are covered by the test suite.
