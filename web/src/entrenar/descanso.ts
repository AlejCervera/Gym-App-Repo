/** Descanso protagonista (Fase 9i3): qué viene después del descanso. Lógica pura. */

type Ej = { id: number; nombre: string };
type Valores = { peso: string; repeticiones: string };

export type QueViene =
  /** Otra serie del mismo ejercicio. */
  | { tipo: "serie"; numero: number; ejercicio: string; valores: Valores }
  /** El siguiente ejercicio con series pendientes. */
  | { tipo: "ejercicio"; indice: number; ejercicio: string; valores: Valores }
  /** Ya no queda nada: a terminar. */
  | { tipo: "fin" };

/**
 * Tras el descanso: la siguiente serie del ejercicio actual si le quedan; si no, el primer ejercicio
 * con series pendientes después de él; si no, el fin. `quedan` y `hechas` por índice de ejercicio.
 */
export function queViene(
  ejercicios: Ej[],
  actual: number,
  hechas: (i: number) => number,
  quedan: (i: number) => number,
  valores: (i: number) => Valores,
): QueViene {
  if (quedan(actual) > 0) {
    return { tipo: "serie", numero: hechas(actual) + 1, ejercicio: ejercicios[actual].nombre, valores: valores(actual) };
  }
  for (let i = actual + 1; i < ejercicios.length; i++) {
    if (quedan(i) > 0) return { tipo: "ejercicio", indice: i, ejercicio: ejercicios[i].nombre, valores: valores(i) };
  }
  return { tipo: "fin" };
}

/** «80 kg × 8», «× 8» o «» según lo que se sepa de la última vez. */
export function textoValores(v: Valores): string {
  if (v.peso && v.repeticiones) return `${v.peso} kg × ${v.repeticiones}`;
  if (v.repeticiones) return `× ${v.repeticiones}`;
  return v.peso ? `${v.peso} kg` : "";
}
