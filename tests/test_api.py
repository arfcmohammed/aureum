"""Integration, security, and accessibility markup tests for Aureum FastAPI app."""

from __future__ import annotations

from fastapi.testclient import TestClient

from aureum.main import create_app

client = TestClient(create_app())


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["service"] == "aureum"


def test_security_headers_and_semantic_html():
    resp = client.get("/")
    assert resp.status_code == 200
    assert "Content-Security-Policy" in resp.headers
    assert "default-src 'self'" in resp.headers["Content-Security-Policy"]
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Frame-Options"] == "DENY"
    assert resp.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"

    html = resp.text
    assert "Aureum" in html
    assert "Coldbrook" not in html
    assert 'class="skip-link"' in html
    assert '<main id="main-content">' in html
    assert 'role="tablist"' in html
    assert 'aria-label="Primary navigation"' in html


def test_static_assets_served():
    assert client.get("/static/styles/aureum.css").status_code == 200
    assert client.get("/static/scripts/app.js").status_code == 200
    assert client.get("/static/scripts/canvas-plates.js").status_code == 200
    assert client.get("/static/scripts/scroll-engine.js").status_code == 200
    assert client.get("/static/scripts/workbench.js").status_code == 200


def test_finance_endpoint_happy_and_validation():
    ok_resp = client.post(
        "/api/finance/analyze",
        json={
            "monthly_income": 2500,
            "essential_expenses": 1400,
            "debt_payments": 300,
            "monthly_fees": 40,
            "emergency_savings": 2000,
            "debt_apr_percent": 19.0,
        },
    )
    assert ok_resp.status_code == 200
    data = ok_resp.json()
    assert data["discretionary_margin"] == 760.0
    assert data["annual_fee_drain"] == 480.0

    # Negative income rejected
    bad_income = client.post(
        "/api/finance/analyze",
        json={
            "monthly_income": -100,
            "essential_expenses": 100,
            "debt_payments": 0,
            "monthly_fees": 0,
            "emergency_savings": 0,
        },
    )
    assert bad_income.status_code == 422

    # Extra unknown field rejected (strict schema hygiene)
    extra_field = client.post(
        "/api/finance/analyze",
        json={
            "monthly_income": 2000,
            "essential_expenses": 1000,
            "debt_payments": 0,
            "monthly_fees": 0,
            "emergency_savings": 500,
            "unexpected_admin_flag": True,
        },
    )
    assert extra_field.status_code == 422


def test_fraud_endpoint_happy_and_validation():
    ok_resp = client.post(
        "/api/fraud/score",
        json={
            "amount": 1500,
            "monthly_typical_spend": 900,
            "channel": "bank_transfer",
            "velocity_last_hour": 5,
            "hour_of_day": 2,
            "is_new_payee": True,
            "location_mismatch": True,
            "device_changed": False,
            "merchant_note": "Test\x00Payee",
        },
    )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert body["merchant_note"] == "TestPayee"
    assert body["verdict"] == "Hold for Verification"
    assert body["risk_score"] >= 65

    bad_hour = client.post(
        "/api/fraud/score",
        json={
            "amount": 10,
            "monthly_typical_spend": 500,
            "channel": "card",
            "velocity_last_hour": 0,
            "hour_of_day": 27,
        },
    )
    assert bad_hour.status_code == 422


def test_inclusion_endpoint_happy_and_validation():
    ok_resp = client.post(
        "/api/inclusion/assess",
        json={
            "monthly_avg_balance": 90,
            "connectivity": "mobile_3g",
            "id_tier": "community_attestation",
            "monthly_transfers": 4,
            "uses_cash_agents": True,
        },
    )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert body["estimated_annual_savings"] > 0
    assert len(body["onboarding_steps"]) >= 3

    bad_enum = client.post(
        "/api/inclusion/assess",
        json={
            "monthly_avg_balance": 90,
            "connectivity": "satellite_invalid",
            "id_tier": "national_id",
            "monthly_transfers": 1,
        },
    )
    assert bad_enum.status_code == 422
