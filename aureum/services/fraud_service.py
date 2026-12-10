"""Deterministic, auditable fraud risk scoring engine."""

from __future__ import annotations

from typing import List

from aureum.schemas import (
    FraudScoreRequest,
    FraudScoreResponse,
    FraudSignal,
    TransactionChannel,
)

_CHANNEL_BASE_RISK = {
    TransactionChannel.CARD: 6,
    TransactionChannel.MOBILE_WALLET: 8,
    TransactionChannel.USSD: 10,
    TransactionChannel.BANK_TRANSFER: 14,
}


def score_transaction_fraud(payload: FraudScoreRequest) -> FraudScoreResponse:
    """Evaluate transaction telemetry into a transparent 0-100 risk score."""
    signals: List[FraudSignal] = []

    base_pts = _CHANNEL_BASE_RISK[payload.channel]
    signals.append(
        FraudSignal(
            code="CHANNEL_BASELINE",
            label="Payment Rail Baseline",
            points=base_pts,
            reason=f"{payload.channel.value.replace('_', ' ').title()} carries a {base_pts}-point baseline.",
        )
    )

    # Compare transaction amount against typical monthly spend
    spend_ratio = payload.amount / payload.monthly_typical_spend
    if spend_ratio >= 1.5:
        signals.append(
            FraudSignal(
                code="AMOUNT_SPIKE_HIGH",
                label="Severe Amount Outlier",
                points=28,
                reason=f"Transaction is {spend_ratio:.1f}x typical monthly spend.",
            )
        )
    elif spend_ratio >= 0.75:
        signals.append(
            FraudSignal(
                code="AMOUNT_ELEVATED",
                label="Elevated Transaction Size",
                points=14,
                reason=f"Transaction is {spend_ratio:.1f}x typical monthly spend.",
            )
        )

    # Velocity checks
    if payload.velocity_last_hour >= 5:
        signals.append(
            FraudSignal(
                code="VELOCITY_BURST",
                label="Rapid Burst Velocity",
                points=24,
                reason=f"{payload.velocity_last_hour} transactions attempted within 60 minutes.",
            )
        )
    elif payload.velocity_last_hour >= 3:
        signals.append(
            FraudSignal(
                code="VELOCITY_ELEVATED",
                label="Elevated Hourly Velocity",
                points=12,
                reason=f"{payload.velocity_last_hour} transactions attempted within 60 minutes.",
            )
        )

    # Odd hours (00:00 - 04:59 local time)
    if 0 <= payload.hour_of_day <= 4:
        signals.append(
            FraudSignal(
                code="ODD_HOUR",
                label="Off-Hours Activity",
                points=10,
                reason=f"Initiated at {payload.hour_of_day:02d}:00 local time.",
            )
        )

    if payload.is_new_payee:
        signals.append(
            FraudSignal(
                code="NEW_PAYEE",
                label="First-Time Recipient",
                points=14,
                reason="Recipient has no prior verified ledger history with this account.",
            )
        )

    if payload.location_mismatch:
        signals.append(
            FraudSignal(
                code="GEO_MISMATCH",
                label="Region Mismatch",
                points=18,
                reason="Network origin differs from registered home corridor.",
            )
        )

    if payload.device_changed:
        signals.append(
            FraudSignal(
                code="DEVICE_SIM_CHANGE",
                label="Unrecognized Device or SIM",
                points=22,
                reason="Session device fingerprint or SIM registration changed recently.",
            )
        )

    raw_score = sum(sig.points for sig in signals)
    risk_score = min(100, max(0, raw_score))

    if risk_score >= 65:
        verdict = "Hold for Verification"
        user_action = (
            "Pause settlement automatically. Confirm out-of-band via verified biometric or "
            "trusted hardware callback before releasing funds."
        )
    elif risk_score >= 35:
        verdict = "Step-Up Challenge"
        user_action = (
            "Request lightweight one-time PIN or payee-name confirmation to protect the user "
            "without locking legitimate access."
        )
    else:
        verdict = "Approve"
        user_action = "Clear immediately with zero friction; log telemetry to local anomaly baseline."

    return FraudScoreResponse(
        merchant_note=payload.merchant_note,
        risk_score=risk_score,
        verdict=verdict,
        signals=signals,
        user_action=user_action,
    )
