import type { Metadata } from "next";
import { Suspense } from "react";
import { Bricolage_Grotesque, Geist_Mono, Instrument_Sans } from "next/font/google";
import "./globals.css";
import "./painel.css";
import AppShell from "@/components/AppShell";
import BrandTheme from "@/components/BrandTheme";
import { THEME_SCRIPT } from "@/components/theme-script";

// As três fontes do sistema visual (DESIGN.md versão 2): títulos, texto e números.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gerador de Posts Institucionais",
  description: "Gera arte com layout travado e legenda profissional para redes sociais, no tamanho certo de cada formato.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${bricolage.variable} ${instrument.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {/* usePathname() em rota com parâmetro dinâmico (/aprovar/[codigo]) exige Suspense com cacheComponents. */}
        <Suspense fallback={null}>
          <BrandTheme />
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
