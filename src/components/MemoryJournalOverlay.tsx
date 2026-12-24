"use client";

import { useEffect } from "react";
import type { MemoryPoint } from "@/data/memories";

interface MemoryJournalOverlayProps {
  memory: MemoryPoint | null;
  onClose: () => void;
}

/**
 * Minimalist "Diário da Ellie" review overlay for already-discovered chapters (click 1–4 or press keys 1–4).
 */
export function MemoryJournalOverlay({
  memory,
  onClose,
}: MemoryJournalOverlayProps) {
  useEffect(() => {
    if (!memory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [memory, onClose]);

  if (!memory) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Diário — ${memory.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 px-6 backdrop-blur-[3px] transition-opacity duration-500"
    >
      <article
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl px-4 py-6 text-left"
      >
        <p className="font-display text-[11px] font-normal uppercase tracking-[0.28em] text-[#D8B878]">
          {memory.chapterRoman} · {memory.date} · {memory.location}
        </p>

        <h2 className="mt-1.5 font-serif text-3xl font-semibold italic text-[#EAE6DF] md:text-4xl">
          {memory.title}
        </h2>

        <div className="my-6 h-px w-full bg-[#EAE6DF]/15" />

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="border-l border-[#D8B878]/70 pl-4">
            <p className="font-display text-[10px] uppercase tracking-[0.26em] text-[#E8CFA0]/90">
              Jackson · Memória
            </p>
            <p className="mt-2.5 font-serif text-base italic leading-relaxed text-[#F0ECE1]/92 md:text-lg">
              {memory.calm}
            </p>
          </div>

          <div className="border-l border-[#89B4B2]/70 pl-4">
            <p className="font-display text-[10px] uppercase tracking-[0.26em] text-[#9EC4C1]/90">
              Seattle · Luto
            </p>
            <p className="mt-2.5 font-serif text-base italic leading-relaxed text-[#DCE5E4]/92 md:text-lg">
              {memory.tense}
            </p>
          </div>
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="group cursor-pointer border-0 bg-transparent p-1 font-serif text-base italic tracking-[0.12em] text-[#EAE6DF]/65 transition-colors duration-300 hover:text-[#EAE6DF] focus:outline-none"
          >
            <span>Fechar</span>
            <span className="mx-auto mt-1 block h-px w-0 bg-[#EAE6DF]/60 transition-all duration-300 group-hover:w-full" />
          </button>
        </div>
      </article>
    </div>
  );
}
