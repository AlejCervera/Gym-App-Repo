import type { Rutina } from "../rutinas/rutina";
import { enviarJson, pedir } from "./http";

export const listarRutinas = () => pedir<Rutina[]>("/rutinas");

/** Con `fecha` (al entrenar), trae también los ejercicios cambiados solo ese día (Fase 9i2). */
export const obtenerRutina = (id: number, fecha?: string) =>
  pedir<Rutina>(fecha ? `/rutinas/${id}?fecha=${fecha}` : `/rutinas/${id}`);

export const crearRutina = (nombre: string) => pedir<Rutina>("/rutinas", enviarJson({ nombre }));

export const renombrarRutina = (id: number, nombre: string) =>
  pedir<Rutina>(`/rutinas/${id}`, enviarJson({ nombre }, "PUT"));

export async function borrarRutina(id: number): Promise<void> {
  await pedir(`/rutinas/${id}`, { method: "DELETE" });
}

export type CambiosPlan = Partial<{ series: number; reps_min: number | null; reps_max: number | null }>;

/** Lo añade al final; sin plan, la API pone 3 series sin objetivo. */
export const anadirEjercicio = (id: number, ejercicio_id: number, plan: CambiosPlan = {}) =>
  pedir<Rutina>(`/rutinas/${id}/ejercicios`, enviarJson({ ejercicio_id, ...plan }));

export const quitarEjercicio = (id: number, ejercicioId: number) =>
  pedir<Rutina>(`/rutinas/${id}/ejercicios/${ejercicioId}`, { method: "DELETE" });

export const configurarEjercicio = (id: number, ejercicioId: number, cambios: CambiosPlan) =>
  pedir<Rutina>(`/rutinas/${id}/ejercicios/${ejercicioId}`, enviarJson(cambios, "PUT"));

export const reordenarRutina = (id: number, ejercicios: number[]) =>
  pedir<Rutina>(`/rutinas/${id}/orden`, enviarJson({ ejercicios }, "PUT"));

export const copiarRutina = (id: number) =>
  pedir<Rutina>(`/rutinas/${id}/copiar`, { method: "POST" });

/** Une el ejercicio con el siguiente en una superserie (o lo separa). */
export const superserie = (id: number, ejercicioId: number, conSiguiente: boolean) =>
  pedir<Rutina>(
    `/rutinas/${id}/ejercicios/${ejercicioId}/superserie`,
    enviarJson({ con_siguiente: conSiguiente }, "PUT"),
  );
