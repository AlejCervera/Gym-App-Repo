import type { CSSProperties } from "react";
import type { EntradaDiario } from "../api/entrenamientos";
import { fechaLarga } from "../inicio/resumen";
import { cuadriculaMes, estadoDia, queToca, TEXTO_ESTADO, type Plan } from "./calendario";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const CABECERA = ["L", "M", "X", "J", "V", "S", "D"];

type Props = {
  anio: number;
  /** De 0 (enero) a 11. */
  mes: number;
  hoy: string;
  plan: Plan;
  diario: EntradaDiario[];
  /** Mes o semana anterior/siguiente, según la vista. */
  onCambiarMes: (delta: -1 | 1) => void;
  onElegirDia: (fecha: string) => void;
  /** Fase 9i: plegado en una semana (por defecto) o el mes entero. */
  vista: "semana" | "mes";
  /** Los 7 días de la semana que se ve en la vista «semana». */
  semana: string[];
  onCambiarVista: () => void;
};

/** Calendario del mes: lo planeado frente a lo hecho en cada día. Al tocar un día, su detalle. */
export function CalendarioMes(props: Props) {
  const { anio, mes, hoy, plan, diario, onCambiarMes, onElegirDia, vista, semana } = props;
  const enSemana = vista === "semana";
  const titulo = enSemana ? tituloSemana(semana) : `${MESES[mes]} de ${anio}`;
  const unidad = enSemana ? "Semana" : "Mes";
  return (
    <section className="calendario tarjeta" aria-label="Calendario">
      <div className="calendario-cabecera">
        <button type="button" className="boton-redondo discreto" aria-label={`${unidad} anterior`} onClick={() => onCambiarMes(-1)}>
          ‹
        </button>
        <h3>{titulo.charAt(0).toUpperCase() + titulo.slice(1)}</h3>
        <button type="button" className="boton-redondo discreto" aria-label={`${unidad} siguiente`} onClick={() => onCambiarMes(1)}>
          ›
        </button>
      </div>
      <div className="calendario-semana" aria-hidden="true">
        {CABECERA.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ol className="calendario-dias" aria-label={`Días de ${titulo}`}>
        {(enSemana ? semana : cuadriculaMes(anio, mes)).map((fecha, i) => {
          if (!fecha) return <li key={`hueco-${i}`} className="hueco" aria-hidden="true" />;
          const estado = estadoDia(fecha, hoy, plan, diario);
          const { rutina } = queToca(fecha, plan);
          const etiqueta = `${fechaLarga(fecha)}: ${TEXTO_ESTADO[estado]}${rutina ? ` · ${rutina.nombre}` : ""}`;
          return (
            <li key={fecha} style={{ "--i": i } as CSSProperties}>
              <button
                type="button"
                className={`dia-calendario ${estado}${fecha === hoy ? " hoy" : ""}`}
                aria-label={etiqueta}
                aria-current={fecha === hoy ? "date" : undefined}
                onClick={() => onElegirDia(fecha)}
              >
                <span className="numero">{Number(fecha.slice(8))}</span>
                <span className="marca" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className="enlace-secundario" aria-expanded={!enSemana} onClick={props.onCambiarVista}>
        {enSemana ? "Ver el mes" : "Ver solo la semana"}
      </button>
      <ul className="leyenda" aria-label="Leyenda">
        <li className="hecho">Hecho</li>
        <li className="otra">Otra cosa</li>
        <li className="no-hecho">No hecho</li>
        <li className="futuro">Toca</li>
      </ul>
    </section>
  );
}

/** «23 – 29 de noviembre» o, si cruza de mes, «30 de noviembre – 6 de diciembre». */
function tituloSemana(dias: string[]): string {
  const [ini, fin] = [dias[0], dias[6]];
  const mesDe = (f: string) => MESES[Number(f.slice(5, 7)) - 1];
  const dia = (f: string) => Number(f.slice(8));
  return mesDe(ini) === mesDe(fin)
    ? `${dia(ini)} – ${dia(fin)} de ${mesDe(fin)}`
    : `${dia(ini)} de ${mesDe(ini)} – ${dia(fin)} de ${mesDe(fin)}`;
}
