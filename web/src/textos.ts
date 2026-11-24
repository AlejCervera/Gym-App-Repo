/**
 * La voz de la app (Fase 9i): frases cortas, en español de gimnasio, con algo de chispa.
 * Hay varias de cada tipo y se elige una según el día: cambian de un día a otro, pero no al recargar.
 * Lógica pura.
 */

/** Número estable a partir de un texto (p. ej. la fecha): siempre el mismo para el mismo texto. */
function semilla(texto: string): number {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** Una de las opciones, la misma durante todo el día `fecha` (AAAA-MM-DD). */
export function delDia<T>(opciones: readonly T[], fecha: string, tipo = ""): T {
  return opciones[semilla(fecha + tipo) % opciones.length];
}

/** «Buenos días, Ana.», «Buenas noches, Ana. ¿Entreno nocturno?»… según la hora y el día. */
export function saludo(nombre: string, ahora: Date): string {
  const hora = ahora.getHours();
  const diaSemana = ahora.getDay(); // 0 domingo … 6 sábado
  const fecha = `${ahora.getFullYear()}-${ahora.getMonth() + 1}-${ahora.getDate()}`;
  if (hora >= 22 || hora < 5) return `Buenas noches, ${nombre}. ¿Entreno nocturno?`;
  if (diaSemana === 1 && hora < 14) return `Lunes, ${nombre}. Empieza la semana.`;
  if (diaSemana === 5 && hora >= 14) return `Viernes, ${nombre}. Cerramos la semana fuerte.`;
  const base = hora < 13 ? "Buenos días" : hora < 21 ? "Buenas tardes" : "Buenas noches";
  const cola = delDia(["", " A por ello.", " Vamos allá."], fecha, "saludo");
  return `${base}, ${nombre}.${cola}`;
}

/** Frases según lo que propone Inicio para hoy. */
export const FRASES = {
  toca: ["Sin excusas.", "Hoy se suda.", "Tú puedes con esto.", "Un poco más que la última vez."],
  descanso: [
    "Las agujetas también cuentan.",
    "Recuperar también es entrenar.",
    "El músculo crece descansando.",
  ],
  hecho: ["Buen trabajo. A descansar.", "Hecho. Mañana más.", "Uno más en la cuenta."],
  elegir: ["¿Qué te apetece hoy?", "Elige y a por ello.", "Cualquier entreno cuenta."],
} as const;

/** Lo que se dice cuando aún no hay nada (pantallas vacías). */
export const VACIO = {
  rutinas: "Aún no tienes rutinas. Crea una o copia una de las predefinidas: se cambia luego.",
  entrenos: "El diario está vacío… por ahora. El primer entreno siempre es el que más cuesta.",
  historial: "Todavía no has hecho este ejercicio. Cuando lo hagas, aquí verás cómo progresas.",
  ejercicios: "No tienes ejercicios propios. Si echas uno en falta en el catálogo, créalo aquí.",
} as const;
