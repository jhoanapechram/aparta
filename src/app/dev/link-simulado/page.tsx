"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

// Solo modo simulado: imita la página del enlace de pago de Pey.
function Inner() {
  const ref = useSearchParams().get("ref") ?? "";
  const holdId = Number(ref.replace("hold-", ""));
  const [done, setDone] = useState(false);
  const pay = async () => {
    await fetch("/api/dev/simulate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdId }) });
    setDone(true);
    setTimeout(() => (window.location.href = `/h/${holdId}`), 800);
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-smst text-amarillo">Enlace de pago simulado</p>
      <p>Apartado #{holdId}</p>
      <button onClick={pay} disabled={done} className="rounded-full grad-naranja px-6 py-3 font-semibold text-papel">
        {done ? "Pagado" : "Pagar"}
      </button>
    </main>
  );
}

export default function LinkSimulado() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
