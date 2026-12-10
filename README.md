# Aureum — Quiet Infrastructure for Financial Inclusion & Fraud Protection

Aureum is a FinTech and Financial Inclusion web application combining a scroll-choreographed editorial landing architecture with three validated diagnostic tools for **personal finance literacy**, **deterministic fraud detection**, and **inclusive digital banking access**.

## Key Capabilities

- **Cashflow & Fee-Drain Analyzer (`POST /api/finance/analyze`)**: Models household discretionary margin, debt-to-income ratio, 3-month emergency runway targets, and the 10-year compounded opportunity cost of monthly banking/overdraft fees.
- **Fraud Anomaly Shield (`POST /api/fraud/score`)**: Transparent 0–100 point scoring across payment rail baseline, spend outlier ratio, hourly transaction velocity, off-hour activity, new payees, region mismatch, and device/SIM changes.
- **Digital Access Readiness (`POST /api/inclusion/assess`)**: Matches connectivity (`broadband`, `mobile_3g`, `ussd_sms`) and progressive identity tiers to zero-minimum digital or offline USSD rails while quantifying annual savings over cash-agent fees.
- **Editorial Scroll Choreography & Procedural Canvas**:
  - Four pinned sticky stages (`280svh`–`380svh`) driven by a single `requestAnimationFrame`-throttled scroll handler writing CSS custom properties on `:root`.
  - Procedural hero contour field (46 lines, every 9th in `#B9E5F3`), five seeded harmonic plate canvases with drifting f-holes, four distinct redrawn process diagrams (`01`–`04`), and a 26-line sage parallax plate.
  - Per-word split headlines and staggered `[data-rev]` elements managed by a single `IntersectionObserver` (`threshold: 0.12`).

## Running Locally

```powershell
cd C:\Users\acyff\.gemini\antigravity\scratch\aureum
$env:PYTHONPATH = "."
python -m aureum
```

Open `http://127.0.0.1:8000` in your browser.

## Running Tests

```powershell
cd C:\Users\acyff\.gemini\antigravity\scratch\aureum
$env:PYTHONPATH = "."
python -m pytest -v
```
