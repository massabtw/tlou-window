"use client";

import { useEffect, useState } from "react";
import { MEMORIES, type MemoryPoint } from "@/data/memories";

interface EpilogueOverlayProps {
  visible: boolean;
  onSelectMemory: (memory: MemoryPoint) => void;
  onContinueExploring: () => void;
  onRestart: () => void;
}

export function EpilogueOverlay({
  visible,
  onSelectMemory,
  onContinueExploring,
  onRestart,
}: EpilogueOverlayProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onContinueExploring();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onContinueExploring]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Epílogo — A Escolha"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/75 px-6 text-center backdrop-blur-[2px] transition-opacity duration-1000"
    >
      <div className="flex max-w-xl flex-col items-center">
        {!logoFailed && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src="/images/fireflies-logo.svg"
            alt="Emblema dos Vagalumes"
            onError={() => setLogoFailed(true)}
            draggable={false}
            className="h-auto w-16 select-none brightness-0 invert opacity-85 drop-shadow-[0_0_24px_rgba(232,207,160,0.22)] md:w-20"
          />
        )}

        <p className="mt-6 font-display text-[11px] font-normal uppercase tracking-[0.32em] text-[#E8CFA0]/85">
          Epílogo · A Escolha
        </p>

        <p className="mt-7 font-serif text-lg italic leading-relaxed text-[#EAE6DF]/78 md:text-xl">
          &ldquo;Quando você estiver perdido na escuridão… procure pela luz.&rdquo;
        </p>

        <p className="mt-5 font-serif text-2xl italic leading-snug text-[#EAE6DF] md:text-3xl">
          E mesmo quando tudo for tirado de você — escolha deixar a faca cair.
        </p>

        {/* Clickable summary of the 4 discovered chapters */}
        <div className="mt-10 flex items-center gap-5">
          {MEMORIES.map((mem, idx) => (
            <button
              key={mem.id}
              type="button"
              onClick={() => onSelectMemory(mem)}
              title={mem.title}
              className="group cursor-pointer border-0 bg-transparent px-1 font-display text-xs tracking-[0.26em] text-[#EAE6DF]/60 transition-colors duration-300 hover:text-[#E8CFA0] focus:outline-none"
            >
              <span>{mem.chapterRoman}</span>
              {idx < MEMORIES.length - 1 && (
                <span className="ml-5 text-[#EAE6DF]/20 pointer-events-none">
                  ·
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Pure borderless actions */}
        <div className="mt-11 flex items-center gap-10">
          <button
            type="button"
            onClick={onContinueExploring}
            className="group cursor-pointer border-0 bg-transparent p-1 font-serif text-base italic tracking-[0.08em] text-[#EAE6DF]/78 transition-colors duration-300 hover:text-[#FFF4DC] focus:outline-none md:text-lg"
          >
            <span>Continuar explorando</span>
            <span className="mx-auto mt-1 block h-px w-0 bg-[#FFF4DC]/70 transition-all duration-400 group-hover:w-full" />
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="group cursor-pointer border-0 bg-transparent p-1 font-serif text-base italic tracking-[0.08em] text-[#EAE6DF]/48 transition-colors duration-300 hover:text-[#EAE6DF] focus:outline-none md:text-lg"
          >
            <span>Recomeçar</span>
            <span className="mx-auto mt-1 block h-px w-0 bg-[#EAE6DF]/60 transition-all duration-400 group-hover:w-full" />
          </button>
        </div>
      </div>
    </div>
  );
}
