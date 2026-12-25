/**
 * Mantis Labs Corp — Shared Theme, Palette & Radial Spread Transition Controller
 * Synchronizes Dark/Light mode, Light ink color (EMERALD/BLACK), and ASCII/HUD palette
 * across index.html and member.html via localStorage with View Transitions radial spread.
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

  function getOriginCoords(originEl) {
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    if (originEl && typeof originEl.getBoundingClientRect === "function") {
      const rect = originEl.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        return {
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.5,
          vw,
          vh
        };
      }
    }
    return { x: vw * 0.5, y: vh * 0.5, vw, vh };
  }

  /**
   * Animates a full-screen radial spread originating from originEl using the
   * View Transitions API, with a lightweight radial overlay fallback and
   * reduced-motion / double-click safeguards.
   */
  function runThemeTransition(opts) {
    const originEl = opts && opts.originEl;
    const applyUpdate = opts && opts.applyUpdate;
    const afterDomUpdate = opts && opts.afterDomUpdate;
    const targetIsLight = opts && opts.targetIsLight;

    if (typeof applyUpdate !== "function") return;
    if (isTransitioning) return;

    if (isReducedMotion()) {
      applyUpdate();
      if (typeof afterDomUpdate === "function") afterDomUpdate();
      return;
    }

    const { x, y, vw, vh } = getOriginCoords(originEl);
    const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));

    if (typeof document.startViewTransition === "function") {
      isTransitioning = true;
      let safetyTimer = setTimeout(() => {
        isTransitioning = false;
      }, 900);

      let transition;
      try {
        transition = document.startViewTransition(() => {
          applyUpdate();
        });
      } catch (_) {
        clearTimeout(safetyTimer);
        isTransitioning = false;
        applyUpdate();
        if (typeof afterDomUpdate === "function") afterDomUpdate();
        return;
      }

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`
              ]
            },
            {
              duration: 620,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              fill: "forwards",
              pseudoElement: "::view-transition-new(root)"
            }
          );
        })
        .catch(() => {
          // Safe ignore if transition is skipped or aborted
        });

      transition.finished.finally(() => {
        clearTimeout(safetyTimer);
        isTransitioning = false;
        if (typeof afterDomUpdate === "function") afterDomUpdate();
      });
      return;
    }

    // Fallback for browsers without View Transitions API (e.g., older Firefox/Safari)
    isTransitioning = true;
    applyUpdate();
    if (typeof afterDomUpdate === "function") afterDomUpdate();

    if (document.body && typeof document.body.animate === "function") {
      const veil = document.createElement("div");
      veil.className = "theme-spread-fallback";
      veil.setAttribute("aria-hidden", "true");
      veil.style.background = targetIsLight ? "#f4f2ec" : "#0a0c0a";
      document.body.appendChild(veil);

      const anim = veil.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.72 },
          { clipPath: `circle(${maxRadius}px at ${x}px ${y}px)`, opacity: 0 }
        ],
        {
          duration: 560,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards"
        }
      );

      anim.onfinish = () => {
        veil.remove();
        isTransitioning = false;
      };
      anim.oncancel = () => {
        veil.remove();
        isTransitioning = false;
      };
    } else {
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
