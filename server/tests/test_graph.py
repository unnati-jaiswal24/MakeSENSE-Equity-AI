from copy import deepcopy

from langgraph.graph import END

from server.langgraph import graph as workflow


def test_known_demo_symbol_runs_bounded_workflow():
    result = workflow.run_research("demo")
    assert result["status"] == "success"
    assert [step["node"] for step in result["execution_log"]] == [
        "validate_input", "classify_intent", "retrieve_company", "calculate_metrics", "verify_report"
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
    assert any("synthetic demo fixture" in item for item in checked["findings"])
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


def test_graph_has_no_cycles_and_finishes_within_recursion_limit():
    graph = workflow.build_graph()
    assert graph.invoke({"symbol": "UNKNOWN"}, config={"recursion_limit": 20})["status"] == "error"
    assert END in graph.get_graph().nodes
