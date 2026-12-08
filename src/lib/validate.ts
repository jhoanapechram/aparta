// Reglas de validación compartidas por el navegador y el servidor.
// Cada función devuelve el mensaje de error, o null si el valor es válido.

export const LIMITS = {
  nameMin: 3,
  nameMax: 80,
  descriptionMax: 120,
  whenMax: 50,
  whereMax: 60,
  detailsMax: 140,
  priceMax: 1_000_000, // límite de Pey para cobros push
  capacityMax: 100,
  holdMin: 10,
  holdMax: 3600,
};

export function eventName(v: string): string | null {
  const t = v.trim();
  if (!t) return "Escribe el nombre del evento.";
  if (t.length < LIMITS.nameMin) return `Usa al menos ${LIMITS.nameMin} caracteres.`;
  if (t.length > LIMITS.nameMax) return `Máximo ${LIMITS.nameMax} caracteres.`;
  return null;
}

export function eventWhen(v: string): string | null {
  const t = v.trim();
  if (!t) return "Di el día y la hora, por ejemplo: Martes 7:00 a.m.";
  if (t.length > LIMITS.whenMax) return `Máximo ${LIMITS.whenMax} caracteres.`;
  return null;
}

export function eventWhere(v: string): string | null {
  const t = v.trim();
  if (!t) return "Di dónde es, por ejemplo: Estudio Core, Condesa.";
  if (t.length > LIMITS.whereMax) return `Máximo ${LIMITS.whereMax} caracteres.`;
  return null;
}

/** Detalles extra: opcionales (nivel, duración, qué llevar). */
export function eventDetails(v: string): string | null {
  if (v.trim().length > LIMITS.detailsMax) return `Máximo ${LIMITS.detailsMax} caracteres.`;
  return null;
}

/** "Martes 7:00 a.m." + "Estudio Core" → "Martes 7:00 a.m. en Estudio Core" (la descripción que ya usan todas las pantallas). */
export function joinWhenWhere(when: string, where: string): string {
  const w = when.trim().replace(/[,\s]+$/, ""); // solo comas y espacios: "a.m." conserva su punto
  const d = where.trim().replace(/^en\s+/i, "");
  return d ? `${w} en ${d}` : w;
}

export function eventDescription(v: string): string | null {
  const t = v.trim();
  if (!t) return "Di cuándo y dónde es, para que la gente sepa a qué se inscribe.";
  if (t.length > LIMITS.descriptionMax) return `Máximo ${LIMITS.descriptionMax} caracteres.`;
  return null;
}

export function price(v: number | string): string | null {
  const n = typeof v === "string" ? Number(v) : v;
  if (v === "" || Number.isNaN(n)) return "Escribe el precio en pesos.";
  if (n < 1) return "El precio mínimo es $1.";
  if (n > LIMITS.priceMax) return "El precio máximo por lugar es $1,000,000.";
  if (Math.round(n * 100) !== n * 100) return "Usa máximo dos decimales.";
  return null;
}

export function capacity(v: number | string): string | null {
  const n = typeof v === "string" ? Number(v) : v;
  if (v === "" || Number.isNaN(n)) return "¿Cuántos lugares hay?";
  if (!Number.isInteger(n)) return "Debe ser un número entero.";
  if (n < 1) return "Debe haber al menos 1 lugar.";
  if (n > LIMITS.capacityMax) return `Máximo ${LIMITS.capacityMax} lugares.`;
  return null;
}

export function holdSeconds(v: number | string): string | null {
  const n = typeof v === "string" ? Number(v) : v;
  if (v === "" || Number.isNaN(n)) return "¿Cuántos segundos tiene cada persona para pagar?";
  if (!Number.isInteger(n)) return "Debe ser un número entero de segundos.";
  if (n < LIMITS.holdMin) return `Mínimo ${LIMITS.holdMin} segundos.`;
  if (n > LIMITS.holdMax) return "Máximo 1 hora (3600 segundos).";
  return null;
}

export function personName(v: string): string | null {
  const t = v.trim();
  if (!t) return "Escribe tu nombre.";
  if (t.length < 2) return "Escribe al menos 2 letras.";
  if (t.length > 60) return "Máximo 60 caracteres.";
  if (!/^[\p{L}][\p{L} .'-]*$/u.test(t)) return "Usa solo letras y espacios.";
  return null;
}

export function mxPhone(v: string): string | null {
  const d = v.replace(/\D/g, "");
  if (!d) return "Escribe tu celular.";
  if (d.length < 10) return `Faltan ${10 - d.length} ${10 - d.length === 1 ? "dígito" : "dígitos"}.`;
  if (d.length > 10) return "Son 10 dígitos, sin lada internacional.";
  if (/^[01]/.test(d)) return "Los celulares en México no empiezan con 0 ni 1.";
  if (/^(\d)\1{9}$/.test(d)) return "Ese número no parece real.";
  return null;
}

/** Formato visual 55 1234 5678 (solo para mostrar). */
export const formatPhone = (d: string) => {
  const x = d.replace(/\D/g, "").slice(0, 10);
  return [x.slice(0, 2), x.slice(2, 6), x.slice(6, 10)].filter(Boolean).join(" ");
};
