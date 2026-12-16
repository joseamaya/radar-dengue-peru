import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Radar Dengue Perú — Estado del dengue por región",
  description:
    "Tablero interactivo del dengue en el Perú: casos confirmados y probables, incidencia, defunciones y tendencia semanal por departamento. Fuente: CDC Perú / MINSA.",
  keywords: ["dengue", "Perú", "MINSA", "CDC", "vigilancia epidemiológica", "datos abiertos"],
  openGraph: {
    title: SITE_NAME,
    description: "Estado del dengue en el Perú, región por región.",
    locale: "es_PE",
    type: "website",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: "Estado del dengue en el Perú, región por región.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f4f7f6] text-slate-900">{children}</body>
    </html>
  );
}
