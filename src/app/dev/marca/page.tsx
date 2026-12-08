import Turnito from "@/components/Turnito";
import { SelloMarca } from "@/components/Marca";

// Hoja de la marca: Turnito en sus cinco ánimos y el sello.
export default function MarcaPage() {
  const moods = ["hola", "espera", "tetoco", "pagado", "dormido"] as const;
  return (
    <main className="min-h-dvh fondo-claro p-10 text-indigo">
      <div className="flex flex-wrap items-end gap-10">
        <SelloMarca size={180} />
        {moods.map((m) => (
          <figure key={m} className="text-center">
            <Turnito mood={m} size={120} />
            <figcaption className="mt-2 text-tinta-soft">{m}</figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap items-end gap-10 rounded-3xl grad-indigo p-10 text-papel">
        <SelloMarca size={180} />
        {moods.map((m) => (
          <Turnito key={m} mood={m} size={120} fill={m === "espera" ? "#b7a3f5" : "none"} />
        ))}
      </div>
    </main>
  );
}
