import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aparta",
  description: "Pagas y es tuyo. Si no, pasa al siguiente.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#23003f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
