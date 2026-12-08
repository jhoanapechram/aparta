import type { Metadata, Viewport } from "next";
import "@fontsource-variable/instrument-sans/wdth.css";
import "./globals.css";
import localFont from "next/font/local";
import { config } from "@/lib/config";

// Títulos y números: Unbounded (OFL), ancha y pesada. Se dibuja al 72 % (size-adjust) para que ocupe
// el mismo ancho que la tipografía angosta anterior y ningún título se desborde.
const display = localFont({
  src: [{ path: "../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2", weight: "200 900", style: "normal" }],
  variable: "--font-unbounded",
  display: "swap",
  declarations: [{ prop: "size-adjust", value: "72%" }],
  fallback: ["Instrument Sans Variable", "ui-sans-serif", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(config.appUrl),
  title: "Aparta",
  description: "Pagas y es tuyo. Si no, pasa al siguiente. Lugares que se confirman al pagar con CoDi.",
  openGraph: { title: "Aparta", description: "Pagas y es tuyo. Si no, pasa al siguiente.", type: "website", locale: "es_MX", siteName: "Aparta" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#16336f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={display.variable} suppressHydrationWarning>
      {/* Extensiones como Grammarly agregan atributos al <body>; se ignoran para no ensuciar la consola. */}
      <body className="min-h-dvh antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
