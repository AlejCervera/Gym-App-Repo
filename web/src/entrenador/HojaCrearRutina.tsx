import { useState, type FormEvent } from "react";
import { guardarPropuesta, proponerRutina, type PropuestaRutina } from "../api/entrenador";
import { DIAS_SEMANA } from "../diario/SelectorSemana";
import type { Rutina } from "../rutinas/rutina";
import { HojaInferior } from "../ui/HojaInferior";
import { CupoIA } from "./CupoIA";

type Props = {
  onGuardada: (r: Rutina) => void;
  onCerrar: () => void;
};

const EJEMPLO = "Ej.: 3 días a la semana, 45 minutos, sin máquinas, quiero trabajar más pierna";

/** Describes la rutina y el entrenador (IA) la propone; se revisa y se guarda (Fase 9i2). */
export function HojaCrearRutina({ onGuardada, onCerrar }: Props) {
  const [descripcion, setDescripcion] = useState("");
  const [propuesta, setPropuesta] = useState<PropuestaRutina | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consultas, setConsultas] = useState(0);
  const [sinCupo, setSinCupo] = useState(false);

  async function proponer(e?: FormEvent) {
    e?.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      setPropuesta(await proponerRutina(descripcion));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido preparar la rutina");
    } finally {
      setOcupado(false);
      setConsultas((n) => n + 1);
    }
  }

  async function guardar() {
    if (!propuesta) return;
    setOcupado(true);
    setError(null);
    try {
      onGuardada(await guardarPropuesta(propuesta));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido guardar");
      setOcupado(false);
    }
  }

  const cambiarDia = (d: number) =>
    setPropuesta(
      (p) => p && { ...p, dias: p.dias.includes(d) ? p.dias.filter((x) => x !== d) : [...p.dias, d].sort() },
    );

  return (
    <HojaInferior titulo="Que te la prepare el entrenador" onCerrar={onCerrar}>
      {!propuesta ? (
        <form onSubmit={proponer} aria-label="Describe tu rutina" className="formulario-hoja">
          <label>
            ¿Qué quieres entrenar?
            <textarea
              value={descripcion}
              maxLength={300}
              rows={3}
              placeholder={EJEMPLO}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </label>
          <CupoIA version={consultas} onCupo={(c) => setSinCupo(c.restantes === 0)} />
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="grande primario" disabled={ocupado || sinCupo || !descripcion.trim()}>
            {ocupado ? "Pensando…" : "Proponer rutina"}
          </button>
        </form>
      ) : (
        <div className="propuesta" aria-label="Rutina propuesta" role="group">
          <label>
            Nombre
            <input
              value={propuesta.nombre}
              maxLength={60}
              onChange={(e) => setPropuesta({ ...propuesta, nombre: e.target.value })}
            />
          </label>
          {propuesta.resumen && <p className="subtitulo">{propuesta.resumen}</p>}
          <ol aria-label="Ejercicios propuestos" className="propuesta-ejercicios">
            {propuesta.ejercicios.map((e) => (
              <li key={e.ejercicio_id}>
                <span>{e.nombre}</span>
                <span className="plan">
                  {e.series} × {e.reps_min === e.reps_max ? e.reps_min : `${e.reps_min}-${e.reps_max}`}
                </span>
              </li>
            ))}
          </ol>
          <p className="subtitulo">Días de la semana (se añaden a tu plan):</p>
          <div className="dias-propuesta" role="group" aria-label="Días">
            {DIAS_SEMANA.map((nombre, i) => (
              <button
                key={nombre}
                type="button"
                className="chip"
                aria-pressed={propuesta.dias.includes(i)}
                aria-label={nombre}
                onClick={() => cambiarDia(i)}
              >
                {nombre.slice(0, 1)}
              </button>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
          <button type="button" className="grande primario" onClick={guardar} disabled={ocupado || !propuesta.nombre.trim()}>
            Guardar rutina
          </button>
          <button type="button" className="enlace-secundario" onClick={() => setPropuesta(null)} disabled={ocupado}>
            Cambiar la descripción
          </button>
        </div>
      )}
    </HojaInferior>
  );
}
