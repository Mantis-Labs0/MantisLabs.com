/**
 * Mantis Labs Corp — Shared Theme, Palette & Gaussian Blur Scatter Roll Controller
 * Synchronizes Dark/Light mode, Light ink color (EMERALD/BLACK), and ASCII/HUD palette
 * across index.html and member.html via localStorage with a top-to-bottom Gaussian
 * blur scatter wave transition.
 */

(function () {
  "use strict";

  const PALETTES = ["MONO→GOLD→GREEN", "DUAL_TONE", "EMERALD", "MONO"];
  const KEY_THEME = "mantis_theme";
  const KEY_INK = "mantis_light_ink";
  const KEY_PALETTE = "mantis_palette";

  let isTransitioning = false;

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

  function loadState() {
    let isLight = false;
    let lightInk = "EMERALD";
    let palette = PALETTES[0];

    try {
      if (window.localStorage) {
        const storedTheme = window.localStorage.getItem(KEY_THEME);
        if (storedTheme === "light") isLight = true;
        else if (storedTheme === "dark") isLight = false;

        const storedInk = window.localStorage.getItem(KEY_INK);
        if (storedInk === "BLACK" || storedInk === "EMERALD") {
          lightInk = storedInk;
        }

        const storedPalette = window.localStorage.getItem(KEY_PALETTE);
        if (storedPalette && PALETTES.indexOf(storedPalette) !== -1) {
          palette = storedPalette;
        }
      }
    } catch (_) {
      // Fall back safely to defaults when storage is restricted
    }

    return { isLight, lightInk, palette };
  }

  function saveState(state) {
    try {
      if (!window.localStorage) return;
      if (typeof state.isLight === "boolean") {
        window.localStorage.setItem(KEY_THEME, state.isLight ? "light" : "dark");
      }
      if (state.lightInk === "EMERALD" || state.lightInk === "BLACK") {
        window.localStorage.setItem(KEY_INK, state.lightInk);
      }
      if (state.palette && PALETTES.indexOf(state.palette) !== -1) {
        window.localStorage.setItem(KEY_PALETTE, state.palette);
      }
    } catch (_) {
      // Ignore storage write errors in restricted browsing modes
    }
  }

  function applyRootClasses(isLight, lightInk) {
    const rootEl = document.documentElement;
    if (!rootEl || !rootEl.classList) return;
    rootEl.classList.toggle("light-mode", Boolean(isLight));
    rootEl.classList.toggle("ink-emerald", Boolean(isLight && lightInk === "EMERALD"));
    rootEl.classList.toggle("ink-black", Boolean(isLight && lightInk === "BLACK"));
  }

  function applyAccentTheme(mode, progress, isLight, lightInk) {
    const root = document.documentElement && document.documentElement.style;
    if (!root) return;

    if (isLight) {
      if (lightInk === "EMERALD") {
        root.setProperty("--green-deep", "#064e3b");
        root.setProperty("--green-mid", "#047857");
        root.setProperty("--green-neon", "#065f46");
        root.setProperty("--green-peak", "#053d2e");
        root.setProperty("--accent-tint", "rgba(6, 95, 70, 0.13)");
        root.setProperty("--accent-glow", "rgba(6, 95, 70, 0.24)");
        return;
      }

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

  function isReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function removeBlurWave() {
    const existing = document.getElementById("theme-blur-wave");
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
  }

  function createBlurWave(targetIsLight) {
    removeBlurWave();
    const wave = document.createElement("div");
    wave.id = "theme-blur-wave";
    wave.className = "theme-blur-wave " + (targetIsLight ? "to-light" : "to-dark");
    wave.setAttribute("aria-hidden", "true");
    document.body.appendChild(wave);
    return wave;
  }

  /**
   * Animates a top-to-bottom Gaussian blur scatter wave across the entire viewport
   * using the View Transitions API, with a frosted Gaussian blur curtain fallback
   * and reduced-motion / double-click safeguards.
   */
  function runThemeTransition(opts) {
    const applyUpdate = opts && opts.applyUpdate;
    const afterDomUpdate = opts && opts.afterDomUpdate;
    const targetIsLight = Boolean(opts && opts.targetIsLight);

    if (typeof applyUpdate !== "function") return;
    if (isTransitioning) return;

    if (isReducedMotion()) {
      applyUpdate();
      if (typeof afterDomUpdate === "function") afterDomUpdate();
      return;
    }

    const rootEl = document.documentElement;
    const cleanup = () => {
      if (rootEl && rootEl.classList) {
        rootEl.classList.remove("theme-rolling");
      }
      removeBlurWave();
      isTransitioning = false;
    };

    if (typeof document.startViewTransition === "function" && document.body) {
      isTransitioning = true;
      rootEl.classList.add("theme-rolling");

      const safetyTimer = setTimeout(cleanup, 1100);

      let waveEl = null;
      let transition;
      try {
        transition = document.startViewTransition(() => {
          applyUpdate();
          waveEl = createBlurWave(targetIsLight);
        });
      } catch (_) {
        clearTimeout(safetyTimer);
        cleanup();
        applyUpdate();
        if (typeof afterDomUpdate === "function") afterDomUpdate();
        return;
      }

      if (transition && transition.ready) {
        transition.ready
          .then(() => {
            if (waveEl) waveEl.classList.add("is-captured");
          })
          .catch(() => {});
      }

      transition.finished.finally(() => {
        clearTimeout(safetyTimer);
        cleanup();
        if (typeof afterDomUpdate === "function") afterDomUpdate();
      });
      return;
    }

    // Fallback for browsers without View Transitions API: live rolling Gaussian blur curtain
    isTransitioning = true;
    if (document.body && typeof document.body.animate === "function") {
      const wave = createBlurWave(targetIsLight);
      wave.classList.add("is-fallback");

      let swapped = false;
      const swapTimer = setTimeout(() => {
        if (swapped) return;
        swapped = true;
        applyUpdate();
        if (typeof afterDomUpdate === "function") afterDomUpdate();
      }, 240);

      const anim = wave.animate(
        [
          { transform: "translate3d(0, -52vh, 0)", opacity: 0 },
          { transform: "translate3d(0, -10vh, 0)", opacity: 0.96, offset: 0.16 },
          { transform: "translate3d(0, 56vh, 0)", opacity: 0.90, offset: 0.68 },
          { transform: "translate3d(0, 114vh, 0)", opacity: 0 }
        ],
        {
          duration: 760,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards"
        }
      );

      const done = () => {
        clearTimeout(swapTimer);
        if (!swapped) {
          swapped = true;
          applyUpdate();
          if (typeof afterDomUpdate === "function") afterDomUpdate();
        }
        cleanup();
      };
      anim.onfinish = done;
      anim.oncancel = done;
    } else {
      applyUpdate();
      if (typeof afterDomUpdate === "function") afterDomUpdate();
      isTransitioning = false;
    }
  }

  // Apply persisted theme classes & accent variables immediately before first paint (zero FOUC)
  const initial = loadState();
  applyRootClasses(initial.isLight, initial.lightInk);
  const initialProgress =
    typeof window !== "undefined" &&
    window.location &&
    /member\.html/i.test(window.location.pathname || "")
      ? 0.55
      : 0;
  applyAccentTheme(initial.palette, initialProgress, initial.isLight, initial.lightInk);

  window.MantisTheme = {
    PALETTES,
    loadState,
    saveState,
    applyRootClasses,
    applyAccentTheme,
    runThemeTransition
  };
})();
