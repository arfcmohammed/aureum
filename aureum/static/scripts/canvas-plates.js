/**
 * Procedural canvas renderers for Aureum:
 * 1. Hero 46-line drifting contour field (every 9th line in ice blue)
 * 2. Five seeded harmonic instrument plates with drifting f-holes
 * 3. Process diagram redrawn cleanly per step (01-04)
 * 4. Parallax 26-line contour plate (every 6th line in sage)
 */

const COLORS = {
  paper: "#F5F5F2",
  ink: "#090B0C",
  clay: "#C9C3B9",
  sage: "#B8C0BC",
  ice: "#B9E5F3",
};

function syncCanvasSize(canvas) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: rect.width, height: rect.height };
}

/**
 * Draw 46 horizontal contour lines (paper at 7.5%, every 9th in ice at 34%).
 */
export function drawHeroContours(canvas, timeSec) {
  const surface = syncCanvasSize(canvas);
  if (!surface) return;
  const { ctx, width, height } = surface;
  ctx.clearRect(0, 0, width, height);

  const lineCount = 46;
  const margin = height * 0.06;
  const usableHeight = height - margin * 2;
  const stepX = Math.max(12, Math.round(width / 56));

  for (let i = 0; i < lineCount; i += 1) {
    const baseY = margin + (i / (lineCount - 1)) * usableHeight;
    const isIce = i % 9 === 0;
    ctx.beginPath();
    ctx.strokeStyle = isIce ? "rgba(185, 229, 243, 0.34)" : "rgba(245, 245, 242, 0.075)";
    ctx.lineWidth = isIce ? 1.15 : 0.85;

    for (let x = 0; x <= width + stepX; x += stepX) {
      const nx = x / width;
      const primary = Math.sin(nx * 5.2 + timeSec * 0.32 + i * 0.19) * 10.5;
      const slow = Math.sin(nx * 2.1 - timeSec * 0.16 + i * 0.31) * 7.0;
      const y = baseY + primary + slow;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/**
 * Draw one seeded polar-loop harmonic plate with two drifting f-holes and an ice neck line.
 * Every constant is deterministically derived from plateIndex (no Math.random).
 */
function drawSinglePlate(canvas, plateIndex, timeSec) {
  const surface = syncCanvasSize(canvas);
  if (!surface) return;
  const { ctx, width, height } = surface;
  ctx.clearRect(0, 0, width, height);

  // Subtle hairline grid markers in background
  ctx.strokeStyle = "rgba(9, 11, 12, 0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, height * 0.08);
  ctx.lineTo(width * 0.5, height * 0.92);
  ctx.stroke();

  const cx = width * 0.5;
  const cy = height * 0.54;
  const baseRadius = Math.min(width, height) * (0.29 + (plateIndex % 3) * 0.015);
  const c2 = 0.22 + plateIndex * 0.028;
  const c4 = -0.09 + ((plateIndex % 2 === 0 ? 1 : -1) * (0.025 + plateIndex * 0.008));
  const waistPull = 0.07 + plateIndex * 0.012;

  ctx.beginPath();
  const segments = 120;
  for (let s = 0; s <= segments; s += 1) {
    const a = (s / segments) * Math.PI * 2;
    const r =
      baseRadius *
      (1 + c2 * Math.cos(2 * a) + c4 * Math.cos(4 * a) - waistPull * Math.sin(a) * Math.cos(2 * a));
    const px = cx + Math.sin(a) * r * 0.86;
    const py = cy - Math.cos(a) * r * 1.18;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = COLORS.clay;
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Ice-blue axial neck line seeded per plate
  const neckTop = height * (0.07 + (plateIndex % 2) * 0.02);
  const neckBottom = cy - baseRadius * 0.25;
  ctx.beginPath();
  ctx.strokeStyle = COLORS.ice;
  ctx.lineWidth = 2;
  ctx.moveTo(cx, neckTop);
  ctx.lineTo(cx, neckBottom);
  ctx.stroke();

  // Mirrored harmonic f-hole strokes drifting smoothly on sine
  const driftX = Math.sin(timeSec * 0.85 + plateIndex * 1.1) * (width * 0.012);
  const driftY = Math.cos(timeSec * 0.65 + plateIndex * 0.9) * (height * 0.01);
  const holeHeight = baseRadius * (0.58 + plateIndex * 0.03);
  const holeOffset = width * (0.14 + (plateIndex % 3) * 0.018);

  [-1, 1].forEach((side) => {
    const xBase = cx + side * (holeOffset + driftX);
    const yMid = cy + height * 0.03 + driftY * side;
    ctx.beginPath();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.3;
    ctx.moveTo(xBase - side * 4, yMid - holeHeight * 0.5);
    ctx.bezierCurveTo(
      xBase + side * 12,
      yMid - holeHeight * 0.2,
      xBase - side * 12,
      yMid + holeHeight * 0.2,
      xBase + side * 4,
      yMid + holeHeight * 0.5
    );
    ctx.stroke();
  });
}

export function drawCataloguePlates(canvases, timeSec) {
  canvases.forEach((canvas) => {
    const idx = Number.parseInt(canvas.dataset.plateIndex || "0", 10);
    drawSinglePlate(canvas, Number.isFinite(idx) ? idx : 0, timeSec);
  });
}

/**
 * Redraw process canvas completely based on active stepIndex (0..3).
 */
export function drawProcessDiagram(canvas, stepIndex, timeSec) {
  const surface = syncCanvasSize(canvas);
  if (!surface) return;
  const { ctx, width, height } = surface;
  ctx.clearRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.5;
  const minSide = Math.min(width, height);

  if (stepIndex === 0) {
    // Step 1: Six concentric rings whose radii pulse
    const ringCount = 6;
    for (let i = 1; i <= ringCount; i += 1) {
      const pulse = Math.sin(timeSec * 1.5 - i * 0.55) * (minSide * 0.015);
      const radius = (i / ringCount) * (minSide * 0.39) + pulse;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, radius), 0, Math.PI * 2);
      ctx.strokeStyle = i === ringCount ? COLORS.ice : "rgba(245, 245, 242, 0.42)";
      ctx.lineWidth = i === ringCount ? 1.6 : 1;
      ctx.stroke();
    }
    return;
  }

  if (stepIndex === 1) {
    // Step 2: 38-point phyllotaxis spiral (angle q * 2.399, r ~ sqrt(q/38)) with one point lit
    const total = 38;
    const maxR = minSide * 0.4;
    const litIndex = Math.floor(timeSec * 3.2) % total;

    for (let q = 1; q <= total; q += 1) {
      const angle = q * 2.399;
      const r = Math.sqrt(q / total) * maxR;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      const isLit = q - 1 === litIndex;

      ctx.beginPath();
      ctx.arc(px, py, isLit ? 5.5 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? COLORS.ice : "rgba(245, 245, 242, 0.44)";
      ctx.fill();
    }
    return;
  }

  if (stepIndex === 2) {
    // Step 3: 5x5 grid with every cell struck through by a diagonal except one, which is ice
    const grid = 5;
    const pad = minSide * 0.14;
    const cellSize = (minSide - pad * 2) / grid;
    const activeCell = Math.floor(timeSec * 0.8) % (grid * grid);

    for (let row = 0; row < grid; row += 1) {
      for (let col = 0; col < grid; col += 1) {
        const idx = row * grid + col;
        const x = pad + col * cellSize;
        const y = pad + row * cellSize;
        const isActive = idx === activeCell;

        ctx.strokeStyle = isActive ? COLORS.ice : "rgba(245, 245, 242, 0.28)";
        ctx.lineWidth = isActive ? 1.8 : 1;
        ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);

        if (isActive) {
          ctx.fillStyle = "rgba(185, 229, 243, 0.18)";
          ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        } else {
          ctx.beginPath();
          ctx.moveTo(x + 4, y + cellSize - 4);
          ctx.lineTo(x + cellSize - 4, y + 4);
          ctx.stroke();
        }
      }
    }
    return;
  }

  // Step 4: Single settled square with a pulsing centre dot
  const boxSize = minSide * 0.56;
  const half = boxSize * 0.5;
  ctx.strokeStyle = "rgba(245, 245, 242, 0.68)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx - half, cy - half, boxSize, boxSize);

  // Subtle crosshairs
  ctx.strokeStyle = "rgba(245, 245, 242, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - half, cy);
  ctx.lineTo(cx + half, cy);
  ctx.moveTo(cx, cy - half);
  ctx.lineTo(cx, cy + half);
  ctx.stroke();

  const dotRadius = 5 + (Math.sin(timeSec * 2.4) * 0.5 + 0.5) * 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.ice;
  ctx.fill();
}

/**
 * Draw 26 contour lines on paper ground, with every 6th line in sage.
 */
export function drawParallaxContours(canvas, timeSec) {
  const surface = syncCanvasSize(canvas);
  if (!surface) return;
  const { ctx, width, height } = surface;
  ctx.clearRect(0, 0, width, height);

  const lineCount = 26;
  const margin = height * 0.1;
  const usable = height - margin * 2;
  const stepX = Math.max(14, Math.round(width / 48));

  for (let i = 0; i < lineCount; i += 1) {
    const baseY = margin + (i / (lineCount - 1)) * usable;
    const isSage = i % 6 === 0;
    ctx.beginPath();
    ctx.strokeStyle = isSage ? COLORS.sage : "rgba(9, 11, 12, 0.09)";
    ctx.lineWidth = isSage ? 1.35 : 0.9;

    for (let x = 0; x <= width + stepX; x += stepX) {
      const nx = x / width;
      const wave =
        Math.sin(nx * 4.4 + timeSec * 0.2 + i * 0.25) * 12 +
        Math.cos(nx * 1.9 - timeSec * 0.12 + i * 0.4) * 8;
      const y = baseY + wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
