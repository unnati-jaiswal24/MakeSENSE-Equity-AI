from copy import deepcopy

from langgraph.graph import END

from server.langgraph import graph as workflow


def test_known_demo_symbol_runs_bounded_workflow():
    result = workflow.run_research("demo")
    assert result["status"] == "success"
    assert [step["node"] for step in result["execution_log"]] == [
        "validate_input", "classify_intent", "retrieve_company", "calculate_metrics", "verify_report", "load_report_evidence"
    ]
    assert result["report"]["metrics"] == {
        "revenueGrowth": 20.0,
        "profitGrowth": 80.0,
        "profitMargin": 15.0,
        "debtChange": 2,
        "debtChangePercent": 6.666666666666667,
        "debtToEquity": 0.4,
    }


def test_natural_query_extracts_only_supported_fixture_symbol():
    result = workflow.run_research(query="Please research DEMO")
    assert result["status"] == "success"
    assert result["report"]["symbol"] == "DEMO"


def test_ambiguous_company_name_is_not_resolved_by_guessing():
    result = workflow.run_research(query="Research SBI")
    assert result["status"] == "error"
    assert result["intent"] == "unsupported"
    assert [step["node"] for step in result["execution_log"]] == ["validate_input", "classify_intent"]


def test_empty_input_is_rejected_before_retrieval():
    result = workflow.run_research()
    assert result["status"] == "error"
    assert result["execution_log"][-1]["node"] == "validate_input"


def test_invalid_symbol_characters_are_rejected():
    result = workflow.run_research("../DEMO")
    assert result["status"] == "error"
    assert "invalid characters" in result["error"]


def test_unknown_company_is_not_guessed():
    result = workflow.run_research("UNKNOWN")
    assert result["status"] == "error"
    assert result["execution_log"][-1]["outcome"] == "not_found"


def test_missing_demo_fixture_stops_without_a_report(monkeypatch, tmp_path):
    monkeypatch.setattr(workflow, "FIXTURE_PATH", tmp_path / "missing.json")
    result = workflow.run_research("DEMO")
    assert result["status"] == "error"
    assert result["error"] == "The financial fixture is unavailable or invalid."
    assert "report" not in result


def test_unsupported_investment_advice_is_refused():
    result = workflow.run_research("DEMO", "Should I buy DEMO? Give me a price target")
    assert result["status"] == "error"
    assert result["intent"] == "unsupported"
    assert result["execution_log"][-1]["node"] == "classify_intent"


def test_unsupported_comparison_does_not_claim_comparison_support():
    result = workflow.run_research("DEMO", "Compare DEMO with HDFC Bank")
    assert result["status"] == "error"
    assert result["intent"] == "unsupported"


def test_oversized_query_is_rejected():
    result = workflow.run_research("DEMO", "x" * 501)
    assert result["status"] == "error"
    assert "too long" in result["error"]


def test_bad_symbol_type_is_rejected():
    result = workflow.run_research(123)  # type: ignore[arg-type]
    assert result["status"] == "error"
    assert "must be text" in result["error"]


def test_calculation_stops_on_missing_metrics():
    result = workflow.calculate_metrics({"company_data": {"periods": [{"year": 2024}]}})
    assert result["status"] == "error"
    assert result["execution_log"][-1]["outcome"] == "missing_periods"


def test_calculation_rejects_malformed_financial_fixture_values():
    result = workflow.calculate_metrics({"company_data": {"periods": [
        {"year": 2024, "revenue": "unknown", "profit": 10, "debt": 30, "equity": 60},
        {"year": 2025, "revenue": 120, "profit": 18, "debt": 32, "equity": 80},
    ]}})
    assert result["status"] == "error"
    assert result["execution_log"][-1]["outcome"] == "invalid_data"


def test_verification_catches_conflicting_source_label():
    fixture = workflow.json.loads(workflow.FIXTURE_PATH.read_text())
    result = workflow.run_research("DEMO")
    report = deepcopy(result["report"])
    report["source"] = "External source"
    checked = workflow.verify_report({"report": report, "execution_log": []})
    assert checked["status"] == "error"
    assert any("synthetic sample fixture" in item for item in checked["findings"])
    assert fixture["source"] == "Synthetic fixture: companyFinancialData.json"


