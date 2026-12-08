import type { Metadata } from "next";
import { getEvent } from "@/lib/aparta";
import { mxn } from "@/lib/format";

export const dynamic = "force-dynamic";

// Título y descripción que salen al compartir el enlace (WhatsApp, redes).
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ev = getEvent(id);
  if (!ev) return { title: "Evento no encontrado · Aparta" };
  const title = `${ev.name} · Aparta`;
  const description = `${ev.description.replace(/[.\s]+$/, "")}. ${mxn(ev.price)} por lugar, ${ev.capacity === 1 ? "1 lugar" : `${ev.capacity} lugares`}. Tu lugar se confirma al pagar con CoDi.`;
  return { title, description, openGraph: { title, description, type: "website", locale: "es_MX" }, twitter: { card: "summary_large_image", title, description } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
