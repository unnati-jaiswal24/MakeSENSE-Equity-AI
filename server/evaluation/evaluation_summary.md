# Deterministic workflow evaluation

Executed: 2026-12-02T21:06:08.216000+00:00
Test set: 18 cases (15 applicable, 3 not applicable).
Configuration: LangGraph 1.2.14; local deterministic fixture; no LLM or external data APIs.

## Measured results

- Workflow case pass rate: 15/15 = 100.0%.
- Intent routing accuracy on cases with an expected intent: 100.0%.
- Mean workflow evaluation latency: 2.886 ms (in-process deterministic graph; excludes Express/Python startup and PDF rendering).
- API outage, LLM outage, and external-tool outage cases: not applicable; those integrations are not implemented.

This is a small deterministic behavior check, not evidence of live-data accuracy, LLM groundedness, or financial advice quality. Raw per-case results are in `evaluation_results.json`; rerun with `python3 -m server.evaluation.run_evaluation`.
