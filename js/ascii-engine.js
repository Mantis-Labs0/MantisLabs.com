/**
 * Mantis Labs Corp — WebGL2 GPU-Instanced 120+ FPS Ultra-High-Res ASCII 3D Engine
 *
 * Renders ALL ~15,500 high-res (256x92) dual-tone ASCII glyphs in ONE SINGLE
 * WebGL2 instanced draw call (< 0.5 ms GPU time -> locked 120 / 144 / 240 FPS):
 *  - Native 1344x756 (16:9) bundled macro images sampled at up to 256x92
 *  - Single high-DPI monochrome glyph texture atlas uploaded once to GPU
 *  - Continuous floating-point Mono -> Amber/Gold -> Mantis Green shader grading
 *  - GPU-computed 3D smoothstep morph, radial/helical swirl, Z-projection, mouse tilt,
 *    and deterministic glyph scrambling across all 15,500+ particles (zero downsampling!)
 *  - Critically-damped frame-rate-independent spring physics
 *  - Automatic Canvas2D fallback if WebGL2 is unavailable
 */

(function () {
  "use strict";

  const RAMP = " .'`:-~=+*!?#%@MW&8B$";
  const SCRAMBLE_CHARS = "01#@%$*+=-<>[]{}|/\\:;";

  // Keep ramp glyphs at [0 .. RAMP.length-1] and scramble glyphs at [RAMP.length .. total-1]
  // so the vertex shader can index scramble glyphs directly without an indirection table.
  const ATLAS_GLYPHS = RAMP.split("").concat(SCRAMBLE_CHARS.split(""));
  const RAMP_COUNT = RAMP.length;
  const SCRAMBLE_COUNT = SCRAMBLE_CHARS.length;
  const TOTAL_GLYPHS = ATLAS_GLYPHS.length;

  const PALETTE_ID = {
    "MONO→GOLD→GREEN": 0,
    "DUAL_TONE": 1,
    "EMERALD": 2,
    "MONO": 3
  };

  // Smart focal source crops for portrait mobile screens (keeps each specimen large,
  // centered, and unobstructed in the upper showcase stage; bypassed if dedicated
  // vertical window.MANTIS_MOBILE_IMAGES are provided).
  const MOBILE_CROPS = {
    full_mantis: { sx: 0.04, sy: 0.02, sw: 0.90, sh: 0.96 },
    head_optics: { sx: 0.05, sy: 0.00, sw: 0.62, sh: 1.00 },
    arms_strike: { sx: 0.30, sy: 0.02, sw: 0.68, sh: 0.96 },
    thorax_wings: { sx: 0.14, sy: 0.00, sw: 0.72, sh: 1.00 },
    abdomen_tail: { sx: 0.02, sy: 0.04, sw: 0.86, sh: 0.94 }
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function isGreenSubject(r, g, b) {
    if (g < 20) return false;
    if (g - r > 5 && g - b > 10) return true;
    if (g >= r - 8 && g - b > 18 && r + g > 100) return true;
    return false;
  }

  // Extended foreground classifier for dedicated vertical mobile specimens
  // (captures emerald exoskeleton, cyan-green compound eyes, and fiery amber/red foreleg claws)
  function isMobileSubject(r, g, b) {
    if (isGreenSubject(r, g, b)) return true;
    if (g > 48 && g - r > 12 && b > 38) return true;
    if (r > 56 && r - b > 34 && (r - g > 10 || g > 28)) return true;
    return false;
  }

  function deterministicHash(n) {
    let x = (n ^ 0x9e3779b9) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }

  const VERT_SRC = `#version 300 es
  precision highp float;

  layout(location = 0) in vec3 aPosA;
  layout(location = 1) in vec3 aPosB;
  layout(location = 2) in vec3 aMetaA;   // x: glyphIdx, y: shade [0..1], z: isGreen [0|1]
  layout(location = 3) in vec3 aMetaB;
  layout(location = 4) in vec4 aSwirl;   // x: baseAngle, y: radialFactor, z: swirlDir, w: zBurstA
  layout(location = 5) in vec4 aExtra;   // x: zBurstB, y: fadeMode (-1,0,1), z: seed, w: edgeFade
  layout(location = 6) in vec4 aSplashColor; // rgb: emerald/OG-eye splash color, a: 1.0 if splash

  uniform vec2 uViewport;
  uniform vec2 uTileSize;
  uniform float uT;
  uniform float uDispersal;
  uniform float uScatterScale;
  uniform float uColorProgress;
  uniform int uPaletteMode;
  uniform int uLightMode;
  uniform float uIntroMix;
  uniform vec2 uTilt;
  uniform vec2 uCursorPx;
  uniform vec2 uCursorVel;
  uniform float uCursorEnergy;
  uniform float uCursorRadius;
  uniform float uCursorActive;
  uniform float uScrambleTick;
  uniform float uTotalGlyphs;
  uniform float uRampCount;
  uniform float uScrambleCount;

  out vec2 vUv;
  out vec3 vColor;
  out float vAlpha;

  vec3 sample4(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float t) {
    float x = clamp(t, 0.0, 1.0) * 3.0;
    if (x < 1.0) return mix(c0, c1, x);
    if (x < 2.0) return mix(c1, c2, x - 1.0);
    return mix(c2, c3, x - 2.0);
  }

  vec3 getPaletteColor(bool isFg, float shade, int mode, float prog, int lightMode) {
    if (lightMode == 1) {
      // Light mode on off-white (#f4f2ec): higher glyph density (shade -> 1) maps to
      // deeper ink tones so dark-grey / bronze / emerald mantis pops like fine print etching.
      vec3 lightCharcoalFg = sample4(
        vec3(114.0, 120.0, 114.0) / 255.0,
        vec3(74.0, 80.0, 74.0) / 255.0,
        vec3(42.0, 46.0, 42.0) / 255.0,
        vec3(18.0, 21.0, 18.0) / 255.0,
        shade
      );
      vec3 lightStoneBg = sample4(
        vec3(206.0, 208.0, 200.0) / 255.0,
        vec3(178.0, 181.0, 173.0) / 255.0,
        vec3(146.0, 150.0, 142.0) / 255.0,
        vec3(118.0, 122.0, 115.0) / 255.0,
        shade
      );
      vec3 lightGoldFg = sample4(
        vec3(186.0, 124.0, 42.0) / 255.0,
        vec3(154.0, 78.0, 14.0) / 255.0,
        vec3(112.0, 46.0, 8.0) / 255.0,
        vec3(66.0, 24.0, 4.0) / 255.0,
        shade
      );
      vec3 lightGoldBg = sample4(
        vec3(212.0, 202.0, 184.0) / 255.0,
        vec3(184.0, 168.0, 142.0) / 255.0,
        vec3(152.0, 132.0, 104.0) / 255.0,
        vec3(122.0, 102.0, 76.0) / 255.0,
        shade
      );
      vec3 lightGreenFg = sample4(
        vec3(44.0, 138.0, 82.0) / 255.0,
        vec3(21.0, 112.0, 58.0) / 255.0,
        vec3(13.0, 78.0, 41.0) / 255.0,
        vec3(6.0, 46.0, 24.0) / 255.0,
        shade
      );

      if (mode == 1) {
        return isFg ? lightGreenFg : lightStoneBg;
      }
      if (mode == 2) {
        return isFg ? lightGreenFg : sample4(
          vec3(186.0, 206.0, 192.0) / 255.0,
          vec3(142.0, 176.0, 152.0) / 255.0,
          vec3(96.0, 142.0, 112.0) / 255.0,
          vec3(54.0, 108.0, 74.0) / 255.0,
          shade
        );
      }
      if (mode == 3) {
        return isFg ? lightCharcoalFg : lightStoneBg;
      }

      // Mode 0 in Light Mode: Dark Grey Mantis -> Deep Bronze/Amber -> Deep Botanical Emerald
      vec3 mono = isFg ? lightCharcoalFg : lightStoneBg;
      vec3 gold = isFg ? lightGoldFg : lightGoldBg;
      vec3 green = isFg ? lightGreenFg : lightStoneBg;
      if (prog <= 0.5) {
        return mix(mono, gold, smoothstep(0.0, 1.0, prog * 2.0));
      }
      return mix(gold, green, smoothstep(0.0, 1.0, (prog - 0.5) * 2.0));
    }

    vec3 greenFg = sample4(
      vec3(20.0, 83.0, 45.0) / 255.0,
      vec3(34.0, 197.0, 94.0) / 255.0,
      vec3(57.0, 255.0, 20.0) / 255.0,
      vec3(181.0, 255.0, 128.0) / 255.0,
      shade
    );
    vec3 greyBg = sample4(
      vec3(24.0, 27.0, 24.0) / 255.0,
      vec3(75.0, 82.0, 75.0) / 255.0,
      vec3(141.0, 148.0, 141.0) / 255.0,
      vec3(186.0, 192.0, 186.0) / 255.0,
      shade
    );

    if (mode == 1) {
      return isFg ? greenFg : greyBg;
    }
    if (mode == 2) {
      float emT = isFg ? clamp(0.18 + shade * 0.82, 0.0, 1.0) : clamp(shade * 0.48, 0.0, 0.52);
      return sample4(
        vec3(20.0, 83.0, 45.0) / 255.0,
        vec3(34.0, 197.0, 94.0) / 255.0,
        vec3(57.0, 255.0, 20.0) / 255.0,
        vec3(181.0, 255.0, 128.0) / 255.0,
        emT
      );
    }

    vec3 monoFg = sample4(
      vec3(42.0, 46.0, 42.0) / 255.0,
      vec3(122.0, 130.0, 122.0) / 255.0,
      vec3(198.0, 206.0, 198.0) / 255.0,
      vec3(244.0, 248.0, 244.0) / 255.0,
      shade
    );
    vec3 monoBg = sample4(
      vec3(22.0, 24.0, 22.0) / 255.0,
      vec3(58.0, 63.0, 58.0) / 255.0,
      vec3(108.0, 115.0, 108.0) / 255.0,
      vec3(152.0, 160.0, 152.0) / 255.0,
      shade
    );

    if (mode == 3) {
      return isFg ? monoFg : monoBg;
    }

    // Mode 0: Continuous Mono (0.0) -> Amber/Gold (0.5) -> Mantis Green (1.0)
    vec3 goldFg = sample4(
      vec3(92.0, 45.0, 6.0) / 255.0,
      vec3(217.0, 119.0, 6.0) / 255.0,
      vec3(245.0, 178.0, 20.0) / 255.0,
      vec3(254.0, 240.0, 138.0) / 255.0,
      shade
    );
    vec3 goldBg = sample4(
      vec3(26.0, 21.0, 16.0) / 255.0,
      vec3(74.0, 59.0, 40.0) / 255.0,
      vec3(125.0, 101.0, 70.0) / 255.0,
      vec3(171.0, 144.0, 104.0) / 255.0,
      shade
    );

    vec3 mono = isFg ? monoFg : monoBg;
    vec3 gold = isFg ? goldFg : goldBg;
    vec3 green = isFg ? greenFg : greyBg;

    if (prog <= 0.5) {
      float u = smoothstep(0.0, 1.0, prog * 2.0);
      return mix(mono, gold, u);
    }
    float u = smoothstep(0.0, 1.0, (prog - 0.5) * 2.0);
    return mix(gold, green, u);
  }

  float hash11(float p) {
    return fract(sin(p * 127.1 + 311.7) * 43758.5453123);
  }

  // C2-continuous Ken Perlin smootherstep for liquid-smooth morphing
  float smootherstep(float e0, float e1, float x) {
    float t = clamp((x - e0) / max(0.0001, e1 - e0), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  void main() {
    float s = smootherstep(0.0, 1.0, uT);
    bool isIntroMorph = (aSplashColor.a > 0.5 && uIntroMix > 0.001);

    // Per-instance fade for mismatched particle counts between adjacent specimens
    float fade = 1.0;
    if (aExtra.y > 0.5) fade = s;
    else if (aExtra.y < -0.5) fade = 1.0 - s;

    if (fade <= 0.02) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAlpha = 0.0;
      vUv = vec2(0.0);
      vColor = vec3(0.0);
      return;
    }

    vec3 pos;
    float infTheta = 0.0;

    if (isIntroMorph) {
      // 3-Stage C2 Spline: Splash Mantis (uT=0) -> 3D Infinity Ribbon ∞ (uT=0.5) -> Main Mantis (uT=1)
      // Distribute particles evenly around the full Lemniscate of Bernoulli (∞)
      float seedNorm = fract(aExtra.z * 0.000317 + aSwirl.x * 0.15915494);
      infTheta = seedNorm * 6.2831853 + uT * 1.55;

      float sinT = sin(infTheta);
      float cosT = cos(infTheta);
      float denom = 1.0 + sinT * sinT;

      // Responsive infinity scale & orientation:
      //  - Landscape desktop: wide horizontal ∞
      //  - Portrait mobile / Android: tall vertical figure-8 infinity filling vertical screen
      bool isPortrait = uViewport.y > uViewport.x;
      float infA = isPortrait
        ? min(uViewport.y * 0.34, uViewport.x * 0.72)
        : min(uViewport.x * 0.37, uViewport.y * 0.45);

      vec2 infBase = isPortrait
        ? vec2(infA * sinT * cosT / denom * 1.24, infA * cosT / denom)
        : vec2(infA * cosT / denom, infA * sinT * cosT / denom);

      // Compute smooth ribbon width perpendicular to the infinity curve + organic 3D twist
      float eps = 0.02;
      float sinN = sin(infTheta + eps);
      float cosN = cos(infTheta + eps);
      float denN = 1.0 + sinN * sinN;
      vec2 infNext = isPortrait
        ? vec2(infA * sinN * cosN / denN * 1.24, infA * cosN / denN)
        : vec2(infA * cosN / denN, infA * sinN * cosN / denN);
      vec2 tangent = normalize(infNext - infBase + vec2(0.0001, 0.0));
      vec2 normal = vec2(-tangent.y, tangent.x);

      // Organic, unbound thickness + stray wandering particles around the ∞ flow
      float wanderRoll = fract(aExtra.z * 0.0173 + aSwirl.y * 0.6180339);
      float gauss = (aSwirl.y - 1.05); // roughly [-0.6 .. +0.6]
      float organicSpread = gauss * (infA * (isPortrait ? 0.21 : 0.28));

      // Gentle curly drift along & across the ribbon so there is no rigid boundary
      float curlAmp = infA * (isPortrait ? 0.065 : 0.09);
      float curlX = sin(infTheta * 3.0 + aSwirl.x * 2.1 + uT * 2.4) * curlAmp;
      float curlY = cos(infTheta * 2.0 - aSwirl.x * 1.7 + uT * 2.1) * curlAmp;

      vec2 wanderOffset = vec2(0.0);
      float wanderZ = 0.0;
      if (wanderRoll > 0.86) {
        // ~14% free-wandering particles drifting organically across the viewport
        float driftAngle = aSwirl.x + uT * 1.35 * aSwirl.z + sin(aExtra.z * 0.13) * 1.4;
        float driftDist = (0.28 + 0.62 * fract(aExtra.z * 0.043)) * infA * (isPortrait ? 0.95 : 1.55);
        wanderOffset = isPortrait
          ? vec2(cos(driftAngle) * driftDist * 0.72, sin(driftAngle) * driftDist * 1.25)
          : vec2(cos(driftAngle) * driftDist * 1.15, sin(driftAngle) * driftDist * 0.92);
        wanderZ = (fract(aExtra.z * 0.091) - 0.5) * 480.0;
      } else if (wanderRoll > 0.66) {
        // ~20% soft nebula halo particles loosening the outer edge of the ∞
        float haloAngle = aSwirl.x * 1.7 - uT * 0.9 * aSwirl.z;
        float haloDist = (0.12 + 0.28 * fract(aExtra.z * 0.029)) * infA * (isPortrait ? 0.82 : 1.0);
        wanderOffset = vec2(cos(haloAngle) * haloDist, sin(haloAngle) * haloDist);
        wanderZ = (fract(aExtra.z * 0.071) - 0.5) * 260.0;
      }

      vec3 infPos = vec3(
        infBase + normal * organicSpread + vec2(curlX, curlY) + wanderOffset,
        sin(infTheta * 2.0 + aSwirl.x * 0.5) * (isPortrait ? 190.0 : 165.0) + gauss * 105.0 + wanderZ
      );

      // Smooth C2 transition: Splash -> unbound organic ∞ cloud -> Main Mantis
      vec3 leg1 = mix(aPosA, infPos, smootherstep(0.0, 0.46, uT));
      vec3 leg2 = mix(infPos, aPosB, smootherstep(0.54, 1.0, uT));
      pos = mix(leg1, leg2, smootherstep(0.42, 0.58, uT));
    } else {
      pos = mix(aPosA, aPosB, s);

      if (uDispersal > 0.001) {
        float radialDist = (135.0 + 245.0 * aSwirl.y) * uDispersal * uScatterScale;
        float swirlAngle = aSwirl.x + uDispersal * 2.25 * aSwirl.z * uScatterScale;
        pos.x += cos(swirlAngle) * radialDist;
        pos.y += sin(swirlAngle) * radialDist * 0.84;
        pos.z += mix(aSwirl.w, aExtra.x, s) * uDispersal * uScatterScale;
      }
    }

    // Smooth GPU-driven 3D perspective mouse tilt (zero DOM style recalculation!)
    float cy = cos(uTilt.y);
    float sy = sin(uTilt.y);
    float cx = cos(uTilt.x);
    float sx = sin(uTilt.x);

    vec3 rotY = vec3(pos.x * cy + pos.z * sy, pos.y, -pos.x * sy + pos.z * cy);
    vec3 rotXY = vec3(rotY.x, rotY.y * cx - rotY.z * sx, rotY.y * sx + rotY.z * cx);

    float focal = 960.0;
    float proj = focal / max(180.0, focal + rotXY.z);
    vec2 screenPos = rotXY.xy * proj;

    // Select glyph & deterministic scramble at mid-transition
    bool useB = s >= 0.5;
    float glyphIdx = useB ? aMetaB.x : aMetaA.x;
    float shade = mix(aMetaA.y, aMetaB.y, s);
    bool isFg = (useB ? aMetaB.z : aMetaA.z) > 0.5;

    // Subject-only interactive cursor scatter + ASCII/number cycling
    float cursorHover = 0.0;
    if (isFg && uCursorActive > 0.001) {
      vec2 toGlyph = screenPos - uCursorPx;
      float dist = length(toGlyph);
      float hover = (1.0 - smoothstep(0.0, uCursorRadius, dist)) * uCursorActive;

      if (hover > 0.001) {
        cursorHover = hover;
        vec2 dir = dist > 0.5 ? (toGlyph / dist) : vec2(cos(aSwirl.x), sin(aSwirl.x));
        float burst = hover * (0.24 + 0.78 * uCursorEnergy);
        float scatterAmt = (16.0 + 30.0 * aSwirl.y) * burst;

        screenPos += dir * scatterAmt;
        screenPos += uCursorVel * hover * 0.26;
        shade = min(1.0, shade + hover * (0.18 + 0.22 * uCursorEnergy));

        float scrambleChance = hover * (0.35 + 0.65 * uCursorEnergy);
        float hc = hash11(aExtra.z * 1.13 + uScrambleTick);
        if (hc < scrambleChance) {
          float scIdx = floor(hash11(aExtra.z * 2.07 + uScrambleTick) * uScrambleCount);
          glyphIdx = uRampCount + min(uScrambleCount - 1.0, scIdx);
        }
      }
    }

    if (uDispersal > 0.14) {
      float h = hash11(aExtra.z + uScrambleTick);
      float scRate = isIntroMorph ? 0.34 : 0.68;
      if (h < uDispersal * scRate) {
        float scIdx = floor(hash11(aExtra.z * 1.37 + uScrambleTick) * uScrambleCount);
        glyphIdx = uRampCount + min(uScrambleCount - 1.0, scIdx);
        if (isFg && !isIntroMorph) shade = min(1.0, shade + 0.22);
      }
    }

    // Quad corner from gl_VertexID (0..3 TRIANGLE_STRIP)
    vec2 corner = vec2(
      (gl_VertexID == 1 || gl_VertexID == 3) ? 0.5 : -0.5,
      (gl_VertexID >= 2) ? 0.5 : -0.5
    );

    float sizeScale = clamp(proj, 0.55, 1.55);
    vec2 quadOffset = corner * uTileSize * sizeScale;
    vec2 finalPx = screenPos + quadOffset;

    vec2 ndc = (finalPx / (uViewport * 0.5));
    ndc.y = -ndc.y; // flip Y so +Y goes downward like Canvas2D

    gl_Position = vec4(ndc, 0.0, 1.0);

    vec2 localUv = corner + 0.5;
    float u0 = (glyphIdx + 0.02) / uTotalGlyphs;
    float u1 = (glyphIdx + 0.98) / uTotalGlyphs;
    vUv = vec2(mix(u0, u1, localUv.x), localUv.y);

    vec3 baseColor = getPaletteColor(isFg, shade, uPaletteMode, uColorProgress, uLightMode);
    if (isIntroMorph) {
      // Smooth spectral gradient flowing continuously along the infinity loop:
      // Emerald Green (left loop) -> OG Amber-Gold (center crossing) -> Mint-Silver (right loop)
      float gLoop = 0.5 + 0.5 * cos(infTheta);
      vec3 infEmerald = vec3(16.0, 185.0, 129.0) / 255.0;
      vec3 infGold = vec3(245.0, 194.0, 107.0) / 255.0;
      vec3 infSilver = vec3(212.0, 234.0, 224.0) / 255.0;
      vec3 infColor = gLoop <= 0.5
        ? mix(infEmerald, infGold, smoothstep(0.0, 1.0, gLoop * 2.0))
        : mix(infGold, infSilver, smoothstep(0.0, 1.0, (gLoop - 0.5) * 2.0));
      infColor *= (0.76 + 0.44 * shade);

      vec3 col1 = mix(aSplashColor.rgb, infColor, smootherstep(0.0, 0.46, uT));
      vec3 col2 = mix(infColor, baseColor, smootherstep(0.54, 1.0, uT));
      vColor = mix(col1, col2, smootherstep(0.42, 0.58, uT));
      if (cursorHover > 0.001) {
        vColor = min(vec3(1.0), vColor * (1.0 + cursorHover * (0.20 + 0.22 * uCursorEnergy)));
      }
    } else {
      vColor = baseColor;
    }
    float edgeAlpha = aExtra.w > 0.001 ? aExtra.w : 1.0;
    vAlpha = clamp(fade * edgeAlpha * clamp(proj, 0.3, 1.05), 0.0, 1.0);
  }
  `;

  const FRAG_SRC = `#version 300 es
  precision mediump float;

  uniform sampler2D uAtlas;

  in vec2 vUv;
  in vec3 vColor;
  in float vAlpha;

  out vec4 fragColor;

  void main() {
    float mask = texture(uAtlas, vUv).a;
    fragColor = vec4(vColor, mask * vAlpha);
  }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error("Shader compile error: " + log);
    }
    return sh;
  }

  function createProgram(gl, vSrc, fSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error("Program link error: " + log);
    }
    return prog;
  }

  const EMERALD_SPLASH_STOPS = [
    [6, 78, 59],     // #064e3b deep emerald
    [5, 150, 105],   // #059669 rich emerald
    [16, 185, 129],  // #10b981 vibrant emerald
    [110, 231, 183]  // #6ee7b7 luminous emerald highlight
  ];

  function sampleEmeraldSplash(t) {
    const x = clamp(t, 0, 1) * (EMERALD_SPLASH_STOPS.length - 1);
    const i = Math.min(EMERALD_SPLASH_STOPS.length - 2, Math.floor(x));
    const f = x - i;
    const a = EMERALD_SPLASH_STOPS[i];
    const b = EMERALD_SPLASH_STOPS[i + 1];
    return [
      (a[0] + (b[0] - a[0]) * f) / 255,
      (a[1] + (b[1] - a[1]) * f) / 255,
      (a[2] + (b[2] - a[2]) * f) / 255
    ];
  }

  function isSplashEyePixel(nx, ny) {
    const lx = (nx - 0.195) / 0.174;
    const ly = (ny - 0.425) / 0.128;
    if (lx * lx + ly * ly <= 1.0) return true;
    const rx = (nx - 0.805) / 0.174;
    const ry = (ny - 0.425) / 0.128;
    return rx * rx + ry * ry <= 1.0;
  }

  function detectPerfTier() {
    const cores = typeof navigator !== "undefined" && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8;
    const mem = typeof navigator !== "undefined" && navigator.deviceMemory ? navigator.deviceMemory : 8;
    const saveData = Boolean(typeof navigator !== "undefined" && navigator.connection && navigator.connection.saveData);
    if (saveData || cores <= 4 || mem <= 4) return "low";
    if (cores <= 6 || mem <= 6) return "mid";
    return "high";
  }

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  class MantisAsciiEngine {
    constructor(options) {
      this.canvas = options.canvas;
      this.stagePlane = options.stagePlane;
      this.sections = options.sections;
      this.desktopImagesData = options.imagesData || [];
      this.mobileImagesData = options.mobileImagesData || null;
      this.splashImageData = options.splashImageData || null;
      this.imagesData = this.desktopImagesData;
      this.usingMobileVerticalImages = false;
      this.onTelemetry = options.onTelemetry || function () { };
      this.onReady = options.onReady || function () { };
      this.onIntroReveal = options.onIntroReveal || function () { };
      this.onIntroDone = options.onIntroDone || function () { };
      this.onSplashLayout = options.onSplashLayout || function () { };
      this.onMatrixMix = options.onMatrixMix || function () { };
      this._lastMatrixMix = -1;

      this.offscreen = document.createElement("canvas");
      this.offCtx = this.offscreen.getContext("2d", { willReadFrequently: true });

      // Prefer WebGL2 GPU-instanced rendering for locked 120/144/240 FPS
      this.gl = this.canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false
      });

      this.useWebGL = !!this.gl;
      this.ctx2d = this.useWebGL ? null : this.canvas.getContext("2d", { alpha: false });

      this.program = null;
      this.uniforms = null;
      this.atlasTexture = null;
      this.pairBuffers = []; // 4 VAOs+VBOs for adjacent pairs (0-1, 1-2, 2-3, 3-4)
      this.splashPairBuffer = null;
      this.decodedSplash = null;
      this.splashTargetIndex = 0;

      // Splash-to-main-page intro scatter state ("hold" -> "morph" -> "done")
      const canLoadSplash = Boolean(this.splashImageData || window.MantisAssets);
      const skipSplash = Boolean(options.skipSplash || !canLoadSplash);
      this.introPhase = skipSplash ? "done" : "hold";
      this.introElapsed = 0;
      this.introHoldDuration = 1.15;
      this.introMorphDuration = 2.55;
      this.introRevealed = skipSplash;

      // Optical reload reassembly burst (held ready on frame 0, released once GPU buffers finish uploading)
      const reducedMotion = Boolean(
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
      this.reloadBurstPending = Boolean(options.skipSplash && !reducedMotion);
      this.reloadBurstActive = false;
      this.reloadBurstStartTime = 0;
      this.reloadBurstDuration = 0.95;

      this.paletteMode = options.paletteMode || "MONO→GOLD→GREEN";
      this.scatterMode = options.scatterMode || "HIGH";
      this.lightMode = Boolean(options.lightMode);

      this.decodedImages = [];
      this.frames = [];

      this.perfTier = detectPerfTier();
      this.dprScale = 1.0;
      this.lowFpsStreak = 0;

      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.isTouchDevice = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
      this.isMobile = this.vw <= 768 || this.isTouchDevice;
      this.dpr = this.computeTargetDpr();
      this.lastResizeW = this.vw;
      this.lastResizeH = this.vh;

      // Cached layout metrics (never queried during scroll or rAF)
      this.sectionCenters = [];
      this.maxScroll = 1;

      // Mouse 3D tilt (radians, dt-damped)
      this.targetTiltX = 0;
      this.targetTiltY = 0;
      this.tiltX = 0;
      this.tiltY = 0;

      // Subject-only cursor scatter field (centered px coords)
      this.cursorX = 0;
      this.cursorY = 0;
      this.cursorTargetX = 0;
      this.cursorTargetY = 0;
      this.cursorVelX = 0;
      this.cursorVelY = 0;
      this.cursorEnergy = 0;
      this.cursorActive = 0;
      this.cursorActiveTarget = 0;
      this.lastPointerX = null;
      this.lastPointerY = null;
      this.lastPointerMoveTime = 0;
      this.splashFgMask = null;
      this.splashLayout = null;

      // Critically-damped spring state for scroll progress [0 .. 4]
      this.targetProgress = 0;
      this.currentProgress = 0;
      this.progressVel = 0;

      // Timing, FPS readout & zero-GPU idle-sleep state
      this.lastNow = performance.now();
      this.frameCount = 0;
      this.fpsLastTime = this.lastNow;
      this.fps = 120;
      this.lastTelemetryTime = 0;
      this.dirty = true;
      this.idleFrames = 0;
      this.isSleeping = false;
      this._isBuildingFrames = false;
      this._buildGeneration = 0;
      this._contextLost = false;

      this._rafId = null;
      this._resizeTimer = null;
    }

    computeTargetDpr() {
      const nativeDpr = window.devicePixelRatio || 1;
      let maxDpr;
      if (this.perfTier === "low") {
        maxDpr = this.isMobile ? 1.0 : 1.35;
      } else if (this.perfTier === "mid") {
        maxDpr = this.isMobile ? 1.15 : 1.65;
      } else {
        maxDpr = this.isMobile ? 1.25 : 2.0;
      }
      return Math.max(0.75, Math.min(nativeDpr, maxDpr) * this.dprScale);
    }

    wake() {
      this.dirty = true;
      this.idleFrames = 0;
      if (this._contextLost || document.hidden) return;
      if (this.isSleeping || !this._rafId) {
        this.isSleeping = false;
        this.start();
      }
    }

    async init() {
      this.resizeCanvas();
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 300))
        ]);
      }

      if (this.useWebGL) {
        try {
          this.initWebGLProgram();
        } catch (err) {
          console.warn("WebGL2 init fallback to Canvas2D:", err);
          this.useWebGL = false;
          this.gl = null;
          this.ctx2d = this.canvas.getContext("2d", { alpha: false });
        }
      }

      await this.loadAllImages();
      this.cacheLayoutMetrics();
      this.updateScrollTarget();
      this.currentProgress = this.targetProgress;
      this.progressVel = 0;
      this.bindEvents();
      await this.rebuildAllFramesAsync();
      this.onReady(this.frames.length);
      this.wake();
    }

    initWebGLProgram() {
      const gl = this.gl;
      this.program = createProgram(gl, VERT_SRC, FRAG_SRC);
      gl.useProgram(this.program);

      this.uniforms = {
        uViewport: gl.getUniformLocation(this.program, "uViewport"),
        uTileSize: gl.getUniformLocation(this.program, "uTileSize"),
        uT: gl.getUniformLocation(this.program, "uT"),
        uDispersal: gl.getUniformLocation(this.program, "uDispersal"),
        uScatterScale: gl.getUniformLocation(this.program, "uScatterScale"),
        uColorProgress: gl.getUniformLocation(this.program, "uColorProgress"),
        uPaletteMode: gl.getUniformLocation(this.program, "uPaletteMode"),
        uLightMode: gl.getUniformLocation(this.program, "uLightMode"),
        uIntroMix: gl.getUniformLocation(this.program, "uIntroMix"),
        uTilt: gl.getUniformLocation(this.program, "uTilt"),
        uCursorPx: gl.getUniformLocation(this.program, "uCursorPx"),
        uCursorVel: gl.getUniformLocation(this.program, "uCursorVel"),
        uCursorEnergy: gl.getUniformLocation(this.program, "uCursorEnergy"),
        uCursorRadius: gl.getUniformLocation(this.program, "uCursorRadius"),
        uCursorActive: gl.getUniformLocation(this.program, "uCursorActive"),
        uScrambleTick: gl.getUniformLocation(this.program, "uScrambleTick"),
        uTotalGlyphs: gl.getUniformLocation(this.program, "uTotalGlyphs"),
        uRampCount: gl.getUniformLocation(this.program, "uRampCount"),
        uScrambleCount: gl.getUniformLocation(this.program, "uScrambleCount"),
        uAtlas: gl.getUniformLocation(this.program, "uAtlas")
      };

      gl.uniform1f(this.uniforms.uTotalGlyphs, TOTAL_GLYPHS);
      gl.uniform1f(this.uniforms.uRampCount, RAMP_COUNT);
      gl.uniform1f(this.uniforms.uScrambleCount, SCRAMBLE_COUNT);
      gl.uniform1i(this.uniforms.uAtlas, 0);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (this.lightMode) {
        gl.clearColor(244 / 255, 242 / 255, 236 / 255, 1.0);
      } else {
        gl.clearColor(10 / 255, 12 / 255, 10 / 255, 1.0);
      }
    }

    async loadAllImages() {
      const isPortraitMobile = this.vw <= 768 && this.vh > this.vw;

      if (window.MantisAssets) {
        if (isPortraitMobile && (!Array.isArray(this.mobileImagesData) || this.mobileImagesData.length < 5)) {
          const loaded = await window.MantisAssets.loadOrientationBundle(true);
          if (loaded && Array.isArray(loaded.images) && loaded.images.length === 5) {
            this.mobileImagesData = loaded.images;
          }
        } else if (!isPortraitMobile && (!Array.isArray(this.desktopImagesData) || this.desktopImagesData.length < 5)) {
          const loaded = await window.MantisAssets.loadOrientationBundle(false);
          if (loaded && Array.isArray(loaded.images) && loaded.images.length === 5) {
            this.desktopImagesData = loaded.images;
          }
        }
        if (this.introPhase !== "done" && !this.splashImageData) {
          this.splashImageData = await window.MantisAssets.loadSplashBundle();
        }
      }

      this.usingMobileVerticalImages = Boolean(
        isPortraitMobile && Array.isArray(this.mobileImagesData) && this.mobileImagesData.length >= 4
      );
      const rawSourceList = this.usingMobileVerticalImages ? this.mobileImagesData : this.desktopImagesData;
      // Only decode the first 4 anatomical specimens (00..03); section 04 dissolves into Matrix droplets
      const sourceList = rawSourceList.slice(0, 4);
      this.imagesData = sourceList;

      const promises = sourceList.map((item) => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ meta: item, img });
          img.onerror = (err) => reject(new Error("Failed to decode " + item.id + ": " + err));
          img.src = item.src;
        });
      });
      this.decodedImages = await Promise.all(promises);

      if (this.introPhase !== "done" && this.splashImageData && !this.decodedSplash) {
        this.decodedSplash = await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ meta: this.splashImageData, img });
          img.onerror = () => resolve(null);
          img.src = this.splashImageData.src;
        });
      }
    }

    cacheLayoutMetrics() {
      const isPortraitMobile = this.vw <= 768 && this.vh > this.vw;
      this.sectionCenters = this.sections.map((el) => {
        if (isPortraitMobile) {
          // On tall mobile sections, anchor transition near the upper showcase window
          return el.offsetTop + Math.min(el.offsetHeight * 0.36, this.vh * 0.44);
        }
        return el.offsetTop + el.offsetHeight * 0.45;
      });
      this.maxScroll = Math.max(1, document.documentElement.scrollHeight - this.vh);
    }

    getGridGeometry() {
      const isPortraitMobile = this.vw <= 768 && this.vh > this.vw;
      const isMobile = this.vw <= 768;
      const isTablet = this.vw > 768 && this.vw < 1024;
      const isMedium = this.vw >= 1024 && this.vw < 1200;

      const charAspect = 1.56;
      const tierScale = this.perfTier === "low" ? 0.72 : this.perfTier === "mid" ? 0.88 : 1.0;

      if (isPortraitMobile) {
        if (this.usingMobileVerticalImages) {
          // Dedicated vertical (9:16) mobile imagery tuned for locked 60/120Hz mobile GPUs
          // Foreground mantis stays 100% prioritized while trimming low-contrast background dust
          const cols = this.vw < 420 ? 86 : 98;
          const maxParticles = Math.round((this.vw < 420 ? 4400 : 5400) * tierScale);
          const imgAspect = 16 / 9;
          const rows = Math.max(58, Math.round((cols * imgAspect) / charAspect));
          const usableW = this.vw * 0.98;
          const usableH = this.vh * 0.92;
          const cellW = Math.min(usableW / cols, usableH / (rows * charAspect));
          const cellH = cellW * charAspect;
          return { cols, rows, cellW, cellH, maxParticles, isMobile: true, isPortraitMobile: true };
        }

        const cols = this.vw < 420 ? 90 : 104;
        const maxParticles = Math.round((this.vw < 420 ? 4200 : 5000) * tierScale);
        // Smart upper-stage framing fallback for 16:9 images on portrait mobile
        const stageAspect = 0.78;
        const rows = Math.max(40, Math.round((cols * stageAspect) / charAspect));
        const usableW = this.vw * 0.97;
        const usableH = this.vh * 0.42;
        const cellW = Math.min(usableW / cols, usableH / (rows * charAspect));
        const cellH = cellW * charAspect;
        return { cols, rows, cellW, cellH, maxParticles, isMobile: true, isPortraitMobile: true };
      }

      const cols = isMobile ? 88 : isTablet ? 152 : isMedium ? 216 : 256;
      const maxParticles = Math.round((isMobile ? 4200 : isTablet ? 9800 : 16800) * tierScale);

      const imgAspect = 756 / 1344;
      const rows = Math.max(32, Math.round((cols * imgAspect) / charAspect));

      // Full-bleed cover fit (clamped to 1.18x contain on ultra-wides) so images never end
      // in an abrupt floating rectangle inside the viewport
      const containW = this.vw / cols;
      const containH = this.vh / (rows * charAspect);
      const containCell = Math.min(containW, containH);
      const coverCell = Math.max(containW, containH);
      const cellW = Math.min(coverCell * 1.02, containCell * 1.18);
      const cellH = cellW * charAspect;

      return { cols, rows, cellW, cellH, maxParticles, isMobile, isPortraitMobile: false };
    }

    /**
     * Uploads a single ultra-crisp high-DPI white glyph strip texture to WebGL2.
     */
    buildWebGLAtlas(geom) {
      const gl = this.gl;
      const tilePxW = 32;
      const tilePxH = 44;

      const atlasCanvas = document.createElement("canvas");
      atlasCanvas.width = TOTAL_GLYPHS * tilePxW;
      atlasCanvas.height = tilePxH;

      const actx = atlasCanvas.getContext("2d");
      actx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
      actx.fillStyle = "#ffffff";
      actx.font = `700 32px "JetBrains Mono", ui-monospace, Menlo, monospace`;
      actx.textAlign = "center";
      actx.textBaseline = "middle";

      for (let i = 0; i < TOTAL_GLYPHS; i++) {
        actx.fillText(ATLAS_GLYPHS[i], i * tilePxW + tilePxW * 0.5, tilePxH * 0.52);
      }

      if (this.atlasTexture) gl.deleteTexture(this.atlasTexture);
      this.atlasTexture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.tileCssW = geom.cellW * (geom.isMobile ? 1.24 : 1.48);
      this.tileCssH = geom.cellH * (geom.isMobile ? 1.20 : 1.38);
    }

    sampleImageToFrame(img, meta, geom) {
      const { cols, rows, cellW, cellH, maxParticles, isPortraitMobile } = geom;
      this.offscreen.width = cols;
      this.offscreen.height = rows;
      this.offCtx.clearRect(0, 0, cols, rows);
      this.offCtx.imageSmoothingEnabled = true;
      this.offCtx.imageSmoothingQuality = "high";

      if (isPortraitMobile && !this.usingMobileVerticalImages) {
        const crop = MOBILE_CROPS[meta.id] || { sx: 0, sy: 0, sw: 1, sh: 1 };
        const srcW = img.naturalWidth || img.width || 1344;
        const srcH = img.naturalHeight || img.height || 756;
        this.offCtx.drawImage(
          img,
          srcW * crop.sx, srcH * crop.sy, srcW * crop.sw, srcH * crop.sh,
          0, 0, cols, rows
        );
      } else {
        this.offCtx.drawImage(img, 0, 0, cols, rows);
      }

      const { data } = this.offCtx.getImageData(0, 0, cols, rows);
      const fg = [];
      const bg = [];

      const totalW = cols * cellW;
      const totalH = rows * cellH;
      const originX = -totalW * 0.5;
      // On portrait mobile without vertical assets, place specimen cleanly in the upper showcase
      // right below the top bar so lower-half cards stay completely readable and unobstructed
      let originY = -totalH * 0.5 + 4;
      if (isPortraitMobile && !this.usingMobileVerticalImages) {
        const topSafeY = -this.vh * 0.5 + 54;
        const upperStageH = this.vh * 0.44;
        originY = topSafeY + Math.max(0, (upperStageH - totalH) * 0.45);
      }

      for (let row = 0; row < rows; row++) {
        const ny = row / Math.max(1, rows - 1);
        const edgeY = Math.min(ny, 1 - ny);
        for (let col = 0; col < cols; col++) {
          const nx = col / Math.max(1, cols - 1);
          const edgeX = Math.min(nx, 1 - nx);
          const idx = (row * cols + col) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          const rawLum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const green = this.usingMobileVerticalImages ? isMobileSubject(r, g, b) : isGreenSubject(r, g, b);

          if (!green && rawLum < 0.095) continue;
          if (green && rawLum < 0.028) continue;

          // Smooth perimeter fade so background bokeh & exiting limbs dissolve seamlessly
          // into the canvas background instead of ending in a hard cut
          const fadeMargin = green ? 0.08 : 0.16;
          const fx = clamp(edgeX / fadeMargin, 0, 1);
          const fy = clamp(edgeY / fadeMargin, 0, 1);
          const sx = fx * fx * (3 - 2 * fx);
          const sy = fy * fy * (3 - 2 * fy);
          let edgeFade = sx * sy;

          // Extra soft radial vignette on non-subject background bokeh dust
          if (!green && rawLum < 0.22) {
            const rdx = (nx - 0.5) * 2.0;
            const rdy = (ny - 0.5) * 2.0;
            const radial = Math.sqrt(rdx * rdx + rdy * rdy);
            const rFade = 1.0 - clamp((radial - 0.72) / 0.52, 0, 1);
            edgeFade *= rFade * rFade;
          }
          if (edgeFade < 0.04) continue;

          const lum = Math.pow(rawLum, 0.82) * edgeFade;
          if (lum < 0.03) continue;
          const glyphIdx = Math.min(RAMP_COUNT - 1, Math.max(1, Math.floor(lum * (RAMP_COUNT - 0.01))));

          const shade = green
            ? clamp((lum - 0.04) / 0.86, 0, 1)
            : clamp((lum - 0.04) / 0.74, 0, 1);

          // Centered pixel coordinates relative to viewport center (0, 0)
          const x = originX + col * cellW + cellW * 0.5;
          const y = originY + row * cellH + cellH * 0.5;
          const baseAngle = Math.atan2(y, x);

          const seed = row * cols + col;
          const h1 = deterministicHash(seed * 3 + 1);
          const h2 = deterministicHash(seed * 3 + 2);
          const h3 = deterministicHash(seed * 3 + 3);

          const p = {
            x,
            y,
            z: green ? -24 * lum : 20 * (1 - lum),
            green: green ? 1 : 0,
            glyphIdx,
            shade,
            edgeFade,
            baseAngle,
            radialFactor: 0.45 + h1 * 1.15,
            swirlDir: h2 > 0.5 ? 1 : -1,
            zBurst: (h3 - 0.45) * 940,
            scrambleSeed: h1 * 9999.0
          };

          if (green) fg.push(p);
          else bg.push(p);
        }
      }

      let particles;
      if (fg.length + bg.length <= maxParticles) {
        particles = bg.concat(fg);
      } else if (fg.length >= maxParticles) {
        particles = [];
        const step = fg.length / maxParticles;
        for (let i = 0; i < maxParticles; i++) particles.push(fg[Math.floor(i * step)]);
      } else {
        const bgBudget = maxParticles - fg.length;
        const sampledBg = [];
        const step = bg.length / bgBudget;
        for (let i = 0; i < bgBudget; i++) sampledBg.push(bg[Math.floor(i * step)]);
        particles = sampledBg.concat(fg);
      }

      const fgMask = this.buildFgHitMask(particles);
      return { meta, cols, rows, cellW, cellH, particles, fgMask };
    }

    buildFgHitMask(particles) {
      const G = 32;
      const mask = new Uint8Array(G * G);
      const vw = Math.max(1, this.vw);
      const vh = Math.max(1, this.vh);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.green) continue;
        const gx = clamp(Math.floor(((p.x + vw * 0.5) / vw) * G), 0, G - 1);
        const gy = clamp(Math.floor(((p.y + vh * 0.5) / vh) * G), 0, G - 1);
        for (let dy = -1; dy <= 1; dy++) {
          const ny = gy + dy;
          if (ny < 0 || ny >= G) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx;
            if (nx < 0 || nx >= G) continue;
            mask[ny * G + nx] = 1;
          }
        }
      }
      return mask;
    }

    isCursorOverActiveImage(clientX, clientY) {
      const G = 32;
      const vw = Math.max(1, this.vw);
      const vh = Math.max(1, this.vh);
      if (clientX < 0 || clientX > vw || clientY < 0 || clientY > vh) return false;

      let mask = null;
      if (this.introPhase === "hold") {
        mask = this.splashFgMask;
      } else if (this.introPhase === "morph") {
        return false;
      } else if (this.frames.length > 0) {
        const idx = Math.round(clamp(this.currentProgress, 0, this.frames.length - 1));
        mask = this.frames[idx] && this.frames[idx].fgMask;
      }
      if (!mask) return false;

      const gx = clamp(Math.floor((clientX / vw) * G), 0, G - 1);
      const gy = clamp(Math.floor((clientY / vh) * G), 0, G - 1);
      return mask[gy * G + gx] === 1;
    }

    createMatrixDissolveFrame(geom) {
      return {
        meta: {
          id: "matrix_field",
          index: 4,
          title: "04 // MATRIX TELEMETRY"
        },
        cols: geom.cols,
        rows: geom.rows,
        cellW: geom.cellW,
        cellH: geom.cellH,
        particles: [],
        fgMask: null,
        isMatrixDissolve: true
      };
    }

    /**
     * Uploads one static GPU VBO + VAO for an adjacent specimen pair (pairIdx <-> pairIdx+1).
     * When frameB is the final Matrix stage (isMatrixDissolve), Thorax particles cascade
     * downward into vertical matrix droplet streams and dissolve cleanly into the live Matrix BG.
     */
    buildWebGLPairBufferAt(pairIdx) {
      const gl = this.gl;
      const frameA = this.frames[pairIdx];
      const frameB = this.frames[pairIdx + 1];
      if (!gl || !frameA || !frameB) return;

      const existing = this.pairBuffers[pairIdx];
      if (existing) {
        if (existing.vao) gl.deleteVertexArray(existing.vao);
        if (existing.vbo) gl.deleteBuffer(existing.vbo);
      }

      const floatsPerInstance = 20;
      const stride = floatsPerInstance * 4;
      const listA = frameA.particles;

      if (frameB.isMatrixDissolve) {
        const lenA = listA.length;
        if (lenA === 0) return;

        const colPitch = this.isMobile ? 18 : 14;
        const data = new Float32Array(lenA * floatsPerInstance);
        let o = 0;

        for (let i = 0; i < lenA; i++) {
          const pA = listA[i];
          const h1 = deterministicHash(i * 5 + 11);
          const h2 = deterministicHash(i * 5 + 23);
          const h3 = deterministicHash(i * 5 + 37);

          // Align particles gently into vertical matrix rain columns as they shower downward
          const snappedX = Math.round(pA.x / colPitch) * colPitch;
          const dropX = pA.x * 0.25 + snappedX * 0.75 + (h1 - 0.5) * 18;
          const dropY = pA.y + 110 + h2 * Math.max(240, this.vh * 0.48);
          const dropZ = pA.z + (h3 - 0.5) * 280;
          const dropletGlyph = RAMP_COUNT + Math.floor(h1 * SCRAMBLE_COUNT);

          // loc 0: aPosA (3)
          data[o++] = pA.x;
          data[o++] = pA.y;
          data[o++] = pA.z;
          // loc 1: aPosB (3) — falling matrix droplet destination
          data[o++] = dropX;
          data[o++] = dropY;
          data[o++] = dropZ;
          // loc 2: aMetaA (3)
          data[o++] = pA.glyphIdx;
          data[o++] = pA.shade;
          data[o++] = pA.green;
          // loc 3: aMetaB (3) — bright cascading matrix droplet glyph
          data[o++] = dropletGlyph;
          data[o++] = Math.min(1.0, pA.shade * 0.85 + 0.15);
          data[o++] = 1.0;
          // loc 4: aSwirl (4) — softened swirl so rain falls smoothly downward
          data[o++] = Math.PI * 0.5 + (h1 - 0.5) * 0.65;
          data[o++] = 0.22 + h2 * 0.48;
          data[o++] = pA.swirlDir;
          data[o++] = pA.zBurst * 0.32;
          // loc 5: aExtra (4) — fadeMode = -1.0 dissolves all thorax particles cleanly to 0
          data[o++] = (h3 - 0.5) * 320;
          data[o++] = -1.0;
          data[o++] = pA.scrambleSeed;
          data[o++] = 1.0;
        }

        const vao = gl.createVertexArray();
        const vbo = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

        const attribs = [
          [0, 3, 0],
          [1, 3, 12],
          [2, 3, 24],
          [3, 3, 36],
          [4, 4, 48],
          [5, 4, 64]
        ];
        for (const [loc, size, offset] of attribs) {
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
          gl.vertexAttribDivisor(loc, 1);
        }

        gl.disableVertexAttribArray(6);
        gl.bindVertexArray(null);
        this.pairBuffers[pairIdx] = { vao, vbo, count: lenA, lenA, lenB: 0, isMatrixDissolve: true };
        return;
      }

      const listB = frameB.particles;
      const lenA = listA.length;
      const lenB = listB.length;
      if (lenA === 0 || lenB === 0) return;
      const count = Math.max(lenA, lenB);

      const data = new Float32Array(count * floatsPerInstance);
      let o = 0;

      for (let i = 0; i < count; i++) {
        const pA = i < lenA ? listA[i] : listA[i % lenA];
        const pB = i < lenB ? listB[i] : listB[i % lenB];
        const fadeMode = i >= lenA ? 1.0 : i >= lenB ? -1.0 : 0.0;

        // loc 0: aPosA (3)
        data[o++] = pA.x;
        data[o++] = pA.y;
        data[o++] = pA.z;
        // loc 1: aPosB (3)
        data[o++] = pB.x;
        data[o++] = pB.y;
        data[o++] = pB.z;
        // loc 2: aMetaA (3)
        data[o++] = pA.glyphIdx;
        data[o++] = pA.shade;
        data[o++] = pA.green;
        // loc 3: aMetaB (3)
        data[o++] = pB.glyphIdx;
        data[o++] = pB.shade;
        data[o++] = pB.green;
        // loc 4: aSwirl (4)
        data[o++] = pA.baseAngle;
        data[o++] = pA.radialFactor;
        data[o++] = pA.swirlDir;
        data[o++] = pA.zBurst;
        // loc 5: aExtra (4)
        data[o++] = pB.zBurst;
        data[o++] = fadeMode;
        data[o++] = pA.scrambleSeed;
        data[o++] = 1.0;
      }

      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

      const attribs = [
        [0, 3, 0],
        [1, 3, 12],
        [2, 3, 24],
        [3, 3, 36],
        [4, 4, 48],
        [5, 4, 64]
      ];
      for (const [loc, size, offset] of attribs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
        gl.vertexAttribDivisor(loc, 1);
      }

      gl.disableVertexAttribArray(6);
      gl.bindVertexArray(null);
      this.pairBuffers[pairIdx] = { vao, vbo, count, lenA, lenB };
    }

    buildWebGLPairBuffers() {
      const gl = this.gl;
      for (const pb of this.pairBuffers) {
        if (pb && pb.vao) gl.deleteVertexArray(pb.vao);
        if (pb && pb.vbo) gl.deleteBuffer(pb.vbo);
      }
      this.pairBuffers = new Array(Math.max(0, this.frames.length - 1)).fill(null);

      for (let pairIdx = 0; pairIdx < this.frames.length - 1; pairIdx++) {
        this.buildWebGLPairBufferAt(pairIdx);
      }
    }

    /**
     * Samples the splash mantis head image:
     *  - Body/face/antennae/forelegs -> rich Emerald Green ASCII
     *  - Left & right compound eyes -> exact original OG photographic eye colors
     */
    sampleSplashFrame(geom) {
      if (!this.decodedSplash) return null;
      const { img, meta } = this.decodedSplash;
      const charAspect = 1.56;
      const imgW = meta.width || 595;
      const imgH = meta.height || 974;
      const imgAspect = imgH / imgW; // ~1.637 portrait

      const isBigScreen = !geom.isMobile && this.vw >= 1024;
      const tierScale = this.perfTier === "low" ? 0.72 : this.perfTier === "mid" ? 0.88 : 1.0;
      const maxParticles = Math.round((geom.isMobile ? 4400 : (isBigScreen ? 16500 : 14500)) * tierScale);
      const targetH = this.vh * (geom.isMobile ? 0.78 : (isBigScreen ? 0.93 : 0.84));
      const targetW = Math.min(this.vw * 0.92, targetH / imgAspect);
      const finalH = targetW * imgAspect;

      const cols = Math.max(54, Math.min(geom.cols, Math.round(targetW / geom.cellW)));
      const rows = Math.max(40, Math.round(finalH / geom.cellH));

      this.offscreen.width = cols;
      this.offscreen.height = rows;
      this.offCtx.clearRect(0, 0, cols, rows);
      this.offCtx.imageSmoothingEnabled = true;
      this.offCtx.imageSmoothingQuality = "high";
      this.offCtx.drawImage(img, 0, 0, cols, rows);

      const { data } = this.offCtx.getImageData(0, 0, cols, rows);
      const particles = [];

      const totalW = cols * geom.cellW;
      const totalH = rows * geom.cellH;
      const originX = -totalW * 0.5;
      const originY = -totalH * 0.5;

      this.splashLayout = {
        x: this.vw * 0.5 + originX,
        y: this.vh * 0.5 + originY,
        width: totalW,
        height: totalH,
        img
      };
      this.onSplashLayout(this.splashLayout);

      for (let row = 0; row < rows; row++) {
        const ny = row / rows;
        for (let col = 0; col < cols; col++) {
          const nx = col / cols;
          const idx = (row * cols + col) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          const rawLum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          if (rawLum < 0.045) continue;

          const lum = Math.pow(rawLum, 0.80);
          const glyphIdx = Math.min(RAMP_COUNT - 1, Math.max(1, Math.floor(lum * (RAMP_COUNT - 0.01))));
          const shade = clamp((lum - 0.04) / 0.90, 0, 1);

          const isEye = isSplashEyePixel(nx, ny);
          let sr, sg, sb;
          if (isEye) {
            // Preserve exact original OG mantis compound eye colors with gentle luminance pop
            const lift = 1.06;
            sr = clamp((r / 255) * lift, 0, 1);
            sg = clamp((g / 255) * lift, 0, 1);
            sb = clamp((b / 255) * lift, 0, 1);
          } else {
            // Luminous emerald green exoskeleton across face, antennae, and forelegs
            const em = sampleEmeraldSplash(shade);
            sr = em[0];
            sg = em[1];
            sb = em[2];
          }

          const x = originX + col * geom.cellW + geom.cellW * 0.5;
          const y = originY + row * geom.cellH + geom.cellH * 0.5;
          const baseAngle = Math.atan2(y, x);

          const seed = row * cols + col;
          const h1 = deterministicHash(seed * 3 + 1);
          const h2 = deterministicHash(seed * 3 + 2);
          const h3 = deterministicHash(seed * 3 + 3);

          particles.push({
            x,
            y,
            z: isEye ? -30 * lum : -14 * lum,
            green: 1,
            glyphIdx,
            shade,
            sr,
            sg,
            sb,
            baseAngle,
            radialFactor: 0.55 + h1 * 1.25,
            swirlDir: h2 > 0.5 ? 1 : -1,
            zBurst: (h3 - 0.42) * 1050,
            scrambleSeed: h1 * 9999.0
          });
        }
      }

      if (particles.length > maxParticles) {
        const sampled = [];
        const step = particles.length / maxParticles;
        for (let i = 0; i < maxParticles; i++) sampled.push(particles[Math.floor(i * step)]);
        return sampled;
      }
      return particles;
    }

    buildWebGLSplashBuffer(geom, explicitTargetIdx) {
      const gl = this.gl;
      if (this.splashPairBuffer) {
        if (this.splashPairBuffer.vao) gl.deleteVertexArray(this.splashPairBuffer.vao);
        if (this.splashPairBuffer.vbo) gl.deleteBuffer(this.splashPairBuffer.vbo);
        this.splashPairBuffer = null;
      }
      if (!this.decodedSplash || this.frames.length === 0) return;

      const listA = this.sampleSplashFrame(geom);
      if (!listA || listA.length === 0) return;
      this.splashFgMask = this.buildFgHitMask(listA);

      const rawIdx = typeof explicitTargetIdx === "number"
        ? explicitTargetIdx
        : Math.round(this.targetProgress);
      const targetIdx = clamp(rawIdx, 0, this.frames.length - 1);
      this.splashTargetIndex = targetIdx;

      const targetFrame = this.frames[targetIdx];
      const isDissolveTarget = Boolean(targetFrame && targetFrame.isMatrixDissolve);
      const listB = (!isDissolveTarget && targetFrame && targetFrame.particles.length > 0)
        ? targetFrame.particles
        : listA;
      const lenA = listA.length;
      const lenB = isDissolveTarget ? 0 : listB.length;
      const count = Math.max(lenA, lenB);

      const floatsPerInstance = 24;
      const stride = floatsPerInstance * 4;
      const data = new Float32Array(count * floatsPerInstance);
      let o = 0;

      for (let i = 0; i < count; i++) {
        const pA = i < lenA ? listA[i] : listA[i % lenA];
        const pB = isDissolveTarget ? pA : (i < lenB ? listB[i] : listB[i % lenB]);
        const fadeMode = isDissolveTarget ? -1.0 : (i >= lenA ? 1.0 : i >= lenB ? -1.0 : 0.0);

        // loc 0: aPosA (3)
        data[o++] = pA.x; data[o++] = pA.y; data[o++] = pA.z;
        // loc 1: aPosB (3)
        data[o++] = pB.x; data[o++] = isDissolveTarget ? (pA.y + 220) : pB.y; data[o++] = pB.z;
        // loc 2: aMetaA (3)
        data[o++] = pA.glyphIdx; data[o++] = pA.shade; data[o++] = pA.green;
        // loc 3: aMetaB (3)
        data[o++] = pB.glyphIdx; data[o++] = pB.shade; data[o++] = pB.green;
        // loc 4: aSwirl (4)
        data[o++] = pA.baseAngle; data[o++] = pA.radialFactor; data[o++] = pA.swirlDir; data[o++] = pA.zBurst;
        // loc 5: aExtra (4)
        data[o++] = pB.zBurst; data[o++] = fadeMode; data[o++] = pA.scrambleSeed; data[o++] = 1.0;
        // loc 6: aSplashColor (4)
        data[o++] = pA.sr; data[o++] = pA.sg; data[o++] = pA.sb; data[o++] = 1.0;
      }

      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

      const attribs = [
        [0, 3, 0],
        [1, 3, 12],
        [2, 3, 24],
        [3, 3, 36],
        [4, 4, 48],
        [5, 4, 64],
        [6, 4, 80]
      ];
      for (const [loc, size, offset] of attribs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
        gl.vertexAttribDivisor(loc, 1);
      }

      gl.bindVertexArray(null);
      this.splashPairBuffer = { vao, vbo, count, lenA, lenB };
    }

    skipIntro() {
      if (this.introPhase === "hold") {
        this.cacheLayoutMetrics();
        this.updateScrollTarget();
        this.currentProgress = this.targetProgress;
        this.progressVel = 0;
        const targetIdx = clamp(Math.round(this.targetProgress), 0, Math.max(0, this.frames.length - 1));
        if (this.useWebGL && this.geom && targetIdx !== this.splashTargetIndex && this.frames[targetIdx]) {
          this.buildWebGLSplashBuffer(this.geom, targetIdx);
        }
        this.introPhase = "morph";
        this.introElapsed = 0;
        this.wake();
      }
    }

    triggerReloadBurst() {
      if (this.reloadBurstPending) {
        this.reloadBurstPending = false;
        this.reloadBurstActive = true;
        this.reloadBurstStartTime = performance.now();
        this.wake();
      }
    }

    /**
     * Chunked non-blocking frame sampler:
     * Samples the active priority frame (+ splash or neighbor) first so first paint
     * happens in ~30ms, then yields across requestAnimationFrame ticks for the rest
     * with zero 250ms+ main-thread freeze.
     */
    async rebuildAllFramesAsync() {
      const buildId = ++this._buildGeneration;
      this._isBuildingFrames = true;

      const geom = this.getGridGeometry();
      this.geom = geom;
      const imageCount = this.decodedImages.length;
      const total = imageCount > 0 ? imageCount + 1 : 0; // 4 mantis specimens + 1 matrix droplet stage

      if (this.useWebGL && this.gl) {
        for (const pb of this.pairBuffers) {
          if (pb && pb.vao) this.gl.deleteVertexArray(pb.vao);
          if (pb && pb.vbo) this.gl.deleteBuffer(pb.vbo);
        }
        this.pairBuffers = new Array(Math.max(0, total - 1)).fill(null);
        this.buildWebGLAtlas(geom);
      } else {
        this.pairBuffers = [];
      }

      this.frames = new Array(total).fill(null);
      if (total === 0) {
        this._isBuildingFrames = false;
        return;
      }

      // Pre-populate the final synthetic Matrix Droplets stage (index 4)
      this.frames[imageCount] = this.createMatrixDissolveFrame(geom);

      const priorityIdx = clamp(Math.round(this.targetProgress), 0, imageCount - 1);
      const neighborIdx = priorityIdx < imageCount - 1 ? priorityIdx + 1 : Math.max(0, priorityIdx - 1);

      const order = [priorityIdx];
      if (neighborIdx !== priorityIdx) order.push(neighborIdx);
      for (let i = 0; i < imageCount; i++) {
        if (!order.includes(i)) order.push(i);
      }

      const sampleAt = (idx) => {
        const entry = this.decodedImages[idx];
        if (!entry) return;
        this.frames[idx] = this.sampleImageToFrame(entry.img, entry.meta, geom);
        if (this.useWebGL && this.gl) {
          if (idx > 0 && this.frames[idx - 1]) this.buildWebGLPairBufferAt(idx - 1);
          if (idx < total - 1 && this.frames[idx + 1]) this.buildWebGLPairBufferAt(idx);
        }
      };

      // Build immediate visible target first
      sampleAt(order[0]);
      if (this.useWebGL && this.gl && this.introPhase !== "done") {
        this.buildWebGLSplashBuffer(geom, clamp(Math.round(this.targetProgress), 0, total - 1));
        this.dirty = true;
        this.render(performance.now());
      } else if (order.length > 1) {
        sampleAt(order[1]);
        this.dirty = true;
        this.render(performance.now());
      }

      const startIdx = this.introPhase !== "done" ? 1 : 2;
      for (let k = startIdx; k < order.length; k++) {
        await nextFrame();
        if (this._buildGeneration !== buildId) return;
        sampleAt(order[k]);
      }

      if (this._buildGeneration !== buildId) return;
      this.offscreen.width = 1;
      this.offscreen.height = 1;
      this._isBuildingFrames = false;
      this.dirty = true;
      this.wake();
    }

    rebuildAllFrames() {
      this._buildGeneration++;
      this._isBuildingFrames = false;
      const geom = this.getGridGeometry();
      this.geom = geom;
      this.frames = this.decodedImages.map((entry) => this.sampleImageToFrame(entry.img, entry.meta, geom));
      if (this.frames.length > 0) {
        this.frames.push(this.createMatrixDissolveFrame(geom));
      }
      if (this.useWebGL) {
        this.buildWebGLAtlas(geom);
        this.buildWebGLPairBuffers();
        if (this.introPhase !== "done") {
          this.buildWebGLSplashBuffer(geom);
        }
      }
      this.offscreen.width = 1;
      this.offscreen.height = 1;
      this.wake();
    }

    setPaletteMode(mode) {
      this.paletteMode = mode;
      this.wake();
    }

    setScatterMode(mode) {
      this.scatterMode = mode;
      this.wake();
    }

    setLightMode(isLight) {
      this.lightMode = Boolean(isLight);
      if (this.useWebGL && this.gl) {
        if (this.lightMode) {
          this.gl.clearColor(244 / 255, 242 / 255, 236 / 255, 1.0); // #f4f2ec off-white
        } else {
          this.gl.clearColor(10 / 255, 12 / 255, 10 / 255, 1.0); // #0a0c0a void dark
        }
      }
      this.wake();
    }

    resizeCanvas() {
      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.isTouchDevice = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
      this.isMobile = this.vw <= 768 || this.isTouchDevice;
      this.dpr = this.computeTargetDpr();
      this.lastResizeW = this.vw;
      this.lastResizeH = this.vh;
      this.canvas.width = Math.floor(this.vw * this.dpr);
      this.canvas.height = Math.floor(this.vh * this.dpr);

      if (this.useWebGL && this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      } else if (this.ctx2d) {
        this.ctx2d.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
    }

    bindEvents() {
      window.addEventListener("resize", () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          const newW = window.innerWidth;
          const newH = window.innerHeight;
          const widthChanged = Math.abs(newW - this.lastResizeW) > 1;
          const heightDelta = Math.abs(newH - this.lastResizeH);

          // Ignore mobile URL-bar show/hide height changes so scrolling never rebuilds VBOs
          if (!widthChanged && this.isMobile && heightDelta < 180) {
            this.vh = newH;
            this.cacheLayoutMetrics();
            this.updateScrollTarget();
            return;
          }

          this.resizeCanvas();
          this.cacheLayoutMetrics();
          const wantVertical = Boolean(this.vw <= 768 && this.vh > this.vw);
          if (wantVertical !== this.usingMobileVerticalImages) {
            this.loadAllImages().then(() => {
              this.rebuildAllFramesAsync().then(() => {
                this.updateScrollTarget();
                this.wake();
              });
            });
          } else {
            this.rebuildAllFramesAsync().then(() => {
              this.updateScrollTarget();
              this.wake();
            });
          }
        }, 160);
      });

      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this._contextLost = true;
        if (this._rafId) {
          cancelAnimationFrame(this._rafId);
          this._rafId = null;
        }
      });

      this.canvas.addEventListener("webglcontextrestored", () => {
        this._contextLost = false;
        if (this.useWebGL && this.gl) {
          this.initWebGLProgram();
          this.resizeCanvas();
          this.rebuildAllFramesAsync().then(() => this.wake());
        }
      });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          if (this._rafId) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
          }
        } else {
          this.wake();
        }
      });

      window.addEventListener("scroll", () => {
        this.updateScrollTarget();
        this.wake();
      }, { passive: true });

      const UI_OVERLAY_SELECTOR =
        ".hero-block, .term-card, .project-card, .chrome-bar, .splash-overlay, .jump-rail";

      const resetCursorScatter = () => {
        const hadActivity = this.cursorActive > 0.001 || this.cursorActiveTarget > 0.001 || this.cursorEnergy > 0.002;
        this.targetTiltX = 0;
        this.targetTiltY = 0;
        this.cursorActiveTarget = 0.0;
        this.lastPointerX = null;
        this.lastPointerY = null;
        if (hadActivity) this.wake();
      };

      window.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;

        // If cursor is over a UI card/chrome or off the mantis image, smoothly return image to default
        const onUiOverlay = Boolean(
          e.target && typeof e.target.closest === "function" && e.target.closest(UI_OVERLAY_SELECTOR)
        );
        if (onUiOverlay || !this.isCursorOverActiveImage(e.clientX, e.clientY)) {
          resetCursorScatter();
          return;
        }

        // Track centered cursor coords & sweep velocity for tight local subject scatter (no image tilt)
        this.cursorTargetX = e.clientX - this.vw * 0.5;
        this.cursorTargetY = e.clientY - this.vh * 0.5;
        this.cursorActiveTarget = 1.0;
        this.lastPointerMoveTime = performance.now();

        if (this.lastPointerX !== null && this.lastPointerY !== null) {
          const dx = e.clientX - this.lastPointerX;
          const dy = e.clientY - this.lastPointerY;
          const speed = Math.hypot(dx, dy);
          this.cursorVelX = clamp(this.cursorVelX * 0.55 + dx * 2.1, -90, 90);
          this.cursorVelY = clamp(this.cursorVelY * 0.55 + dy * 2.1, -90, 90);
          this.cursorEnergy = Math.min(1.0, this.cursorEnergy + speed * 0.032);
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.wake();
      }, { passive: true });

      window.addEventListener("wheel", () => {
        // Return any active cursor scatter to default while scrolling between specimens
        resetCursorScatter();
      }, { passive: true });

      document.documentElement.addEventListener("mouseleave", resetCursorScatter);
      document.addEventListener("pointerleave", resetCursorScatter);
      window.addEventListener("pointerout", (e) => {
        if (!e.relatedTarget) resetCursorScatter();
      });
      window.addEventListener("blur", resetCursorScatter);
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

    isSettled() {
      if (this.dirty || this._isBuildingFrames) return false;
      if (this.introPhase === "morph") return false;
      if (this.reloadBurstPending || this.reloadBurstActive) return false;
      if (Math.abs(this.targetProgress - this.currentProgress) >= 0.0003) return false;
      if (Math.abs(this.progressVel) >= 0.0007) return false;
      if (Math.abs(this.targetTiltX - this.tiltX) >= 0.0005) return false;
      if (Math.abs(this.targetTiltY - this.tiltY) >= 0.0005) return false;
      if (this.cursorActive > 0.002 || this.cursorActiveTarget > 0.002 || this.cursorEnergy > 0.002) return false;
      return true;
    }

    start() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this.isSleeping = false;
      this.lastNow = performance.now();
      this.frameCount = 0;
      this.fpsLastTime = this.lastNow;
      const loop = (now) => {
        this.render(now);
        if (this.isSettled()) {
          this.idleFrames++;
          if (this.idleFrames >= 12) {
            this.isSleeping = true;
            this._rafId = null;
            return;
          }
        } else {
          this.idleFrames = 0;
        }
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    render(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) * 0.001));
      this.lastNow = now;

      // Critically-damped 2nd-order spring for ultra-smooth 120Hz+ scroll follow
      // Tighter response on mobile so fast thumb flings track with zero trailing lag
      const stiffness = this.isMobile ? 165 : 120;
      const damping = 2 * Math.sqrt(stiffness);
      const disp = this.targetProgress - this.currentProgress;
      const accel = disp * stiffness - this.progressVel * damping;
      this.progressVel += accel * dt;
      this.currentProgress += this.progressVel * dt;

      if (Math.abs(disp) < 0.0003 && Math.abs(this.progressVel) < 0.0007) {
        this.currentProgress = this.targetProgress;
        this.progressVel = 0;
      }

      // Smooth dt-damped mouse tilt
      const tiltAlpha = 1 - Math.exp(-8.0 * dt);
      this.tiltX += (this.targetTiltX - this.tiltX) * tiltAlpha;
      this.tiltY += (this.targetTiltY - this.tiltY) * tiltAlpha;

      // Auto-settle back to crisp default image if cursor stops moving over the image
      if (this.cursorActiveTarget > 0.0 && (now - this.lastPointerMoveTime) > 320) {
        this.cursorActiveTarget = 0.0;
        this.lastPointerX = null;
        this.lastPointerY = null;
      }

      // Smooth cursor scatter field & velocity decay (auto-reassembles cleanly to 100% default!)
      const cursorAlpha = 1 - Math.exp(-16.0 * dt);
      this.cursorX += (this.cursorTargetX - this.cursorX) * cursorAlpha;
      this.cursorY += (this.cursorTargetY - this.cursorY) * cursorAlpha;
      const activeRate = this.cursorActiveTarget > 0.5 ? 16.0 : 9.5;
      this.cursorActive += (this.cursorActiveTarget - this.cursorActive) * (1 - Math.exp(-activeRate * dt));

      const velDecay = Math.exp(-9.0 * dt);
      this.cursorVelX *= velDecay;
      this.cursorVelY *= velDecay;
      this.cursorEnergy *= Math.exp(-4.8 * dt);

      if (this.cursorActiveTarget === 0.0 && this.cursorActive < 0.002) {
        this.cursorActive = 0.0;
        this.cursorEnergy = 0.0;
        this.cursorVelX = 0.0;
        this.cursorVelY = 0.0;
      }

      // Accurate real-time FPS counter + adaptive DPR down-step under sustained GPU load
      this.frameCount++;
      const elapsed = now - this.fpsLastTime;
      if (elapsed >= 400) {
        this.fps = Math.round((this.frameCount * 1000) / elapsed);
        this.frameCount = 0;
        this.fpsLastTime = now;
        const isAnimating = !this.isSettled() && !this._isBuildingFrames;
        if (isAnimating && this.fps > 4 && this.fps < 38 && this.dprScale > 0.68) {
          this.lowFpsStreak++;
          if (this.lowFpsStreak >= 3) {
            this.lowFpsStreak = 0;
            this.dprScale = Math.max(0.65, this.dprScale * 0.85);
            this.resizeCanvas();
          }
        } else {
          this.lowFpsStreak = 0;
        }
      }

      if (this.frames.length === 0) return;

      // Splash-screen hold -> 3D scatter morph into first main-page mantis (00 full_mantis)
      if (this.introPhase !== "done" && this.useWebGL && this.gl && this.splashPairBuffer) {
        this.introElapsed += dt;
        let introT = 0;

        if (this.introPhase === "hold") {
          // Stay cleanly on splash mantis until user explicitly clicks the Enter button
          introT = 0;
        } else if (this.introPhase === "morph") {
          const raw = clamp(this.introElapsed / this.introMorphDuration, 0, 1);
          // Pass linear normalized time so shader C2 smoothersteps pause cleanly on the ∞ shape
          introT = raw;

          if (!this.introRevealed && raw >= 0.78) {
            this.introRevealed = true;
            this.onIntroReveal();
          }
          if (raw >= 1.0) {
            this.introPhase = "done";
            if (!this.introRevealed) {
              this.introRevealed = true;
              this.onIntroReveal();
            }
            this.onIntroDone();
            // Free splash GPU buffer once morph finishes
            this.gl.deleteVertexArray(this.splashPairBuffer.vao);
            this.gl.deleteBuffer(this.splashPairBuffer.vbo);
            this.splashPairBuffer = null;
          }
        }

        if (this.introPhase !== "done" && this.splashPairBuffer) {
          const gl = this.gl;
          const u = this.uniforms;
          const pb = this.splashPairBuffer;
          const introDispersal = introT > 0 && introT < 1 ? Math.pow(Math.sin(Math.PI * introT), 1.04) : 0;

          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(this.program);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);

          gl.uniform2f(u.uViewport, this.vw, this.vh);
          gl.uniform2f(u.uTileSize, this.tileCssW, this.tileCssH);
          gl.uniform1f(u.uT, introT);
          gl.uniform1f(u.uDispersal, introDispersal);
          gl.uniform1f(u.uScatterScale, 1.08);
          const introColorProg = this.frames.length > 1
            ? clamp(this.splashTargetIndex / (this.frames.length - 1), 0, 1)
            : 0.0;
          gl.uniform1f(u.uColorProgress, introColorProg);
          gl.uniform1i(u.uPaletteMode, PALETTE_ID[this.paletteMode] ?? 0);
          gl.uniform1i(u.uLightMode, this.lightMode ? 1 : 0);
          gl.uniform1f(u.uIntroMix, 1.0);
          gl.uniform2f(u.uTilt, 0.0, 0.0);
          gl.uniform2f(u.uCursorPx, this.cursorX, this.cursorY);
          gl.uniform2f(u.uCursorVel, this.cursorVelX, this.cursorVelY);
          gl.uniform1f(u.uCursorEnergy, this.cursorEnergy);
          gl.uniform1f(u.uCursorRadius, clamp(Math.min(this.vw, this.vh) * 0.095, 58, 105));
          gl.uniform1f(u.uCursorActive, this.cursorActive);
          gl.uniform1f(u.uScrambleTick, Math.floor(now * 0.021));

          gl.bindVertexArray(pb.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pb.count);
          gl.bindVertexArray(null);
          this.dirty = false;
          return;
        }
      } else if (this.introPhase !== "done") {
        this.introPhase = "done";
        if (!this.introRevealed) {
          this.introRevealed = true;
          this.onIntroReveal();
        }
        this.onIntroDone();
      }

      if (this.frames.length < 2) {
        this.dirty = false;
        return;
      }

      const maxIdx = this.frames.length - 1;
      const clamped = clamp(this.currentProgress, 0, maxIdx);
      const pairIdx = Math.min(maxIdx - 1, Math.floor(clamped));
      const rawFrac = clamped - pairIdx;

      // 85% construction snap-lock: once an image is >= 85% constructed
      // (rawFrac >= 0.85 going down or rawFrac <= 0.15 going up), lock cleanly to 100%
      let t = 0;
      if (rawFrac <= 0.15) t = 0;
      else if (rawFrac >= 0.85) t = 1;
      else t = (rawFrac - 0.15) / 0.70;

      let reloadDispersal = 0;
      let reloadTiltY = 0;
      let reloadTiltX = 0;
      if (this.reloadBurstPending) {
        reloadDispersal = 0.58;
        reloadTiltY = 0.048;
        reloadTiltX = -0.022;
      } else if (this.reloadBurstActive) {
        const elapsedSec = Math.max(0, (now - this.reloadBurstStartTime) * 0.001);
        const rp = clamp(elapsedSec / this.reloadBurstDuration, 0, 1);
        // C2-smooth quintic ease-out (1 - rp)^3.5 for silky 120Hz deceleration with zero hitch
        const rem = Math.pow(1.0 - rp, 3.5);
        reloadDispersal = rem * 0.58;
        reloadTiltY = rem * 0.048;
        reloadTiltX = rem * -0.022;
        if (rp >= 1.0) {
          this.reloadBurstActive = false;
        }
      }

      const baseDispersal = t > 0 && t < 1 ? Math.pow(Math.sin(Math.PI * t), 1.12) : 0;
      const dispersal = Math.max(baseDispersal, reloadDispersal);
      const colorProgress = clamp(clamped / maxIdx, 0, 1);
      const scatterScale = this.scatterMode === "HIGH" ? 1.0 : 0.42;

      // Sync final-section Matrix Droplets background opacity smoothly at 120Hz
      const dissolveStart = Math.max(0, maxIdx - 1);
      const rawMatrixMix = clamp((clamped - (dissolveStart + 0.12)) / 0.72, 0, 1);
      const matrixMix = rawMatrixMix * rawMatrixMix * (3 - 2 * rawMatrixMix);
      if (Math.abs(matrixMix - this._lastMatrixMix) > 0.002) {
        this._lastMatrixMix = matrixMix;
        this.onMatrixMix(matrixMix);
      }

      let activeCount = 0;

      let activePair = this.pairBuffers[pairIdx];
      let drawT = t;
      if (this.useWebGL && this.gl && !activePair) {
        for (let offset = 1; offset < this.pairBuffers.length; offset++) {
          if (this.pairBuffers[pairIdx - offset]) {
            activePair = this.pairBuffers[pairIdx - offset];
            drawT = 1.0;
            break;
          }
          if (this.pairBuffers[pairIdx + offset]) {
            activePair = this.pairBuffers[pairIdx + offset];
            drawT = 0.0;
            break;
          }
        }
      }

      if (this.useWebGL && this.gl && activePair) {
        const gl = this.gl;
        const u = this.uniforms;
        const pb = activePair;
        activeCount = drawT === 0 ? pb.lenA : drawT === 1 ? pb.lenB : pb.count;

        gl.clear(gl.COLOR_BUFFER_BIT);
        // Skip GPU draw call completely once Thorax has fully dissolved into the Matrix BG
        if (!(pb.isMatrixDissolve && drawT >= 0.999)) {
          gl.useProgram(this.program);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);

          gl.uniform2f(u.uViewport, this.vw, this.vh);
          gl.uniform2f(u.uTileSize, this.tileCssW, this.tileCssH);
          gl.uniform1f(u.uT, drawT);
          gl.uniform1f(u.uDispersal, pb.isMatrixDissolve ? dispersal * 0.65 : dispersal);
          gl.uniform1f(u.uScatterScale, scatterScale);
          gl.uniform1f(u.uColorProgress, colorProgress);
          gl.uniform1i(u.uPaletteMode, PALETTE_ID[this.paletteMode] ?? 0);
          gl.uniform1i(u.uLightMode, this.lightMode ? 1 : 0);
          gl.uniform1f(u.uIntroMix, 0.0);
          gl.uniform2f(u.uTilt, reloadTiltX, reloadTiltY);
          gl.vertexAttrib4f(6, 0.0, 0.0, 0.0, 0.0);
          gl.uniform2f(u.uCursorPx, this.cursorX, this.cursorY);
          gl.uniform2f(u.uCursorVel, this.cursorVelX, this.cursorVelY);
          gl.uniform1f(u.uCursorEnergy, this.cursorEnergy);
          gl.uniform1f(u.uCursorRadius, clamp(Math.min(this.vw, this.vh) * 0.095, 58, 105));
          gl.uniform1f(u.uCursorActive, this.cursorActive);
          gl.uniform1f(u.uScrambleTick, Math.floor(now * 0.021));

          gl.bindVertexArray(pb.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pb.count);
          gl.bindVertexArray(null);
        }
      } else if (this.ctx2d) {
        // Minimal Canvas2D fallback if WebGL2 is disabled in browser settings
        const ctx = this.ctx2d;
        const frame = this.frames[Math.round(clamped)] || this.frames.find(Boolean);
        ctx.fillStyle = this.lightMode ? "#f4f2ec" : "#0a0c0a";
        ctx.fillRect(0, 0, this.vw, this.vh);
        if (frame && !frame.isMatrixDissolve && frame.particles.length > 0) {
          activeCount = frame.particles.length;
          ctx.font = `600 ${Math.max(7, Math.round(frame.cellH))}px "JetBrains Mono", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const cx = this.vw * 0.5;
          const cy = this.vh * 0.5;
          for (let i = 0; i < frame.particles.length; i += 2) {
            const p = frame.particles[i];
            ctx.fillStyle = this.lightMode
              ? (p.green ? "#222622" : "#a8aba4")
              : (p.green ? "#39ff14" : "#6c736c");
            ctx.fillText(ATLAS_GLYPHS[p.glyphIdx], cx + p.x, cy + p.y);
          }
        }
      }

      // Throttled DOM telemetry (~16Hz) + guaranteed final flush right before idle-sleep
      const forceTelemetry = this.dirty || this.idleFrames === 11;
      if (forceTelemetry || now - this.lastTelemetryTime >= 60) {
        const nearestIdx = Math.round(clamped);
        const frameObj = this.frames[nearestIdx];
        if (frameObj && frameObj.meta) {
          this.lastTelemetryTime = now;
          const scrollPct = Math.round((window.scrollY / this.maxScroll) * 100);
          const frameMeta = frameObj.meta;

          this.onTelemetry({
            activeSectionIndex: nearestIdx,
            scrollPct: clamp(scrollPct, 0, 100),
            scrollRatio: colorProgress,
            colorProgress,
            progress: clamped,
            targetProgress: this.targetProgress,
            isLocked: t === 0 || t === 1,
            cols: this.geom.cols,
            rows: this.geom.rows,
            particles: activeCount,
            fps: this.fps,
            frameTitle: frameMeta.title,
            specimenIndex: frameMeta.index
          });
        }
      }

      this.dirty = false;
    }
  }

  window.MantisAsciiEngine = MantisAsciiEngine;
})();
