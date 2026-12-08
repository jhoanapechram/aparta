import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource-variable/instrument-sans/wdth.css";
import "./globals.css";
import { config } from "@/lib/config";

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
    <html lang="es-MX" suppressHydrationWarning>
      {/* Extensiones como Grammarly agregan atributos al <body>; se ignoran para no ensuciar la consola. */}
      <body className="min-h-dvh antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
