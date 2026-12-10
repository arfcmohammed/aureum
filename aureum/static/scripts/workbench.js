/**
 * Interactive FinTech & Financial Inclusion Workbench controller.
 * Validates inputs strictly, queries FastAPI endpoints, and renders results
 * exclusively via textContent / createElement to prevent DOM XSS.
 */

const FRAUD_PRESETS = {
  routine: {
    merchant_note: "Neighborhood Grocery Co-op",
    amount: 42.8,
    monthly_typical_spend: 900,
    channel: "mobile_wallet",
    velocity_last_hour: 1,
    hour_of_day: 15,
    is_new_payee: false,
    location_mismatch: false,
    device_changed: false,
  },
  suspicious: {
    merchant_note: "New Utility Broker",
    amount: 720,
    monthly_typical_spend: 900,
    channel: "bank_transfer",
    velocity_last_hour: 3,
    hour_of_day: 2,
    is_new_payee: true,
    location_mismatch: false,
    device_changed: false,
  },
  takeover: {
    merchant_note: "Unverified External Wire",
    amount: 1850,
    monthly_typical_spend: 900,
    channel: "bank_transfer",
    velocity_last_hour: 6,
    hour_of_day: 3,
    is_new_payee: true,
    location_mismatch: true,
    device_changed: true,
  },
};

function formatCurrency(num) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(num);
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function renderKpiCell(label, value) {
  const cell = createEl("div", "kpi-cell");
  cell.appendChild(createEl("div", "kpi-label", label));
  cell.appendChild(createEl("div", "kpi-value", value));
  return cell;
}

function renderError(container, statusEl, message) {
  container.replaceChildren(
    createEl("p", "mono-strap", "VALIDATION NOTICE"),
    createEl("div", "error-banner", message)
  );
  if (statusEl) statusEl.textContent = "CHECK INPUTS";
}

function renderFinanceResults(container, data) {
  const fragment = document.createDocumentFragment();
  fragment.appendChild(createEl("p", "mono-strap", "DIAGNOSTIC LEDGER"));
  fragment.appendChild(createEl("h3", "result-headline", data.health_band));

  const kpis = createEl("div", "kpi-grid");
  kpis.appendChild(renderKpiCell("Monthly Margin", formatCurrency(data.discretionary_margin)));
  kpis.appendChild(renderKpiCell("Emergency Runway", `${data.emergency_runway_months.toFixed(1)} mo`));
  kpis.appendChild(renderKpiCell("Annual Fee Drain", formatCurrency(data.annual_fee_drain)));
  kpis.appendChild(
    renderKpiCell("10-Yr Fee Cost (5%)", formatCurrency(data.ten_year_fee_opportunity_cost))
  );
  kpis.appendChild(renderKpiCell("Debt-to-Income", `${data.debt_to_income_percent.toFixed(1)}%`));
  kpis.appendChild(renderKpiCell("Est. Monthly Interest", formatCurrency(data.monthly_interest_estimate)));
  fragment.appendChild(kpis);

  const list = createEl("ul", "guidance-list");
  data.guidance.forEach((item) => {
    const li = createEl("li");
    li.appendChild(createEl("strong", null, `${item.title} [${item.priority.toUpperCase()}]`));
    li.appendChild(createEl("span", null, item.detail));
    list.appendChild(li);
  });
  fragment.appendChild(list);

  container.replaceChildren(fragment);
}

function renderFraudResults(container, data) {
  const fragment = document.createDocumentFragment();
  fragment.appendChild(createEl("p", "mono-strap", `ANOMALY REPORT · ${data.merchant_note}`));
  fragment.appendChild(createEl("h3", "result-headline", `${data.verdict} (${data.risk_score}/100)`));

  const kpis = createEl("div", "kpi-grid");
  kpis.appendChild(renderKpiCell("Composite Score", `${data.risk_score} / 100`));
  kpis.appendChild(renderKpiCell("Signals Triggered", String(data.signals.length)));
  fragment.appendChild(kpis);

  fragment.appendChild(createEl("p", null, data.user_action));

  const list = createEl("ul", "guidance-list");
  data.signals.forEach((sig) => {
    const li = createEl("li");
    li.appendChild(createEl("strong", null, `${sig.label} (+${sig.points} pts)`));
    li.appendChild(createEl("span", null, sig.reason));
    list.appendChild(li);
  });
  fragment.appendChild(list);

  container.replaceChildren(fragment);
}

