"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EntryVeil } from "@/components/EntryVeil";
import { MemoryWhisper } from "@/components/MemoryWhisper";
import { ShaderStage } from "@/components/ShaderStage";
import { MEMORIES, type MemoryPoint } from "@/data/memories";
import { SpatialAudioEngine } from "@/lib/SpatialAudioEngine";

export default function Home() {
  const audioRef = useRef<SpatialAudioEngine | null>(null);

  const [audioEngine, setAudioEngine] = useState<SpatialAudioEngine | null>(null);
  const [entered, setEntered] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [muted, setMuted] = useState(false);
  const [isTense, setIsTense] = useState(false);
  const [tensionLocked, setTensionLocked] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);

  const [activeMemory, setActiveMemory] = useState<MemoryPoint | null>(null);
  const [activePosition, setActivePosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  // Diegetic hint auto-hides ~7s after entering
  useEffect(() => {
    if (!entered) return;
    const showTimer = window.setTimeout(() => setHintVisible(true), 600);
    const hideTimer = window.setTimeout(() => setHintVisible(false), 7600);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [entered]);

  const handleEnter = useCallback(() => {
    if (entered) return;
    setEntered(true);

    let engine = audioRef.current;
    if (!engine) {
      engine = new SpatialAudioEngine();
      audioRef.current = engine;
      setAudioEngine(engine);
    }

    void engine.unlock().then(() => {
      engine?.playFlashlightToggle(true, 0.55);
    });
  }, [entered]);

  const handleToggleFlashlight = useCallback(() => {
    setFlashlightOn((prev) => {
      const next = !prev;
      audioRef.current?.playFlashlightToggle(next, 0.5);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleActiveMemoryChange = useCallback(
    (memory: MemoryPoint | null, position: { x: number; y: number } | null) => {
      if (memory && position) {
        setActiveMemory(memory);
        setActivePosition(position);
      } else {
        setActiveMemory(null);
      }
    },
    []
  );

  const handleDiscoverMemory = useCallback((memoryId: string) => {
    setDiscoveredIds((prev) =>
      prev.includes(memoryId) ? prev : [...prev, memoryId]
    );
  }, []);

  const handleTensionRegimeChange = useCallback((tense: boolean) => {
    setIsTense(tense);
  }, []);

  const handleFirstTear = useCallback(() => {
    setHintVisible(false);
  }, []);

  const handleTensionLockChange = useCallback((locked: boolean) => {
    setTensionLocked(locked);
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#030404]">
      {/* Live WebGL 2.5D Shader + Reactive Spores Stage */}
      <ShaderStage
        entered={entered}
        flashlightOn={flashlightOn}
        onToggleFlashlight={handleToggleFlashlight}
        audioEngine={audioEngine}
        onActiveMemoryChange={handleActiveMemoryChange}
        onDiscoverMemory={handleDiscoverMemory}
        onTensionRegimeChange={handleTensionRegimeChange}
        onFirstTear={handleFirstTear}
        onTensionLockChange={handleTensionLockChange}
      />

      {/* Organic Entry Veil */}
      <EntryVeil visible={!entered} onEnter={handleEnter} />

      {/* Whispered Memory (single, borderless, edge-safe) */}
      <MemoryWhisper
        memory={activeMemory}
        position={activePosition}
        isTense={isTense}
        visible={entered && flashlightOn && activeMemory !== null}
      />

      {/* Top-left: 4 minimal discovery hairlines (zero text/numbers) */}
      <div
        className={`fixed top-6 left-7 z-30 flex items-center gap-2.5 pointer-events-none transition-opacity duration-[1200ms] ${
          entered ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden="true"
      >
        {MEMORIES.map((mem) => {
          const found = discoveredIds.includes(mem.id);
          return (
            <span
              key={mem.id}
              className="block w-px h-3 transition-all duration-[900ms]"
              style={{
                backgroundColor: found
                  ? isTense
                    ? "rgba(207, 227, 223, 0.85)"
                    : "rgba(255, 244, 220, 0.85)"
                  : "rgba(234, 230, 223, 0.18)",
                boxShadow: found
                  ? isTense
                    ? "0 0 8px rgba(183, 214, 200, 0.55)"
                    : "0 0 8px rgba(255, 244, 220, 0.45)"
                  : "none",
              }}
            />
          );
        })}
      </div>

      {/* Top-right: only two borderless minimal icons (audio + flashlight) */}
      <div
        className={`fixed top-5 right-6 z-30 flex items-center gap-4 transition-opacity duration-[1200ms] ${
          entered ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={handleToggleFlashlight}
          aria-label={flashlightOn ? "Apagar lanterna" : "Acender lanterna"}
          title={flashlightOn ? "Apagar lanterna (F)" : "Acender lanterna (F)"}
          className="cursor-pointer bg-transparent border-0 p-1.5 text-[#EAE6DF] opacity-35 transition-opacity duration-300 hover:opacity-90 focus:outline-none focus-visible:opacity-90"
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {flashlightOn ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v3" />
                <path d="M12 19v3" />
                <path d="M4.93 4.93l2.12 2.12" />
                <path d="M16.95 16.95l2.12 2.12" />
                <path d="M2 12h3" />
                <path d="M19 12h3" />
                <path d="M4.93 19.07l2.12-2.12" />
                <path d="M16.95 7.05l2.12-2.12" />
              </>
            ) : (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M4 4l16 16" />
              </>
            )}
          </svg>
        </button>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? "Ativar som" : "Silenciar som"}
          title={muted ? "Ativar som" : "Silenciar som"}
          className="cursor-pointer bg-transparent border-0 p-1.5 text-[#EAE6DF] opacity-35 transition-opacity duration-300 hover:opacity-90 focus:outline-none focus-visible:opacity-90"
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            {muted ? (
              <>
                <path d="M22 9l-6 6" />
                <path d="M16 9l6 6" />
              </>
            ) : (
              <>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Diegetic whisper hint at bottom center (auto-hides after ~7s or first tear) */}
      <div
        className={`fixed bottom-7 left-1/2 -translate-x-1/2 z-30 pointer-events-none whitespace-nowrap px-4 transition-opacity duration-[1200ms] ease-out ${
          hintVisible ? "opacity-55" : "opacity-0"
        }`}
        aria-hidden={!hintVisible}
      >
        <p className="font-serif italic text-xs md:text-sm tracking-[0.06em] text-[#EAE6DF]/90">
          Mova a luz · Segure o clique para rasgar · F para apagar · L para travar
        </p>
      </div>

      {/* Ultra-subtle lock breath mark (only while locked in Seattle, zero text/box) */}
      {entered && tensionLocked && (
        <span
          className="fixed bottom-7 right-7 z-30 pointer-events-none block h-1 w-1 rounded-full bg-[#CFE3DF]/45 animate-pulse"
          aria-hidden="true"
        />
      )}
    </main>
  );
}
