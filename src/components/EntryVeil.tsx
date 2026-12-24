"use client";

import { useState } from "react";

interface EntryVeilProps {
  visible: boolean;
  onEnter: () => void;
}

export function EntryVeil({ visible, onEnter }: EntryVeilProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-[1400ms] ease-out ${
        visible
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none"
      }`}
      aria-hidden={!visible}
    >
      {/* Subtle radial dark scrim keeping the live window silhouette breathing behind */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(3,4,4,0.28) 0%, rgba(3,4,4,0.68) 70%, rgba(3,4,4,0.88) 100%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        {!logoFailed ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src="/images/tlou-logo.svg"
            alt="The Last of Us"
            onError={() => setLogoFailed(true)}
            draggable={false}
            className="h-auto w-[260px] select-none brightness-0 invert opacity-92 drop-shadow-[0_4px_24px_rgba(0,0,0,0.92)] sm:w-[360px] md:w-[440px]"
          />
        ) : (
          <h1 className="font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#EAE6DF] scale-y-[1.22] select-none drop-shadow-[0_4px_24px_rgba(0,0,0,0.92)] sm:text-5xl md:text-6xl">
            The Last of Us
          </h1>
        )}

        <p className="mt-7 max-w-md font-serif text-sm italic leading-relaxed text-[#EAE6DF]/70 select-none md:text-lg">
          Ilumine os pontos ocultos na janela para descobrir 4 memórias de Joel e
          Ellie — e segure o clique para revelar o que o luto deixou no lugar.
        </p>

        <button
          type="button"
          onClick={onEnter}
          tabIndex={visible ? 0 : -1}
          className="group relative mt-11 cursor-pointer border-0 bg-transparent p-1 font-serif text-lg italic tracking-[0.08em] text-[#EAE6DF]/88 transition-colors duration-500 hover:text-[#FFF4DC] focus:outline-none focus-visible:text-[#FFF4DC] md:text-xl"
        >
          <span>Entrar com fones</span>
          <span className="mx-auto mt-1.5 block h-px w-10 bg-[#EAE6DF]/35 transition-all duration-500 ease-out group-hover:w-full group-hover:bg-[#FFF4DC]/75" />
        </button>
      </div>
    </div>
  );
}
