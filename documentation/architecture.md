# System architecture

The React application supports informational pages and local demo previews. A separate action in the Research workspace requests the supported synthetic `DEMO` PDF from the Express endpoint. Local company previews do not call the API and are labeled as mock data.

The graph uses a `TypedDict` state and conditional edges. Supported requests traverse validation, keyword intent classification, local fixture retrieval, metric calculation, and final verification. Unsupported requests terminate after classification; unknown symbols stop after retrieval. No LLM, external financial API, database, or checkpoint store is configured. The graph is acyclic and called with a recursion limit of 20.

The Express adapter launches `server/langgraph/cli.py`, limits execution to 8 seconds and output to 1 MiB, and converts the validated graph report to a PDF after a separate document-content check. The frontend `researchApi.js` posts `{symbol, query}` to the existing `/research` endpoint, validates the PDF response signature, and exposes open/download actions. Vite proxies that path to the backend during development; production hosting must provide a same-origin proxy. The report values come exclusively from the clearly labeled synthetic fixture.

## Existing tools

- Fixture reader: reads one JSON fixture, `DEMO` only.
- Metric calculator: computes revenue growth, profit growth, net profit margin, debt change, debt change percentage, and debt-to-equity.
- Arithmetic/source verifier: independently checks formulas and source identity.
- Document validator: checks report shape and required fields before PDF rendering.
- PDF generator: uses PDFKit to render the report.

API/LLM failures, source timestamps, live data, and investment interpretation are not implemented and are not claimed by the evaluation.
