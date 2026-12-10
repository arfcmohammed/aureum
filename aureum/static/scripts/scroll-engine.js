/**
 * Scroll choreography, per-word splitting, and IntersectionObserver reveal budget.
 * Uses a single rAF-throttled scroll handler writing CSS custom properties on :root.
 */

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

/**
 * Compute normalized progress [0..1] across a sticky pinned stage.
 */
function stageProgress(section) {
  const rect = section.getBoundingClientRect();
  const totalScrollable = section.offsetHeight - window.innerHeight;
  if (totalScrollable <= 0) return 0;
  return clamp01(-rect.top / totalScrollable);
}

/**
 * Split text inside [data-split] elements into per-word inline-block spans
 * while preserving <em> wrappers without using unsafe innerHTML strings.
 */
export function initPerAtomMotion(reducedMotion) {
  const splitTargets = document.querySelectorAll("[data-split]");
  splitTargets.forEach((el) => {
    const childNodes = Array.from(el.childNodes);
    const fragment = document.createDocumentFragment();
    let wordIndex = 0;

    const appendWordsFromText = (text, wrapperTag, wrapperClass) => {
      const tokens = text.split(/(\s+)/);
      tokens.forEach((token) => {
        if (!token) return;
        if (/^\s+$/.test(token)) {
          fragment.appendChild(document.createTextNode(" "));
          return;
        }
        const span = document.createElement("span");
        span.className = "word";
        span.style.setProperty("--wd", `${wordIndex * 38}ms`);
        span.textContent = token;

        if (wrapperTag) {
          const inner = document.createElement(wrapperTag);
          if (wrapperClass) inner.className = wrapperClass;
          inner.appendChild(span);
          fragment.appendChild(inner);
        } else {
          fragment.appendChild(span);
        }
        wordIndex += 1;
      });
    };

    childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        appendWordsFromText(node.textContent || "", null, null);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = node.tagName.toLowerCase();
        const cls = node.getAttribute("class") || "";
        appendWordsFromText(node.textContent || "", tag, cls);
      }
    });

    el.replaceChildren(fragment);
  });

  const revTargets = document.querySelectorAll("[data-rev]");
  revTargets.forEach((el, idx) => {
    // Stagger each element deterministically in 40..90ms steps within local groups
    const delayMs = (idx % 12) * 55;
    el.style.setProperty("--d", `${delayMs}ms`);
  });

  const allTargets = [...splitTargets, ...revTargets];
  if (reducedMotion || !("IntersectionObserver" in window)) {
    allTargets.forEach((el) => el.classList.add("is-in"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  allTargets.forEach((el) => observer.observe(el));
}

const PROCESS_META = [
  {
    numeral: "01",
    caption: "FIGURE 01 — CONCENTRIC CASHFLOW RINGS",
    ariaLabel: "Diagram for step 01: six concentric pulsing rings representing cashflow diagnosis",
  },
  {
    numeral: "02",
    caption: "FIGURE 02 — PHYLLOTAXIS ANOMALY ISOLATION",
    ariaLabel: "Diagram for step 02: 38-point phyllotaxis spiral with one active point illuminated",
  },
  {
    numeral: "03",
    caption: "FIGURE 03 — ACCESS MATRIX ROUTING",
    ariaLabel: "Diagram for step 03: five-by-five matrix with struck cells and one open rail",
  },
  {
    numeral: "04",
    caption: "FIGURE 04 — SETTLED BUFFER EQUILIBRIUM",
    ariaLabel: "Diagram for step 04: settled square frame with pulsing center reserve",
  },
];

export function initScrollChoreography({ onStepChange, reducedMotion }) {
  const rootStyle = document.documentElement.style;
  const heroStage = document.getElementById("hero");
  const railStage = document.getElementById("instruments");
  const railTrack = document.getElementById("rail-track");
  const railViewport = document.querySelector(".rail-viewport");
  const processStage = document.getElementById("method");
  const parallaxStage = document.getElementById("closing");

  const stepButtons = Array.from(document.querySelectorAll(".process-step"));
  const processNumeral = document.getElementById("process-numeral");
  const processCaption = document.getElementById("process-caption");
  const processCanvas = document.getElementById("process-canvas");

  let activeStep = 0;
  let manualOverrideStep = null;
  let rafScheduled = false;

  const applyStepDOM = (nextStep) => {
    if (nextStep === activeStep && processNumeral?.textContent === PROCESS_META[nextStep].numeral) {
      return;
    }
    activeStep = nextStep;
    stepButtons.forEach((btn, idx) => {
      const lit = idx <= nextStep;
      const isCurrent = idx === nextStep;
      btn.classList.toggle("is-lit", lit);
      btn.classList.toggle("is-active", isCurrent);
      btn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    });

    const meta = PROCESS_META[nextStep];
    if (processNumeral) processNumeral.textContent = meta.numeral;
    if (processCaption) processCaption.textContent = meta.caption;
    if (processCanvas) processCanvas.setAttribute("aria-label", meta.ariaLabel);
    onStepChange(nextStep);
  };

  stepButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number.parseInt(btn.dataset.stepIndex || "0", 10);
      manualOverrideStep = idx;
      applyStepDOM(idx);
    });
  });

  const syncRailOverflow = () => {
    if (!railTrack || !railViewport) return;
    const style = window.getComputedStyle(railViewport);
    const padLeft = Number.parseFloat(style.paddingLeft) || 0;
    const padRight = Number.parseFloat(style.paddingRight) || 0;
    const available = Math.max(0, window.innerWidth - padLeft - padRight);
    const overflow = Math.max(0, railTrack.scrollWidth - available);
    rootStyle.setProperty("--rail-overflow", `${overflow.toFixed(1)}px`);
  };

  const syncScrollVars = () => {
    rafScheduled = false;

    if (heroStage && !reducedMotion) {
      const p = stageProgress(heroStage);
      const y = -70 * p;
      const scale = 1 - 0.18 * p;
      const alpha = Math.max(0, 1 - p * 1.35);
      const vignette = 0.28 + 0.68 * p;
      rootStyle.setProperty("--hero-y", `${y.toFixed(2)}px`);
      rootStyle.setProperty("--hero-scale", scale.toFixed(4));
      rootStyle.setProperty("--hero-alpha", alpha.toFixed(4));
      rootStyle.setProperty("--hero-vignette", vignette.toFixed(4));
    }

    if (railStage) {
      const p = stageProgress(railStage);
      rootStyle.setProperty("--rail-progress", p.toFixed(5));
    }

    if (processStage) {
      const p = stageProgress(processStage);
      const scrollStep = Math.min(3, Math.floor(p * 4));
      if (manualOverrideStep !== null) {
        // Release manual lock once user scrolls past a tiny threshold
        if (Math.abs(p - manualOverrideStep / 4) > 0.28) {
          manualOverrideStep = null;
          applyStepDOM(scrollStep);
        }
      } else {
        applyStepDOM(scrollStep);
      }
    }

    if (parallaxStage && !reducedMotion) {
      const p = stageProgress(parallaxStage);
      const py = -3 + 6 * p;
      const pScale = 1.06 - 0.03 * p;
      rootStyle.setProperty("--parallax-y", `${py.toFixed(3)}%`);
      rootStyle.setProperty("--parallax-scale", pScale.toFixed(4));
    }
  };

  const onScroll = () => {
    if (!rafScheduled) {
      rafScheduled = true;
      window.requestAnimationFrame(syncScrollVars);
    }
  };

  syncRailOverflow();
  syncScrollVars();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    syncRailOverflow();
    onScroll();
  });

  return {
    getActiveStep: () => activeStep,
  };
}
