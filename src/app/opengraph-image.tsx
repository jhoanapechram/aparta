import { ImageResponse } from "next/og";
import { Tarjeta, ogFonts, ogSize } from "@/lib/og/tarjeta";

export const runtime = "nodejs";
export const size = ogSize;
export const contentType = "image/png";
export const alt = "Aparta: lugares que se confirman pagando con CoDi";

export default async function Image() {
  return new ImageResponse(
    <Tarjeta titulo="Lugares que se apartan pagando" detalle="Clases y talleres con cupo: CoDi confirma, la fila se mueve sola." chips={["Pago con CoDi", "Fila automática"]} />,
    { ...size, fonts: await ogFonts() }
  );
}