function renderInclusionResults(container, data) {
  const fragment = document.createDocumentFragment();
  fragment.appendChild(createEl("p", "mono-strap", "RECOMMENDED ACCESS RAIL"));
  fragment.appendChild(createEl("h3", "result-headline", data.recommended_rail));

  const kpis = createEl("div", "kpi-grid");
  kpis.appendChild(renderKpiCell("Access Readiness", `${data.access_score} / 100`));
  kpis.appendChild(renderKpiCell("Est. Annual Savings", formatCurrency(data.estimated_annual_savings)));
  kpis.appendChild(renderKpiCell("Legacy Fee Burden", formatCurrency(data.traditional_annual_fee_est)));
  kpis.appendChild(renderKpiCell("Aureum Rail Cost", formatCurrency(data.aureum_annual_fee_est)));
  fragment.appendChild(kpis);

  fragment.appendChild(createEl("p", null, data.literacy_note));

  const list = createEl("ul", "guidance-list");
  data.onboarding_steps.forEach((step, idx) => {
    const li = createEl("li");
    li.appendChild(createEl("strong", null, `Step 0${idx + 1}`));
    li.appendChild(createEl("span", null, step));
    list.appendChild(li);
  });
  fragment.appendChild(list);

  container.replaceChildren(fragment);
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  if (!response.ok) {
    const detail = Array.isArray(body?.detail)
      ? body.detail.map((d) => d.msg).join("; ")
      : body?.detail || "Invalid request parameters.";
    throw new Error(detail);
  }
  return body;
}

function parseFiniteNumber(raw, label, min, max) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  return num;
}

