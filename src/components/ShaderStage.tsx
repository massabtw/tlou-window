"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { flashlightVertexShader } from "@/shaders/flashlight.vert";
import { flashlightFragmentShader } from "@/shaders/flashlight.frag";
import { MEMORIES, mediaToScreenUV, type MemoryPoint } from "@/data/memories";
import type { SpatialAudioEngine } from "@/lib/SpatialAudioEngine";

export interface ShaderStageProps {
  entered: boolean;
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  audioEngine: SpatialAudioEngine | null;
  onActiveMemoryChange: (
    memory: MemoryPoint | null,
    position: { x: number; y: number } | null
  ) => void;
  onDiscoverMemory: (memoryId: string) => void;
  onTensionRegimeChange: (isTense: boolean) => void;
  onFirstTear: () => void;
  onTensionLockChange: (locked: boolean) => void;
}

const SPORE_COUNT = 132;
const MEDIA_ASPECT = 16 / 9;
const DISCOVER_ENTER_DIST = 0.11;
const DISCOVER_EXIT_DIST = 0.14;
const DWELL_THRESHOLD_SEC = 0.85;

const sporeVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aBlur;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uMediaAspect;
  uniform vec2 uMouse;
  uniform float uTension;
  uniform float uFlashlight;
  uniform float uEntryReveal;
  uniform float uDpr;

  varying float vAlpha;
  varying float vBlur;
  varying float vTension;

  void main() {
    float screenAspect = max(uResolution.x / max(uResolution.y, 1.0), 0.1);

    // Gentle sinusoidal turbulence in media space
    vec2 mPos = position.xy;
    float speed = mix(0.22, 0.42, uTension);
    float t = uTime * speed + aSeed * 62.83;
    mPos.x += sin(t * 0.65 + aSeed * 19.0) * 0.018 + cos(t * 0.27) * 0.009;
    mPos.y += cos(t * 0.52 + aSeed * 13.0) * 0.022 + sin(t * 0.31) * 0.011;

    // Slight downward drift in Layer B (spores sinking in damp air)
    if (uTension > 0.01) {
      mPos.y -= mod(uTime * 0.012 * (0.4 + fract(aSeed * 7.3)) * uTension, 1.2) - 0.6;
      mPos.y = mod(mPos.y + 0.05, 1.1) - 0.05;
    }

    // Apply inverse parallax matching flashlight shader
    vec2 parallax = -(uMouse - 0.5) * 0.014;
    vec2 centered = (mPos - parallax - 0.5) * 1.045;

    if (screenAspect > uMediaAspect) {
      centered.y /= uMediaAspect / screenAspect;
    } else {
      centered.x /= screenAspect / uMediaAspect;
    }

    vec2 screenUv = centered + 0.5;

    // Aspect-corrected distance to flashlight beam center
    vec2 delta = screenUv - uMouse;
    vec2 deltaAspect = vec2(delta.x * screenAspect, delta.y);
    float d = length(deltaAspect);

    // Magic rule: almost invisible in dark, lit by inverse-square falloff inside cone
    float glow = 1.0 / (1.0 + d * d * 26.0);
    float beamLit = smoothstep(0.58, 0.08, d);
    float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + fract(aSeed * 11.7) * 1.8) + aSeed * 40.0);

    float densityBoost = mix(1.0, 1.32, uTension);
    float alpha = (0.04 + glow * 0.92 * beamLit) * twinkle * uFlashlight * uEntryReveal * densityBoost;
    // Softly attenuate particles far outside viewport
    vAlpha = clamp(alpha, 0.0, 0.95);
    vBlur = aBlur;
    vTension = uTension;

    vec2 clipPos = screenUv * 2.0 - 1.0;
    gl_Position = vec4(clipPos, 0.0, 1.0);
    gl_PointSize = aSize * uDpr * mix(1.0, 1.22, aBlur) * mix(1.0, 1.18, uTension);
  }
