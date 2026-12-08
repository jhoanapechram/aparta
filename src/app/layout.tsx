import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource-variable/instrument-sans/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aparta",
  description: "Pagas y es tuyo. Si no, pasa al siguiente.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1c1c1a" };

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
