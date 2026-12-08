"use client";
import { useEffect, useState } from "react";

// El momento con autor del Inicio: un boleto pendiente cuenta hacia atrás y se sella al llegar el pago (simulado).
// Ciclo: 8 s contando desde 06:59, se sella, espera y vuelve a empezar.
const INICIO = 419; // 06:59
const TOTAL = 420;
const CUENTA_S = 8;
const SELLADO_MS = 5200;

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function BoletoHero() {
  const [secs, setSecs] = useState(INICIO);
  const [sellado, setSellado] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    // Movimiento reducido: el ejemplo se queda quieto, ya sellado (nada se mueve solo ni en bucle).
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setSellado(true);
      return;
    }
    let espera: ReturnType<typeof setTimeout> | undefined;
    let n = 0;
    const tick = setInterval(() => {
      n += 1;
      if (n < CUENTA_S) {
        setSecs(INICIO - n);
        return;
      }
      clearInterval(tick);
      setSellado(true);
      espera = setTimeout(() => {
        setSellado(false);
        setSecs(INICIO);
        setVuelta((v) => v + 1);
      }, SELLADO_MS);
    }, 1000);
    return () => {
      clearInterval(tick);
      if (espera) clearTimeout(espera);
    };
  }, [vuelta]);

  return (
    <figure className="bh m-0 w-full">
      <style>{CSS}</style>
      <div className="bh-sombra">
        <div
          className={`bh-boleto ${sellado ? "bh-boleto--pagado" : ""}`}
          role="img"
          aria-label="Ejemplo de boleto: Pilates Reformer, paga 150 pesos antes de que se acabe el tiempo; al pagar, el lugar queda confirmado."
        >
          <div aria-hidden="true" className="bh-cuerpo">
            <p className="text-[15px] font-semibold text-indigo lg:text-[17px]">Pilates Reformer</p>
            <p className="text-[15px] text-indigo-deep/80 lg:text-[17px]">Martes 7:00 a.m., lugar 4 de 6</p>
            <p className="mt-5 text-[17px] text-tinta lg:mt-7 lg:text-xl">Paga $150 en</p>
            <p className={`bh-cuenta cond tabular-nums ${sellado ? "bh-cuenta--fin" : ""}`}>{mmss(secs)}</p>
            <div className="bh-barra mt-3 lg:mt-5">
              <span style={{ transform: `scaleX(${sellado ? 0 : secs / TOTAL})` }} />
            </div>
            {sellado && (
              <span key={vuelta} className="bh-sello sello">
                PAGADO
              </span>
            )}
          </div>
          <div aria-hidden="true" className="bh-perf" />
          <div aria-hidden="true" className="bh-talon">
            <p className="cond max-w-[26ch] text-[26px] sm:max-w-none leading-[1.02] text-indigo lg:text-[32px]">
              {sellado ? "Pagado. Tu lugar está confirmado." : "Acepta el cobro en la app de tu banco."}
            </p>
          </div>
        </div>
      </div>
      <figcaption className="mt-5 text-center text-[15px] text-tinta-soft lg:mt-6">Ejemplo animado. En la demo el pago es simulado.</figcaption>
    </figure>
  );
}

const CSS = `
.bh-sombra { filter: drop-shadow(0 30px 40px rgba(13, 32, 80, 0.16)) drop-shadow(0 2px 4px rgba(13, 32, 80, 0.06)); }
.bh-boleto {
  --corte: 236px;
  --muesca: 16px;
  position: relative;
  display: grid;
  grid-template-rows: var(--corte) 1fr;
  height: 344px;
  border-radius: 28px;
  background: var(--color-lila);
  color: var(--color-tinta);
  transition: background-color 700ms cubic-bezier(0.22, 1, 0.36, 1);
  -webkit-mask:
    radial-gradient(circle var(--muesca) at 0 var(--corte), #0000 98%, #000) left / 51% 100% no-repeat,
    radial-gradient(circle var(--muesca) at 100% var(--corte), #0000 98%, #000) right / 51% 100% no-repeat;
  mask:
    radial-gradient(circle var(--muesca) at 0 var(--corte), #0000 98%, #000) left / 51% 100% no-repeat,
    radial-gradient(circle var(--muesca) at 100% var(--corte), #0000 98%, #000) right / 51% 100% no-repeat;
}
.bh-boleto--pagado { background: var(--color-papel); }
.bh-cuerpo { position: relative; padding: 28px 28px 0; min-width: 0; }
.bh-talon { padding: 22px 28px 0; }
.bh-perf {
  position: absolute; left: calc(var(--muesca) + 10px); right: calc(var(--muesca) + 10px); top: var(--corte);
  border-top: 2px dashed rgba(15, 37, 82, 0.28);
}
.bh-cuenta {
  font-size: clamp(88px, 27vw, 112px);
  line-height: 0.86;
  letter-spacing: -0.03em;
  margin-top: 2px;
  color: var(--color-tinta);
  transition: color 500ms ease;
}
.bh-cuenta--fin { color: color-mix(in srgb, var(--color-tinta) 30%, var(--color-papel)); }
.bh-barra { height: 8px; border-radius: 99px; background: rgba(15, 37, 82, 0.14); overflow: hidden; }
.bh-barra > span {
  display: block; height: 100%; border-radius: 99px; background: var(--color-naranja);
  transform-origin: left center; transition: transform 950ms linear;
}
.bh-sello {
  position: absolute; right: 22px; top: 46%;
  font-size: 46px; border-width: 5px;
  animation: bh-sello 460ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes bh-sello {
  0% { transform: translateY(-28px) rotate(-22deg) scale(1.7); opacity: 0; }
  60% { opacity: 1; }
  100% { transform: rotate(-11deg) scale(1); opacity: 1; }
}
@media (min-width: 640px) {
  .bh-boleto { --corte: 300px; height: 412px; }
  .bh-cuerpo { padding: 40px 44px 0; }
  .bh-talon { padding: 28px 44px 0; }
  .bh-sello { font-size: 64px; right: 40px; }
}
@media (min-width: 1024px) {
  .bh-boleto { --corte: 352px; height: 472px; }
  .bh-cuenta { font-size: clamp(120px, 11.5vw, 170px); }
}
@media (prefers-reduced-motion: reduce) {
  .bh-boleto, .bh-cuenta, .bh-barra > span { transition: none; }
  .bh-sello { animation: none; transform: rotate(-11deg); }
}
`;
