"""Unit tests for Aureum FinTech & Financial Inclusion domain engines."""

from __future__ import annotations

import math
import pytest

from aureum.schemas import (
    ConnectivityTier,
    FinanceAnalyzeRequest,
    FraudScoreRequest,
    IdentificationTier,
    InclusionAssessRequest,
    TransactionChannel,
    sanitize_label,
)
from aureum.services.finance_service import analyze_personal_finance
from aureum.services.fraud_service import score_transaction_fraud
from aureum.services.inclusion_service import assess_digital_inclusion


def test_sanitize_label_strips_control_chars_and_truncates():
    raw = "  Market\x00\x07   Co-op \n\t Street  "
    assert sanitize_label(raw) == "Market Co-op Street"
    long_text = "A" * 120
    assert len(sanitize_label(long_text, max_length=40)) == 40


def test_finance_resilient_household():
    req = FinanceAnalyzeRequest(
        monthly_income=4000,
        essential_expenses=1600,
        debt_payments=200,
        monthly_fees=0,
        emergency_savings=9000,
        debt_apr_percent=6.0,
    )
    res = analyze_personal_finance(req)
    assert res.discretionary_margin == 2200.0
    assert res.needs_ratio_percent == 40.0
    assert res.debt_to_income_percent == 5.0
    assert res.annual_fee_drain == 0.0
    assert res.ten_year_fee_opportunity_cost == 0.0
    assert res.emergency_runway_months == 5.0
    assert res.health_band.startswith("Resilient")
    assert any("Established" in g.title for g in res.guidance)


def test_finance_fragile_deficit_with_high_fees():
    req = FinanceAnalyzeRequest(
        monthly_income=1800,
        essential_expenses=1500,
        debt_payments=450,
        monthly_fees=60,
        emergency_savings=400,
        debt_apr_percent=29.9,
    )
    res = analyze_personal_finance(req)
    assert res.discretionary_margin == -210.0
    assert res.annual_fee_drain == 720.0
    # 10-year monthly annuity of $60 at 5%/yr is ~ $9,316.94
    assert math.isclose(res.ten_year_fee_opportunity_cost, 9316.94, rel_tol=1e-3)
    assert res.emergency_runway_months == 0.2
    assert res.health_band.startswith("Fragile")
    titles = [g.title for g in res.guidance]
    assert "Eliminate Silent Fee Leakage" in titles
    assert "Build a 3-Month Stability Buffer" in titles
    assert "Close Monthly Cashflow Deficit" in titles


def test_finance_zero_burn_edge_case():
    req = FinanceAnalyzeRequest(
        monthly_income=1000,
        essential_expenses=0,
        debt_payments=0,
        monthly_fees=0,
        emergency_savings=500,
    )
    res = analyze_personal_finance(req)
    assert res.emergency_runway_months == 99.0


def test_fraud_routine_transaction_approved():
    req = FraudScoreRequest(
        amount=35.0,
        monthly_typical_spend=1000.0,
        channel=TransactionChannel.MOBILE_WALLET,
        velocity_last_hour=1,
        hour_of_day=13,
        is_new_payee=False,
        location_mismatch=False,
        device_changed=False,
        merchant_note="Corner Bakery",
    )
    res = score_transaction_fraud(req)
    assert res.risk_score == 8
    assert res.verdict == "Approve"
    assert len(res.signals) == 1


def test_fraud_suspicious_step_up_challenge():
    req = FraudScoreRequest(
        amount=800.0,
        monthly_typical_spend=1000.0,
        channel=TransactionChannel.CARD,
        velocity_last_hour=3,
        hour_of_day=2,
        is_new_payee=True,
        location_mismatch=False,
        device_changed=False,
    )
    res = score_transaction_fraud(req)
    assert 35 <= res.risk_score < 65
    assert res.verdict == "Step-Up Challenge"
    codes = {s.code for s in res.signals}
    assert {"AMOUNT_ELEVATED", "VELOCITY_ELEVATED", "ODD_HOUR", "NEW_PAYEE"}.issubset(codes)


def test_fraud_takeover_capped_at_100():
    req = FraudScoreRequest(
        amount=5000.0,
        monthly_typical_spend=800.0,
        channel=TransactionChannel.BANK_TRANSFER,
        velocity_last_hour=10,
        hour_of_day=3,
        is_new_payee=True,
        location_mismatch=True,
        device_changed=True,
    )
    res = score_transaction_fraud(req)
    assert res.risk_score == 100
    assert res.verdict == "Hold for Verification"


def test_inclusion_ussd_low_balance_savings():
    req = InclusionAssessRequest(
        monthly_avg_balance=85.0,
        connectivity=ConnectivityTier.USSD_SMS,
        id_tier=IdentificationTier.UNVERIFIED,
        monthly_transfers=8,
        uses_cash_agents=True,
    )
    res = assess_digital_inclusion(req)
    assert "USSD" in res.recommended_rail
    # Legacy: 144 + 8*12*4.5 = 576; Aureum: 8*12*0.15 = 14.40 -> savings 561.60
    assert res.traditional_annual_fee_est == 576.0
    assert res.aureum_annual_fee_est == 14.4
    assert res.estimated_annual_savings == 561.6
    assert any("USSD" in step for step in res.onboarding_steps)


def test_inclusion_full_digital_tier():
    req = InclusionAssessRequest(
        monthly_avg_balance=1200.0,
        connectivity=ConnectivityTier.BROADBAND,
        id_tier=IdentificationTier.NATIONAL_ID,
        monthly_transfers=0,
        uses_cash_agents=False,
    )
    res = assess_digital_inclusion(req)
    assert "Full Digital Inclusion" in res.recommended_rail
    assert res.access_score == 100
    assert res.estimated_annual_savings == 60.0
