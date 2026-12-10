/**
 * Main entrypoint coordinating canvas renderers, scroll choreography, and workbench.
 */

import {
  drawCataloguePlates,
  drawHeroContours,
  drawParallaxContours,
  drawProcessDiagram,
} from "./canvas-plates.js";
import { initPerAtomMotion, initScrollChoreography } from "./scroll-engine.js";
import { initWorkbench } from "./workbench.js";

function bootstrap() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  initPerAtomMotion(reducedMotion);
  initWorkbench();

  const heroCanvas = document.getElementById("hero-canvas");
  const plateCanvases = Array.from(document.querySelectorAll(".plate-canvas"));
  const processCanvas = document.getElementById("process-canvas");
  const parallaxCanvas = document.getElementById("parallax-canvas");

  let activeProcessStep = 0;

  const scrollState = initScrollChoreography({
    reducedMotion,
    onStepChange: (step) => {
      activeProcessStep = step;
      if (processCanvas) {
        drawProcessDiagram(processCanvas, activeProcessStep, performance.now() * 0.001);
      }
    },
  });

  activeProcessStep = scrollState.getActiveStep();

  const visibleCanvases = new Set();
  const allCanvases = [heroCanvas, ...plateCanvases, processCanvas, parallaxCanvas].filter(Boolean);

  if ("IntersectionObserver" in window) {
    const canvasObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visibleCanvases.add(entry.target);
          else visibleCanvases.delete(entry.target);
        });
      },
      { rootMargin: "200px 0px" }
    );
    allCanvases.forEach((c) => canvasObserver.observe(c));
  } else {
    allCanvases.forEach((c) => visibleCanvases.add(c));
  }

  const renderVisibleCanvases = (timeSec, forceAll = false) => {
    if (heroCanvas && (forceAll || visibleCanvases.has(heroCanvas))) {
      drawHeroContours(heroCanvas, timeSec);
    }
    const visiblePlates = forceAll
      ? plateCanvases
      : plateCanvases.filter((c) => visibleCanvases.has(c));
    if (visiblePlates.length > 0) {
      drawCataloguePlates(visiblePlates, timeSec);
    }
    if (processCanvas && (forceAll || visibleCanvases.has(processCanvas))) {
      drawProcessDiagram(processCanvas, activeProcessStep, timeSec);
    }
    if (parallaxCanvas && (forceAll || visibleCanvases.has(parallaxCanvas))) {
      drawParallaxContours(parallaxCanvas, timeSec);
    }
  };

  if (reducedMotion) {
    renderVisibleCanvases(0, true);
    window.addEventListener("resize", () => renderVisibleCanvases(0, true));
    return;
  }

  // Initial paint before first scroll/observer callback
  renderVisibleCanvases(0, true);

  const tick = (now) => {
    const timeSec = now * 0.001;
    renderVisibleCanvases(timeSec, false);
    window.requestAnimationFrame(tick);
  };

  window.requestAnimationFrame(tick);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
