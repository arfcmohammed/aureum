"""Personal finance and financial literacy calculation engine."""

from __future__ import annotations

from typing import List

from aureum.schemas import (
    FinanceAnalyzeRequest,
    FinanceAnalyzeResponse,
    FinanceGuidanceItem,
)

_ANNUAL_COMPOUND_RATE = 0.05
_COMPOUND_YEARS = 10


def _future_value_monthly_annuity(monthly_amount: float, annual_rate: float, years: int) -> float:
    """Compute 10-year compounded value of recurring monthly savings or fees."""
    if monthly_amount <= 0 or years <= 0:
        return 0.0
    monthly_rate = annual_rate / 12.0
    months = years * 12
    if monthly_rate == 0:
        return round(monthly_amount * months, 2)
    fv = monthly_amount * (((1.0 + monthly_rate) ** months - 1.0) / monthly_rate)
    return round(fv, 2)


def analyze_personal_finance(payload: FinanceAnalyzeRequest) -> FinanceAnalyzeResponse:
    """Evaluate household cashflow, hidden fee drag, and emergency resilience."""
    income = payload.monthly_income
    total_committed = payload.essential_expenses + payload.debt_payments + payload.monthly_fees
    discretionary = round(income - total_committed, 2)

    needs_ratio = round(((payload.essential_expenses + payload.monthly_fees) / income) * 100.0, 1)
    dti_ratio = round((payload.debt_payments / income) * 100.0, 1)
    annual_fees = round(payload.monthly_fees * 12.0, 2)
    ten_year_fee_cost = _future_value_monthly_annuity(
        payload.monthly_fees, _ANNUAL_COMPOUND_RATE, _COMPOUND_YEARS
    )

    monthly_burn = payload.essential_expenses + payload.debt_payments
    if monthly_burn > 0:
        runway = round(payload.emergency_savings / monthly_burn, 1)
    else:
        runway = 99.0 if payload.emergency_savings > 0 else 0.0

    # Estimate annualized monthly interest cost on debt obligations when APR > 0.
    # Uses a 12-month principal-equivalent heuristic (debt_payments * 12) * APR / 12 / 100
    # capped gently so users understand interest drag vs principal.
    monthly_interest = round((payload.debt_payments * (payload.debt_apr_percent / 100.0)) * 0.5, 2)

    if discretionary < 0 or runway < 1.0 or dti_ratio > 40.0:
        health_band = "Fragile — Immediate Buffer Priority"
    elif runway < 3.0 or payload.monthly_fees > (income * 0.03) or dti_ratio > 25.0:
        health_band = "Stabilizing — Fee & Debt Trim Recommended"
    else:
        health_band = "Resilient — Ready for Long-Horizon Allocation"

    guidance: List[FinanceGuidanceItem] = []

    if payload.monthly_fees > 0:
        guidance.append(
            FinanceGuidanceItem(
                title="Eliminate Silent Fee Leakage",
                detail=(
                    f"Paying ${payload.monthly_fees:,.2f}/mo in account, overdraft, or transfer fees "
                    f"costs ${annual_fees:,.2f}/yr — or ${ten_year_fee_cost:,.2f} over 10 years at 5%."
                ),
                priority="high" if payload.monthly_fees >= 25 else "medium",
            )
        )

    if runway < 3.0:
        target_buffer = round(max(monthly_burn * 3.0 - payload.emergency_savings, 0.0), 2)
        guidance.append(
            FinanceGuidanceItem(
                title="Build a 3-Month Stability Buffer",
                detail=(
                    f"Current liquid savings cover {runway:.1f} months of essentials and debt. "
                    f"Adding ${target_buffer:,.2f} reaches a 3-month resilience floor."
                ),
                priority="high",
            )
        )
    else:
        guidance.append(
            FinanceGuidanceItem(
                title="Emergency Runway Established",
                detail=f"Your liquid reserve covers {runway:.1f} months of baseline commitments.",
                priority="low",
            )
        )

    if dti_ratio > 20.0 and payload.debt_apr_percent >= 15.0:
        guidance.append(
            FinanceGuidanceItem(
                title="High-APR Debt Compression",
                detail=(
                    f"Debt consumes {dti_ratio:.1f}% of net income at {payload.debt_apr_percent:.1f}% APR. "
                    "Directing reclaimed fees toward highest-APR balances lowers total interest fastest."
                ),
                priority="high",
            )
        )

    if discretionary < 0:
        guidance.append(
            FinanceGuidanceItem(
                title="Close Monthly Cashflow Deficit",
                detail=(
                    f"Outflows exceed net income by ${abs(discretionary):,.2f}/mo. "
                    "Prioritize zero-fee rails and essential expense renegotiation before new credit."
                ),
                priority="high",
            )
        )
    elif len(guidance) < 3:
        guidance.append(
            FinanceGuidanceItem(
                title="Automated Micro-Allocation",
                detail=(
                    f"With ${discretionary:,.2f}/mo in discretionary margin, automating even 10% "
                    f"(${discretionary * 0.1:,.2f}/mo) builds compound security effortlessly."
                ),
                priority="medium",
            )
        )

    return FinanceAnalyzeResponse(
        discretionary_margin=discretionary,
        needs_ratio_percent=needs_ratio,
        debt_to_income_percent=dti_ratio,
        annual_fee_drain=annual_fees,
        ten_year_fee_opportunity_cost=ten_year_fee_cost,
        emergency_runway_months=runway,
        monthly_interest_estimate=monthly_interest,
        health_band=health_band,
        guidance=guidance,
    )
