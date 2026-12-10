"""FastAPI application entrypoint and security middleware for Aureum."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from aureum import __version__
from aureum.schemas import (
    FinanceAnalyzeRequest,
    FinanceAnalyzeResponse,
    FraudScoreRequest,
    FraudScoreResponse,
    InclusionAssessRequest,
    InclusionAssessResponse,
)
from aureum.services.finance_service import analyze_personal_finance
from aureum.services.fraud_service import score_transaction_fraud
from aureum.services.inclusion_service import assess_digital_inclusion

_BASE_DIR = Path(__file__).resolve().parent
_STATIC_DIR = _BASE_DIR / "static"

_CSP_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data:; "
    "connect-src 'self'; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "frame-ancestors 'none'"
)


def create_app() -> FastAPI:
    """Create and configure the Aureum FastAPI application."""
    app = FastAPI(
        title="Aureum — Financial Inclusion & Fraud Shield",
        version=__version__,
        docs_url="/api/docs",
        redoc_url=None,
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = _CSP_POLICY
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response

    @app.get("/api/health")
    def health_check() -> dict[str, str]:
        return {"status": "ok", "service": "aureum", "version": __version__}

    @app.post("/api/finance/analyze", response_model=FinanceAnalyzeResponse)
    def finance_analyze(payload: FinanceAnalyzeRequest) -> FinanceAnalyzeResponse:
        return analyze_personal_finance(payload)

    @app.post("/api/fraud/score", response_model=FraudScoreResponse)
    def fraud_score(payload: FraudScoreRequest) -> FraudScoreResponse:
        return score_transaction_fraud(payload)

    @app.post("/api/inclusion/assess", response_model=InclusionAssessResponse)
    def inclusion_assess(payload: InclusionAssessRequest) -> InclusionAssessResponse:
        return assess_digital_inclusion(payload)

    if _STATIC_DIR.exists():
        app.mount("/static", StaticFiles(directory=str(_STATIC_DIR)), name="static")

    @app.get("/", include_in_schema=False)
    def serve_index() -> FileResponse:
        return FileResponse(str(_STATIC_DIR / "index.html"))

    return app


app = create_app()
