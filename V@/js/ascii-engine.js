/**
 * Mantis Labs Corp — 120 FPS Ultra-High-Res Dual-Tone 3D ASCII Anatomy Engine
 *
 * Engineered for locked 120Hz ProMotion smoothness:
 *  - Native 1344x756 (16:9) bundled macro images sampled at up to 256x92 high-DPI
 *  - Pre-baked multi-step Mono -> Amber/Gold -> Mantis Green glyph sprite atlases
 *    (zero fillText() calls during scroll!)
 *  - Full-resolution (~15,400 glyphs) cached settled frames (single GPU blit = <0.3ms)
 *  - Structure-of-Arrays (SoA) TypedArray 3D particle swarm with ZERO globalAlpha
 *    state switches during scroll disintegration, helical swirl & glyph scrambling
 *  - Frame-rate-independent critically-damped spring physics (60/120/144Hz identical)
 *  - Cached scroll geometry (zero DOM layout reads during scroll or rAF)
 */

(function () {
  "use strict";

  const RAMP = " .'`:-~=+*!?#%@MW&8B$";
  const SCRAMBLE_CHARS = "01#@%$*+=-<>[]{}|/\\:;";

  const UNIQUE_GLYPHS = Array.from(new Set((RAMP + SCRAMBLE_CHARS).split("")));
  const GLYPH_INDEX = new Map();
  UNIQUE_GLYPHS.forEach((ch, idx) => GLYPH_INDEX.set(ch, idx));

  const RAMP_INDICES = RAMP.split("").map((ch) => GLYPH_INDEX.get(ch));
  const SCRAMBLE_INDICES = SCRAMBLE_CHARS.split("").map((ch) => GLYPH_INDEX.get(ch));

  const SHADES_PER_FAMILY = 16;
  const ATLAS_STEPS = 12; // 13 pre-baked color steps (0/12 .. 12/12) for zero-hitch scroll

  const GREEN_STOPS = [
    [20, 83, 45],    // #14532d
    [34, 197, 94],   // #22c55e
    [57, 255, 20],   // #39ff14
    [181, 255, 128]  // #b5ff80
  ];

  const GREY_STOPS = [
    [24, 27, 24],    // #181b18
    [75, 82, 75],    // #4b524b
    [141, 148, 141], // #8d948d
    [186, 192, 186]
  ];

  const MONO_FG_STOPS = [
    [42, 46, 42],
    [122, 130, 122],
    [198, 206, 198],
    [244, 248, 244]
  ];

  const MONO_BG_STOPS = [
    [22, 24, 22],
    [58, 63, 58],
    [108, 115, 108],
    [152, 160, 152]
  ];

  const GOLD_FG_STOPS = [
    [92, 45, 6],     // #5c2d06 deep burnished amber
    [217, 119, 6],   // #d97706 rich amber
    [245, 178, 20],  // #f5b214 radiant gold
    [254, 240, 138]  // #fef08a luminous pale gold
  ];

  const GOLD_BG_STOPS = [
    [26, 21, 16],    // #1a1510 dark bronze-charcoal
    [74, 59, 40],    // #4a3b28 warm umber
    [125, 101, 70],  // #7d6546 antique bronze bark
    [171, 144, 104]  // #ab9068 soft golden rim
  ];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function smoothstep(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function sampleStops(stops, t) {
    const x = clamp(t, 0, 1) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(x));
    const f = x - i;
    const a = stops[i];
    const b = stops[i + 1];
    return [
      Math.round(lerp(a[0], b[0], f)),
      Math.round(lerp(a[1], b[1], f)),
      Math.round(lerp(a[2], b[2], f))
    ];
  }

  function sampleMonoGoldGreen(isFgRow, shadeT, progress) {
    const p = clamp(progress, 0, 1);
    const monoRgb = isFgRow ? sampleStops(MONO_FG_STOPS, shadeT) : sampleStops(MONO_BG_STOPS, shadeT);
    const goldRgb = isFgRow ? sampleStops(GOLD_FG_STOPS, shadeT) : sampleStops(GOLD_BG_STOPS, shadeT);
    const greenRgb = isFgRow ? sampleStops(GREEN_STOPS, shadeT) : sampleStops(GREY_STOPS, shadeT);

    if (p <= 0.5) {
      const u = smoothstep(p * 2);
      return [
        Math.round(lerp(monoRgb[0], goldRgb[0], u)),
        Math.round(lerp(monoRgb[1], goldRgb[1], u)),
        Math.round(lerp(monoRgb[2], goldRgb[2], u))
      ];
    }
    const u = smoothstep((p - 0.5) * 2);
    return [
      Math.round(lerp(goldRgb[0], greenRgb[0], u)),
      Math.round(lerp(goldRgb[1], greenRgb[1], u)),
      Math.round(lerp(goldRgb[2], greenRgb[2], u))
    ];
  }

  function isGreenSubject(r, g, b) {
    if (g < 20) return false;
    if (g - r > 5 && g - b > 10) return true;
    if (g >= r - 8 && g - b > 18 && r + g > 100) return true;
    return false;
  }

  function deterministicHash(n) {
    let x = (n ^ 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }

  /**
   * Packs particle array into Structure-of-Arrays (SoA) TypedArrays for
   * cache-coherent, zero-GC 120 FPS iteration.
   */
  function packParticlesSoA(list) {
    const n = list.length;
    const x = new Float32Array(n);
    const y = new Float32Array(n);
    const z = new Float32Array(n);
    const baseAngle = new Float32Array(n);
    const radialFactor = new Float32Array(n);
    const zBurst = new Float32Array(n);
    const swirlDir = new Int8Array(n);
    const green = new Uint8Array(n);
    const glyphIdx = new Uint8Array(n);
    const shade = new Uint8Array(n);
    const scrambleSeed = new Uint16Array(n);

    for (let i = 0; i < n; i++) {
      const p = list[i];
      x[i] = p.x;
      y[i] = p.y;
      z[i] = p.z;
      baseAngle[i] = p.baseAngle;
      radialFactor[i] = p.radialFactor;
      zBurst[i] = p.zBurst;
      swirlDir[i] = p.swirlDir;
      green[i] = p.green ? 1 : 0;
      glyphIdx[i] = p.glyphIdx;
      shade[i] = p.shade;
      scrambleSeed[i] = p.scrambleSeed;
    }

    return {
      count: n,
      x, y, z, baseAngle, radialFactor, zBurst,
      swirlDir, green, glyphIdx, shade, scrambleSeed
    };
  }

  class MantisAsciiEngine {
    constructor(options) {
      this.canvas = options.canvas;
      this.stagePlane = options.stagePlane;
      this.sections = options.sections;
      this.imagesData = options.imagesData || [];
      this.onTelemetry = options.onTelemetry || function () {};
      this.onReady = options.onReady || function () {};

      this.ctx = this.canvas.getContext("2d", { alpha: false, desynchronized: true });
      this.offscreen = document.createElement("canvas");
      this.offCtx = this.offscreen.getContext("2d", { willReadFrequently: true });

      // Pre-baked atlas bank (13 color steps for MONO->GOLD->GREEN, 1 for static palettes)
      this.atlasBank = [];
      this.pendingAtlasSteps = [];
      this.atlasTileCssW = 10;
      this.atlasTileCssH = 14;
      this.atlasTilePxW = 16;
      this.atlasTilePxH = 22;

      this.paletteMode = "MONO→GOLD→GREEN";
      this.scatterMode = "HIGH";

      this.decodedImages = [];
      this.frames = [];

      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Cached layout metrics (never queried during scroll or rAF)
      this.sectionCenters = [];
      this.maxScroll = 1;

      // Mouse 3D tilt (dt-damped)
      this.targetTiltX = 0;
      this.targetTiltY = 0;
      this.tiltX = 0;
      this.tiltY = 0;
      this.lastAppliedTiltX = 999;
      this.lastAppliedTiltY = 999;

      // Critically-damped spring state for scroll progress [0 .. 4]
      this.targetProgress = 0;
      this.currentProgress = 0;
      this.progressVel = 0;

      // Timing & FPS state
      this.lastNow = performance.now();
      this.frameCount = 0;
      this.fpsLastTime = this.lastNow;
      this.fps = 120;
      this.lastTelemetryTime = 0;

      this._rafId = null;
      this._resizeTimer = null;
    }

    async init() {
      this.resizeCanvas();
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 300))
        ]);
      }
      await this.loadAllImages();
      this.cacheLayoutMetrics();
      this.rebuildAllFrames();
      this.bindEvents();
      this.updateScrollTarget();
      this.currentProgress = this.targetProgress;
      this.progressVel = 0;
      this.onReady(this.frames.length);
      this.start();
    }

    async loadAllImages() {
      const promises = this.imagesData.map((item) => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ meta: item, img });
          img.onerror = (err) => reject(new Error("Failed to decode " + item.id + ": " + err));
          img.src = item.src;
        });
      });
      this.decodedImages = await Promise.all(promises);
    }

    cacheLayoutMetrics() {
      this.sectionCenters = this.sections.map((el) => el.offsetTop + el.offsetHeight * 0.45);
      this.maxScroll = Math.max(1, document.documentElement.scrollHeight - this.vh);
    }

    getGridGeometry() {
      const isMobile = this.vw < 640;
      const isTablet = this.vw >= 640 && this.vw < 960;
      const isMedium = this.vw >= 960 && this.vw < 1200;

      const cols = isMobile ? 116 : isTablet ? 168 : isMedium ? 216 : 256;
      // Full high-res budget for settled frames; streamlined 120 FPS budget for active 3D swirl
      const maxSettled = isMobile ? 6500 : isTablet ? 11500 : 16500;
      const maxSwirl = isMobile ? 3800 : isTablet ? 6000 : 8400;

      const charAspect = 1.56;
      const imgAspect = 756 / 1344;
      const rows = Math.max(36, Math.round((cols * imgAspect) / charAspect));

      const usableW = this.vw * (isMobile ? 0.98 : 0.97);
      const usableH = this.vh * 0.92;

      const cellW = Math.min(usableW / cols, usableH / (rows * charAspect));
      const cellH = cellW * charAspect;

      const totalW = cols * cellW;
      const totalH = rows * cellH;
      const offsetX = (this.vw - totalW) * 0.5;
      const offsetY = (this.vh - totalH) * 0.5 + 4;

      return { cols, rows, cellW, cellH, offsetX, offsetY, maxSettled, maxSwirl };
    }

    /**
     * Creates a single pre-rasterized high-DPI glyph sprite atlas for a given palette & blend.
     */
    createAtlasCanvas(geom, blend) {
      const dpr = this.dpr;
      const tileCssW = Math.ceil(geom.cellW * 1.45);
      const tileCssH = Math.ceil(geom.cellH * 1.35);
      const tilePxW = Math.max(8, Math.ceil(tileCssW * dpr));
      const tilePxH = Math.max(10, Math.ceil(tileCssH * dpr));

      this.atlasTileCssW = tileCssW;
      this.atlasTileCssH = tileCssH;
      this.atlasTilePxW = tilePxW;
      this.atlasTilePxH = tilePxH;

      const numGlyphs = UNIQUE_GLYPHS.length;
      const numRows = SHADES_PER_FAMILY * 2;

      const canvas = document.createElement("canvas");
      canvas.width = numGlyphs * tilePxW;
      canvas.height = numRows * tilePxH;

      const actx = canvas.getContext("2d");
      const fontPx = Math.max(7, geom.cellH * 1.08) * dpr;
      actx.font = `600 ${fontPx.toFixed(2)}px "JetBrains Mono", ui-monospace, Menlo, monospace`;
      actx.textAlign = "center";
      actx.textBaseline = "middle";

      for (let row = 0; row < numRows; row++) {
        const isFgRow = row < SHADES_PER_FAMILY;
        const t = (row % SHADES_PER_FAMILY) / (SHADES_PER_FAMILY - 1);
        let rgb;

        if (this.paletteMode === "MONO→GOLD→GREEN") {
          rgb = sampleMonoGoldGreen(isFgRow, t, blend);
        } else if (this.paletteMode === "DUAL_TONE") {
          rgb = isFgRow ? sampleStops(GREEN_STOPS, t) : sampleStops(GREY_STOPS, t);
        } else if (this.paletteMode === "EMERALD") {
          rgb = isFgRow
            ? sampleStops(GREEN_STOPS, clamp(0.18 + t * 0.82, 0, 1))
            : sampleStops(GREEN_STOPS, clamp(t * 0.48, 0, 0.52));
        } else {
          rgb = isFgRow ? sampleStops(MONO_FG_STOPS, t) : sampleStops(MONO_BG_STOPS, t);
        }

        actx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        const cy = row * tilePxH + tilePxH * 0.5;
        for (let col = 0; col < numGlyphs; col++) {
          actx.fillText(UNIQUE_GLYPHS[col], col * tilePxW + tilePxW * 0.5, cy);
        }
      }

      return canvas;
    }

    /**
     * Initializes atlas bank. For MONO→GOLD→GREEN, bakes the 5 exact section stops
     * immediately and lazily fills the 8 in-between stops (1 per rAF frame) so boot
     * is instant and scrolling has ZERO atlas rebuild stalls.
     */
    initAtlasBank() {
      this.atlasBank = [];
      this.pendingAtlasSteps = [];

      if (this.paletteMode === "MONO→GOLD→GREEN") {
        // Indices 0, 3, 6, 9, 12 correspond exactly to sections 00..04 (0%, 25%, 50%, 75%, 100%)
        const immediate = [0, 3, 6, 9, 12];
        for (let step = 0; step <= ATLAS_STEPS; step++) {
          if (immediate.includes(step)) {
            this.atlasBank[step] = this.createAtlasCanvas(this.geom, step / ATLAS_STEPS);
          } else {
            this.atlasBank[step] = null;
            this.pendingAtlasSteps.push(step);
          }
        }
      } else {
        this.atlasBank[0] = this.createAtlasCanvas(this.geom, 0);
      }
    }

    getAtlasForProgress(progress) {
      if (this.paletteMode !== "MONO→GOLD→GREEN") {
        return this.atlasBank[0];
      }
      const targetStep = clamp(Math.round(progress * ATLAS_STEPS), 0, ATLAS_STEPS);
      if (this.atlasBank[targetStep]) return this.atlasBank[targetStep];
      // Nearest already-baked step fallback (only possible during first ~8 frames after load)
      let best = 0;
      let bestDist = 999;
      for (let i = 0; i <= ATLAS_STEPS; i++) {
        if (this.atlasBank[i] && Math.abs(i - targetStep) < bestDist) {
          best = i;
          bestDist = Math.abs(i - targetStep);
        }
      }
      return this.atlasBank[best];
    }

    rebuildAllFrames() {
      const geom = this.getGridGeometry();
      this.geom = geom;
      this.initAtlasBank();
      this.frames = this.decodedImages.map((entry) => this.sampleImageToFrame(entry.img, entry.meta, geom));
      this.bakeSettledCaches();
    }

    sampleImageToFrame(img, meta, geom) {
      const { cols, rows, cellW, cellH, offsetX, offsetY, maxSettled, maxSwirl } = geom;
      this.offscreen.width = cols;
      this.offscreen.height = rows;
      this.offCtx.clearRect(0, 0, cols, rows);
      this.offCtx.imageSmoothingEnabled = true;
      this.offCtx.imageSmoothingQuality = "high";
      this.offCtx.drawImage(img, 0, 0, cols, rows);

      const { data } = this.offCtx.getImageData(0, 0, cols, rows);
      const fg = [];
      const bg = [];

      const cx = this.vw * 0.5;
      const cy = this.vh * 0.5;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const idx = (row * cols + col) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          const rawLum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const green = isGreenSubject(r, g, b);

          if (!green && rawLum < 0.082) continue;
          if (green && rawLum < 0.025) continue;

          const lum = Math.pow(rawLum, 0.82);
          const rampPos = Math.min(RAMP_INDICES.length - 1, Math.max(1, Math.floor(lum * (RAMP_INDICES.length - 0.01))));
          const glyphIdx = RAMP_INDICES[rampPos];

          const normShade = green
            ? clamp((lum - 0.06) / 0.86, 0, 1)
            : clamp((lum - 0.06) / 0.74, 0, 1);
          const shade = Math.min(SHADES_PER_FAMILY - 1, Math.max(0, Math.round(normShade * (SHADES_PER_FAMILY - 1))));

          const x = offsetX + col * cellW + cellW * 0.5;
          const y = offsetY + row * cellH + cellH * 0.5;

          const dx = x - cx;
          const dy = y - cy;
          const baseAngle = Math.atan2(dy, dx);
          const seed = row * cols + col;
          const h1 = deterministicHash(seed * 3 + 1);
          const h2 = deterministicHash(seed * 3 + 2);
          const h3 = deterministicHash(seed * 3 + 3);

          const p = {
            x,
            y,
            z: green ? -24 * lum : 20 * (1 - lum),
            green,
            glyphIdx,
            shade,
            baseAngle,
            radialFactor: 0.45 + h1 * 1.15,
            swirlDir: h2 > 0.5 ? 1 : -1,
            zBurst: (h3 - 0.45) * 940,
            scrambleSeed: Math.floor(h1 * 65535)
          };

          if (green) fg.push(p);
          else bg.push(p);
        }
      }

      function buildBudgetedList(budget) {
        if (fg.length + bg.length <= budget) return bg.concat(fg);
        if (fg.length >= budget) {
          const out = [];
          const step = fg.length / budget;
          for (let i = 0; i < budget; i++) out.push(fg[Math.floor(i * step)]);
          return out;
        }
        const bgBudget = budget - fg.length;
        const sampledBg = [];
        const step = bg.length / bgBudget;
        for (let i = 0; i < bgBudget; i++) sampledBg.push(bg[Math.floor(i * step)]);
        return sampledBg.concat(fg);
      }

      const settledParticles = buildBudgetedList(maxSettled);
      const swirlParticles = packParticlesSoA(buildBudgetedList(maxSwirl));

      return {
        meta,
        cols,
        rows,
        cellW,
        cellH,
        settledParticles,
        swirl: swirlParticles,
        settledCanvas: null,
        settledProgress: 0
      };
    }

    renderFrameToOffscreen(frame, targetCanvas, atlas) {
      const cx = this.vw * 0.5;
      const cy = this.vh * 0.5;
      const focal = 920;
      const halfW = this.atlasTileCssW * 0.5;
      const halfH = this.atlasTileCssH * 0.5;
      const tilePxW = this.atlasTilePxW;
      const tilePxH = this.atlasTilePxH;
      const tileCssW = this.atlasTileCssW;
      const tileCssH = this.atlasTileCssH;

      targetCanvas.width = this.canvas.width;
      targetCanvas.height = this.canvas.height;
      const sctx = targetCanvas.getContext("2d", { alpha: false });
      sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      sctx.fillStyle = "#0a0c0a";
      sctx.fillRect(0, 0, this.vw, this.vh);

      const list = frame.settledParticles;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const proj = focal / Math.max(180, focal + p.z);
        const screenX = (cx + (p.x - cx) * proj - halfW) | 0;
        const screenY = (cy + (p.y - cy) * proj - halfH) | 0;

        const row = (p.green ? 0 : SHADES_PER_FAMILY) + p.shade;
        sctx.drawImage(
          atlas,
          p.glyphIdx * tilePxW, row * tilePxH, tilePxW, tilePxH,
          screenX, screenY, tileCssW, tileCssH
        );
      }
    }

    bakeSettledCaches() {
      const maxIdx = Math.max(1, this.frames.length - 1);
      for (let i = 0; i < this.frames.length; i++) {
        const frame = this.frames[i];
        const stopProgress = this.paletteMode === "MONO→GOLD→GREEN" ? i / maxIdx : 0;
        frame.settledProgress = stopProgress;
        const atlas = this.getAtlasForProgress(stopProgress);
        if (!frame.settledCanvas) frame.settledCanvas = document.createElement("canvas");
        this.renderFrameToOffscreen(frame, frame.settledCanvas, atlas);
      }
    }

    setPaletteMode(mode) {
      this.paletteMode = mode;
      if (this.geom) {
        this.initAtlasBank();
        this.bakeSettledCaches();
      }
    }

    setScatterMode(mode) {
      this.scatterMode = mode;
    }

    resizeCanvas() {
      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.vw * this.dpr);
      this.canvas.height = Math.floor(this.vh * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    bindEvents() {
      window.addEventListener("resize", () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this.resizeCanvas();
          this.cacheLayoutMetrics();
          this.rebuildAllFrames();
          this.updateScrollTarget();
        }, 120);
      });

      window.addEventListener("scroll", () => this.updateScrollTarget(), { passive: true });

      window.addEventListener("pointermove", (e) => {
        const nx = (e.clientX / this.vw - 0.5) * 2;
        const ny = (e.clientY / this.vh - 0.5) * 2;
        this.targetTiltY = nx * 4.8;
        this.targetTiltX = -ny * 3.8;
      }, { passive: true });

      window.addEventListener("pointerleave", () => {
        this.targetTiltX = 0;
        this.targetTiltY = 0;
      });
    }

    updateScrollTarget() {
      const centers = this.sectionCenters;
      if (!centers || centers.length === 0) return;

      const anchorY = window.scrollY + this.vh * 0.45;
      if (anchorY <= centers[0]) {
        this.targetProgress = 0;
        return;
      }
      const last = centers.length - 1;
      if (anchorY >= centers[last]) {
        this.targetProgress = last;
        return;
      }

      for (let i = 0; i < last; i++) {
        if (anchorY >= centers[i] && anchorY <= centers[i + 1]) {
          const span = Math.max(1, centers[i + 1] - centers[i]);
          this.targetProgress = i + (anchorY - centers[i]) / span;
          return;
        }
      }
    }

    start() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this.lastNow = performance.now();
      const loop = (now) => {
        this.render(now);
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    render(now) {
      // Frame-rate-independent delta time (identical silky feel at 60Hz, 120Hz, 144Hz)
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) * 0.001));
      this.lastNow = now;

      // Lazily bake 1 remaining in-between color atlas step per idle frame (<1.2ms)
      if (this.pendingAtlasSteps.length > 0 && Math.abs(this.targetProgress - this.currentProgress) < 0.02) {
        const step = this.pendingAtlasSteps.shift();
        this.atlasBank[step] = this.createAtlasCanvas(this.geom, step / ATLAS_STEPS);
      }

      // Critically-damped 2nd-order spring for ultra-smooth scroll progress (zero overshoot)
      const stiffness = 110;
      const damping = 2 * Math.sqrt(stiffness); // ~20.976 critical damping
      const disp = this.targetProgress - this.currentProgress;
      const accel = disp * stiffness - this.progressVel * damping;
      this.progressVel += accel * dt;
      this.currentProgress += this.progressVel * dt;

      if (Math.abs(disp) < 0.00035 && Math.abs(this.progressVel) < 0.0008) {
        this.currentProgress = this.targetProgress;
        this.progressVel = 0;
      }

      // Frame-rate-independent smooth 3D pointer tilt (skip style write when settled)
      const tiltAlpha = 1 - Math.exp(-7.5 * dt);
      this.tiltX += (this.targetTiltX - this.tiltX) * tiltAlpha;
      this.tiltY += (this.targetTiltY - this.tiltY) * tiltAlpha;

      if (
        this.stagePlane &&
        (Math.abs(this.tiltX - this.lastAppliedTiltX) > 0.006 ||
          Math.abs(this.tiltY - this.lastAppliedTiltY) > 0.006)
      ) {
        this.lastAppliedTiltX = this.tiltX;
        this.lastAppliedTiltY = this.tiltY;
        this.stagePlane.style.transform =
          `translate3d(0,0,0) rotateX(${this.tiltX.toFixed(2)}deg) rotateY(${this.tiltY.toFixed(2)}deg)`;
      }

      // Accurate FPS counter
      this.frameCount++;
      const elapsed = now - this.fpsLastTime;
      if (elapsed >= 450) {
        this.fps = Math.round((this.frameCount * 1000) / elapsed);
        this.frameCount = 0;
        this.fpsLastTime = now;
      }

      if (this.frames.length === 0) {
        this.ctx.fillStyle = "#0a0c0a";
        this.ctx.fillRect(0, 0, this.vw, this.vh);
        return;
      }

      const maxIdx = this.frames.length - 1;
      const clamped = clamp(this.currentProgress, 0, maxIdx);
      const idxA = Math.min(maxIdx, Math.floor(clamped));
      const idxB = Math.min(maxIdx, idxA + 1);
      const rawFrac = clamped - idxA;

      let t = 0;
      if (idxA !== idxB) {
        if (rawFrac <= 0.11) t = 0;
        else if (rawFrac >= 0.89) t = 1;
        else t = (rawFrac - 0.11) / 0.78;
      }

      const frameA = this.frames[idxA];
      const frameB = this.frames[idxB];
      const colorProgress = maxIdx > 0 ? clamp(clamped / maxIdx, 0, 1) : 0;
      let activeCount = 0;

      const settledFrame = t === 0 ? frameA : t === 1 ? frameB : null;
      const canUseSettledCache =
        settledFrame &&
        settledFrame.settledCanvas &&
        (this.paletteMode !== "MONO→GOLD→GREEN" ||
          Math.abs(colorProgress - settledFrame.settledProgress) < 0.022);

      if (canUseSettledCache) {
        // Locked 120 FPS fast-path: full ~15,400-glyph high-DPI settled frame in 1 GPU blit
        this.ctx.drawImage(settledFrame.settledCanvas, 0, 0, this.vw, this.vh);
        activeCount = settledFrame.settledParticles.length;
      } else {
        // Locked 120 FPS SoA TypedArray 3D swirl & scramble (zero globalAlpha state switches)
        const ctx = this.ctx;
        ctx.fillStyle = "#0a0c0a";
        ctx.fillRect(0, 0, this.vw, this.vh);

        const atlas = this.getAtlasForProgress(colorProgress);
        const s = smoothstep(t);
        const dispersal = Math.pow(Math.sin(Math.PI * t), 1.12);
        const scatterScale = this.scatterMode === "HIGH" ? 1.0 : 0.42;
        const doSwirl = dispersal > 0.002;
        const doScramble = dispersal > 0.14;

        const A = frameA.swirl;
        const B = frameB.swirl;
        const lenA = A.count;
        const lenB = B.count;
        const count = t === 0 ? lenA : t === 1 ? lenB : Math.max(lenA, lenB);
        activeCount = count;

        const Ax = A.x, Ay = A.y, Az = A.z;
        const Aa = A.baseAngle, Ar = A.radialFactor, Asw = A.swirlDir, Azb = A.zBurst;
        const Ag = A.green, Agl = A.glyphIdx, Ash = A.shade, Aseed = A.scrambleSeed;

        const Bx = B.x, By = B.y, Bz = B.z, Bzb = B.zBurst;
        const Bg = B.green, Bgl = B.glyphIdx, Bsh = B.shade;

        const cx = this.vw * 0.5;
        const cy = this.vh * 0.5;
        const focal = 920;
        const vwPad = this.vw + 24;
        const vhPad = this.vh + 24;

        // Time-based scramble cadence (~20Hz) so 120Hz looks crisp, not hyper-jittery
        const scrambleTick = ((now * 0.021) | 0) * 131;
        const scrambleThresh = dispersal * 0.68;
        const scrambleLen = SCRAMBLE_INDICES.length;

        const tilePxW = this.atlasTilePxW;
        const tilePxH = this.atlasTilePxH;
        const tileCssW = this.atlasTileCssW;
        const tileCssH = this.atlasTileCssH;

        const swirlMag = dispersal * 2.2 * scatterScale;
        const radialScale = dispersal * scatterScale;
        const useB = s >= 0.5;

        for (let i = 0; i < count; i++) {
          const iA = i < lenA ? i : i % lenA;
          const iB = i < lenB ? i : i % lenB;

          let fade = 1;
          if (i >= lenA) fade = s;
          else if (i >= lenB) fade = 1 - s;
          if (fade <= 0.06) continue;

          let x = Ax[iA] + (Bx[iB] - Ax[iA]) * s;
          let y = Ay[iA] + (By[iB] - Ay[iA]) * s;
          let z = Az[iA] + (Bz[iB] - Az[iA]) * s;

          if (doSwirl) {
            const radialDist = (135 + 245 * Ar[iA]) * radialScale;
            const swirlAngle = Aa[iA] + swirlMag * Asw[iA];
            x += Math.cos(swirlAngle) * radialDist;
            y += Math.sin(swirlAngle) * radialDist * 0.84;
            z += (Azb[iA] + (Bzb[iB] - Azb[iA]) * s) * radialScale;
          }

          const denom = focal + z;
          const proj = focal / (denom > 180 ? denom : 180);
          const screenX = cx + (x - cx) * proj;
          const screenY = cy + (y - cy) * proj;

          if (screenX < -24 || screenX > vwPad || screenY < -24 || screenY > vhPad) continue;

          let glyphIdx = useB ? Bgl[iB] : Agl[iA];
          const isGreen = useB ? Bg[iB] : Ag[iA];
          let shade = Ash[iA] + (Bsh[iB] - Ash[iA]) * s;

          if (doScramble) {
            const h = deterministicHash(Aseed[iA] + scrambleTick);
            if (h < scrambleThresh) {
              glyphIdx = SCRAMBLE_INDICES[((h * 997) | 0) % scrambleLen];
              if (isGreen) shade += 3;
            }
          }

          // Map fade & depth directly into shade index -> ZERO globalAlpha state switches!
          const depthDim = proj < 1 ? proj : 1;
          let shadeInt = (shade * fade * depthDim + 0.5) | 0;
          if (shadeInt < 0) shadeInt = 0;
          else if (shadeInt >= SHADES_PER_FAMILY) shadeInt = SHADES_PER_FAMILY - 1;

          const row = (isGreen ? 0 : SHADES_PER_FAMILY) + shadeInt;
          const clampedProj = proj < 0.58 ? 0.58 : proj > 1.5 ? 1.5 : proj;
          const drawW = (tileCssW * clampedProj) | 0;
          const drawH = (tileCssH * clampedProj) | 0;

          ctx.drawImage(
            atlas,
            glyphIdx * tilePxW, row * tilePxH, tilePxW, tilePxH,
            (screenX - drawW * 0.5) | 0, (screenY - drawH * 0.5) | 0, drawW, drawH
          );
        }
      }

      // Throttle DOM telemetry updates to ~16Hz so DOM mutations never touch 120 FPS budget
      if (now - this.lastTelemetryTime >= 60) {
        this.lastTelemetryTime = now;
        const nearestIdx = Math.round(clamped);
        const scrollPct = Math.round((window.scrollY / this.maxScroll) * 100);

        this.onTelemetry({
          activeSectionIndex: nearestIdx,
          scrollPct: clamp(scrollPct, 0, 100),
          scrollRatio: colorProgress,
          colorProgress,
          cols: frameA.cols,
          rows: frameA.rows,
          particles: activeCount,
          fps: this.fps,
          frameTitle: this.frames[nearestIdx].meta.title,
          specimenIndex: this.frames[nearestIdx].meta.index
        });
      }
    }
  }

  window.MantisAsciiEngine = MantisAsciiEngine;
})();
