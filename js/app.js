/**
 * Mantis Labs Corp — Terminal Chrome, Native 120Hz Scroll & Accent Sync Controller
 */

(function () {
  "use strict";

  const themeApi = window.MantisTheme || null;
  const PALETTES = themeApi ? themeApi.PALETTES : ["MONO→GOLD→GREEN", "DUAL_TONE", "EMERALD", "MONO"];
  const SCATTERS = ["HIGH", "LOW"];
  const SESSION_ENTERED_KEY = "mantis_entered";
  const SESSION_SCROLL_KEY = "mantis_scroll_y";

  let hasEnteredSession = false;
  try {
    hasEnteredSession = window.sessionStorage && window.sessionStorage.getItem(SESSION_ENTERED_KEY) === "1";
  } catch (_) {
    hasEnteredSession = false;
  }

  // On page refresh after entering the site, immediately skip splash & hold cleanly until GPU frames finish uploading
  if (hasEnteredSession && document.body) {
    document.body.classList.remove("is-intro");
    document.body.classList.add("skip-intro-fade", "is-reload-prep");
    const earlyOverlay = document.getElementById("splash-overlay");
    const earlyBlur = document.getElementById("splash-bottom-blur");
    const earlyMatrix = document.getElementById("splash-matrix-bg");
    if (earlyOverlay) earlyOverlay.classList.add("hidden", "splash-skipped");
    if (earlyBlur) earlyBlur.classList.add("hidden", "splash-skipped");
    if (earlyMatrix) earlyMatrix.classList.add("hidden", "splash-skipped");
  }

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

  function applyAccentTheme(mode, progress, isLight, lightInk) {
    if (themeApi) {
      themeApi.applyAccentTheme(mode, progress, isLight, lightInk);
      return;
    }
    const root = document.documentElement.style;

    if (isLight) {
      if (lightInk === "EMERALD") {
        // Rich botanical emerald accents paired with Emerald text option
        root.setProperty("--green-deep", "#064e3b");
        root.setProperty("--green-mid", "#047857");
        root.setProperty("--green-neon", "#065f46");
        root.setProperty("--green-peak", "#053d2e");
        root.setProperty("--accent-tint", "rgba(6, 95, 70, 0.13)");
        root.setProperty("--accent-glow", "rgba(6, 95, 70, 0.24)");
        return;
      }

      // Ink Black text option: accents adapt cleanly to the active Light Mode ASCII palette
      if (mode === "MONO→GOLD→GREEN") {
        const deep = triRgb([34, 38, 34], [120, 53, 15], [6, 78, 59], progress);
        const mid = triRgb([64, 70, 64], [146, 64, 14], [13, 98, 52], progress);
        const neon = triRgb([24, 28, 24], [116, 48, 10], [6, 78, 59], progress);
        const peak = triRgb([17, 20, 17], [92, 36, 8], [5, 60, 42], progress);

        root.setProperty("--green-deep", `rgb(${deep[0]}, ${deep[1]}, ${deep[2]})`);
        root.setProperty("--green-mid", `rgb(${mid[0]}, ${mid[1]}, ${mid[2]})`);
        root.setProperty("--green-neon", `rgb(${neon[0]}, ${neon[1]}, ${neon[2]})`);
        root.setProperty("--green-peak", `rgb(${peak[0]}, ${peak[1]}, ${peak[2]})`);
        root.setProperty("--accent-tint", `rgba(${deep[0]}, ${deep[1]}, ${deep[2]}, 0.11)`);
        root.setProperty("--accent-glow", `rgba(${deep[0]}, ${deep[1]}, ${deep[2]}, 0.22)`);
      } else if (mode === "MONO") {
        root.setProperty("--green-deep", "#222622");
        root.setProperty("--green-mid", "#464c46");
        root.setProperty("--green-neon", "#181c18");
        root.setProperty("--green-peak", "#111411");
        root.setProperty("--accent-tint", "rgba(24, 28, 24, 0.10)");
        root.setProperty("--accent-glow", "rgba(24, 28, 24, 0.20)");
      } else {
        root.setProperty("--green-deep", "#064e3b");
        root.setProperty("--green-mid", "#0f7640");
        root.setProperty("--green-neon", "#065f46");
        root.setProperty("--green-peak", "#053d2e");
        root.setProperty("--accent-tint", "rgba(6, 95, 70, 0.12)");
        root.setProperty("--accent-glow", "rgba(6, 95, 70, 0.22)");
      }
      return;
    }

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
   * 120Hz-friendly jump-link glide:
   * Leaves native OS 120Hz trackpad/wheel/touch compositor scrolling 100% untouched
   * (zero wheel preventDefault lag!) while smoothly gliding quick-jump dot clicks.
   */
  function createJumpGlider() {
    let rafId = null;
    let startY = 0;
    let targetY = 0;
    let startTime = 0;
    let duration = 680;
    let isGliding = false;

    function stop() {
      isGliding = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function glideTo(y, customDuration) {
      stop();
      startY = window.scrollY;
      targetY = Math.max(0, Math.min(document.documentElement.scrollHeight - window.innerHeight, y));
      if (Math.abs(targetY - startY) < 2) return;
      duration = customDuration || 680;
      startTime = performance.now();
      isGliding = true;

      function step(now) {
        const p = Math.min(1, (now - startTime) / duration);
        // Smooth quintic ease-out for magnetic snaps, ease-in-out for long jumps
        const eased = customDuration
          ? 1 - Math.pow(1 - p, 4)
          : p < 0.5 ? 16 * p * p * p * p * p : 1 - Math.pow(-2 * p + 2, 5) / 2;
        window.scrollTo(0, startY + (targetY - startY) * eased);
        if (p < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          isGliding = false;
          rafId = null;
        }
      }
      rafId = requestAnimationFrame(step);
    }

    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("pointerdown", stop, { passive: true });
    window.addEventListener("keydown", stop, { passive: true });

    return {
      glideTo,
      stop,
      isActive: () => isGliding
    };
  }

  /**
   * 85% Construction Page Snap-Lock:
   * When scrolling brings a specimen to >= 85% construction (within 0.15 of a
   * section stop), smoothly snaps the viewport onto that section so all text
   * aligns cleanly in its negative-space pocket around the mantis.
   * Never fights active touch drags or scrolling inside tall sections.
   */
  function initSectionSnapLock(engine, sections, glider) {
    let snapTimer = null;
    let pointerDown = false;
    let lockedSection = 0;

    function getSnapYForSection(idx) {
      const el = sections[idx];
      if (!el) return 0;
      if (idx === 0) return 0;
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      // On tall mobile sections, snap to top of section so headings aren't skipped
      if (el.offsetHeight > window.innerHeight * 1.2) {
        return Math.max(0, Math.min(maxY, el.offsetTop - 52));
      }
      // Align section center to the engine's exact 0.45 anchor (progress === idx)
      const ideal = el.offsetTop + el.offsetHeight * 0.45 - window.innerHeight * 0.45;
      return Math.max(0, Math.min(maxY, ideal));
    }

    function isMobileScrollViewport() {
      return (
        (window.innerWidth || document.documentElement.clientWidth || 1280) <= 768 ||
        Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
      );
    }

    function evaluateSnap() {
      // Never fight native OS touch momentum scrolling or tall mobile sections
      if (isMobileScrollViewport() || pointerDown || glider.isActive()) return;
      const p = engine.targetProgress;
      const nearest = Math.round(p);
      const dist = Math.abs(p - nearest);

      // Clear lock once user scrolls clearly out of the locked section
      if (lockedSection !== -1 && Math.abs(p - lockedSection) > 0.22) {
        lockedSection = -1;
      }

      // Trigger snap-lock when specimen is >= 85% constructed (dist <= 0.15)
      if (dist <= 0.15 && nearest !== lockedSection) {
        const snapY = getSnapYForSection(nearest);
        const delta = Math.abs(window.scrollY - snapY);
        lockedSection = nearest;
        if (delta > 10 && delta < window.innerHeight * 0.55) {
          glider.glideTo(snapY, 360);
        }
      }
    }

    window.addEventListener("scroll", () => {
      if (isMobileScrollViewport() || glider.isActive()) return;
      const p = engine.targetProgress;
      if (lockedSection !== -1 && Math.abs(p - lockedSection) > 0.22) {
        lockedSection = -1;
      }
      clearTimeout(snapTimer);
      snapTimer = setTimeout(evaluateSnap, 175);
    }, { passive: true });

    window.addEventListener("touchstart", () => {
      pointerDown = true;
      clearTimeout(snapTimer);
    }, { passive: true });

    window.addEventListener("touchend", () => {
      pointerDown = false;
      clearTimeout(snapTimer);
      snapTimer = setTimeout(evaluateSnap, 210);
    }, { passive: true });

    window.addEventListener("pointerdown", () => {
      pointerDown = true;
      clearTimeout(snapTimer);
    }, { passive: true });

    window.addEventListener("pointerup", () => {
      pointerDown = false;
    }, { passive: true });

    return {
      setLocked: (idx) => {
        lockedSection = idx;
      },
      getSnapYForSection
    };
  }

  /**
   * Contrast-inverting circular cursor lens (mix-blend-mode: difference):
   * Activates smoothly whenever the pointer moves over any text element,
   * automatically displaying the exact color contrast of whatever text is beneath it.
   */
  function initTextContrastCursor() {
    const el = document.getElementById("cursor-contrast");
    if (!el) return;
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return;

    const TEXT_SELECTOR = [
      "h1", "h2", "h3", "h4", "p", "span", "a", "button", "label", "strong",
      ".metric-val", ".metric-lbl", ".cap-idx", ".project-meta",
      ".team-role", ".term-card-header", ".terminal-output"
    ].join(",");

    const LARGE_TEXT_SELECTOR = "h1, h2, .hero-title, .section-heading, .metric-val";

    let targetX = -200;
    let targetY = -200;
    let curX = -200;
    let curY = -200;
    let targetScale = 0.35;
    let curScale = 0.35;
    let visible = false;
    let rafId = null;
    let lastNow = performance.now();

    function setVisible(nextVisible, scale) {
      targetScale = scale;
      if (nextVisible !== visible) {
        visible = nextVisible;
        el.classList.toggle("visible", visible);
      }
      if (!rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;

      const posAlpha = 1 - Math.exp(-28.0 * dt);
      const scaleAlpha = 1 - Math.exp(-16.0 * dt);

      curX += (targetX - curX) * posAlpha;
      curY += (targetY - curY) * posAlpha;
      curScale += (targetScale - curScale) * scaleAlpha;

      el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${curScale.toFixed(3)})`;

      const settled =
        Math.abs(targetX - curX) < 0.25 &&
        Math.abs(targetY - curY) < 0.25 &&
        Math.abs(targetScale - curScale) < 0.004;

      if (settled && !visible) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || document.body.classList.contains("is-intro")) {
        setVisible(false, 0.35);
        return;
      }

      if (curX < -100) {
        curX = e.clientX;
        curY = e.clientY;
      }
      targetX = e.clientX;
      targetY = e.clientY;

      const target = e.target;
      if (!target || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") {
        setVisible(false, 0.35);
        return;
      }

      const textHit = target.closest ? target.closest(TEXT_SELECTOR) : null;
      if (textHit && textHit.textContent && textHit.textContent.trim().length > 0) {
        const isLarge = Boolean(textHit.matches(LARGE_TEXT_SELECTOR) || textHit.closest(LARGE_TEXT_SELECTOR));
        setVisible(true, isLarge ? 1.55 : 0.96);
      } else {
        setVisible(false, 0.35);
      }
    }, { passive: true });

    window.addEventListener("pointerleave", () => {
      setVisible(false, 0.35);
    }, { passive: true });

    let scrollCheckQueued = false;
    window.addEventListener("scroll", () => {
      // Coalesce hit-testing into a single rAF so scrolling never forces synchronous layout
      if (!visible || scrollCheckQueued) return;
      scrollCheckQueued = true;
      requestAnimationFrame(() => {
        scrollCheckQueued = false;
        if (!visible) return;
        const under = document.elementFromPoint(targetX, targetY);
        const textHit = under && under.closest ? under.closest(TEXT_SELECTOR) : null;
        if (!textHit || !textHit.textContent || !textHit.textContent.trim()) {
          setVisible(false, 0.35);
        }
      });
    }, { passive: true });
  }

  /**
   * Bidirectional & repeatable slanted diagonal wipe reveal observer:
   * - Reveals elements cleanly as they enter the viewport scrolling down OR up.
   * - Resets elements instantaneously only once completely outside viewport (+40px buffer)
   *   so there is zero edge flicker and every pass replays smoothly.
   * - Preserves initially visible elements on first load / reload without hiding or flashing.
   */
  function initDiagonalWipeReveals() {
    const nodes = Array.from(document.querySelectorAll(".wipe-reveal"));
    if (nodes.length === 0) return;

    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    if (reducedMotion || typeof window.IntersectionObserver !== "function") {
      nodes.forEach((node) => node.classList.add("is-revealed"));
      return;
    }

    const isCompactViewport = () => (window.innerWidth || document.documentElement.clientWidth || 1280) <= 768;
    const RESET_MARGIN = 180;

    function syncVisibleNodes() {
      const vh = window.innerHeight || document.documentElement.clientHeight || 900;
      const compact = isCompactViewport();
      const lookaheadBottom = compact ? 260 : 140;
      const lookaheadTop = compact ? 160 : 90;
      nodes.forEach((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.bottom > -lookaheadTop && rect.top < vh + lookaheadBottom) {
          node.classList.add("is-revealed");
        } else if (rect.bottom < -RESET_MARGIN || rect.top > vh + RESET_MARGIN + lookaheadBottom) {
          node.classList.remove("is-revealed");
        }
      });
    }

    // Mark elements already inside or near the initial viewport BEFORE activating hidden wipe styles
    syncVisibleNodes();
    document.documentElement.classList.add("wipe-ready");

    let activeCompact = isCompactViewport();
    let revealObserver = null;
    let resetObserver = null;

    function bindRevealObservers() {
      if (revealObserver) revealObserver.disconnect();
      if (resetObserver) resetObserver.disconnect();
      activeCompact = isCompactViewport();

      // Pre-emptive reveal observer: generous positive bottom margin triggers reveal BEFORE
      // text enters screen so headings and cards are already sweeping into view (zero late lag!)
      const revealMargin = activeCompact ? "160px 0px 260px 0px" : "90px 0px 140px 0px";
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
            }
          });
        },
        {
          threshold: 0,
          rootMargin: revealMargin
        }
      );

      // Reset observer: only un-reveals once well outside the viewport (wide hysteresis band)
      const resetMargin = activeCompact ? "200px 0px 300px 0px" : "140px 0px 200px 0px";
      resetObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) {
              entry.target.classList.remove("is-revealed");
            }
          });
        },
        {
          threshold: 0,
          rootMargin: resetMargin
        }
      );

      nodes.forEach((node) => {
        revealObserver.observe(node);
        resetObserver.observe(node);
      });
    }

    bindRevealObservers();

    // Lightweight rAF-coalesced safety sweep on resize/orientation/post-scroll settle
    let sweepTimer = null;
    function scheduleSweep(delay, checkBreakpoint) {
      clearTimeout(sweepTimer);
      sweepTimer = setTimeout(() => {
        if (checkBreakpoint && isCompactViewport() !== activeCompact) {
          bindRevealObservers();
        }
        requestAnimationFrame(syncVisibleNodes);
      }, delay);
    }

    window.addEventListener("load", () => scheduleSweep(40, false), { once: true });
    window.addEventListener("resize", () => scheduleSweep(100, true), { passive: true });
    window.addEventListener("orientationchange", () => scheduleSweep(120, true), { passive: true });
    window.addEventListener("scroll", () => scheduleSweep(160, false), { passive: true });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const canvas = document.getElementById("ascii-canvas");
    const stagePlane = document.getElementById("stage-plane");
    const sections = Array.from(document.querySelectorAll(".specimen-section"));
    const jumpDots = Array.from(document.querySelectorAll(".jump-dot"));
    const anchorLinks = Array.from(document.querySelectorAll('a[href^="#"]'));

    const themeBtn = document.getElementById("btn-theme");
    const themeLabel = document.getElementById("val-theme");
    const inkBtn = document.getElementById("btn-ink");
    const inkLabel = document.getElementById("val-ink");
    const paletteBtn = document.getElementById("btn-palette");
    const paletteLabel = document.getElementById("val-palette");
    const scatterBtn = document.getElementById("btn-scatter");
    const scatterLabel = document.getElementById("val-scatter");

    const specimenReadout = document.getElementById("specimen-readout");
    const scrollReadout = document.getElementById("scroll-readout");
    const splashOverlay = document.getElementById("splash-overlay");
    const splashBottomBlur = document.getElementById("splash-bottom-blur");
    const splashMatrixBgCanvas = document.getElementById("splash-matrix-bg");
    const splashMatrixBg =
      !hasEnteredSession && splashMatrixBgCanvas && window.MantisSplashMatrix
        ? new window.MantisSplashMatrix(splashMatrixBgCanvas)
        : null;
    const abdomenMatrixBgCanvas = document.getElementById("abdomen-matrix-bg");
    let abdomenMatrixBg = null;
    const splashMatrix = document.getElementById("splash-matrix");
    const splashMatrixLines = splashMatrix ? Array.from(splashMatrix.querySelectorAll(".matrix-line")) : [];
    const splashPctEl = document.getElementById("splash-pct");
    const enterSiteBtn = document.getElementById("btn-enter-site");
    const glider = createJumpGlider();
    initTextContrastCursor();

    // Persist scroll position across reloads in the same tab session
    function saveSessionScroll() {
      if (!document.body.classList.contains("is-intro")) {
        try {
          window.sessionStorage.setItem(SESSION_SCROLL_KEY, String(Math.round(window.scrollY)));
        } catch (_) {}
      }
    }
    window.addEventListener("pagehide", saveSessionScroll, { passive: true });
    window.addEventListener("beforeunload", saveSessionScroll, { passive: true });

    let enterRequested = hasEnteredSession;
    let engineReady = false;
    let filledLines = hasEnteredSession ? 10 : 0;

    function setMatrixProgress(linesCount) {
      const clamped = Math.max(0, Math.min(10, linesCount));
      filledLines = clamped;
      const pct = clamped * 10;
      splashMatrixLines.forEach((line, idx) => {
        line.classList.toggle("filled", idx < clamped);
      });
      if (splashMatrix) splashMatrix.setAttribute("aria-valuenow", String(pct));
      if (splashPctEl) splashPctEl.textContent = `${pct}%`;
      if (splashMatrixBg) splashMatrixBg.setProgress(clamped / 10);

      if (clamped >= 10 && enterSiteBtn) {
        enterSiteBtn.disabled = false;
        enterSiteBtn.classList.remove("is-waiting");
      }
    }

    // Step through the 10 dotted matrix lines (10% each); holds at 90% until engine decode completes
    const matrixTimer = hasEnteredSession
      ? null
      : setInterval(() => {
          if (filledLines < 9) {
            setMatrixProgress(filledLines + 1);
          } else if (engineReady) {
            setMatrixProgress(10);
            clearInterval(matrixTimer);
          }
        }, 95);

    function revealMainPage() {
      document.body.classList.remove("is-intro");
      if (splashOverlay) splashOverlay.classList.add("hidden");
      if (splashBottomBlur) splashBottomBlur.classList.add("hidden");
      if (splashMatrixBg) splashMatrixBg.dismiss();
    }

    function enterMainSite() {
      if (enterRequested || filledLines < 10) return;
      enterRequested = true;
      try {
        window.sessionStorage.setItem(SESSION_ENTERED_KEY, "1");
      } catch (_) {}
      if (splashOverlay) splashOverlay.classList.add("hidden");
      if (splashBottomBlur) splashBottomBlur.classList.add("hidden");
      if (splashMatrixBg) splashMatrixBg.dismiss();
      if (engine.splashPairBuffer) {
        engine.skipIntro();
      } else if (!engine.useWebGL || engine.frames.length > 0) {
        revealMainPage();
      }
    }

    if (hasEnteredSession) {
      // Restore exact scroll offset on reload if browser hasn't already restored it
      try {
        const savedY = parseInt(window.sessionStorage.getItem(SESSION_SCROLL_KEY) || "", 10);
        if (!Number.isNaN(savedY) && savedY > 0 && window.scrollY < 4) {
          window.scrollTo(0, savedY);
        }
      } catch (_) {}
      requestAnimationFrame(() => document.body.classList.remove("skip-intro-fade"));
    }

    // Initialize diagonal wipe reveals AFTER reload scroll restoration so visible items never flash
    initDiagonalWipeReveals();

    if (enterSiteBtn) {
      enterSiteBtn.addEventListener("click", enterMainSite);
    }

    window.addEventListener("keydown", (e) => {
      if (!enterRequested && filledLines >= 10 && document.body.classList.contains("is-intro") && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        enterMainSite();
      }
    });

    const initialThemeState = themeApi
      ? themeApi.loadState()
      : { isLight: false, lightInk: "EMERALD", palette: PALETTES[0] };

    let isLightMode = initialThemeState.isLight;
    let lightInk = initialThemeState.lightInk; // "EMERALD" | "BLACK"
    let paletteIdx = Math.max(0, PALETTES.indexOf(initialThemeState.palette));
    let scatterIdx = 0;
    let lastActiveSection = -1;
    let lastAccentProgress = -1;
    let lastScrollTxt = "";

    function syncThemeClasses() {
      if (themeApi) {
        themeApi.applyRootClasses(isLightMode, lightInk);
      } else {
        const rootEl = document.documentElement;
        rootEl.classList.toggle("light-mode", isLightMode);
        rootEl.classList.toggle("ink-emerald", isLightMode && lightInk === "EMERALD");
        rootEl.classList.toggle("ink-black", isLightMode && lightInk === "BLACK");
      }
      if (themeLabel) themeLabel.textContent = isLightMode ? "LIGHT" : "DARK";
      if (inkLabel) inkLabel.textContent = lightInk;
      if (paletteLabel) paletteLabel.textContent = PALETTES[paletteIdx];
    }

    function persistThemeState() {
      if (themeApi) {
        themeApi.saveState({
          isLight: isLightMode,
          lightInk,
          palette: PALETTES[paletteIdx]
        });
      }
    }

    syncThemeClasses();
    applyAccentTheme(PALETTES[paletteIdx], 0, isLightMode, lightInk);

    if (abdomenMatrixBgCanvas && window.MantisSplashMatrix) {
      abdomenMatrixBg = new window.MantisSplashMatrix(abdomenMatrixBgCanvas, {
        mode: "background",
        startPaused: true,
        lightMode: isLightMode,
        paletteMode: PALETTES[paletteIdx]
      });
    }

    const engine = new window.MantisAsciiEngine({
      canvas,
      stagePlane,
      sections,
      imagesData: window.MANTIS_IMAGES || [],
      mobileImagesData: window.MANTIS_MOBILE_IMAGES || null,
      splashImageData: window.MANTIS_SPLASH_IMAGE || null,
      skipSplash: hasEnteredSession,
      lightMode: isLightMode,
      paletteMode: PALETTES[paletteIdx],
      onMatrixMix: (mix) => {
        if (abdomenMatrixBg) abdomenMatrixBg.setVisibility(mix);
      },
      onReady: () => {
        engineReady = true;
        if (!hasEnteredSession && filledLines >= 9) {
          setMatrixProgress(10);
          if (matrixTimer) clearInterval(matrixTimer);
        }
      },
      onSplashLayout: (layout) => {
        if (splashMatrixBg) splashMatrixBg.setSplashLayout(layout);
      },
      onIntroReveal: () => {
        revealMainPage();
      },
      onIntroDone: () => {
        revealMainPage();
        engine.cacheLayoutMetrics();
        engine.updateScrollTarget();
      },
      onTelemetry: (t) => {
        const scrollTxt = `${String(t.scrollPct).padStart(3, "0")}%`;
        if (scrollReadout && scrollTxt !== lastScrollTxt) {
          lastScrollTxt = scrollTxt;
          scrollReadout.textContent = scrollTxt;
        }

        const currentMode = PALETTES[paletteIdx];
        if (currentMode === "MONO→GOLD→GREEN" && Math.abs(t.colorProgress - lastAccentProgress) > 0.008) {
          lastAccentProgress = t.colorProgress;
          applyAccentTheme(currentMode, t.colorProgress, isLightMode, lightInk);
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
      // Load ONLY the orientation bundle needed by this device (+ splash only on first visit)
      if (window.MantisAssets) {
        const assetJobs = [window.MantisAssets.loadOrientationBundle()];
        if (!hasEnteredSession) {
          assetJobs.push(window.MantisAssets.loadSplashBundle());
        }
        const [orientBundle, splashAsset] = await Promise.all(assetJobs);
        if (orientBundle) {
          if (orientBundle.isPortrait) {
            engine.mobileImagesData = orientBundle.images;
          } else {
            engine.desktopImagesData = orientBundle.images;
          }
        }
        if (splashAsset) {
          engine.splashImageData = splashAsset;
        }
      }

      await engine.init();
      engine.setLightMode(isLightMode);
      engine.setPaletteMode(PALETTES[paletteIdx]);
      if (hasEnteredSession) {
        engine.cacheLayoutMetrics();
        engine.updateScrollTarget();
        engine.currentProgress = engine.targetProgress;
        engine.progressVel = 0;
        const ratio = Math.min(1, Math.max(0, engine.currentProgress / Math.max(1, engine.frames.length - 1)));
        applyAccentTheme(PALETTES[paletteIdx], ratio, isLightMode, lightInk);
        engine.render(performance.now());

        // Wait for a clean compositor frame AFTER all WebGL VBOs are uploaded so the scan + 3D reassembly run at locked 120Hz with zero mid-sweep stall
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            document.body.classList.remove("is-reload-prep");
            document.body.classList.add("is-reloading");
            engine.triggerReloadBurst();
            setTimeout(() => document.body.classList.remove("is-reloading"), 1450);
          });
        });
      } else {
        engine.render(performance.now());
      }
    } catch (err) {
      engineReady = true;
      document.body.classList.remove("is-reload-prep");
      console.error(err);
    }

    window.addEventListener("load", () => {
      if (hasEnteredSession) {
        engine.cacheLayoutMetrics();
        engine.updateScrollTarget();
        engine.currentProgress = engine.targetProgress;
        engine.progressVel = 0;
      }
    }, { once: true });

    const snapLock = initSectionSnapLock(engine, sections, glider);

    function applyExternalThemeSync() {
      if (!themeApi) return;
      const latest = themeApi.loadState();
      isLightMode = latest.isLight;
      lightInk = latest.lightInk;
      paletteIdx = Math.max(0, PALETTES.indexOf(latest.palette));
      syncThemeClasses();
      engine.setLightMode(isLightMode);
      engine.setPaletteMode(PALETTES[paletteIdx]);
      if (abdomenMatrixBg) {
        abdomenMatrixBg.setLightMode(isLightMode);
        abdomenMatrixBg.setPaletteMode(PALETTES[paletteIdx]);
      }
      lastAccentProgress = -1;
      const ratio = Math.min(1, Math.max(0, engine.currentProgress / Math.max(1, engine.frames.length - 1)));
      applyAccentTheme(PALETTES[paletteIdx], ratio, isLightMode, lightInk);
      engine.wake();
      engine.render(performance.now());
    }

    window.addEventListener("storage", applyExternalThemeSync);
    window.addEventListener("pageshow", applyExternalThemeSync);

    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const nextIsLight = !isLightMode;
        const doThemeUpdate = () => {
          isLightMode = nextIsLight;
          persistThemeState();
          syncThemeClasses();
          engine.setLightMode(isLightMode);
          if (abdomenMatrixBg) abdomenMatrixBg.setLightMode(isLightMode);
          lastAccentProgress = -1;
          const ratio = Math.min(1, Math.max(0, engine.currentProgress / Math.max(1, engine.frames.length - 1)));
          applyAccentTheme(PALETTES[paletteIdx], ratio, isLightMode, lightInk);
          engine.render(performance.now());
        };

        if (themeApi) {
          themeApi.runThemeTransition({
            originEl: themeBtn,
            targetIsLight: nextIsLight,
            applyUpdate: doThemeUpdate
          });
        } else {
          doThemeUpdate();
        }
      });
    }

    if (inkBtn) {
      inkBtn.addEventListener("click", () => {
        lightInk = lightInk === "EMERALD" ? "BLACK" : "EMERALD";
        persistThemeState();
        syncThemeClasses();
        lastAccentProgress = -1;
        const ratio = Math.min(1, Math.max(0, engine.currentProgress / Math.max(1, engine.frames.length - 1)));
        applyAccentTheme(PALETTES[paletteIdx], ratio, isLightMode, lightInk);
      });
    }

    if (paletteBtn) {
      paletteBtn.addEventListener("click", () => {
        paletteIdx = (paletteIdx + 1) % PALETTES.length;
        const mode = PALETTES[paletteIdx];
        persistThemeState();
        paletteLabel.textContent = mode;
        engine.setPaletteMode(mode);
        if (abdomenMatrixBg) abdomenMatrixBg.setPaletteMode(mode);
        lastAccentProgress = -1;
        const ratio = Math.min(1, Math.max(0, engine.currentProgress / Math.max(1, engine.frames.length - 1)));
        applyAccentTheme(mode, ratio, isLightMode, lightInk);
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

    anchorLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        const targetId = link.getAttribute("href");
        const targetEl = targetId && targetId.length > 1 ? document.getElementById(targetId.slice(1)) : null;
        if (targetEl) {
          e.preventDefault();
          const idx = sections.indexOf(targetEl);
          if (idx !== -1) {
            snapLock.setLocked(idx);
            glider.glideTo(snapLock.getSnapYForSection(idx));
          } else {
            glider.glideTo(targetEl.offsetTop);
          }
        }
      });
    });

    const form = document.getElementById("terminal-contact-form");
    const output = document.getElementById("terminal-output");
    const submitBtn = form ? form.querySelector('button[type="submit"]') : null;
    const ALLOWED_SCOPES = new Set([
      "AI & Autonomous Systems",
      "3D / Spatial Web",
      "High-Frequency Infra",
      "Embedded / Edge Firmware",
      "FatigueX Demo"
    ]);
    const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    let lastSubmitTime = 0;
    let isSubmitting = false;

    function sanitizeInline(val, maxLen) {
      return String(val || "")
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .trim()
        .slice(0, maxLen);
    }

    if (form && output) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        const website = form.elements.website ? String(form.elements.website.value || "") : "";
        if (website) {
          form.reset();
          return;
        }

        const nowMs = Date.now();
        if (nowMs - lastSubmitTime < 5000) {
          output.textContent = "[RATE_LIMIT] Please wait a few seconds before sending another transmission.";
          output.classList.add("visible");
          return;
        }

        const name = sanitizeInline(form.elements.name.value, 120);
        const email = sanitizeInline(form.elements.email.value, 160);
        const rawScope = String(form.elements.scope.value || "");
        const scope = ALLOWED_SCOPES.has(rawScope) ? rawScope : "AI & Autonomous Systems";
        const brief = String(form.elements.brief.value || "")
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
          .trim()
          .slice(0, 2000);

        if (name.length < 2 || !EMAIL_PATTERN.test(email) || brief.length < 5) {
          output.textContent = "[REJECTED] Provide a valid operator name (2+ chars), return email, and payload brief (5+ chars).";
          output.classList.add("visible");
          return;
        }

        isSubmitting = true;
        if (submitBtn) submitBtn.disabled = true;
        output.textContent = "[TRANSMITTING] Routing encrypted payload to Mantis Labs API...";
        output.classList.add("visible");

        try {
          const resp = await fetch("/api/contact", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json"
            },
            body: JSON.stringify({ name, email, scope, brief, website })
          });

          let data = null;
          try {
            data = await resp.json();
          } catch (_) {
            data = null;
          }

          if (!resp.ok) {
            const detail =
              data && typeof data.detail === "string"
                ? data.detail
                : data && Array.isArray(data.detail) && data.detail[0] && data.detail[0].msg
                  ? data.detail[0].msg
                  : `HTTP ${resp.status}`;
            const tag = resp.status === 429 ? "RATE_LIMIT" : resp.status === 422 ? "REJECTED" : "UPLINK_ERR";
            output.textContent = `[${tag}] ${detail}`;
            return;
          }

          lastSubmitTime = Date.now();
          const ticketId = (data && data.ticket_id) || "ML-QUEUED";
          const timestamp = (data && data.created_at) || new Date().toISOString();
          const bytes = (data && typeof data.brief_bytes === "number") ? data.brief_bytes : brief.length;

          const emailLine = data && data.email_sent ? "\n[DISPATCHED] Alert sent to Mantis Labs inbox." : "";
          output.textContent =
            `[STORED] Ticket ${ticketId}\n` +
            `[OK] sender="${name}" <${email}>\n` +
            `[OK] scope="${scope}" · payload=${bytes}B${emailLine}\n` +
            `Persisted at ${timestamp}. Mantis Labs engineering will respond on your channel.`;
          form.reset();
        } catch (_) {
          output.textContent = "[UPLINK_ERR] Could not reach Mantis Labs API. Check your connection and retry.";
        } finally {
          isSubmitting = false;
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  });
})();
