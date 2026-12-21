// Mantis Labs Corp — Atmospheric Semi-3D Sculptural Canvas (v3)
// Renders smooth layered obsidian forms, cool steel-blue volumetric sheen,
// and warm amber glowing rim arcs behind frosted glass cards.
// Zero external dependencies; responds smoothly to cursor parallax, drag, and scroll.

(() => {
  const canvas = document.getElementById("scene-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let scrollProgress = 0;
  let time = 0;

  let isDragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let lastX = 0;
  let lastY = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawVolumetricGlow(cx, cy, rx, ry, angle, innerColor, midColor) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.04, 0, 0, rx);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRibbonArc(pts, strokeGrad, lineWidth, blur = 0) {
    ctx.save();
    if (blur > 0) {
      ctx.shadowColor = "rgba(255, 148, 56, 0.85)";
      ctx.shadowBlur = blur;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    ctx.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    const depthOn = document.body.classList.contains("depth-enabled");
    if (depthOn) {
      time += 0.008;
    }

    currentX += (targetX + dragOffsetX - currentX) * 0.05;
    currentY += (targetY + dragOffsetY - currentY) * 0.05;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    const cx = width * 0.5 + currentX * 42;
    const cy = height * 0.44 + currentY * 28 - scrollProgress * 120;
    const scale = Math.max(width, height);

    const driftA = Math.sin(time) * 18;
    const driftB = Math.cos(time * 0.82) * 14;

    // 1. Deep dark steel-blue sculpted glass dome silhouette
    drawVolumetricGlow(
      cx - scale * 0.08,
      cy - scale * 0.04 + driftB,
      scale * 0.42,
      scale * 0.24,
      -0.28 + currentX * 0.08,
      "rgba(54, 72, 98, 0.48)",
      "rgba(20, 26, 36, 0.28)"
    );

    drawVolumetricGlow(
      cx + scale * 0.14,
      cy + scale * 0.06 - driftA,
      scale * 0.34,
      scale * 0.2,
      0.34 - currentY * 0.06,
      "rgba(64, 86, 118, 0.42)",
      "rgba(14, 18, 26, 0.2)"
    );

    // 2. Signature warm amber core halo behind hero glass panel
    drawVolumetricGlow(
      cx + scale * 0.04 + driftA * 0.6,
      cy - scale * 0.06 + driftB * 0.5,
      scale * 0.17,
      scale * 0.11,
      -0.4 + currentX * 0.12,
      "rgba(255, 162, 72, 0.55)",
      "rgba(220, 96, 28, 0.18)"
    );

    // Subtle secondary emerald-teal glow echoing Mantis Labs brand mark
    drawVolumetricGlow(
      cx - scale * 0.18,
      cy + scale * 0.12,
      scale * 0.18,
      scale * 0.11,
      0.2,
      "rgba(64, 165, 128, 0.14)",
      "rgba(20, 68, 56, 0.06)"
    );

    // 3. Flowing sculpted amber rim ribbons
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.24 + currentX * 0.04);

    const w = scale * 0.46;
    const h = scale * 0.24;

    const amberMain = ctx.createLinearGradient(-w, 0, w, 0);
    amberMain.addColorStop(0, "rgba(255, 140, 46, 0)");
    amberMain.addColorStop(0.28, "rgba(255, 152, 62, 0.72)");
    amberMain.addColorStop(0.55, "rgba(255, 214, 158, 0.92)");
    amberMain.addColorStop(0.78, "rgba(255, 130, 38, 0.65)");
    amberMain.addColorStop(1, "rgba(255, 130, 38, 0)");

    const amberThin = ctx.createLinearGradient(-w, -h, w, h);
    amberThin.addColorStop(0, "rgba(255, 150, 60, 0)");
    amberThin.addColorStop(0.45, "rgba(255, 162, 72, 0.55)");
    amberThin.addColorStop(1, "rgba(255, 162, 72, 0)");

    const steelRim = ctx.createLinearGradient(-w * 0.8, h * 0.4, w * 0.8, -h * 0.4);
    steelRim.addColorStop(0, "rgba(180, 205, 240, 0)");
    steelRim.addColorStop(0.5, "rgba(170, 198, 232, 0.26)");
    steelRim.addColorStop(1, "rgba(180, 205, 240, 0)");

    // Lower sweeping sculptural rim
    drawRibbonArc(
      [
        -w * 0.9, h * 0.34 + driftA,
        -w * 0.36, -h * 0.58 - driftB,
        w * 0.28, h * 0.68 + driftB,
        w * 0.82, -h * 0.14 - driftA
      ],
      amberMain,
      5.5,
      34
    );

    // Sharp inner glowing highlight thread
    drawRibbonArc(
      [
        -w * 0.86, h * 0.28 + driftA * 0.9,
        -w * 0.34, -h * 0.54 - driftB,
        w * 0.26, h * 0.62 + driftB,
        w * 0.78, -h * 0.18 - driftA * 0.8
      ],
      "rgba(255, 224, 184, 0.52)",
      1.6,
      12
    );

    // Upper sweeping secondary fold
    drawRibbonArc(
      [
        -w * 0.55, -h * 0.48 - driftB * 0.7,
        -w * 0.1, -h * 0.82 + driftA * 0.6,
        w * 0.18, -h * 0.08 - driftA * 0.5,
        w * 0.62, -h * 0.55 + driftB * 0.6
      ],
      amberThin,
      2.6,
      18
    );

    // Cool metallic sheen ribbon
    drawRibbonArc(
      [
        -w * 0.95, h * 0.06,
        -w * 0.2, h * 0.45 + driftA,
        w * 0.35, -h * 0.48 - driftB,
        w * 0.92, h * 0.22
      ],
      steelRim,
      2.2,
      8
    );

    ctx.restore();

    // Subtle top/bottom vignette to keep pure OLED black edges
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.22,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(0, 0, 0, 0.86)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    requestAnimationFrame(render);
  }

  window.addEventListener("pointermove", (e) => {
    if (!document.body.classList.contains("depth-enabled")) return;
    if (isDragging) {
      dragOffsetX += (e.clientX - lastX) / Math.max(width, 1);
      dragOffsetY += (e.clientY - lastY) / Math.max(height, 1);
      lastX = e.clientX;
      lastY = e.clientY;
    } else {
      targetX = e.clientX / Math.max(width, 1) - 0.5;
      targetY = e.clientY / Math.max(height, 1) - 0.5;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  window.addEventListener("pointerup", () => {
    isDragging = false;
  });

  window.addEventListener(
    "scroll",
    () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = window.scrollY / maxScroll;
    },
    { passive: true }
  );

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(render);
})();
