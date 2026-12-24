import type { Metadata, Viewport } from "next";
import { Cinzel, Cormorant_Garamond } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-cinzel",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

export const metadata: Metadata = {
  title: "The Last of Us — Janela",
  description: "Uma janela entre a memória e o luto.",
};

export const viewport: Viewport = {
  themeColor: "#030404",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${cinzel.variable} ${cormorant.variable} h-dvh w-screen overflow-hidden bg-[#030404]`}
    >
      <body className="h-dvh w-screen overflow-hidden bg-[#030404] text-[#EAE6DF] antialiased select-none">
        {children}
      </body>
    </html>
  );
}
