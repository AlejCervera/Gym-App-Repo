import { useEffect, useRef, useState } from "react";
import { pedirAlternativas, type Alternativa } from "../api/entrenador";
import { HojaInferior } from "../ui/HojaInferior";
import { CupoIA } from "./CupoIA";

type Props = {
  ejercicio: { id: number; nombre: string };
  /** Cambiarlo solo hoy (sus series cuentan para el entreno del diario). */
  onSoloHoy: (a: Alternativa) => Promise<void>;
  /** Cambiarlo en la rutina, para siempre (no en las predefinidas). */
  onEnLaRutina?: (a: Alternativa) => Promise<void>;
  onCerrar: () => void;
};

/** «Máquina ocupada»: el entrenador (IA) propone 2-3 ejercicios para lo mismo (Fase 9i2). */
export function HojaAlternativas({ ejercicio, onSoloHoy, onEnLaRutina, onCerrar }: Props) {
  const [alternativas, setAlternativas] = useState<Alternativa[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [consultas, setConsultas] = useState(0);

  // Gasta una consulta: una sola vez por ejercicio, aunque React repita el efecto (StrictMode)
  const pedido = useRef<number | null>(null);
  useEffect(() => {
    if (pedido.current === ejercicio.id) return;
    pedido.current = ejercicio.id;
    pedirAlternativas(ejercicio.id)
      .then(setAlternativas)
      .catch((e: Error) => setError(e.message))
      .finally(() => setConsultas((n) => n + 1));
  }, [ejercicio.id]);

  async function elegir(accion: () => Promise<void>) {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      onCerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido cambiar");
      setOcupado(false);
    }
  }

  return (
    <HojaInferior titulo={`En lugar de ${ejercicio.nombre}`} onCerrar={onCerrar}>
      {alternativas === null && !error && <p>Buscando alternativas…</p>}
      {alternativas && (
        <ul aria-label="Alternativas" className="alternativas">
          {alternativas.map((a) => (
            <li key={a.ejercicio_id}>
              <div>
                <strong>{a.nombre}</strong>
                <small className="subtitulo">{a.motivo}</small>
              </div>
              <div className="alternativa-acciones">
                <button
                  type="button"
                  className="primario"
                  disabled={ocupado}
                  aria-label={`Solo hoy: ${a.nombre}`}
                  onClick={() => elegir(() => onSoloHoy(a))}
                >
                  Solo hoy
                </button>
                {onEnLaRutina && (
                  <button
                    type="button"
                    disabled={ocupado}
                    aria-label={`En la rutina: ${a.nombre}`}
                    onClick={() => elegir(() => onEnLaRutina(a))}
                  >
                    En la rutina
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      {consultas > 0 && <CupoIA version={consultas} />}
    </HojaInferior>
  );
}
