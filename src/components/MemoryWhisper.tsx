"use client";

import type { MemoryPoint } from "@/data/memories";

interface MemoryWhisperProps {
  memory: MemoryPoint | null;
  position: { x: number; y: number } | null; // screen normalized 0..1 (top-left origin)
  isTense: boolean;
  visible: boolean;
}

export function MemoryWhisper({
  memory,
  position,
  isTense,
  visible,
}: MemoryWhisperProps) {
  if (!memory || !position) return null;

  const text = isTense ? memory.tense : memory.calm;
  const x = position.x;
  const y = position.y;

  // Smart clamped placement so editorial block stays fully inside viewport at 1280x720 & mobile
  const placeLeft = x > 0.54;
  const safeTopPct = Math.min(72, Math.max(24, y * 100));

  const style: React.CSSProperties = {
    top: `${safeTopPct}%`,
    ...(placeLeft
      ? {
          right: `${Math.max(4, Math.min(54, (1 - x + 0.055) * 100))}%`,
        }
      : {
          left: `${Math.max(4, Math.min(52, (x + 0.055) * 100))}%`,
        }),
    transform: "translateY(-50%)",
    opacity: visible ? 1 : 0,
    filter: visible ? "blur(0px)" : "blur(4px)",
    background:
      "radial-gradient(ellipse farthest-side at 50% 50%, rgba(3,4,4,0.72) 0%, rgba(3,4,4,0.34) 55%, rgba(3,4,4,0) 100%)",
  };

  const accentColor = isTense ? "#89B4B2" : "#D8B878";

  return (
    <aside
      className="pointer-events-none fixed z-20 max-w-[min(25rem,82vw)] px-7 py-6 transition-[opacity,filter] duration-[700ms] ease-out"
      style={style}
      aria-live="polite"
    >
      <div
        className="border-l pl-4 transition-colors duration-700"
        style={{ borderColor: accentColor }}
      >
        <p
          className="font-display text-[10px] font-normal uppercase tracking-[0.24em] transition-colors duration-700 md:text-[11px]"
          style={{ color: accentColor }}
        >
          {memory.chapterRoman} · {memory.date} · {memory.location}
        </p>

        <h2
          className="mt-1 font-serif text-xl font-semibold italic leading-tight transition-colors duration-700 md:text-2xl"
          style={{ color: isTense ? "#DCE5E4" : "#F2ECE0" }}
        >
          {memory.title}
        </h2>

        <p
          className="mt-2.5 max-w-sm font-serif text-base italic leading-relaxed transition-colors duration-700 md:text-lg"
          style={{
            color: isTense ? "rgba(220,229,228,0.92)" : "rgba(240,236,225,0.92)",
            textShadow: "0 2px 18px rgba(0,0,0,0.95)",
          }}
        >
          {text}
        </p>

        <p className="mt-3 font-serif text-[11px] italic tracking-[0.04em] text-[#EAE6DF]/55">
          {isTense
            ? "Solte para voltar à memória"
            : "Segure o clique para ver o outro lado"}
        </p>
      </div>
    </aside>
  );
}
