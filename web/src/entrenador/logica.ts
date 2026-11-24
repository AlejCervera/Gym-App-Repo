/** El entrenador (Fase 9i2): lógica pura de la web. */
import type { Rutina } from "../rutinas/rutina";
import type { Serie } from "../series/serie";

/**
 * La rutina tal como se entrena hoy: cada ejercicio cambiado solo hoy («máquina ocupada») se
 * sustituye por el nuevo, en su sitio y con sus series. `originales` dice, para cada nuevo, a qué
 * ejercicio de la rutina sustituye.
 */
export function conSustituciones(rutina: Rutina): {
  rutina: Rutina;
  originales: Map<number, { id: number; nombre: string }>;
} {
  const originales = new Map<number, { id: number; nombre: string }>();
  const ejercicios = rutina.ejercicios.map((e) => {
    const s = rutina.sustituciones?.find((x) => x.original_id === e.id);
    if (!s) return e;
    originales.set(s.nuevo_id, { id: e.id, nombre: e.nombre });
    return { ...e, id: s.nuevo_id, nombre: s.nombre };
  });
  return { rutina: { ...rutina, ejercicios }, originales };
}

/** La mejor serie de una sesión: la de más peso y, a igual peso, la de más repeticiones. */
function mejor(series: Serie[]): [number, number] {
  return series.reduce<[number, number]>(
    (m, s) => (s.peso_kg > m[0] || (s.peso_kg === m[0] && s.repeticiones > m[1]) ? [s.peso_kg, s.repeticiones] : m),
    [-1, -1],
  );
}

const mayor = (a: [number, number], b: [number, number]) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

/**
 * Ejercicios estancados: en sus últimas `sesiones` sesiones (días) no se ha mejorado la mejor serie
 * de la primera de ellas, ni en peso ni en repeticiones. Sin gastar IA: solo da pie a pedirle ideas.
 */
export function estancados(series: Serie[], ejercicioIds: number[], sesiones = 3): number[] {
  return ejercicioIds.filter((id) => {
    const porDia = new Map<string, Serie[]>();
    for (const s of series) if (s.ejercicio_id === id) porDia.set(s.fecha, [...(porDia.get(s.fecha) ?? []), s]);
    const dias = [...porDia.keys()].sort().reverse().slice(0, sesiones);
    if (dias.length < sesiones) return false;
    const base = mejor(porDia.get(dias[sesiones - 1])!);
    return dias.slice(0, -1).every((d) => !mayor(mejor(porDia.get(d)!), base));
  });
}
