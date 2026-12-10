"""Validated request and response schemas for Aureum FinTech services."""

from __future__ import annotations

import math
import re
from enum import Enum
from typing import List

from pydantic import BaseModel, ConfigDict, Field, field_validator

_CONTROL_CHAR_RE = re.compile(r"[\x00-\x1f\x7f]")


def _validate_finite_float(value: float) -> float:
    """Reject NaN and infinite floating-point inputs."""
    if not math.isfinite(value):
        raise ValueError("Value must be a finite number.")
    return round(float(value), 2)


def sanitize_label(value: str, max_length: int = 80) -> str:
    """Strip control characters and normalize whitespace for safe display."""
    cleaned = _CONTROL_CHAR_RE.sub("", value).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].strip()
    return cleaned


class StrictBaseModel(BaseModel):
    """Base schema rejecting unknown fields for strict API input hygiene."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class FinanceAnalyzeRequest(StrictBaseModel):
    """Input payload for the Personal Finance & Literacy Simulator."""

    monthly_income: float = Field(..., gt=0, le=1_000_000, description="Net monthly income")
    essential_expenses: float = Field(..., ge=0, le=1_000_000, description="Monthly housing, food, utilities")
    debt_payments: float = Field(..., ge=0, le=1_000_000, description="Monthly minimum debt obligations")
    monthly_fees: float = Field(..., ge=0, le=50_000, description="Monthly banking, overdraft, and transfer fees")
    emergency_savings: float = Field(..., ge=0, le=10_000_000, description="Current liquid emergency reserve")
    debt_apr_percent: float = Field(default=18.0, ge=0, le=500, description="Weighted average debt APR (%)")

    @field_validator(
        "monthly_income",
        "essential_expenses",
        "debt_payments",
        "monthly_fees",
        "emergency_savings",
        "debt_apr_percent",
    )
    @classmethod
    def check_finite(cls, v: float) -> float:
        return _validate_finite_float(v)


class FinanceGuidanceItem(BaseModel):
    """Actionable plain-language financial literacy insight."""

    title: str
    detail: str
    priority: str


class FinanceAnalyzeResponse(BaseModel):
    """Structured cashflow, fee-drain, and literacy assessment."""

    discretionary_margin: float
    needs_ratio_percent: float
    debt_to_income_percent: float
    annual_fee_drain: float
    ten_year_fee_opportunity_cost: float
    emergency_runway_months: float
    monthly_interest_estimate: float
    health_band: str
    guidance: List[FinanceGuidanceItem]


class TransactionChannel(str, Enum):
    """Supported payment and transfer rails."""

    CARD = "card"
    MOBILE_WALLET = "mobile_wallet"
    USSD = "ussd"
    BANK_TRANSFER = "bank_transfer"


class FraudScoreRequest(StrictBaseModel):
    """Input payload for the Real-Time Fraud Anomaly Shield."""

    amount: float = Field(..., gt=0, le=1_000_000, description="Transaction amount")
    monthly_typical_spend: float = Field(..., gt=0, le=1_000_000, description="User baseline monthly spend")
    channel: TransactionChannel = Field(..., description="Payment rail used")
    velocity_last_hour: int = Field(..., ge=0, le=500, description="Number of transactions in past 60 minutes")
    hour_of_day: int = Field(..., ge=0, le=23, description="Local hour (0-23)")
    is_new_payee: bool = Field(default=False, description="First-time recipient or merchant")
    location_mismatch: bool = Field(default=False, description="IP/SIM region differs from home profile")
    device_changed: bool = Field(default=False, description="Unrecognized device or recent SIM change")
    merchant_note: str = Field(default="Standard payment", max_length=80, description="Optional label")

    @field_validator("amount", "monthly_typical_spend")
    @classmethod
    def check_finite(cls, v: float) -> float:
        return _validate_finite_float(v)

    @field_validator("merchant_note")
    @classmethod
    def clean_note(cls, v: str) -> str:
        cleaned = sanitize_label(v, max_length=80)
        return cleaned or "Standard payment"


class FraudSignal(BaseModel):
    """Individual weighted fraud risk factor."""

    code: str
    label: str
    points: int
    reason: str


class FraudScoreResponse(BaseModel):
    """Structured fraud risk evaluation and mitigation steps."""

    merchant_note: str
    risk_score: int
    verdict: str
    signals: List[FraudSignal]
    user_action: str


class ConnectivityTier(str, Enum):
    """Available network connectivity profiles."""

    BROADBAND = "broadband"
    MOBILE_3G = "mobile_3g"
    USSD_SMS = "ussd_sms"


class IdentificationTier(str, Enum):
    """Available identity verification tiers for inclusive onboarding."""

    NATIONAL_ID = "national_id"
    COMMUNITY_ATTESTATION = "community_attestation"
    UNVERIFIED = "unverified"


class InclusionAssessRequest(StrictBaseModel):
    """Input payload for Digital Banking Access & Inclusion Readiness."""

    monthly_avg_balance: float = Field(..., ge=0, le=1_000_000, description="Typical monthly account balance")
    connectivity: ConnectivityTier = Field(..., description="Primary network access")
    id_tier: IdentificationTier = Field(..., description="Available identity documentation")
    monthly_transfers: int = Field(..., ge=0, le=1000, description="Monthly P2P or remittance transfers")
    uses_cash_agents: bool = Field(default=False, description="Relies on cash-in/cash-out agents")

    @field_validator("monthly_avg_balance")
    @classmethod
    def check_finite(cls, v: float) -> float:
        return _validate_finite_float(v)


class InclusionAssessResponse(BaseModel):
    """Structured digital banking access recommendation and fee comparison."""

    recommended_rail: str
    access_score: int
    estimated_annual_savings: float
    traditional_annual_fee_est: float
    aureum_annual_fee_est: float
    onboarding_steps: List[str]
    literacy_note: str
