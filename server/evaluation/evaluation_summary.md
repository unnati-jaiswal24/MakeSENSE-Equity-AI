# Deterministic workflow evaluation

Executed: 2026-12-03T12:18:49.629465+00:00
Test set: 22 cases (19 applicable, 3 not applicable).
Configuration: LangGraph 1.2.14; offline deterministic fixture; optional Gemini drafting disabled; no external data APIs.

## Measured results

- Workflow case pass rate: 19/19 = 100.0%.
- Intent routing accuracy on cases with an expected intent: 100.0%.
- Mean workflow evaluation latency: 6.097 ms (in-process deterministic graph; excludes Express/Python startup and PDF rendering).
- Live API/Gemini/external-tool outage cases: not evaluated by this offline runner. Mocked Gemini timeout, malformed, and rejected-output behavior is covered in `server/tests/test_ai_guardrails.py`.

This is a small deterministic behavior check, not evidence of live-data accuracy, LLM groundedness, or financial advice quality. Raw per-case results are in `evaluation_results.json`; rerun with `python3 -m server.evaluation.run_evaluation`.
