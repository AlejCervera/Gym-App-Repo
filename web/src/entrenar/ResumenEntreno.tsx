import { useEffect, useRef, useState } from "react";
import { comentarEntreno } from "../api/entrenador";
import { anotarEntrenamiento, guardarEntrenamiento } from "../api/entrenamientos";
import { configurarEjercicio } from "../api/rutinas";
import { enlace } from "../navegacion";
import type { Rutina } from "../rutinas/rutina";
import { pesoPorReps, type Serie } from "../series/serie";
import {
  comparacionVolumen,
  formatearDuracion,
  formatearKilos,
  recordsDeHoy,
  volumen,
} from "./estadisticas";
import { cambiosPendientes } from "./plan";
import { HojaNota } from "../ui/HojaNota";
import { useCuentaArriba } from "../ui/useCuentaArriba";
import { seriesDeHoy } from "./progreso";

type Props = {
  rutina: Rutina;
  /** Todas las series del usuario (las de antes sirven para comparar y ver récords). */
  series: Serie[];
  hoy: string;
  /** Hora (ms) de la primera serie de hoy; null si no se sabe. */
  inicio: number | null;
  ajustes: Record<number, number>;
  onRutinaGuardada: (r: Rutina) => void;
  /** Ejercicios cambiados solo hoy (9i2): no se ofrece guardar sus series en la rutina. */
  sustituidos?: number[];
};

