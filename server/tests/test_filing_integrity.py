from copy import deepcopy
import json

import pytest

from server.langgraph import filing_data


@pytest.mark.parametrize("mutate", [
    lambda fact, period: fact.update(companyId="HDFCBANK"),
    lambda fact, period: fact.update(fiscalYearEnd="2023-03-31"),
    lambda fact, period: fact.update(reportingBasis="standalone"),
    lambda fact, period: fact.update(currency="USD"),
    lambda fact, period: fact.update(normalizedValue=-999),
])
def test_loader_rejects_filing_provenance_or_normalization_mismatch(tmp_path, monkeypatch, mutate):
    catalog = json.loads(filing_data.CATALOG_PATH.read_text(encoding="utf-8"))
    catalog = deepcopy(catalog)
    period = catalog["RELIANCE"]["periods"][0]
    fact = period["facts"]["revenue"]
    mutate(fact, period)
    path = tmp_path / "filing-data.json"
    path.write_text(json.dumps(catalog), encoding="utf-8")
    monkeypatch.setattr(filing_data, "CATALOG_PATH", path)

    with pytest.raises(ValueError, match="Invalid filing value|normalized value"):
        filing_data.load_company("RELIANCE")


def test_loader_requires_a_reason_for_missing_filing_value(tmp_path, monkeypatch):
    catalog = json.loads(filing_data.CATALOG_PATH.read_text(encoding="utf-8"))
    catalog = deepcopy(catalog)
    fact = catalog["RELIANCE"]["periods"][0]["facts"]["revenue"]
    fact["value"] = None
    fact.pop("missingReason", None)
    path = tmp_path / "filing-data.json"
    path.write_text(json.dumps(catalog), encoding="utf-8")
    monkeypatch.setattr(filing_data, "CATALOG_PATH", path)

    with pytest.raises(ValueError, match="Missing financial value needs a reason"):
        filing_data.load_company("RELIANCE")
