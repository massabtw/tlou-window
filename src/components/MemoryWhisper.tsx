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

  // Smart placement so the whisper sits organically beside the light and NEVER overflows viewport edges
  const placeLeft = x > 0.54;
  const safeY = Math.min(0.84, Math.max(0.16, y));
  const safeX = placeLeft
    ? Math.max(0.08, Math.min(0.58, x - 0.075))
    : Math.max(0.08, Math.min(0.58, x + 0.075));

  const style: React.CSSProperties = {
    top: `${safeY * 100}%`,
    ...(placeLeft
      ? {
          right: `${Math.max(5, Math.min(72, (1 - safeX) * 100))}%`,
          textAlign: "right",
        }
      : {
          left: `${Math.max(5, Math.min(62, safeX * 100))}%`,
          textAlign: "left",
        }),
    transform: "translateY(-50%)",
    color: isTense ? "#DCE5E4" : "#F0ECE1",
    textShadow: isTense
      ? "0 2px 26px rgba(3,8,10,0.98), 0 0 12px rgba(0,0,0,0.9)"
      : "0 2px 26px rgba(0,0,0,0.96), 0 0 12px rgba(24,18,10,0.78)",
    filter: visible ? "blur(0px)" : "blur(5px)",
    opacity: visible ? 0.94 : 0,
  };

  return (
    <div
      className="fixed z-20 pointer-events-none max-w-[min(24rem,80vw)] px-2 transition-[opacity,filter,color] duration-[900ms] ease-out"
      style={style}
      aria-live="polite"
    >
      <p className="font-serif italic text-lg md:text-2xl leading-relaxed tracking-[0.015em] font-normal text-balance">
        {text}
      </p>
    </div>
  );
}
