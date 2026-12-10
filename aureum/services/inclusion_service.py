"""Digital banking access and financial inclusion readiness engine."""

from __future__ import annotations

from typing import List

from aureum.schemas import (
    ConnectivityTier,
    IdentificationTier,
    InclusionAssessRequest,
    InclusionAssessResponse,
)


def assess_digital_inclusion(payload: InclusionAssessRequest) -> InclusionAssessResponse:
    """Recommend lowest-barrier banking rail and quantify annual predatory-fee savings."""
    # Estimate traditional predatory fee burden for low-balance / cash-reliant households:
    # Monthly maintenance ($12 if balance < $500) + cash/remittance surcharge ($4.50/transfer)
    maintenance_annual = 144.0 if payload.monthly_avg_balance < 500.0 else 60.0
    transfer_fee_unit = 4.5 if payload.uses_cash_agents else 2.25
    traditional_annual = round(maintenance_annual + (payload.monthly_transfers * 12 * transfer_fee_unit), 2)

    # Aureum transparent zero-minimum digital rail: $0 maintenance + $0.15 flat micro-transfer cost
    aureum_annual = round(payload.monthly_transfers * 12 * 0.15, 2)
    annual_savings = round(max(0.0, traditional_annual - aureum_annual), 2)

    score = 45
    if payload.connectivity == ConnectivityTier.BROADBAND:
        score += 25
    elif payload.connectivity == ConnectivityTier.MOBILE_3G:
        score += 18
    else:
        score += 12  # USSD rail still supported, slightly lower feature richness

    if payload.id_tier == IdentificationTier.NATIONAL_ID:
        score += 25
    elif payload.id_tier == IdentificationTier.COMMUNITY_ATTESTATION:
        score += 15
    else:
        score += 5

    if not payload.uses_cash_agents:
        score += 5

    access_score = min(100, max(0, score))

    if payload.connectivity == ConnectivityTier.USSD_SMS:
        recommended_rail = "Offline-First USSD & SMS Micro-Ledger"
    elif payload.id_tier == IdentificationTier.UNVERIFIED or payload.monthly_avg_balance < 150.0:
        recommended_rail = "Tier-1 Lightweight Mobile Wallet (Zero-Minimum)"
    else:
        recommended_rail = "Full Digital Inclusion Ledger & Instant P2P Rail"

    steps: List[str] = []
    if payload.id_tier == IdentificationTier.UNVERIFIED:
        steps.append(
            "Open a capped starter wallet using phone-number ownership and local utility or "
            "cooperative attestation while preparing formal ID."
        )
    elif payload.id_tier == IdentificationTier.COMMUNITY_ATTESTATION:
        steps.append(
            "Activate Tier-2 progressive KYC via community or employer attestation with instant "
            "daily transfer limits and zero minimum balance."
        )
    else:
        steps.append("Complete instant digital ID verification with zero branch visit required.")

    if payload.connectivity == ConnectivityTier.USSD_SMS:
        steps.append("Dial USSD offline session codes for balance checks, PIN-locked transfers, and fraud alerts.")
    else:
        steps.append("Enable low-bandwidth progressive web sync (<40 KB payload per ledger refresh).")

    if payload.uses_cash_agents:
        steps.append(
            "Shift recurring utility and peer transfers from cash agents to direct zero-fee digital settlement."
        )

    steps.append("Turn on instant SMS/push transaction receipts to build verifiable financial history.")

    literacy_note = (
        f"Eliminating minimum-balance penalties and cash-agent surcharges saves an estimated "
        f"${annual_savings:,.2f} per year — turning dormant fee drag into emergency liquidity."
    )

    return InclusionAssessResponse(
        recommended_rail=recommended_rail,
        access_score=access_score,
        estimated_annual_savings=annual_savings,
        traditional_annual_fee_est=traditional_annual,
        aureum_annual_fee_est=aureum_annual,
        onboarding_steps=steps,
        literacy_note=literacy_note,
    )
