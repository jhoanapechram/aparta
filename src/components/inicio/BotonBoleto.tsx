// Botón con forma de boleto: talón (ícono o número) + perforación con muescas + la acción.
// Las muescas se recortan con una máscara (se ve el fondo real); la sombra va en el enlace con drop-shadow,
// porque la máscara recortaría una box-shadow.
import type { ReactNode } from "react";

type Tono = "rojo" | "lila" | "papel";

const TONOS: Record<Tono, { cuerpo: string; sombra: string }> = {
  rojo: { cuerpo: "bg-naranja-deep text-papel group-hover:bg-nopal-deep", sombra: "drop-shadow-[0_8px_16px_rgba(216,54,26,0.3)]" },
  lila: { cuerpo: "bg-lila text-indigo-deep group-hover:bg-[#a3b2dc]", sombra: "drop-shadow-[0_8px_16px_rgba(13,32,80,0.14)]" },
  papel: { cuerpo: "bg-papel text-indigo group-hover:bg-white", sombra: "drop-shadow-[0_8px_16px_rgba(13,32,80,0.14)]" },
};

export default function BotonBoleto({ href, tono, talon, children }: { href: string; tono: Tono; talon: ReactNode; children: ReactNode }) {
  const t = TONOS[tono];
  return (
    <a
      href={href}
      className={`boton-boleto group inline-flex w-full max-w-[340px] rounded-[16px] transition-transform duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 motion-reduce:transition-none sm:w-auto sm:max-w-none ${t.sombra}`}
    >
      <span className={`boton-boleto__cuerpo flex h-16 w-full items-stretch rounded-[16px] font-semibold transition-colors duration-200 ${t.cuerpo}`}>
        <span className="grid w-14 shrink-0 place-items-center text-[20px]" aria-hidden="true">
          {talon}
        </span>
        <span className="my-2.5 w-0 border-l-2 border-dashed border-current opacity-40" aria-hidden="true" />
        <span className="flex flex-1 items-center pl-5 pr-6 text-[17px]">{children}</span>
      </span>
    </a>
  );
}