export function initWorkbench() {
  const tabs = Array.from(document.querySelectorAll(".wb-tab"));
  const panels = Array.from(document.querySelectorAll(".wb-panel"));

  const activateTab = (panelKey, focusTab = false) => {
    tabs.forEach((tab) => {
      const selected = tab.dataset.panel === panelKey;
      tab.classList.toggle("is-selected", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      if (selected && focusTab) tab.focus();
    });
    panels.forEach((panel) => {
      const match = panel.id === `panel-${panelKey}`;
      panel.hidden = !match;
    });
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab.dataset.panel));
    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        const next = tabs[(index + 1) % tabs.length];
        activateTab(next.dataset.panel, true);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        const prev = tabs[(index - 1 + tabs.length) % tabs.length];
        activateTab(prev.dataset.panel, true);
      } else if (event.key === "Home") {
        event.preventDefault();
        activateTab(tabs[0].dataset.panel, true);
      } else if (event.key === "End") {
        event.preventDefault();
        activateTab(tabs[tabs.length - 1].dataset.panel, true);
      }
    });
  });

  // Connect catalogue rail "Launch ..." buttons directly to workbench tabs
  document.querySelectorAll("[data-workbench-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.workbenchTarget;
      activateTab(target, false);
      const section = document.getElementById("workbench");
      if (section) {
        section.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  // 1. Finance form
  const financeForm = document.getElementById("finance-form");
  const financeResults = document.getElementById("finance-results");
  const financeStatus = document.getElementById("finance-status");

  const runFinance = async () => {
    if (!financeForm || !financeResults) return;
    try {
      if (financeStatus) financeStatus.textContent = "COMPUTING...";
      const payload = {
        monthly_income: parseFiniteNumber(financeForm.monthly_income.value, "Monthly Net Income", 1, 1000000),
        essential_expenses: parseFiniteNumber(financeForm.essential_expenses.value, "Essential Living Costs", 0, 1000000),
        debt_payments: parseFiniteNumber(financeForm.debt_payments.value, "Monthly Debt Payments", 0, 1000000),
        monthly_fees: parseFiniteNumber(financeForm.monthly_fees.value, "Monthly Fees", 0, 50000),
        emergency_savings: parseFiniteNumber(financeForm.emergency_savings.value, "Emergency Savings", 0, 10000000),
        debt_apr_percent: parseFiniteNumber(financeForm.debt_apr_percent.value, "Debt APR", 0, 500),
      };
      const data = await postJson("/api/finance/analyze", payload);
      renderFinanceResults(financeResults, data);
      if (financeStatus) financeStatus.textContent = "UPDATED";
    } catch (err) {
      renderError(financeResults, financeStatus, err.message);
    }
  };

  if (financeForm) {
    financeForm.addEventListener("submit", (e) => {
      e.preventDefault();
      runFinance();
    });
  }

  // 2. Fraud form & presets
  const fraudForm = document.getElementById("fraud-form");
  const fraudResults = document.getElementById("fraud-results");
  const fraudStatus = document.getElementById("fraud-status");

  const runFraud = async () => {
    if (!fraudForm || !fraudResults) return;
    try {
      if (fraudStatus) fraudStatus.textContent = "SCORING...";
      const payload = {
        merchant_note: (fraudForm.merchant_note.value || "Standard payment").slice(0, 80),
        amount: parseFiniteNumber(fraudForm.amount.value, "Transaction Amount", 0.01, 1000000),
        monthly_typical_spend: parseFiniteNumber(fraudForm.monthly_typical_spend.value, "Typical Monthly Spend", 1, 1000000),
        channel: fraudForm.channel.value,
        velocity_last_hour: parseFiniteNumber(fraudForm.velocity_last_hour.value, "Velocity", 0, 500),
        hour_of_day: parseFiniteNumber(fraudForm.hour_of_day.value, "Local Hour", 0, 23),
        is_new_payee: Boolean(fraudForm.is_new_payee.checked),
        location_mismatch: Boolean(fraudForm.location_mismatch.checked),
        device_changed: Boolean(fraudForm.device_changed.checked),
      };
      const data = await postJson("/api/fraud/score", payload);
      renderFraudResults(fraudResults, data);
      if (fraudStatus) fraudStatus.textContent = "SCORED";
    } catch (err) {
      renderError(fraudResults, fraudStatus, err.message);
    }
  };

  if (fraudForm) {
    fraudForm.addEventListener("submit", (e) => {
      e.preventDefault();
      runFraud();
    });

    document.querySelectorAll("[data-fraud-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = FRAUD_PRESETS[btn.dataset.fraudPreset];
        if (!preset) return;
        fraudForm.merchant_note.value = preset.merchant_note;
        fraudForm.amount.value = preset.amount;
        fraudForm.monthly_typical_spend.value = preset.monthly_typical_spend;
        fraudForm.channel.value = preset.channel;
        fraudForm.velocity_last_hour.value = preset.velocity_last_hour;
        fraudForm.hour_of_day.value = preset.hour_of_day;
        fraudForm.is_new_payee.checked = preset.is_new_payee;
        fraudForm.location_mismatch.checked = preset.location_mismatch;
        fraudForm.device_changed.checked = preset.device_changed;
        runFraud();
      });
    });
  }

  // 3. Inclusion form
  const inclusionForm = document.getElementById("inclusion-form");
  const inclusionResults = document.getElementById("inclusion-results");
  const inclusionStatus = document.getElementById("inclusion-status");

  const runInclusion = async () => {
    if (!inclusionForm || !inclusionResults) return;
    try {
      if (inclusionStatus) inclusionStatus.textContent = "ASSESSING...";
      const payload = {
        monthly_avg_balance: parseFiniteNumber(inclusionForm.monthly_avg_balance.value, "Monthly Balance", 0, 1000000),
        connectivity: inclusionForm.connectivity.value,
        id_tier: inclusionForm.id_tier.value,
        monthly_transfers: parseFiniteNumber(inclusionForm.monthly_transfers.value, "Monthly Transfers", 0, 1000),
        uses_cash_agents: Boolean(inclusionForm.uses_cash_agents.checked),
      };
      const data = await postJson("/api/inclusion/assess", payload);
      renderInclusionResults(inclusionResults, data);
      if (inclusionStatus) inclusionStatus.textContent = "ASSESSED";
    } catch (err) {
      renderError(inclusionResults, inclusionStatus, err.message);
    }
  };

  if (inclusionForm) {
    inclusionForm.addEventListener("submit", (e) => {
      e.preventDefault();
      runInclusion();
    });
  }

  // Run initial diagnostics so the workbench displays live figures immediately
  runFinance();
  runFraud();
  runInclusion();
}
