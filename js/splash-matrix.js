/**
 * Mantis Labs Corp — Faint Optical Matrix Splash Background
 *
 * Renders an atmospheric, restrained monospace matrix & micro-dot lattice behind
 * the splash mantis head:
 *  - Exact color harmony with the splash specimen: deep forest -> luminous emerald
 *    (#064e3b / #059669 / #10b981 / #6ee7b7) with rare warm amber-gold compound-eye
 *    signal accents (#d99b38 / #f5c26b) flanking eye latitude
 *  - Shared JetBrains Mono glyph vocabulary (binary, structural ASCII, sparse hex)
 *    + optical micro-dot matrix echoing the 10-line dotted splash loader
 *  - Pixel-accurate feathered silhouette cutout derived from splash_mantis.jpg so
 *    streams flow behind the mantis and between the antennae without colliding with
 *    the eyes, face, or forelegs
 *  - Completely halts rAF and releases offscreen canvases once dismissed on Enter
 */

(function () {
  "use strict";

  // Weighted toward binary & structural ASCII glyphs used by MantisAsciiEngine
  const MATRIX_GLYPHS = "0101010101:.-+=|/\\<>0123456789ACEF";
  const GLYPH_COUNT = MATRIX_GLYPHS.length;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function smoothstep(e0, e1, x) {
    if (e0 === e1) return x < e0 ? 0 : 1;
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash(n) {
    let x = (n ^ 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }

  class MantisSplashMatrix {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: true });

      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.isMobile = this.vw < 640;
      this.dpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);

      this.reducedMotion = Boolean(
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );

      this.cols = 0;
      this.rows = 0;
      this.cellW = 20;
      this.cellH = 24;
      this.fontSize = 11;
      this.offsetX = 0;
      this.offsetY = 0;
      this.streams = [];

      // Offscreen cached layers for low CPU cost
      this.latticeCanvas = document.createElement("canvas");
      this.latticeCtx = this.latticeCanvas.getContext("2d");
      this.maskCanvas = document.createElement("canvas");
      this.maskCtx = this.maskCanvas.getContext("2d");
      this.hasPixelMask = false;
      this.splashLayout = null;

      // Smooth intensity sync with 10-line loader (0.58 -> 1.0)
      this.targetIntensity = 0.58;
      this.intensity = 0.58;

      // Subtle desktop pointer resonance in the dark flanks
      this.pointerX = -9999;
      this.pointerY = -9999;
      this.pointerEnergy = 0;
      this.pointerTarget = 0;

      this.elapsed = 0;
      this.lastNow = performance.now();
      this.dismissed = false;
      this.stopped = false;
      this._rafId = null;
      this._resizeTimer = null;
      this._dismissTimer = null;

      this._onResize = this._handleResize.bind(this);
      this._onVisibility = this._handleVisibility.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerLeave = this._handlePointerLeave.bind(this);

      this.resize();
      this.bindEvents();
      this.start();

      if (this.reducedMotion && document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (!this.stopped) this.renderFrame(0);
        });
      }
    }

    bindEvents() {
      window.addEventListener("resize", this._onResize, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);
      if (!this.isMobile) {
        window.addEventListener("pointermove", this._onPointerMove, { passive: true });
        document.documentElement.addEventListener("mouseleave", this._onPointerLeave);
        window.addEventListener("blur", this._onPointerLeave);
      }
    }

    unbindEvents() {
      window.removeEventListener("resize", this._onResize);
      document.removeEventListener("visibilitychange", this._onVisibility);
      window.removeEventListener("pointermove", this._onPointerMove);
      document.documentElement.removeEventListener("mouseleave", this._onPointerLeave);
      window.removeEventListener("blur", this._onPointerLeave);
    }

    _handleResize() {
      if (this.stopped) return;
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        if (this.stopped) return;
        this.resize();
        if (this.reducedMotion) this.renderFrame(0);
      }, 150);
    }

    _handleVisibility() {
      if (this.stopped) return;
      if (document.hidden) {
        if (this._rafId) {
          cancelAnimationFrame(this._rafId);
          this._rafId = null;
        }
      } else if (!this.reducedMotion && !this._rafId) {
        this.lastNow = performance.now();
        this.start();
      }
    }

    _handlePointerMove(e) {
      if (this.dismissed || e.pointerType === "touch") return;
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      this.pointerTarget = 1;
    }

    _handlePointerLeave() {
      this.pointerTarget = 0;
    }

    setProgress(normProgress) {
      const p = clamp(normProgress, 0, 1);
      this.targetIntensity = 0.58 + p * 0.42;
    }

    setSplashLayout(layout) {
      if (this.stopped || !layout || !layout.img) return;
      this.splashLayout = layout;
      this.buildSilhouetteMask();
      if (this.reducedMotion) this.renderFrame(0);
    }

    resize() {
      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.isMobile = this.vw < 640;
      const isTablet = this.vw >= 640 && this.vw < 1024;
      this.dpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);

      this.canvas.width = Math.max(1, Math.floor(this.vw * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(this.vh * this.dpr));
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Monospace proportions matching the ASCII engine's 1.56 aspect feel
      this.cellW = this.isMobile ? 15 : isTablet ? 18 : 20;
      this.cellH = this.isMobile ? 20 : isTablet ? 23 : 25;
      this.fontSize = this.isMobile ? 9.5 : isTablet ? 10.5 : 11.5;

      this.cols = Math.max(12, Math.floor(this.vw / this.cellW));
      this.rows = Math.max(12, Math.floor(this.vh / this.cellH));
      this.offsetX = (this.vw - this.cols * this.cellW) * 0.5;
      this.offsetY = (this.vh - this.rows * this.cellH) * 0.5;

      this.buildLatticeCache();
      this.initStreams();
      this.buildSilhouetteMask();
    }

    /**
     * Pre-renders the whisper-faint optical micro-dot matrix + sparse crosshair
     * ticks once per resize so every animation frame only pays a single blit.
     */
    buildLatticeCache() {
      this.latticeCanvas.width = this.canvas.width;
      this.latticeCanvas.height = this.canvas.height;
      const lctx = this.latticeCtx;
      lctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      lctx.clearRect(0, 0, this.vw, this.vh);

      const cx = this.vw * 0.5;
      const cy = this.vh * 0.5;

      for (let r = 0; r < this.rows; r++) {
        const y = this.offsetY + r * this.cellH + this.cellH * 0.5;
        const ny = y / Math.max(1, this.vh);
        const vEdge = smoothstep(0.02, 0.14, ny) * smoothstep(0.99, 0.80, ny);
        if (vEdge <= 0.01) continue;

        for (let c = 0; c < this.cols; c++) {
          const x = this.offsetX + c * this.cellW + this.cellW * 0.5;
          const nx = x / Math.max(1, this.vw);
          const hEdge = smoothstep(0.015, 0.11, nx) * smoothstep(0.985, 0.89, nx);

          // Gentle radial framing falloff (works alongside .crt-vignette without double-dimming)
          const dx = (x - cx) / Math.max(1, this.vw * 0.58);
          const dy = (y - cy) / Math.max(1, this.vh * 0.60);
          const radial = 1.0 - smoothstep(0.72, 1.28, Math.hypot(dx, dy)) * 0.34;

          const mask = vEdge * hEdge * radial;
          if (mask <= 0.02) continue;

          const isMacroNode = (c % 5 === 2) && (r % 4 === 1);
          if (isMacroNode) {
            const a = 0.145 * mask;
            lctx.strokeStyle = `rgba(110, 231, 183, ${a.toFixed(4)})`;
            lctx.lineWidth = 0.8;
            lctx.beginPath();
            lctx.moveTo(x - 3.4, y);
            lctx.lineTo(x + 3.4, y);
            lctx.moveTo(x, y - 3.4);
            lctx.lineTo(x, y + 3.4);
            lctx.stroke();
          } else {
            const a = 0.105 * mask;
            lctx.fillStyle = `rgba(16, 185, 129, ${a.toFixed(4)})`;
            lctx.beginPath();
            lctx.arc(x, y, 1.0, 0, Math.PI * 2);
            lctx.fill();
          }
        }
      }
    }

    _drawFallbackMask(mctx, mw, mh) {
      this.hasPixelMask = false;
      const cx = mw * 0.5;
      const cy = mh * 0.48;
      const rx = Math.min(mw * 0.28, mh * 0.31);
      const ry = mh * 0.43;
      mctx.save();
      mctx.translate(cx, cy);
      mctx.scale(rx, ry);
      const grad = mctx.createRadialGradient(0, 0, 0.42, 0, 0, 1.0);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.72, "rgba(255,255,255,0.88)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      mctx.fillStyle = grad;
      mctx.beginPath();
      mctx.arc(0, 0, 1, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
    }

    /**
     * Builds a softly feathered mantis silhouette exclusion mask directly from
     * splash_mantis.jpg at quarter resolution so matrix streams cleanly recede
     * behind the head, compound eyes, antennae, and forelegs.
     */
    buildSilhouetteMask() {
      const mw = Math.max(96, Math.round(this.vw * 0.25));
      const mh = Math.max(96, Math.round(this.vh * 0.25));
      this.maskCanvas.width = mw;
      this.maskCanvas.height = mh;
      const mctx = this.maskCtx;
      mctx.clearRect(0, 0, mw, mh);

      if (!this.splashLayout || !this.splashLayout.img) {
        this._drawFallbackMask(mctx, mw, mh);
        return;
      }

      const { x, y, width, height, img } = this.splashLayout;
      const sx = mw / Math.max(1, this.vw);
      const sy = mh / Math.max(1, this.vh);

      // Account for ~3% perspective lift of negative-Z mantis eyes/face (focal=960, z≈-30)
      const persp = 1.03;
      const cxScreen = this.vw * 0.5;
      const cyScreen = this.vh * 0.5;
      const px = cxScreen + (x - cxScreen) * persp;
      const py = cyScreen + (y - cyScreen) * persp;
      const pw = width * persp;
      const ph = height * persp;

      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = mw;
      srcCanvas.height = mh;
      const sctx = srcCanvas.getContext("2d", { willReadFrequently: true });
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(img, px * sx, py * sy, pw * sx, ph * sy);

      let imgData;
      try {
        imgData = sctx.getImageData(0, 0, mw, mh);
      } catch (_err) {
        this._drawFallbackMask(mctx, mw, mh);
        return;
      }
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        const alpha = smoothstep(0.038, 0.115, lum);
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = Math.round(alpha * 255);
      }
      sctx.putImageData(imgData, 0, 0);

      // Multi-offset dilation (~12–16px CSS halo) + soft blur for organic breathing room
      const dilated = document.createElement("canvas");
      dilated.width = mw;
      dilated.height = mh;
      const dctx = dilated.getContext("2d");
      const r1 = this.isMobile ? 2.2 : 3.2;
      const offsets = [
        [0, 0],
        [r1, 0], [-r1, 0], [0, r1], [0, -r1],
        [r1 * 0.72, r1 * 0.72], [-r1 * 0.72, r1 * 0.72],
        [r1 * 0.72, -r1 * 0.72], [-r1 * 0.72, -r1 * 0.72]
      ];
      for (let i = 0; i < offsets.length; i++) {
        dctx.drawImage(srcCanvas, offsets[i][0], offsets[i][1]);
      }

      // Cross-browser smooth feathering (filter blur + half-res bilinear pass)
      mctx.save();
      if ("filter" in mctx) {
        mctx.filter = this.isMobile ? "blur(3.5px)" : "blur(5.5px)";
      }
      mctx.drawImage(dilated, 0, 0);
      mctx.restore();

      // Reinforce solid core over the eyes & head so nothing peeks through the center
      mctx.save();
      mctx.globalAlpha = 0.85;
      mctx.drawImage(srcCanvas, 0, 0);
      mctx.restore();

      this.hasPixelMask = true;
    }

    initStreams() {
      this.streams = [];
      const activeRatio = this.isMobile ? 0.44 : 0.50;

      for (let c = 0; c < this.cols; c++) {
        const h1 = hash(c * 19 + 7);
        const h2 = hash(c * 31 + 13);
        const h3 = hash(c * 47 + 29);
        const h4 = hash(c * 61 + 43);
        const h5 = hash(c * 79 + 53);

        // Balanced column activation (avoid adjacent empty gaps or heavy clusters)
        const enabled = ((c % 2 === 0 && h1 < activeRatio + 0.14) || (c % 2 === 1 && h1 < activeRatio - 0.10));
        if (!enabled) continue;

        const isMid = h2 > 0.54;
        const trail = Math.floor((isMid ? 8 : 11) + h3 * (isMid ? 8 : 9));
        const speed = isMid ? (2.8 + h4 * 2.5) : (1.35 + h4 * 1.65);
        const gap = 5 + Math.floor(h5 * 14);
        const totalCycle = this.rows + trail + gap;

        // Subtle compound-eye amber-gold accent on ~15% of streams
        const isAmber = h5 > 0.85;

        this.streams.push({
          col: c,
          isMid,
          isAmber,
          y: -trail + hash(c * 97 + 11) * totalCycle,
          speed,
          trail,
          gap,
          seed: c * 137 + 19,
          mutateRate: 0.45 + h2 * 0.9
        });
      }
    }

    start() {
      if (this.stopped) return;
      if (this.reducedMotion) {
        this.intensity = 0.92;
        this.renderFrame(0);
        return;
      }
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this.lastNow = performance.now();
      const loop = (now) => {
        if (this.stopped) return;
        const dt = clamp((now - this.lastNow) * 0.001, 0.001, 0.05);
        this.lastNow = now;
        this.renderFrame(dt);
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    renderFrame(dt) {
      const ctx = this.ctx;
      const vw = this.vw;
      const vh = this.vh;

      this.elapsed += dt;
      this.intensity += (this.targetIntensity - this.intensity) * (1 - Math.exp(-5.0 * dt));
      this.pointerEnergy += (this.pointerTarget - this.pointerEnergy) * (1 - Math.exp(-6.5 * dt));

      ctx.clearRect(0, 0, vw, vh);

      // 1. Blit pre-rendered whisper-faint optical dot-matrix lattice
      ctx.save();
      ctx.globalAlpha = this.intensity;
      ctx.drawImage(this.latticeCanvas, 0, 0, vw, vh);
      ctx.restore();

      // 2. Render faint cascading monospace matrix streams
      ctx.font = `600 ${this.fontSize}px "JetBrains Mono", ui-monospace, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Slow optical telemetry scan wave sweeping vertically every ~7.5s
      const scanRow = ((this.elapsed * 0.135) % 1.25 - 0.12) * this.rows;
      const cx = vw * 0.5;
      const cy = vh * 0.5;

      for (let i = 0; i < this.streams.length; i++) {
        const s = this.streams[i];
        s.y += s.speed * dt;
        if (s.y - s.trail > this.rows + s.gap) {
          s.y = -2 - hash(s.seed + Math.floor(this.elapsed * 13)) * 10;
          s.seed = (s.seed + 73) & 0xffff;
        }

        const x = this.offsetX + s.col * this.cellW + this.cellW * 0.5;
        const nx = x / Math.max(1, vw);
        const hEdge = smoothstep(0.01, 0.10, nx) * smoothstep(0.99, 0.90, nx);
        if (hEdge <= 0.01) continue;

        const headRow = Math.floor(s.y);
        const minRow = Math.max(0, headRow - s.trail);
        const maxRow = Math.min(this.rows - 1, headRow);

        for (let r = minRow; r <= maxRow; r++) {
          const distFromHead = s.y - r;
          if (distFromHead < -0.15 || distFromHead > s.trail) continue;

          const y = this.offsetY + r * this.cellH + this.cellH * 0.5;
          const ny = y / Math.max(1, vh);
          const vEdge = smoothstep(0.015, 0.13, ny) * smoothstep(0.99, 0.78, ny);
          if (vEdge <= 0.01) continue;

          // Soft radial spatial attenuation (crisper framing around mantis, softer corners)
          const rdx = (x - cx) / Math.max(1, vw * 0.58);
          const rdy = (y - cy) / Math.max(1, vh * 0.60);
          const radial = 1.0 - smoothstep(0.75, 1.30, Math.hypot(rdx, rdy)) * 0.32;

          const normTrail = clamp(1.0 - distFromHead / s.trail, 0, 1);
          const tailCurve = normTrail * normTrail;
          const isHead = distFromHead <= 0.95;

          // Subtle optical scan wave boost
          const scanDist = Math.abs(r - scanRow);
          const scanLift = scanDist < 3.0 ? (1.0 - scanDist / 3.0) * 0.06 : 0;

          // Subtle desktop pointer resonance in the dark flanks
          let cursorLift = 0;
          if (this.pointerEnergy > 0.01) {
            const pd = Math.hypot(x - this.pointerX, y - this.pointerY);
            if (pd < 120) {
              cursorLift = (1.0 - pd / 120) * 0.11 * this.pointerEnergy;
            }
          }

          // Deterministic glyph + occasional calm bit-flip mutation
          const flipStep = Math.floor(this.elapsed * s.mutateRate + (cursorLift > 0.02 ? this.elapsed * 3.5 : 0));
          const mutateHash = hash(s.seed + r * 31 + (isHead ? flipStep : (flipStep >> 2)));
          const glyphIdx = Math.floor(mutateHash * GLYPH_COUNT);
          const ch = MATRIX_GLYPHS[glyphIdx];

          let alpha;
          if (isHead) {
            alpha = (s.isMid ? 0.38 : 0.22) + scanLift + cursorLift;
          } else {
            const baseMax = s.isMid ? 0.22 : 0.135;
            alpha = (0.03 + baseMax * tailCurve) + scanLift * 0.75 + cursorLift * 0.75;
          }

          alpha *= hEdge * vEdge * radial * this.intensity;
          if (alpha < 0.012) continue;

          // Exact splash mantis palette: emerald exoskeleton + rare compound-eye amber-gold
          const nearEyeBand = ny > 0.24 && ny < 0.62;
          const useAmber = s.isAmber || (isHead && nearEyeBand && s.isMid && (s.col % 11 === 0));

          if (useAmber && (isHead || normTrail > 0.68)) {
            if (isHead) {
              ctx.fillStyle = `rgba(245, 194, 107, ${Math.min(0.42, alpha).toFixed(4)})`;
            } else {
              ctx.fillStyle = `rgba(217, 155, 56, ${Math.min(0.25, alpha * 0.90).toFixed(4)})`;
            }
          } else if (isHead) {
            ctx.fillStyle = s.isMid
              ? `rgba(110, 231, 183, ${Math.min(0.44, alpha).toFixed(4)})`
              : `rgba(16, 185, 129, ${Math.min(0.28, alpha).toFixed(4)})`;
          } else if (normTrail > 0.55) {
            ctx.fillStyle = `rgba(16, 185, 129, ${alpha.toFixed(4)})`;
          } else {
            ctx.fillStyle = `rgba(5, 150, 105, ${alpha.toFixed(4)})`;
          }

          ctx.fillText(ch, x, y);
        }
      }

      // 3. Apply feathered mantis silhouette cutout so matrix truly lives in the BG
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = this.hasPixelMask ? 0.96 : 0.90;
      ctx.drawImage(this.maskCanvas, 0, 0, vw, vh);
      ctx.restore();
    }

    dismiss() {
      if (this.dismissed) return;
      this.dismissed = true;
      this.canvas.classList.add("hidden");

      clearTimeout(this._dismissTimer);
      this._dismissTimer = setTimeout(() => {
        this.destroy();
      }, 780);
    }

    destroy() {
      if (this.stopped) return;
      this.stopped = true;
      if (this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      clearTimeout(this._resizeTimer);
      clearTimeout(this._dismissTimer);
      this.unbindEvents();
      this.ctx.clearRect(0, 0, this.vw, this.vh);
      this.latticeCanvas.width = 1;
      this.latticeCanvas.height = 1;
      this.maskCanvas.width = 1;
      this.maskCanvas.height = 1;
    }
  }

  window.MantisSplashMatrix = MantisSplashMatrix;
})();
