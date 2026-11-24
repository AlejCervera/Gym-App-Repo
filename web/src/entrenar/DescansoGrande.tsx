import { useEffect } from "react";
import { BotonFijo } from "../ui/BotonFijo";
import { IconoMas, IconoMenos } from "../ui/iconos";
import { Anillo, useRestante } from "./Anillo";
import { formatear, fraccion, PASO_DESCANSO, sumarTiempo, type Cronometro } from "./cronometro";
import { textoValores, type QueViene } from "./descanso";

/** Al llegar a 0, cuánto se queda el «¡A por la serie!» antes de volver solo a la serie. */
export const VOLVER_TRAS_MS = 3000;

type Props = {
  cronometro: Cronometro;
  onCambiar: (c: Cronometro | null) => void;
  viene: QueViene;
  /** Volver a la serie (o ir al siguiente ejercicio, o al resumen) sin parar el descanso. */
  onPreparar: () => void;
  /** Abrir la hoja con más controles (pausa y descanso del ejercicio). */
  onAjustes: () => void;
  /** Al terminar el descanso, pasado un momento. */
  onTerminado: () => void;
};

const textoBoton = (v: QueViene) =>
  v.tipo === "serie" ? `Preparar la serie ${v.numero}` : v.tipo === "ejercicio" ? `Ir a ${v.ejercicio}` : "Terminar entreno";

/**
 * Descanso protagonista (Fase 9i3): tras «Hecha», el reloj grande ocupa la pantalla con −15 / Saltar
 * / +15 y lo que viene después. Al llegar a 0 vuelve solo a la serie en unos segundos.
 */
export function DescansoGrande({ cronometro, onCambiar, viene, onPreparar, onAjustes, onTerminado }: Props) {
  const queda = useRestante(cronometro) ?? 0;
  const terminado = queda === 0;

  useEffect(() => {
    if (!terminado) return;
    const t = setTimeout(onTerminado, VOLVER_TRAS_MS);
    return () => clearTimeout(t);
  }, [terminado, onTerminado]);

  const sumar = (ms: number) => onCambiar(sumarTiempo(cronometro, ms, Date.now()));
  const detalle = viene.tipo === "fin" ? "" : textoValores(viene.valores);

  return (
    <section className="descanso-protagonista" aria-label="Descanso">
      <Anillo fraccion={fraccion(cronometro, Date.now())} tamano={220} grosor={12} terminado={terminado}>
        <span role="timer" aria-label="Tiempo de descanso" className="descanso-tiempo">
          {formatear(queda)}
        </span>
        <span className="descanso-total">
          {terminado
            ? viene.tipo === "serie"
              ? `¡A por la serie ${viene.numero}!`
              : "¡Vamos!"
            : `de ${formatear(cronometro.duracion)}`}
        </span>
      </Anillo>

      <div className="descanso-controles">
        <button type="button" aria-label="Restar 15 segundos" onClick={() => sumar(-PASO_DESCANSO)} disabled={terminado}>
          <IconoMenos tamano={18} /> 15 s
        </button>
        <button type="button" className="descanso-saltar" aria-label="Saltar el descanso" onClick={() => onCambiar(null)}>
          Saltar
        </button>
        <button type="button" aria-label="Sumar 15 segundos" onClick={() => sumar(PASO_DESCANSO)}>
          <IconoMas tamano={18} /> 15 s
        </button>
      </div>
      <button type="button" className="enlace-secundario" onClick={onAjustes}>
        Más ajustes del descanso
      </button>

      <div className="descanso-viene" aria-label="Lo que viene">
        {viene.tipo === "fin" ? (
          <p>
            <strong>Era la última serie.</strong> Termina el entreno cuando quieras.
          </p>
        ) : (
          <p>
            <span className="etiqueta">{viene.tipo === "serie" ? `Siguiente: serie ${viene.numero}` : "Siguiente ejercicio"}</span>
            <strong>{viene.ejercicio}</strong>
            {detalle && <span className="descanso-valores"> · {detalle}</span>}
          </p>
        )}
      </div>

      <BotonFijo sinPestanas>
        <button type="button" className="primario" onClick={onPreparar}>
          {textoBoton(viene)}
        </button>
      </BotonFijo>
    </section>
  );
}
