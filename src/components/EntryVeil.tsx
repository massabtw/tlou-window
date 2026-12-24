"use client";

interface EntryVeilProps {
  visible: boolean;
  onEnter: () => void;
}

export function EntryVeil({ visible, onEnter }: EntryVeilProps) {
  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-[1400ms] ease-out ${
        visible ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      aria-hidden={!visible}
    >
      {/* Subtle radial dark scrim keeping the live window silhouette breathing behind */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(3,4,4,0.28) 0%, rgba(3,4,4,0.68) 70%, rgba(3,4,4,0.88) 100%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        <h1 className="font-display text-2xl md:text-4xl font-normal tracking-[0.38em] text-[#EAE6DF]/90 pl-[0.38em] select-none drop-shadow-[0_2px_20px_rgba(0,0,0,0.85)]">
          THE LAST OF US
        </h1>

        <p className="mt-4 font-serif italic text-sm md:text-base tracking-[0.06em] text-[#EAE6DF]/55 select-none">
          Uma janela entre a memória e o luto.
        </p>

        <button
          type="button"
          onClick={onEnter}
          tabIndex={visible ? 0 : -1}
          className="group relative mt-12 cursor-pointer bg-transparent border-0 p-1 font-serif italic text-lg md:text-xl tracking-[0.08em] text-[#EAE6DF]/85 transition-colors duration-500 hover:text-[#FFF4DC] focus:outline-none focus-visible:text-[#FFF4DC]"
        >
          <span>Entrar com fones</span>
          <span className="block mx-auto mt-1.5 h-px w-10 bg-[#EAE6DF]/35 transition-all duration-500 ease-out group-hover:w-full group-hover:bg-[#FFF4DC]/75" />
        </button>
      </div>
    </div>
  );
}