/** Resumen del día y, si cambiaste las series en una rutina tuya, la opción de guardarlas. */
export function ResumenEntreno({ rutina, series, hoy, inicio, ajustes, onRutinaGuardada, sustituidos }: Props) {
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enDiario, setEnDiario] = useState<number | null>(null); // id del entrenamiento guardado
  const [guardandoDiario, setGuardandoDiario] = useState(false);
  const [nota, setNota] = useState<string | null>(null); // nota del entreno (Fase 9g)
  const [anotando, setAnotando] = useState(false);
  // Comentario del entrenador (IA, Fase 9i2): se pide una vez; si no hay IA o cupo, no sale nada
  const [comentario, setComentario] = useState<string | null>(null);
  const comentarioPedido = useRef(false);

  async function guardarEnDiario() {
    setGuardandoDiario(true);
    setError(null);
    try {
      const e = await guardarEntrenamiento(rutina.id, hoy);
      setEnDiario(e.id);
      setNota(e.nota ?? null);
      if (e.comentario) setComentario(e.comentario);
      else if (!comentarioPedido.current) {
        comentarioPedido.current = true;
        comentarEntreno(e.id)
          .then((r) => setComentario(r.comentario))
          .catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido guardar");
    } finally {
      setGuardandoDiario(false);
    }
  }

  const filas = rutina.ejercicios.map((e) => ({
    ...e,
    deHoy: seriesDeHoy(
      series.filter((s) => s.ejercicio_id === e.id),
      hoy,
    ),
  }));
  const total = filas.reduce((n, f) => n + f.deHoy.length, 0);
  const cambios = rutina.predefinida
    ? []
    : cambiosPendientes(rutina, ajustes).filter((c) => !sustituidos?.includes(c.id));
  const ids = rutina.ejercicios.map((e) => e.id);
  const deLaRutina = series.filter((s) => ids.includes(s.ejercicio_id));
  const records = recordsDeHoy(deLaRutina, hoy);
  // Se compara solo lo hecho hoy: si te saltas un ejercicio, no cuenta como «menos»
  const hechosHoy = filas.filter((f) => f.deHoy.length > 0).map((f) => f.id);
  const comparacion = comparacionVolumen(series, hechosHoy, hoy);
  const volumenHoy = volumen(filas.flatMap((f) => f.deHoy));
  // Duración: desde la primera serie de hoy hasta que se ve el resumen
  const [duracion] = useState(() => (inicio === null ? null : Date.now() - inicio));
  // Las cifras cuentan hacia arriba (sin animación si el sistema pide reducir movimiento)
  const duracionVista = useCuentaArriba(duracion ?? 0);
  const volumenVisto = useCuentaArriba(volumenHoy);
  const seriesVistas = useCuentaArriba(total);
  const redondo = (visto: number, final: number) => (visto === final ? final : Math.round(visto));

  // Al terminar, el entreno se guarda solo en el diario (una vez; si falla, queda el botón)
  const autoguardado = useRef(false);
  useEffect(() => {
    if (total === 0 || autoguardado.current) return;
    autoguardado.current = true;
    void guardarEnDiario();
    // guardarEnDiario solo depende de la rutina y del día, que no cambian en esta pantalla
  }, [total]);

  async function guardarEnRutina() {
    setGuardando(true);
    setError(null);
    try {
      let actualizada = rutina;
      for (const c of cambios) {
        actualizada = await configurarEjercicio(rutina.id, c.id, { series: c.ahora });
      }
      setGuardado(true);
      onRutinaGuardada(actualizada);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <article aria-label="Resumen del entrenamiento" className="resumen">
      <h3>{total === 0 ? "Resumen de hoy" : "¡Entreno hecho!"}</h3>
      <p>
        {total === 0
          ? "Hoy no has registrado series de esta rutina."
          : `${total} ${total === 1 ? "serie" : "series"} en total.`}
      </p>
      {records.length > 0 && (
        <section aria-label="Récords nuevos" className="records records-hero">
          <h4>{records.length === 1 ? "Nuevo récord" : `${records.length} récords nuevos`}</h4>
          <ul>
            {records.map((r) => (
              <li key={r.ejercicio_id}>
                <span className="record-nombre">{r.ejercicio}</span>{" "}
                <strong className="record-cifra">{pesoPorReps(r)}</strong>{" "}
                <small>(antes {formatearKilos(r.anterior)})</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {total > 0 && (
        <dl className="cifras" aria-label="Cifras del entreno">
          <div>
            <dt>Duración</dt>
            <dd>{duracion === null ? "—" : formatearDuracion(redondo(duracionVista, duracion))}</dd>
          </div>
          <div>
            <dt>Volumen</dt>
            <dd>{formatearKilos(redondo(volumenVisto, volumenHoy))}</dd>
          </div>
          <div>
            <dt>Series</dt>
            <dd>{redondo(seriesVistas, total)}</dd>
          </div>
        </dl>
      )}
      {total > 0 && comparacion && comparacion.anterior > 0 && (
        <p className="comparacion">
          {comparacion.diferencia === 0 ? (
            <>Has movido lo mismo que la vez anterior ({formatearKilos(comparacion.anterior)}).</>
          ) : (
            <>
              Has movido <strong>{formatearKilos(Math.abs(comparacion.diferencia))}</strong>{" "}
              {comparacion.diferencia > 0 ? "más" : "menos"} que la vez anterior (
              {formatearKilos(comparacion.anterior)}).
            </>
          )}
        </p>
      )}

      {comentario && (
        <figure className="comentario-entrenador">
          <figcaption>Tu entrenador</figcaption>
          <blockquote>{comentario}</blockquote>
        </figure>
      )}

      <h4>Series de hoy</h4>
      <ul>
        {filas.map((f) => (
          <li key={f.id}>
            {f.nombre}:{" "}
            {f.deHoy.length > 0 ? f.deHoy.map(pesoPorReps).join(" · ") : "sin series"}
          </li>
        ))}
      </ul>

      {total > 0 && enDiario === null && guardandoDiario && <p className="vacio">Guardando en el diario…</p>}
      {total > 0 && enDiario === null && !guardandoDiario && error && (
        <button
          type="button"
          className="primario grande"
          onClick={guardarEnDiario}
          disabled={guardandoDiario}
        >
          Guardar en el diario
        </button>
      )}
      {enDiario !== null && (
        <p role="status" className="guardado-discreto">
          ✓ Guardado en el diario.{" "}
          <a href={enlace({ pantalla: "entrenamiento", entrenamientoId: enDiario })}>
            Ver en el diario
          </a>
        </p>
      )}
      {enDiario !== null && (
        <div className="nota-entreno-bloque">
          {nota && <p className="nota-entreno">«{nota}»</p>}
          <button type="button" className="enlace-secundario" onClick={() => setAnotando(true)}>
            {nota ? "Cambiar la nota del entreno" : "Añadir una nota del entreno"}
          </button>
        </div>
      )}
      {anotando && enDiario !== null && (
        <HojaNota
          titulo="Nota del entreno"
          nota={nota}
          maximo={500}
          ejemplo="Poco dormido, mucha energía, gimnasio lleno…"
          onGuardar={async (texto) => {
            const e = await anotarEntrenamiento(enDiario, texto);
            setNota(e.nota ?? null);
          }}
          onCerrar={() => setAnotando(false)}
        />
      )}

      {cambios.length > 0 && (
        <aside aria-label="Cambios en la rutina">
          <p>Hoy cambiaste las series previstas:</p>
          <ul>
            {cambios.map((c) => (
              <li key={c.id}>
                {c.nombre}: {c.antes} → {c.ahora} series
              </li>
            ))}
          </ul>
          <button type="button" onClick={guardarEnRutina} disabled={guardando}>
            Guardar en la rutina
          </button>{" "}
          <small>Si no, la rutina se queda como estaba.</small>
        </aside>
      )}
      {guardado && <p role="status">Guardado en la rutina «{rutina.nombre}».</p>}
      {error && <p role="alert">{error}</p>}
      <p className="resumen-salidas">
        <a className="boton" href={enlace({ pantalla: "rutina", rutinaId: rutina.id })}>
          Volver a la rutina
        </a>
        <a className="boton" href={enlace({ pantalla: "inicio" })}>
          Ir al inicio
        </a>
      </p>
    </article>
  );
}
