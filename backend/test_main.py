import math

import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health():
    assert client.get("/health").json() == {"status": "ok", "service": "meditwin-api"}


@pytest.mark.parametrize("params,ke", [
    ({}, .15), ({"substance": "pill"}, .15),
    ({"substance": "caffeine"}, .08), ({"substance": "alcohol"}, .12),
    ({"age": 90, "liver_health": .4, "gen_factor": .5}, .15*.85*.4*.5),
])
def test_curve(params, ke):
    r = client.get("/simulate", params=params)
    assert r.status_code == 200
    d = r.json()
    x, y = d["time"], d["levels"]
    assert len(x) == len(y) == 200
    assert x[0] == 0 and x[-1] == 24
    assert all(math.isfinite(v) for v in x+y)
    assert d["peak_value"] == max(y)
    assert d["peak_time"] == x[y.index(max(y))]
    assert d["half_life"] == pytest.approx(math.log(2)/ke)
    assert d["auc"] == pytest.approx(sum((a+b)*12/199 for a,b in zip(y,y[1:])))
    assert d["is_toxic"] == (max(y) > d["threshold"])


@pytest.mark.parametrize("query", [
    "weight=-1", "weight=0", "weight=151", "weight=40.5", "substance=unknown",
    "dose=49", "dose=1001", "dose=nan", "age=11", "age=91",
    "gen_factor=inf", "gen_factor=0.4", "gen_factor=2.6",
    "liver_health=0", "liver_health=1.5", "liver_health=-inf",
])
def test_reject(query):
    r = client.get("/simulate?" + query)
    assert r.status_code == 422 and r.json()["detail"]


def test_crossings():
    low = client.get("/simulate?dose=50").json()
    assert not low["is_toxic"] and low["hours_to_safe"] == 0
    high = client.get("/simulate?weight=40&dose=1000&gen_factor=0.5").json()
    assert high["levels"][-1] > high["threshold"] and high["hours_to_safe"] == 24
    normal = client.get("/simulate").json()
    i = normal["time"].index(normal["hours_to_safe"])
    assert normal["levels"][i-1] > normal["threshold"] >= normal["levels"][i]


def test_origins():
    for origin in ("http://localhost:3000", "https://untrusted.invalid"):
        h = client.get("/health", headers={"Origin": origin}).headers
        assert ("access-control-allow-origin" in h) == origin.startswith("http:")
        assert "access-control-allow-credentials" not in h


def test_deployment_routes():
    assert client.get("/api/health").json() == client.get("/health").json()
    for query, status in [("?dose=50", "never_exceeded"), ("", "returned"),
                          ("?weight=40&dose=1000&gen_factor=0.5", "still_above")]:
        d = client.get("/api/simulate" + query).json()
        assert d["crossing_status"] == status
        assert d["crossing_time"] == (d["hours_to_safe"] if status == "returned" else None)
