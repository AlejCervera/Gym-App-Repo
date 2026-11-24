import { enlaceRutina } from "../navegacion";
import type { Rutina } from "../rutinas/rutina";
import type { Serie } from "../series/serie";
import { estancados } from "./logica";

/** Al abrir la rutina desde aquí, se abre su hoja «¿Cómo progreso?» (la lee RutinaPage). */
export const CLAVE_ABRIR_CONSEJOS = "abrir-consejos";

/**
 * «Tu entrenador tiene una idea» (Fase 9i2): si llevas 3 sesiones sin mejorar en algún ejercicio de
 * una rutina tuya, lo dice y lleva a pedirle ideas. Detectarlo no gasta cupo de IA.
 */
export function IdeaEntrenador({ rutina, series }: { rutina: Rutina | null; series: Serie[] }) {
  if (!rutina || rutina.predefinida) return null;
  const ids = estancados(
    series,
    rutina.ejercicios.map((e) => e.id),
  );
  if (ids.length === 0) return null;
  const nombres = rutina.ejercicios.filter((e) => ids.includes(e.id)).map((e) => e.nombre);
  return (
    <article className="tarjeta idea-entrenador" aria-label="Tu entrenador tiene una idea">
      <h2>Tu entrenador tiene una idea</h2>
      <p>
        Llevas 3 sesiones sin mejorar en <strong>{nombres.join(" y ")}</strong>. Pídele ideas para salir
        del estancamiento.
      </p>
      <a
        className="fila-tocable"
        href={enlaceRutina(rutina.id)}
        onClick={() => {
          try {
            sessionStorage.setItem(CLAVE_ABRIR_CONSEJOS, String(rutina.id));
          } catch {
            // sin almacenamiento, la rutina se abre sin la hoja: no pasa nada
          }
        }}
      >
        <span>¿Cómo progreso con «{rutina.nombre}»?</span>
        <span aria-hidden="true" className="flecha">
          ›
        </span>
      </a>
    </article>
  );
}