`;

const sporeFragmentShader = /* glsl */ `
  precision highp float;

  varying float vAlpha;
  varying float vBlur;
  varying float vTension;

  void main() {
    if (vAlpha < 0.004) discard;
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;

    float edge = mix(0.28, 0.0, vBlur);
    float circle = 1.0 - smoothstep(edge, 1.0, d);
    circle = pow(circle, mix(1.4, 2.3, vBlur));

    // Warm golden dust in Layer A -> cool pale greenish spores in Layer B
    vec3 warmDust = vec3(0.969, 0.875, 0.690); // #F7DFB0
    vec3 coldSpore = vec3(0.718, 0.839, 0.784); // #B7D6C8
    vec3 color = mix(warmDust, coldSpore, vTension);

    gl_FragColor = vec4(color, circle * vAlpha * 0.82);
  }
`;

export function ShaderStage({
  entered,
  flashlightOn,
  onToggleFlashlight,
  audioEngine,
  onActiveMemoryChange,
  onDiscoverMemory,
  onTensionRegimeChange,
  onFirstTear,
  onTensionLockChange,
}: ShaderStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Refs for frame-loop reading without triggering React re-renders
  const enteredRef = useRef(entered);
  const flashlightOnRef = useRef(flashlightOn);
  const audioRef = useRef(audioEngine);
  const callbacksRef = useRef({
    onToggleFlashlight,
    onActiveMemoryChange,
    onDiscoverMemory,
    onTensionRegimeChange,
    onFirstTear,
    onTensionLockChange,
  });

  useEffect(() => {
    enteredRef.current = entered;
  }, [entered]);

  useEffect(() => {
    flashlightOnRef.current = flashlightOn;
  }, [flashlightOn]);

  useEffect(() => {
    audioRef.current = audioEngine;
  }, [audioEngine]);

  useEffect(() => {
    callbacksRef.current = {
      onToggleFlashlight,
      onActiveMemoryChange,
      onDiscoverMemory,
      onTensionRegimeChange,
      onFirstTear,
      onTensionLockChange,
    };
  }, [
    onToggleFlashlight,
    onActiveMemoryChange,
    onDiscoverMemory,
    onTensionRegimeChange,
    onFirstTear,
    onTensionLockChange,
  ]);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Re-ensure video playback when user clicks "Entrar com fones"
  useEffect(() => {
    if (entered && videoRef.current && videoRef.current.paused) {
      void videoRef.current.play().catch(() => {});
    }
  }, [entered]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Setup HTML5 Video Texture
    const video = document.createElement("video");
    video.src = "/media/window-loop.mp4";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";
    video.setAttribute("playsinline", "true");
    video.setAttribute("muted", "true");
    videoRef.current = video;

    void video.play().catch(() => {
      // Some browsers wait for user gesture; retried on enter
    });

    const videoTexture = new THREE.VideoTexture(video);
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.format = THREE.RGBAFormat;
    // Keep rich filmic blacks without double-gamma washout
    videoTexture.colorSpace = THREE.NoColorSpace;
    videoTexture.generateMipmaps = false;

    let mediaAspect = MEDIA_ASPECT;
    const handleLoadedMeta = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        mediaAspect = video.videoWidth / video.videoHeight;
        quadMaterial.uniforms.uMediaAspect.value = mediaAspect;
        sporeMaterial.uniforms.uMediaAspect.value = mediaAspect;
      }
    };
    video.addEventListener("loadedmetadata", handleLoadedMeta);

    // 2. Setup Pure Three.js Scene + Orthographic Camera + WebGLRenderer
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
      stencil: false,
      depth: false,
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x030404, 1);
    container.appendChild(renderer.domElement);

    // 3. Fullscreen Quad Shader
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMaterial = new THREE.ShaderMaterial({
      vertexShader: flashlightVertexShader,
      fragmentShader: flashlightFragmentShader,
      uniforms: {
        uTexture: { value: videoTexture },
        uResolution: {
          value: new THREE.Vector2(window.innerWidth, window.innerHeight),
        },
        uMediaAspect: { value: mediaAspect },
        uMouse: { value: new THREE.Vector2(0.55, 0.5) },
        uVelocity: { value: new THREE.Vector2(0, 0) },
        uTension: { value: 0.0 },
        uFlashlight: { value: 0.0 },
        uFocus: { value: 0.0 },
        uEntryReveal: { value: 0.1 },
        uTime: { value: 0.0 },
      },
      depthWrite: false,
      depthTest: false,
    });

    const quadMesh = new THREE.Mesh(quadGeo, quadMaterial);
    scene.add(quadMesh);

    // 4. Reactive Spores (THREE.Points)
    const sporeGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(SPORE_COUNT * 3);
    const sizes = new Float32Array(SPORE_COUNT);
    const seeds = new Float32Array(SPORE_COUNT);
    const blurs = new Float32Array(SPORE_COUNT);

    for (let i = 0; i < SPORE_COUNT; i++) {
      // ~20% of spores subtly cluster around memory points (diegetic cue)
      if (i < Math.floor(SPORE_COUNT * 0.22)) {
        const mem = MEMORIES[i % MEMORIES.length];
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.015 + Math.random() * 0.055;
        positions[i * 3] = mem.mediaX + Math.cos(angle) * radius;
        positions[i * 3 + 1] = 1 - mem.mediaY + Math.sin(angle) * radius;
      } else {
        positions[i * 3] = Math.random();
        positions[i * 3 + 1] = Math.random();
      }
      positions[i * 3 + 2] = 0;
      // Sizes 1.2px to 4.4px with occasional larger bokeh specks
      sizes[i] = Math.random() < 0.18 ? 3.2 + Math.random() * 2.1 : 1.3 + Math.random() * 2.2;
      seeds[i] = Math.random();
      blurs[i] = Math.random() < 0.35 ? 0.55 + Math.random() * 0.45 : Math.random() * 0.4;
    }

    sporeGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    sporeGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    sporeGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    sporeGeo.setAttribute("aBlur", new THREE.BufferAttribute(blurs, 1));

    const sporeMaterial = new THREE.ShaderMaterial({
      vertexShader: sporeVertexShader,
      fragmentShader: sporeFragmentShader,
      uniforms: {
        uTime: { value: 0.0 },
        uResolution: {
          value: new THREE.Vector2(window.innerWidth, window.innerHeight),
        },
        uMediaAspect: { value: mediaAspect },
        uMouse: { value: new THREE.Vector2(0.55, 0.5) },
        uTension: { value: 0.0 },
        uFlashlight: { value: 0.0 },
        uEntryReveal: { value: 0.1 },
        uDpr: { value: dpr },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    const spores = new THREE.Points(sporeGeo, sporeMaterial);
    scene.add(spores);

    // 5. Mutable simulation state (no React re-renders per frame)
    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let targetMouseX = 0.55;
    let targetMouseY = 0.5;
    let smoothMouseX = 0.55;
    let smoothMouseY = 0.5;
    let velX = 0;
    let velY = 0;

    let pointerDown = false;
    let spaceDown = false;
    let tension = 0;
    let tensionLocked = false;
    let firstTearSent = false;
    let flashlightLevel = 0;
    let entryReveal = 0.1;
    let focusLevel = 0;
    let elapsedTime = 0;

    let hoveredMemoryId: string | null = null;
    let dwellSec = 0;
    let activeMemoryId: string | null = null;
    let lastTensionRegime = false;
    const discoveredSet = new Set<string>();

    // Pointer / Keyboard Handlers
    const updatePointerTarget = (clientX: number, clientY: number) => {
      targetMouseX = Math.max(0, Math.min(1, clientX / Math.max(viewportW, 1)));
      // Convert DOM top-left Y to WebGL bottom-left Y
      targetMouseY = Math.max(0, Math.min(1, 1 - clientY / Math.max(viewportH, 1)));
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointerTarget(e.clientX, e.clientY);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!enteredRef.current) return;
      if (e.button === 2) return; // Right click handled via contextmenu
      updatePointerTarget(e.clientX, e.clientY);
      pointerDown = true;
      if (!firstTearSent) {
        firstTearSent = true;
        callbacksRef.current.onFirstTear();
      }
    };

    const handlePointerUp = () => {
      pointerDown = false;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (!enteredRef.current) return;
      e.preventDefault();
      callbacksRef.current.onToggleFlashlight();
    };

    const handleDoubleClick = (e: MouseEvent) => {
      if (!enteredRef.current) return;
      if (e.button !== 0) return;
      tensionLocked = !tensionLocked;
      callbacksRef.current.onTensionLockChange(tensionLocked);
      if (tensionLocked && !firstTearSent) {
        firstTearSent = true;
        callbacksRef.current.onFirstTear();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!enteredRef.current) return;
      if (e.repeat) return;

      if (e.code === "Space") {
        e.preventDefault();
        spaceDown = true;
        if (!firstTearSent) {
          firstTearSent = true;
          callbacksRef.current.onFirstTear();
        }
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        callbacksRef.current.onToggleFlashlight();
      } else if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        tensionLocked = !tensionLocked;
        callbacksRef.current.onTensionLockChange(tensionLocked);
        if (tensionLocked && !firstTearSent) {
          firstTearSent = true;
          callbacksRef.current.onFirstTear();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceDown = false;
      }
    };

    const handleBlur = () => {
      pointerDown = false;
      spaceDown = false;
    };

    const handleResize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(viewportW, viewportH);
      quadMaterial.uniforms.uResolution.value.set(viewportW, viewportH);
      sporeMaterial.uniforms.uResolution.value.set(viewportW, viewportH);
      sporeMaterial.uniforms.uDpr.value = nextDpr;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointermove", handlePointerMove);
    domEl.addEventListener("pointerdown", handlePointerDown);
    domEl.addEventListener("contextmenu", handleContextMenu);
    domEl.addEventListener("dblclick", handleDoubleClick);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("resize", handleResize);

    // 6. Main 60fps Loop
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsedTime += dt;

      // Smooth cursor inertia (frame-rate independent ~0.085 at 60fps)
      const mouseLerp = 1 - Math.pow(1 - 0.085, dt * 60);
      const prevX = smoothMouseX;
      const prevY = smoothMouseY;
      smoothMouseX += (targetMouseX - smoothMouseX) * mouseLerp;
      smoothMouseY += (targetMouseY - smoothMouseY) * mouseLerp;

      const instVx = (smoothMouseX - prevX) / dt;
      const instVy = (smoothMouseY - prevY) / dt;
      const velLerp = 1 - Math.pow(1 - 0.14, dt * 60);
      velX += (instVx * 0.045 - velX) * velLerp;
      velY += (instVy * 0.045 - velY) * velLerp;

      // Entry reveal ramp (0.1 during EntryVeil -> 1.0 after entering)
      const targetReveal = enteredRef.current ? 1.0 : 0.1;
      const revealLerp = 1 - Math.pow(1 - 0.04, dt * 60);
      entryReveal += (targetReveal - entryReveal) * revealLerp;

      // Flashlight smooth power toggle
      const targetFlash = enteredRef.current && flashlightOnRef.current ? 1.0 : 0.0;
      const flashLerp = 1 - Math.pow(1 - 0.18, dt * 60);
      flashlightLevel += (targetFlash - flashlightLevel) * flashLerp;

      // Tension physics (hold to tear, release to heal, or lock with double-click / L)
      const holdingTear = enteredRef.current && (pointerDown || spaceDown);
      if (holdingTear || tensionLocked) {
        const rate = tension > 0.35 ? 0.78 : 0.55;
        tension = Math.min(1.0, tension + rate * dt);
      } else {
        tension = Math.max(0.0, tension - 0.28 * dt);
      }

      const isTense = tension >= 0.45;
      if (isTense !== lastTensionRegime) {
        lastTensionRegime = isTense;
        callbacksRef.current.onTensionRegimeChange(isTense);
      }

      // Memory discovery dwell detection (waits until veil mostly dissolved, uses aspect-corrected distance)
      let focusTarget = 0.0;
      if (
        enteredRef.current &&
        entryReveal > 0.85 &&
        flashlightOnRef.current &&
        flashlightLevel > 0.5
      ) {
        const screenAspect = Math.max(viewportW / Math.max(viewportH, 1), 0.1);
        const mouseTopX = smoothMouseX;
        const mouseTopY = 1 - smoothMouseY;

        let closest: {
          mem: MemoryPoint;
          dist: number;
          pos: { x: number; y: number };
        } | null = null;

        for (const mem of MEMORIES) {
          const pos = mediaToScreenUV(
            mem.mediaX,
            mem.mediaY,
            viewportW,
            viewportH,
            mediaAspect
          );
          const dx = (mouseTopX - pos.x) * screenAspect;
          const dy = mouseTopY - pos.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (!closest || dist < closest.dist) {
            closest = { mem, dist, pos };
          }
        }

        const activeDistLimit =
          closest && closest.mem.id === hoveredMemoryId
            ? DISCOVER_EXIT_DIST
            : DISCOVER_ENTER_DIST;

        if (closest && closest.dist < activeDistLimit) {
          if (hoveredMemoryId !== closest.mem.id) {
            hoveredMemoryId = closest.mem.id;
            dwellSec = 0;
          } else {
            dwellSec += dt;
          }

          if (dwellSec >= DWELL_THRESHOLD_SEC) {
            focusTarget = 1.0;
            if (activeMemoryId !== closest.mem.id) {
              activeMemoryId = closest.mem.id;
              if (!discoveredSet.has(closest.mem.id)) {
                discoveredSet.add(closest.mem.id);
                callbacksRef.current.onDiscoverMemory(closest.mem.id);
              }
              audioRef.current?.playMemoryResonance(
                tension >= 0.45,
                closest.pos.x,
                closest.mem.id
              );
              callbacksRef.current.onActiveMemoryChange(closest.mem, closest.pos);
            }
          }
        } else {
          hoveredMemoryId = null;
          dwellSec = 0;
          if (activeMemoryId !== null) {
            activeMemoryId = null;
            callbacksRef.current.onActiveMemoryChange(null, null);
          }
        }
      } else {
        hoveredMemoryId = null;
        dwellSec = 0;
        if (activeMemoryId !== null) {
          activeMemoryId = null;
          callbacksRef.current.onActiveMemoryChange(null, null);
        }
      }

      const focusLerp = 1 - Math.pow(1 - 0.08, dt * 60);
      focusLevel += (focusTarget - focusLevel) * focusLerp;

      // Update spatial audio engine
      if (enteredRef.current && audioRef.current) {
        audioRef.current.update({
          tension,
          mouseX: smoothMouseX,
          flashlightOn: flashlightOnRef.current,
        });
      }

      // Push uniforms
      quadMaterial.uniforms.uMouse.value.set(smoothMouseX, smoothMouseY);
      quadMaterial.uniforms.uVelocity.value.set(velX, velY);
      quadMaterial.uniforms.uTension.value = tension;
      quadMaterial.uniforms.uFlashlight.value = flashlightLevel;
      quadMaterial.uniforms.uFocus.value = focusLevel;
      quadMaterial.uniforms.uEntryReveal.value = entryReveal;
      quadMaterial.uniforms.uTime.value = elapsedTime;

      sporeMaterial.uniforms.uMouse.value.set(smoothMouseX, smoothMouseY);
      sporeMaterial.uniforms.uTension.value = tension;
      sporeMaterial.uniforms.uFlashlight.value = flashlightLevel;
      sporeMaterial.uniforms.uEntryReveal.value = entryReveal;
      sporeMaterial.uniforms.uTime.value = elapsedTime;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    // 7. StrictMode-safe disposal
    return () => {
      window.cancelAnimationFrame(rafId);

      domEl.removeEventListener("pointermove", handlePointerMove);
      domEl.removeEventListener("pointerdown", handlePointerDown);
      domEl.removeEventListener("contextmenu", handleContextMenu);
      domEl.removeEventListener("dblclick", handleDoubleClick);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("resize", handleResize);
      video.removeEventListener("loadedmetadata", handleLoadedMeta);

      video.pause();
      video.removeAttribute("src");
      video.load();
      videoRef.current = null;

      videoTexture.dispose();
      quadGeo.dispose();
      quadMaterial.dispose();
      sporeGeo.dispose();
      sporeMaterial.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-0 h-dvh w-screen overflow-hidden touch-none select-none ${
        entered ? "cursor-none" : "cursor-default"
      }`}
      aria-label="Janela interativa de The Last of Us"
    />
  );
}
