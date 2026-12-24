export const flashlightFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTexture;
  uniform vec2 uResolution;
  uniform float uMediaAspect;
  uniform vec2 uMouse;
  uniform vec2 uVelocity;
  uniform float uTension;
  uniform float uFlashlight;
  uniform float uFocus;
  uniform float uEntryReveal;
  uniform float uTime;

  const float PI = 3.14159265359;

  // Hash & 2D value noise
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // 4-octave FBM noise for organic liquid tear
  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      value += amp * noise(p);
      p = rot * p * 2.03 + vec2(17.1, 31.7);
      amp *= 0.48;
    }
    return value;
  }

  // Diagonal procedural rain streaks on glass
  float rainLayer(vec2 uv, float scale, float speed, float slant, float density) {
    vec2 st = uv;
    st.x += st.y * slant;
    st *= vec2(scale, scale * 0.16);
    float colId = floor(st.x);
    float colSeed = hash(vec2(colId, 13.7));
    st.y += uTime * speed * (0.75 + 0.5 * colSeed) + colSeed * 43.0;

    float cellId = floor(st.y);
    float cellSeed = hash(vec2(colId, cellId));

    vec2 local = fract(st);
    float xPos = 0.2 + 0.6 * hash(vec2(cellId, colId + 7.1));
    float width = mix(0.025, 0.06, cellSeed);
    float streakX = smoothstep(width, 0.0, abs(local.x - xPos));
    float streakY = smoothstep(0.0, 0.72, local.y) * smoothstep(1.0, 0.78, local.y);
    float exists = step(1.0 - density, cellSeed);

    return streakX * streakY * exists;
  }

  // object-cover mapping with subtle 2.5D zoom and mouse parallax
  vec2 computeMediaUv(vec2 screenUv, float screenAspect, vec2 mouse) {
    vec2 uv = screenUv - 0.5;
    if (screenAspect > uMediaAspect) {
      uv.y *= uMediaAspect / screenAspect;
    } else {
      uv.x *= screenAspect / uMediaAspect;
    }

    // Zoom slightly to prevent edge bleeding during parallax
    uv /= 1.045;
    uv += 0.5;

    // Subtle inverse parallax
    vec2 parallax = -(mouse - 0.5) * 0.014;
    return clamp(uv + parallax, 0.001, 0.999);
  }

  void main() {
    float screenAspect = max(uResolution.x / max(uResolution.y, 1.0), 0.1);
    vec2 uv = vUv;

    // Aspect-corrected distance from cursor/flashlight
    vec2 delta = uv - uMouse;
    vec2 deltaAspect = vec2(delta.x * screenAspect, delta.y);
    float dist = length(deltaAspect);

    // Media UV with cover fit + parallax
    vec2 mUv = computeMediaUv(uv, screenAspect, uMouse);

    // Compute organic FBM tear mask
    float maxRadius = length(vec2(screenAspect, 1.0)) * 1.18;
    float tensionCurve = smoothstep(0.0, 1.0, uTension);
    float n = fbm(deltaAspect * 3.1 + vec2(uTime * 0.18, -uTime * 0.14));
    float n2 = fbm(uv * vec2(screenAspect, 1.0) * 5.2 - vec2(uTime * 0.11, uTime * 0.2));
    float organic = mix(n, n2, 0.35);

    float warpStrength = 0.36 * sin(tensionCurve * PI);
    float tearField = dist / max(maxRadius, 0.001) + (organic - 0.5) * warpStrength;
    float tearSoftness = 0.055;

    // Strictly 0 at uTension = 0 and 1 at uTension = 1
    float rawTear = 1.0 - smoothstep(tensionCurve - tearSoftness, tensionCurve + tearSoftness, tearField);
    float tearMask = mix(0.0, rawTear, smoothstep(0.0, 0.03, uTension));
    tearMask = mix(tearMask, 1.0, smoothstep(0.97, 1.0, uTension));

    // Subtle dark bruised / damp ember ridge right along the tear crest
    float edgeBand = exp(-pow((tearField - tensionCurve) / 0.022, 2.0));
    float tearEdge = edgeBand * smoothstep(0.01, 0.08, uTension) * (1.0 - smoothstep(0.92, 0.99, uTension));

    // Subtle battery micro-flicker
    float flicker = 1.0
      + 0.018 * sin(uTime * 6.3)
      + 0.012 * sin(uTime * 17.1 + 1.4)
      + 0.008 * sin(uTime * 31.7 + 0.5);

    // Flashlight cone (tightens slightly when focused on a memory)
    float outerRadius = mix(0.56, 0.42, uFocus);
    float innerRadius = mix(0.11, 0.085, uFocus);
    float core = 1.0 - smoothstep(0.0, innerRadius * 1.45, dist);
    float penumbra = 1.0 - smoothstep(innerRadius * 0.65, outerRadius, dist);
    float beamShape = (penumbra * 0.82 + core * 0.58) * flicker;
    float beamMask = clamp(beamShape, 0.0, 1.25) * uFlashlight;

    // Directional chromatic aberration (tightly bounded near beam edge & tear crest)
    float speed = clamp(length(uVelocity) * 18.0, 0.0, 1.0);
    float caZone = clamp(smoothstep(0.08, 0.42, dist) * (1.0 - smoothstep(0.45, 0.72, dist)) * uFlashlight + tearEdge * 1.2, 0.0, 1.0);
    vec2 caDir = length(uVelocity) > 0.0005 ? normalize(uVelocity) : (dist > 0.001 ? normalize(deltaAspect) : vec2(1.0, 0.0));
    float caAmount = (0.0006 + 0.0032 * speed + 0.0022 * tearEdge) * caZone;

    vec2 rUv = clamp(mUv + caDir * caAmount, 0.001, 0.999);
    vec2 bUv = clamp(mUv - caDir * caAmount, 0.001, 0.999);

    vec3 videoCol;
    videoCol.r = texture2D(uTexture, rUv).r;
    videoCol.g = texture2D(uTexture, mUv).g;
    videoCol.b = texture2D(uTexture, bUv).b;

    // Layer A: Calm golden window with gentle filmic contrast
    vec3 layerA = videoCol;
    layerA = pow(max(layerA, vec3(0.0)), vec3(1.06)) * 1.05;
    layerA *= vec3(1.04, 1.00, 0.94);

    // Layer B: Procedural cold Seattle decay
    float luma = dot(videoCol, vec3(0.2126, 0.7152, 0.0722));
    vec3 desat = mix(videoCol, vec3(luma), 0.78);
    // Petroleum / slate shadows (#1B2B2D) and damp cool-gray midtones
    vec3 shadowTint = vec3(0.106, 0.169, 0.176);
    vec3 midTint = vec3(0.44, 0.54, 0.56);
    vec3 grade = mix(shadowTint, midTint, smoothstep(0.03, 0.78, luma));
    vec3 layerB = mix(desat * vec3(0.68, 0.80, 0.84), desat * grade * 1.75, 0.55);
    layerB = pow(max(layerB, vec3(0.0)), vec3(1.18)) * 0.84;

    // Two layers of diagonal procedural rain on glass
    float r1 = rainLayer(vec2(uv.x * screenAspect, uv.y), 24.0, 1.65, 0.16, 0.24);
    float r2 = rainLayer(vec2(uv.x * screenAspect, uv.y) + vec2(3.7, 1.3), 42.0, 2.35, 0.18, 0.18);
    float rain = clamp(r1 * 0.75 + r2 * 0.55, 0.0, 1.0);
    float rainVis = tearMask * (0.14 + 0.86 * clamp(beamMask, 0.0, 1.0));
    vec3 rainColor = vec3(0.66, 0.79, 0.81);
    layerB += rainColor * rain * 0.24 * rainVis;

    // Blend realities via organic tear
    vec3 sceneCol = mix(layerA, layerB, tearMask);

    // Subtle dark bruised / damp ember ridge at tear boundary
    vec3 ridgeDark = vec3(0.025, 0.035, 0.038);
    vec3 ridgeEmber = vec3(0.26, 0.17, 0.11);
    sceneCol = mix(sceneCol, ridgeDark, tearEdge * 0.72);
    sceneCol += ridgeEmber * pow(tearEdge, 2.4) * 0.22 * (0.4 + 0.6 * organic);

    // Flashlight color temperature (warm tungsten in A -> cool mist in B)
    vec3 tintA = vec3(1.0, 0.957, 0.863); // #FFF4DC
    vec3 tintB = vec3(0.812, 0.890, 0.875); // #CFE3DF
    vec3 beamTint = mix(tintA, tintB, tearMask);

    // Ambient baseline (~6-8% so silhouettes always invite exploration, never dead #000000)
    float ambientActive = mix(0.062, 0.052, tearMask);
    float entryAmbient = 0.085;
    float ambient = mix(entryAmbient, ambientActive, uEntryReveal);

    float lightGain = mix(1.22, 1.48, uFocus);
    vec3 lit = sceneCol * (ambient + beamMask * beamTint * lightGain * uEntryReveal);

    // Gentle volumetric tungsten bloom near the flashlight hotspot
    float hotspot = exp(-dist * dist * mix(18.0, 26.0, uFocus)) * uFlashlight * uEntryReveal;
    lit += beamTint * hotspot * mix(0.055, 0.095, uFocus);

    // Pulsing fungal corner vignette when uTension > 0.6
    float cornerDist = length((uv - 0.5) * vec2(1.18, 1.25));
    float fungalTension = smoothstep(0.58, 1.0, uTension);
    float fungalNoise = fbm(uv * vec2(screenAspect, 1.0) * 6.0 + vec2(0.0, uTime * 0.12));
    float pulse = 0.85 + 0.15 * sin(uTime * 1.4);
    float fungalVignette = smoothstep(0.32, 0.95, cornerDist + (fungalNoise - 0.5) * 0.28) * fungalTension * pulse;
    lit *= (1.0 - fungalVignette * 0.62);

    // Classic gentle theater vignette
    float baseVig = 1.0 - smoothstep(0.45, 1.08, length(uv - 0.5) * 1.15);
    lit *= mix(0.72, 1.0, baseVig);

    // Subtle 35mm film grain
    float grain = (hash(uv * uResolution + fract(uTime * 43.17) * 100.0) - 0.5) * 0.032;
    lit += grain;

    // Gentle floor to keep deep shadow rich (#030404)
    lit = max(lit, vec3(0.012, 0.015, 0.016));

    gl_FragColor = vec4(lit, 1.0);
  }
`;
