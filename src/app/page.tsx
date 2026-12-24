"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EntryVeil } from "@/components/EntryVeil";
import { EpilogueOverlay } from "@/components/EpilogueOverlay";
import { MemoryJournalOverlay } from "@/components/MemoryJournalOverlay";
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

  const [activeMemory, setActiveMemory] = useState<MemoryPoint | null>(null);
  const [activePosition, setActivePosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [journalMemory, setJournalMemory] = useState<MemoryPoint | null>(null);
  const [epilogueReady, setEpilogueReady] = useState(false);
  const [epilogueOpen, setEpilogueOpen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const overlayOpen = !entered || journalMemory !== null || epilogueOpen;
  const allDiscovered = discoveredIds.length === MEMORIES.length;

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  // Reveal "Ler o final" link ~2.2s after discovering the 4th memory
  useEffect(() => {
    if (!allDiscovered) {
      setEpilogueReady(false);
      return;
    }
    const timer = window.setTimeout(() => setEpilogueReady(true), 2200);
    return () => window.clearTimeout(timer);
  }, [allDiscovered]);

  // Keyboard shortcuts 1–4 open already-discovered chapters in the journal overlay
  useEffect(() => {
    if (!entered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= "1" && e.key <= "4") {
        const idx = Number(e.key) - 1;
        const mem = MEMORIES[idx];
        if (mem && discoveredIds.includes(mem.id)) {
          e.preventDefault();
          setEpilogueOpen(false);
          setJournalMemory((prev) => (prev?.id === mem.id ? null : mem));
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entered, discoveredIds]);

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

  const handleTensionLockChange = useCallback((locked: boolean) => {
    setTensionLocked(locked);
  }, []);

  const handleOpenJournal = useCallback(
    (mem: MemoryPoint) => {
      if (!discoveredIds.includes(mem.id)) return;
      setEpilogueOpen(false);
      setJournalMemory(mem);
    },
    [discoveredIds]
  );

  const handleRestart = useCallback(() => {
    setEpilogueOpen(false);
    setEpilogueReady(false);
    setJournalMemory(null);
    setDiscoveredIds([]);
    setActiveMemory(null);
    setActivePosition(null);
    setIsTense(false);
    setTensionLocked(false);
    setFlashlightOn(true);
    setResetSignal((n) => n + 1);
    setEntered(false);
  }, []);

  const hintOpacityClass = useMemo(() => {
    if (overlayOpen) return "opacity-0";
    // Persistent hint: stays 60% until 1st discovery, then softens to 25% (never 0%)
    return discoveredIds.length === 0 ? "opacity-60" : "opacity-25";
  }, [overlayOpen, discoveredIds.length]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#030404]">
      {/* Live WebGL 2.5D Shader + Reactive Spores + Diegetic Memory Glints */}
      <ShaderStage
        entered={entered}
        flashlightOn={flashlightOn}
        overlayOpen={overlayOpen}
        discoveredIds={discoveredIds}
        resetSignal={resetSignal}
        onToggleFlashlight={handleToggleFlashlight}
        audioEngine={audioEngine}
        onActiveMemoryChange={handleActiveMemoryChange}
        onDiscoverMemory={handleDiscoverMemory}
        onTensionRegimeChange={handleTensionRegimeChange}
        onTensionLockChange={handleTensionLockChange}
      />

      {/* Organic Entry Veil with official TLOU logo */}
      <EntryVeil visible={!entered} onEnter={handleEnter} />

      {/* Editorial Memory Whisper (live A/B switch while holding click) */}
      <MemoryWhisper
        memory={activeMemory}
        position={activePosition}
        isTense={isTense}
        visible={entered && flashlightOn && !overlayOpen && activeMemory !== null}
      />

      {/* Top-left: live world state + clickable 1–4 journal markers */}
      <div
        className={`fixed top-5 left-6 z-30 flex flex-col gap-2 transition-opacity duration-[900ms] md:top-6 md:left-7 ${
          entered && !epilogueOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <span
          className="font-display text-[10px] font-normal uppercase tracking-[0.28em] transition-colors duration-700 md:text-[11px]"
          style={{ color: isTense ? "#9EC4C1" : "#E8CFA0" }}
        >
          {isTense ? "Seattle · Luto" : "Jackson · Memória"}
        </span>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            {MEMORIES.map((mem) => {
              const found = discoveredIds.includes(mem.id);
              return (
                <button
                  key={mem.id}
                  type="button"
                  disabled={!found}
                  onClick={() => handleOpenJournal(mem)}
                  title={found ? `${mem.chapterRoman} · ${mem.title}` : "Memória oculta"}
                  aria-label={
                    found
                      ? `Abrir memória ${mem.chapterRoman}: ${mem.title}`
                      : `Memória ${mem.chapterRoman} ainda não descoberta`
                  }
                  className={`flex items-center justify-center border-0 bg-transparent px-1 py-0.5 font-display text-[10px] tracking-[0.14em] transition-all duration-500 focus:outline-none ${
                    found
                      ? "cursor-pointer hover:opacity-100"
                      : "cursor-default opacity-30"
                  }`}
                  style={{
                    color: found
                      ? isTense
                        ? "#9EC4C1"
                        : "#E8CFA0"
                      : "#EAE6DF",
                  }}
                >
                  {mem.chapterRoman}
                </button>
              );
            })}
          </div>

          <span className="h-2.5 w-px bg-[#EAE6DF]/20" aria-hidden="true" />

          <span className="font-display text-[10px] uppercase tracking-[0.2em] text-[#EAE6DF]/60">
            {discoveredIds.length} / {MEMORIES.length} memórias
          </span>
        </div>
      </div>

      {/* Top-right: two borderless minimal icons (flashlight + audio) */}
      <div
        className={`fixed top-5 right-6 z-30 flex items-center gap-4 transition-opacity duration-[900ms] md:top-6 md:right-7 ${
          entered
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={handleToggleFlashlight}
          aria-label={flashlightOn ? "Apagar lanterna" : "Acender lanterna"}
          title={flashlightOn ? "Apagar lanterna (F)" : "Acender lanterna (F)"}
          className="cursor-pointer border-0 bg-transparent p-1.5 text-[#EAE6DF] opacity-40 transition-opacity duration-300 hover:opacity-95 focus:outline-none focus-visible:opacity-95"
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
          className="cursor-pointer border-0 bg-transparent p-1.5 text-[#EAE6DF] opacity-40 transition-opacity duration-300 hover:opacity-95 focus:outline-none focus-visible:opacity-95"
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

      {/* Reward prompt once all 4 memories are found */}
      {entered && epilogueReady && !overlayOpen && (
        <div className="fixed bottom-16 left-1/2 z-30 -translate-x-1/2">
          <button
            type="button"
            onClick={() => setEpilogueOpen(true)}
            className="group cursor-pointer border-0 bg-transparent p-1 font-serif text-base italic tracking-[0.1em] text-[#E8CFA0]/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] transition-colors duration-300 hover:text-[#FFF4DC] focus:outline-none md:text-lg"
          >
            <span>Ler o final</span>
            <span className="mx-auto mt-1 block h-px w-8 bg-[#E8CFA0]/60 transition-all duration-400 group-hover:w-full" />
          </button>
        </div>
      )}

      {/* Persistent controls hint (60% until 1st discovery, then 25%, never 0%) */}
      <div
        className={`pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 px-4 text-center transition-opacity duration-[900ms] ease-out ${hintOpacityClass}`}
        aria-hidden={overlayOpen}
      >
        <p className="whitespace-nowrap font-serif text-[11px] italic tracking-[0.04em] text-[#EAE6DF] drop-shadow-[0_1px_8px_rgba(0,0,0,0.95)] md:text-xs">
          Aponte a luz nos brilhos · Segure o clique para alternar Memória / Luto
          · L para travar · F para apagar
        </p>
      </div>

      {/* Ultra-subtle lock indicator while locked in Seattle */}
      {entered && tensionLocked && !overlayOpen && (
        <span
          className="pointer-events-none fixed right-7 bottom-6 z-30 block h-1 w-1 animate-pulse rounded-full bg-[#9EC4C1]/60"
          aria-hidden="true"
        />
      )}

      {/* Discovered Memory Journal Review (keys 1–4 / top-left markers) */}
      <MemoryJournalOverlay
        memory={journalMemory}
        onClose={() => setJournalMemory(null)}
      />

      {/* Fireflies Epilogue reward after discovering 4 / 4 */}
      <EpilogueOverlay
        visible={epilogueOpen}
        onSelectMemory={(mem) => {
          setEpilogueOpen(false);
          setJournalMemory(mem);
        }}
        onContinueExploring={() => setEpilogueOpen(false)}
        onRestart={handleRestart}
      />
    </main>
  );
}
