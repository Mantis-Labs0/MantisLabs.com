/**
 * Mantis Labs Corp — Terminal Chrome, 120 FPS Smooth Scroll & Accent Sync Controller
 */

(function () {
  "use strict";

  const PALETTES = ["MONO→GOLD→GREEN", "DUAL_TONE", "EMERALD", "MONO"];
  const SCATTERS = ["HIGH", "LOW"];

  function lerp(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function smoothstep(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function triRgb(mono, gold, green, p) {
    if (p <= 0.5) {
      const u = smoothstep(p * 2);
      return [lerp(mono[0], gold[0], u), lerp(mono[1], gold[1], u), lerp(mono[2], gold[2], u)];
    }
    const u = smoothstep((p - 0.5) * 2);
    return [lerp(gold[0], green[0], u), lerp(gold[1], green[1], u), lerp(gold[2], green[2], u)];
  }

  function applyAccentTheme(mode, progress) {
    const root = document.documentElement.style;
    if (mode === "MONO→GOLD→GREEN") {
      const deep = triRgb([46, 50, 46], [120, 62, 12], [20, 83, 45], progress);
      const mid = triRgb([156, 163, 156], [217, 134, 18], [34, 197, 94], progress);
      const neon = triRgb([216, 224, 216], [245, 178, 24], [57, 255, 20], progress);
      const peak = triRgb([244, 248, 244], [254, 240, 138], [181, 255, 128], progress);

      root.setProperty("--green-deep", `rgb(${deep[0]}, ${deep[1]}, ${deep[2]})`);
      root.setProperty("--green-mid", `rgb(${mid[0]}, ${mid[1]}, ${mid[2]})`);
      root.setProperty("--green-neon", `rgb(${neon[0]}, ${neon[1]}, ${neon[2]})`);
      root.setProperty("--green-peak", `rgb(${peak[0]}, ${peak[1]}, ${peak[2]})`);
      root.setProperty("--accent-tint", `rgba(${deep[0]}, ${deep[1]}, ${deep[2]}, 0.36)`);
      root.setProperty("--accent-glow", `rgba(${neon[0]}, ${neon[1]}, ${neon[2]}, 0.34)`);
    } else if (mode === "MONO") {
      root.setProperty("--green-deep", "#2e322e");
      root.setProperty("--green-mid", "#9ca39c");
      root.setProperty("--green-neon", "#d8e0d8");
      root.setProperty("--green-peak", "#f4f8f4");
      root.setProperty("--accent-tint", "rgba(42, 46, 42, 0.36)");
      root.setProperty("--accent-glow", "rgba(220, 228, 220, 0.30)");
    } else {
      root.setProperty("--green-deep", "#14532d");
      root.setProperty("--green-mid", "#22c55e");
      root.setProperty("--green-neon", "#39ff14");
      root.setProperty("--green-peak", "#b5ff80");
      root.setProperty("--accent-tint", "rgba(20, 83, 45, 0.36)");
      root.setProperty("--accent-glow", "rgba(57, 255, 20, 0.30)");
    }
  }

  /**
   * 120 FPS Smooth Scroll helper:
   * - Leaves native 120Hz macOS trackpad & touch inertia untouched (zero lag)
   * - Smooths discrete notched mouse-wheel ticks and jump-link navigation via
   *   frame-rate-independent exponential damping in requestAnimationFrame
   */
  function initSmoothScroll() {
    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let active = false;
    let rafId = null;
    let lastNow = performance.now();

    function getMaxY() {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function stop() {
      active = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function tick(now) {
      if (!active) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;

      const alpha = 1 - Math.exp(-12.5 * dt);
      currentY += (targetY - currentY) * alpha;

      if (Math.abs(targetY - currentY) < 0.5) {
        window.scrollTo(0, Math.round(targetY));
        stop();
        return;
      }

      window.scrollTo(0, currentY);
      rafId = requestAnimationFrame(tick);
    }

    function glideTo(y) {
      const clamped = Math.max(0, Math.min(getMaxY(), y));
      if (!active) {
        currentY = window.scrollY;
        lastNow = performance.now();
        active = true;
        rafId = requestAnimationFrame(tick);
      }
      targetY = clamped;
    }

    // Smooth discrete notched mouse-wheel steps without interfering with trackpads
    window.addEventListener("wheel", (e) => {
      if (e.ctrlKey) return; // Allow pinch-zoom
      const isNotchedWheel =
        e.deltaMode === 1 ||
        (e.deltaMode === 0 && Math.abs(e.deltaY) >= 48 && Math.abs(e.deltaY % 1) === 0);

      if (!isNotchedWheel) {
        if (active) stop();
        return;
      }

      e.preventDefault();
      const deltaPx = e.deltaMode === 1 ? e.deltaY * 36 : e.deltaY;
      const base = active ? targetY : window.scrollY;
      glideTo(base + deltaPx);
    }, { passive: false });

    // Yield immediately to touch, keyboard, or scrollbar interaction
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("pointerdown", stop, { passive: true });
    window.addEventListener("keydown", (e) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) {
        stop();
      }
    }, { passive: true });

    return { glideTo, stop };
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const canvas = document.getElementById("ascii-canvas");
    const stagePlane = document.getElementById("stage-plane");
    const sections = Array.from(document.querySelectorAll(".specimen-section"));
    const jumpDots = Array.from(document.querySelectorAll(".jump-dot"));
    const anchorLinks = Array.from(document.querySelectorAll('a[href^="#"]'));

    const paletteBtn = document.getElementById("btn-palette");
    const paletteLabel = document.getElementById("val-palette");
    const scatterBtn = document.getElementById("btn-scatter");
    const scatterLabel = document.getElementById("val-scatter");

    const specimenReadout = document.getElementById("specimen-readout");
    const scrollReadout = document.getElementById("scroll-readout");
    const gridReadout = document.getElementById("grid-readout");
    const particleReadout = document.getElementById("particle-readout");
    const fpsReadout = document.getElementById("fps-readout");

    const bootStatus = document.getElementById("boot-status");

    const scroller = initSmoothScroll();

    let paletteIdx = 0;
    let scatterIdx = 0;
    let lastActiveSection = -1;
    let lastAccentProgress = -1;
    let lastScrollTxt = "";
    let lastFpsTxt = "";
    let lastParticleTxt = "";
    let lastGridTxt = "";

    applyAccentTheme(PALETTES[0], 0);

    const engine = new window.MantisAsciiEngine({
      canvas,
      stagePlane,
      sections,
      imagesData: window.MANTIS_IMAGES || [],
      onReady: (frameCount) => {
        if (bootStatus) {
          bootStatus.textContent = `5/${frameCount} SPECIMENS DECODED`;
        }
        window.__mantisEngine = engine;
      },
      onTelemetry: (t) => {
        const scrollTxt = `${String(t.scrollPct).padStart(3, "0")}%`;
        if (scrollReadout && scrollTxt !== lastScrollTxt) {
          lastScrollTxt = scrollTxt;
          scrollReadout.textContent = scrollTxt;
        }
        const gridTxt = `LN ${t.rows} · COL ${t.cols}`;
        if (gridReadout && gridTxt !== lastGridTxt) {
          lastGridTxt = gridTxt;
          gridReadout.textContent = gridTxt;
        }
        const pTxt = `${t.particles.toLocaleString()} GLYPHS`;
        if (particleReadout && pTxt !== lastParticleTxt) {
          lastParticleTxt = pTxt;
          particleReadout.textContent = pTxt;
        }
        const fpsTxt = `${t.fps} FPS`;
        if (fpsReadout && fpsTxt !== lastFpsTxt) {
          lastFpsTxt = fpsTxt;
          fpsReadout.textContent = fpsTxt;
        }

        const currentMode = PALETTES[paletteIdx];
        if (currentMode === "MONO→GOLD→GREEN" && Math.abs(t.colorProgress - lastAccentProgress) > 0.008) {
          lastAccentProgress = t.colorProgress;
          applyAccentTheme(currentMode, t.colorProgress);
        }

        if (t.activeSectionIndex !== lastActiveSection) {
          lastActiveSection = t.activeSectionIndex;
          if (specimenReadout) specimenReadout.textContent = t.frameTitle;
          jumpDots.forEach((dot, idx) => {
            dot.classList.toggle("active", idx === t.activeSectionIndex);
          });
        }
      }
    });

    try {
      await engine.init();
    } catch (err) {
      if (bootStatus) {
        bootStatus.textContent = "BUFFER INIT WARNING";
      }
      console.error(err);
    }

    if (paletteBtn) {
      paletteBtn.addEventListener("click", () => {
        paletteIdx = (paletteIdx + 1) % PALETTES.length;
        const mode = PALETTES[paletteIdx];
        paletteLabel.textContent = mode;
        engine.setPaletteMode(mode);
        lastAccentProgress = -1;
        const ratio = Math.min(1, Math.max(0, engine.currentProgress / Math.max(1, engine.frames.length - 1)));
        applyAccentTheme(mode, ratio);
      });
    }

    if (scatterBtn) {
      scatterBtn.addEventListener("click", () => {
        scatterIdx = (scatterIdx + 1) % SCATTERS.length;
        const mode = SCATTERS[scatterIdx];
        scatterLabel.textContent = mode;
        engine.setScatterMode(mode);
      });
    }

    // 120 FPS smooth glide for jump dots and [ SCROLL TO INSPECT ]
    anchorLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        const targetId = link.getAttribute("href");
        const targetEl = targetId && targetId.length > 1 ? document.querySelector(targetId) : null;
        if (targetEl) {
          e.preventDefault();
          scroller.glideTo(targetEl.offsetTop);
        }
      });
    });

    // Terminal Contact Form (inline confirmation, zero alert())
    const form = document.getElementById("terminal-contact-form");
    const output = document.getElementById("terminal-output");

    if (form && output) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = (form.elements.name.value || "").trim();
        const email = (form.elements.email.value || "").trim();
        const scope = form.elements.scope.value;
        const brief = (form.elements.brief.value || "").trim();

        const ticketId = "ML-" + Math.random().toString(36).substring(2, 7).toUpperCase();
        const timestamp = new Date().toISOString();

        output.textContent =
          `$ ./dispatch_inquiry.sh --ticket=${ticketId}\n` +
          `[OK] sender="${name || "OPERATOR"}" <${email}>\n` +
          `[OK] scope="${scope}" · payload=${brief.length}B\n` +
          `[QUEUED] Transmission logged at ${timestamp}. Mantis Labs engineering will respond on your channel.`;
        output.classList.add("visible");
        form.reset();
      });
    }
  });
})();
