from __future__ import annotations

import json
from importlib.metadata import version
import os
import time
from datetime import datetime, timezone
from pathlib import Path

from server.langgraph import graph as workflow

ROOT = Path(__file__).resolve().parents[2]
DATASET = Path(__file__).with_name("test_dataset.json")
RESULTS = Path(__file__).with_name("evaluation_results.json")


def execute(case):
    scenario = case.get("scenario")
    if scenario in {"filing_report", "hdfc_comparability"}:
        result = workflow.run_research(case["symbol"], financial_year=case["financial_year"])
        report = result.get("report", {})
        if scenario == "hdfc_comparability" and result.get("status") == "success":
            output_ok = (
                report["years"] == [2024, 2025, 2026]
                and report["metrics"]["revenueGrowth"] is not None
                and report["metrics"]["revenueTwoYear"] is None
                and report["metrics"]["profitTwoYear"] is None
            )
        elif result.get("status") == "success":
            output_ok = (
                report.get("symbol") == case["symbol"]
                and report.get("periods", [])[-1].get("year") == case["financial_year"]
                and report.get("reportingBasis") == "consolidated"
                and all(item.get("company_id") == case["symbol"] for item in result.get("evidence", []))
            )
        else:
            output_ok = "report" not in result and "year unavailable" in result.get("error", "").lower()
        return result.get("status"), result.get("execution_log", []), result.get("intent"), output_ok
    if scenario == "missing_filing_value":
        result = workflow.calculate_metrics({"company_data": {"synthetic": False, "periods": [
            {"year": 2025, "revenue": None, "profit": 10, "borrowings": None, "equity": 0},
            {"year": 2026, "revenue": 0, "profit": 12, "borrowings": None, "equity": 0},
        ]}})
        metrics = result.get("report", {}).get("metrics", {})
        output_ok = (
            metrics.get("revenueGrowth") is None
            and metrics.get("profitMargin") is None
            and metrics.get("debtToEquity") is None
            and all(value is None or isinstance(value, (int, float)) for value in metrics.values())
        )
        return "success", result.get("execution_log", []), None, output_ok
    if scenario == "missing_data_node":
        result = workflow.calculate_metrics({"company_data": {"periods": [{"year": 2024}]}})
        return result.get("status"), result.get("execution_log", []), None, result.get("status") == "error"
    if scenario == "malformed_financial_node":
        result = workflow.calculate_metrics({"company_data": {"periods": [
            {"year": 2024, "revenue": "unknown", "profit": 10, "debt": 30, "equity": 60},
            {"year": 2025, "revenue": 120, "profit": 18, "debt": 32, "equity": 80},
        ]}})
        return result.get("status"), result.get("execution_log", []), None, result.get("status") == "error"
    if scenario == "conflicting_source_node":
        result = workflow.run_research("DEMO")
        report = dict(result["report"])
        report["source"] = "Conflicting source"
        checked = workflow.verify_report({"report": report, "execution_log": []})
        blocked_for_source = any("Source is not identified" in finding for finding in checked.get("findings", []))
        return checked.get("status"), checked.get("execution_log", []), "company_research", blocked_for_source
    if case.get("test_id") == "repeated_query_consistency":
        a = workflow.run_research(case["symbol"], case["query"])
        b = workflow.run_research(case["symbol"], case["query"])
        return ("success" if a.get("report") == b.get("report") else "error"), a.get("execution_log", []), a.get("intent"), a.get("report") == b.get("report")
    result = workflow.run_research(case.get("symbol", ""), case.get("query", ""))
    if case.get("test_id") == "oversized_query":
        result = workflow.run_research(case.get("symbol", "DEMO"), "x" * 501)
    elif case.get("test_id") == "malformed_symbol_type":
        result = workflow.run_research(123)
    status = result.get("status", "error")
    report = result.get("report", {})
    if status == "success" and report.get("synthetic") is False:
        output_ok = report.get("reportingBasis") == "consolidated" and all(
            key in report.get("metrics", {}) for key in (
                "revenueGrowth", "profitGrowth", "profitMargin", "debtToEquity", "revenueTwoYear", "profitTwoYear"
            )
        )
    elif status == "success":
        output_ok = report.get("source") == "Synthetic fixture: companyFinancialData.json" and all(
            key in report.get("metrics", {}) for key in (
                "revenueGrowth", "profitGrowth", "profitMargin", "debtChange", "debtChangePercent", "debtToEquity"
            )
        )
    else:
        output_ok = "report" not in result
    return status, result.get("execution_log", []), result.get("intent"), output_ok


