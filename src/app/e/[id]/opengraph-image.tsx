import { ImageResponse } from "next/og";
import { getEvent } from "@/lib/aparta";
import { mxn } from "@/lib/format";
import { Tarjeta, ogFonts, ogSize } from "@/lib/og/tarjeta";

export const runtime = "nodejs";
export const size = ogSize;
export const contentType = "image/png";
export const alt = "Inscripción en Aparta";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ev = getEvent(id);
  if (!ev) {
    return new ImageResponse(<Tarjeta titulo="Evento no encontrado" detalle="Revisa el enlace que te compartieron." chips={["Aparta"]} />, { ...size, fonts: await ogFonts() });
  }
  return new ImageResponse(
    <Tarjeta
      titulo={ev.name}
      detalle={ev.description}
      chips={[`${mxn(ev.price)} por lugar`, ev.capacity === 1 ? "1 lugar" : `${ev.capacity} lugares`, ev.status === "abierto" ? "Inscripciones abiertas" : "Inscripciones cerradas"]}
    />,
    { ...size, fonts: await ogFonts() }
  );
}
