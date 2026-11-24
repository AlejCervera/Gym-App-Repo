/** El entrenador con IA (Fase 9i2). Toda llamada a la IA gasta una consulta del cupo diario. */
import type { Rutina } from "../rutinas/rutina";
import { enviarJson, pedir } from "./http";

export type Cupo = { restantes: number; limite: number };

export type PropuestaRutina = {
  nombre: string;
  resumen: string;
  ejercicios: { ejercicio_id: number; nombre: string; series: number; reps_min: number; reps_max: number }[];
  /** Días de la semana: 0 lunes … 6 domingo. */
  dias: number[];
};

export type Alternativa = { ejercicio_id: number; nombre: string; motivo: string };

/** Un ejercicio de la rutina cambiado por otro solo ese día («máquina ocupada»). */
export type Sustitucion = { original_id: number; nuevo_id: number; nombre: string };

export const leerCupo = () => pedir<Cupo>("/ia/cupo");

export const proponerRutina = (descripcion: string) =>
  pedir<PropuestaRutina>("/entrenador/rutina", enviarJson({ descripcion }));

export const guardarPropuesta = (p: PropuestaRutina) =>
  pedir<Rutina>(
    "/rutinas/desde-propuesta",
    enviarJson({
      nombre: p.nombre,
      dias: p.dias,
      ejercicios: p.ejercicios.map(({ ejercicio_id, series, reps_min, reps_max }) => ({
        ejercicio_id,
        series,
        reps_min,
        reps_max,
      })),
    }),
  );

export const comentarEntreno = (entrenamientoId: number) =>
  pedir<{ comentario: string }>(`/entrenamientos/${entrenamientoId}/comentario`, { method: "POST" });

export const pedirAlternativas = (ejercicioId: number) =>
  pedir<Alternativa[]>("/entrenador/alternativas", enviarJson({ ejercicio_id: ejercicioId }));

export const sustituirHoy = (rutinaId: number, originalId: number, nuevoId: number, fecha: string) =>
  pedir<Sustitucion[]>(
    `/rutinas/${rutinaId}/sustituciones/${originalId}`,
    enviarJson({ fecha, nuevo_id: nuevoId }, "PUT"),
  );

export async function deshacerSustitucion(rutinaId: number, originalId: number, fecha: string): Promise<void> {
  await pedir(`/rutinas/${rutinaId}/sustituciones/${originalId}?fecha=${fecha}`, { method: "DELETE" });
}