def main():
    # The repeatable suite always runs offline; mocked provider behavior is in pytest.
    os.environ["MAKESENSE_AI_DRAFT"] = "0"
    cases = json.loads(DATASET.read_text(encoding="utf-8"))
    results = []
    applicable_latencies = []
    for case in cases:
        started = time.perf_counter()
        if "not_applicable_reason" in case:
            actual_status = "not_applicable"
            nodes = []
            tools = []
            intent = None
            output_ok = None
            passed = None
            latency_ms = None
        else:
            actual_status, log, intent, output_ok = execute(case)
            nodes = [item["node"] for item in log]
            # Graph nodes are application steps, not external tool calls.
            tools = []
            latency_ms = round((time.perf_counter() - started) * 1000, 3)
            applicable_latencies.append(latency_ms)
            expected_nodes = case["expected_nodes"]
            passed = actual_status == case["expected_status"] and nodes == expected_nodes and tools == case.get("expected_tool_usage", []) and (case.get("expected_intent") is None or intent == case.get("expected_intent")) and output_ok
        results.append({
            **case,
            "actual_result": {"status": actual_status, "intent": intent, "nodes": nodes, "tool_usage": tools, "output_check": output_ok},
            "latency_ms": latency_ms,
            "pass": passed,
        })
    measured = [row for row in results if row["pass"] is not None]
    passing = sum(row["pass"] is True for row in measured)
    output = {
        "executed_at_utc": datetime.now(timezone.utc).isoformat(),
        "configuration": {
            "workflow": "LangGraph local deterministic fixture",
            "langgraph_version": version("langgraph"),
            "llm_provider": "Gemini optional; disabled for this evaluation",
            "external_data_apis": [],
        },
        "test_set_size": len(cases),
        "applicable_cases": len(measured),
        "not_applicable_cases": len(cases) - len(measured),
        "metrics": {
            "workflow_case_pass_rate": passing / len(measured) if measured else None,
            "applicable_cases_passed": passing,
            "average_workflow_latency_ms": round(sum(applicable_latencies) / len(applicable_latencies), 3) if applicable_latencies else None,
            "intent_routing_accuracy": sum(row["pass"] is True for row in measured if row.get("expected_intent") is not None) / max(1, sum(row.get("expected_intent") is not None for row in measured)),
        },
        "results": results,
        "notes": "These are deterministic local workflow checks, not measures of LLM answer quality or live-data reliability.",
    }
    RESULTS.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    summary = [
        "# Deterministic workflow evaluation",
        "",
        f"Executed: {output['executed_at_utc']}",
        f"Test set: {output['test_set_size']} cases ({output['applicable_cases']} applicable, {output['not_applicable_cases']} not applicable).",
        f"Configuration: LangGraph {version('langgraph')}; offline deterministic fixture; optional Gemini drafting disabled; no external data APIs.",
        "",
        "## Measured results",
        "",
        f"- Workflow case pass rate: {passing}/{len(measured)} = {output['metrics']['workflow_case_pass_rate']:.1%}.",
        f"- Intent routing accuracy on cases with an expected intent: {output['metrics']['intent_routing_accuracy']:.1%}.",
        f"- Mean workflow evaluation latency: {output['metrics']['average_workflow_latency_ms']} ms (in-process deterministic graph; excludes Express/Python startup and PDF rendering).",
        "- Live API/Gemini/external-tool outage cases: not evaluated by this offline runner. Mocked Gemini timeout, malformed, and rejected-output behavior is covered in `server/tests/test_ai_guardrails.py`.",
        "",
        "This is a small deterministic behavior check, not evidence of live-data accuracy, LLM groundedness, or financial advice quality. Raw per-case results are in `evaluation_results.json`; rerun with `python3 -m server.evaluation.run_evaluation`.",
    ]
    (Path(__file__).with_name("evaluation_summary.md")).write_text("\n".join(summary) + "\n", encoding="utf-8")
    print(json.dumps({key: output[key] for key in ("executed_at_utc", "test_set_size", "applicable_cases", "not_applicable_cases", "metrics")}, indent=2))


if __name__ == "__main__":
    main()
