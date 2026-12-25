/**
 * Mantis Labs Corp — On-Demand Orientation Asset Loader
 * Loads only the image bundle required by the current viewport orientation
 * (saving ~725–811 KB on initial page load) and skips splash assets on reload.
 */

(function () {
  "use strict";

  const loadedScripts = new Map();

  function loadScriptOnce(src) {
    if (loadedScripts.has(src)) return loadedScripts.get(src);
    const promise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        loadedScripts.delete(src);
        reject(new Error("Failed to load asset bundle: " + src));
      };
      document.head.appendChild(s);
    });
    loadedScripts.set(src, promise);
    return promise;
  }

  function isPortraitViewport() {
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    return vw <= 768 && vh > vw;
  }

  async function loadOrientationBundle(wantPortrait) {
    const portrait = typeof wantPortrait === "boolean" ? wantPortrait : isPortraitViewport();
    if (portrait) {
      if (!Array.isArray(window.MANTIS_MOBILE_IMAGES) || window.MANTIS_MOBILE_IMAGES.length < 5) {
        await loadScriptOnce("js/mobile-images-data.js?v=vertical1");
      }
      return {
        isPortrait: true,
        images: window.MANTIS_MOBILE_IMAGES || []
      };
    }

    if (!Array.isArray(window.MANTIS_IMAGES) || window.MANTIS_IMAGES.length < 5) {
      await loadScriptOnce("js/images-data.js?v=webgl120");
    }
    return {
      isPortrait: false,
      images: window.MANTIS_IMAGES || []
    };
  }

  async function loadSplashBundle() {
    if (!window.MANTIS_SPLASH_IMAGE) {
      await loadScriptOnce("js/splash-image-data.js?v=splash1");
    }
    return window.MANTIS_SPLASH_IMAGE || null;
  }

  window.MantisAssets = {
    isPortraitViewport,
    loadOrientationBundle,
    loadSplashBundle
  };
})();