def test_calculation_handles_zero_denominators_as_unavailable():
    result = workflow.calculate_metrics({"company_data": {"periods": [
        {"year": 2024, "revenue": 0, "profit": 1, "debt": 2, "equity": 0},
        {"year": 2025, "revenue": 0, "profit": 1, "debt": 2, "equity": 0},
    ]}})
    assert result["report"]["metrics"] == {
        "revenueGrowth": None,
        "profitGrowth": 0.0,
        "profitMargin": None,
        "debtChange": 0,
        "debtChangePercent": 0.0,
        "debtToEquity": None,
    }


def test_repeated_queries_produce_consistent_reports():
    first = workflow.run_research("DEMO")["report"]
    second = workflow.run_research("DEMO")["report"]
    assert first == second


def test_graph_finishes_within_recursion_limit():
    graph = workflow.build_graph()
    assert graph.invoke({"symbol": "UNKNOWN"}, config={"recursion_limit": 20})["status"] == "error"
    assert END in graph.get_graph().nodes


def test_filing_selection_matches_evidence_and_computes_two_growth_periods():
    result = workflow.run_research("reliance", financial_year=2026)
    assert result["status"] == "success"
    report = result["report"]
    assert report["years"] == [2024, 2025, 2026]
    assert report["metrics"]["revenueGrowth"] == (1075675 - 980136) * 100 / 980136
    assert report["metrics"]["revenueTwoYear"] == (1075675 - 914472) * 100 / 914472
    assert all(item["company_id"] == "RELIANCE" and item["reporting_basis"] == "consolidated"
               for item in result["evidence"])
    earlier = workflow.run_research("HDFCBANK", financial_year=2024)
    assert earlier["status"] == "success"
    assert earlier["report"]["years"] == [2024]
    assert {item["financial_year"] for item in earlier["evidence"]} == {2024}


def test_non_comparable_period_and_missing_asset_quality_stay_unavailable():
    result = workflow.run_research("HDFCBANK", financial_year=2026)
    assert result["status"] == "success"
    assert result["report"]["periods"][-1]["assetQuality"] is None
    assert result["report"]["metrics"]["revenueTwoYear"] is None
    assert result["report"]["metrics"]["profitTwoYear"] is None
    assert result["report"]["metrics"]["profitGrowth"] is not None


def test_filing_review_approves_a_locally_verified_revision(monkeypatch):
    import sys
    from types import SimpleNamespace

    monkeypatch.setenv("MAKESENSE_AI_DRAFT", "1")
    calls = []
    revenue_citations = ["RELIANCE:2025:revenue", "RELIANCE:2026:revenue"]

    def write(evidence, metrics, revision=None):
        calls.append(revision)
        assert all(item["company_id"] == "RELIANCE" for item in evidence)
        value = metrics["revenueGrowth"]
        takeaway = "Revenue increased." if revision is None else f"Revenue increased by {value:.1f}%."
        return {"takeaway": takeaway, "evidence_ids": revenue_citations}

    def review(draft, evidence, metrics):
        if "%" not in draft["takeaway"]:
            return {"verdict": "revise", "issues": ["Include the measured change."]}
        return {"verdict": "pass", "issues": []}

    monkeypatch.setitem(sys.modules, "llm_writer", SimpleNamespace(write_draft=write))
    monkeypatch.setitem(sys.modules, "llm_reviewer", SimpleNamespace(review_draft=review))
    result = workflow.run_research("RELIANCE", financial_year=2026)
    assert result["status"] == "success"
    assert result["report"]["aiNarrative"]["takeaway"] == f"Revenue increased by {result['report']['metrics']['revenueGrowth']:.1f}%."
    assert len(result["report"]["aiNarrative"]["citations"]) == 2
    assert len(calls) == 2
    assert calls[1]["issues"] == ["Include the measured change."]
