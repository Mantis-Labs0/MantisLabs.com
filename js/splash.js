// Mantis Labs Corp — Boot Splash Screen Controller
// Runs a smooth ~2.3s boot sequence before revealing the interactive site.
// Supports Skip button, Escape/Enter keypress, and window.replaySplash().

(() => {
  const splash = document.getElementById("splash-screen");
  const bar = document.getElementById("splash-bar");
  const statusEl = document.getElementById("splash-status");
  const pctEl = document.getElementById("splash-pct");
  const skipBtn = document.getElementById("splash-skip");

  if (!splash) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phases = [
    { at: 0, text: "INITIALIZING CORE" },
    { at: 32, text: "MOUNTING 3D LATTICE" },
    { at: 68, text: "LOADING TEAM TELEMETRY" },
    { at: 96, text: "SYSTEM READY" }
  ];

  let rafId = null;
  let dismissed = false;

  function setProgress(pct) {
    const clamped = Math.max(0, Math.min(100, pct));
    if (bar) bar.style.width = `${clamped.toFixed(1)}%`;
    if (pctEl) pctEl.textContent = `${Math.round(clamped)}%`;
    if (statusEl) {
      let current = phases[0].text;
      for (const p of phases) {
        if (clamped >= p.at) current = p.text;
      }
      statusEl.textContent = current;
    }
  }

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    if (rafId) cancelAnimationFrame(rafId);
    setProgress(100);
    splash.classList.add("is-leaving");
    splash.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-booting");
  }

  function startBoot() {
    dismissed = false;
    splash.classList.remove("is-leaving");
    splash.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-booting");
    setProgress(0);

    if (prefersReduced) {
      setTimeout(dismiss, 450);
      return;
    }

    const duration = 2200;
    const start = performance.now();

    function tick(now) {
      if (dismissed) return;
      const t = Math.min(1, (now - start) / duration);
      // Smooth ease-out curve so it feels snappy then lands crisply at 100%
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(eased * 100);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(dismiss, 240);
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  skipBtn?.addEventListener("click", dismiss);
  window.addEventListener("keydown", (e) => {
    if (!dismissed && (e.key === "Escape" || e.key === "Enter" || e.key === " ")) {
      dismiss();
    }
  });

  window.replaySplash = startBoot;
  startBoot();
})();
