import { useCallback, useEffect, useMemo, useState } from "react";
import { listarEntrenamientos, type EntradaDiario } from "../api/entrenamientos";
import { ApiError } from "../api/http";
import { cambiarDia, guardarSemana, leerCambios, leerSemana, volverAlPlan } from "../api/plan";
import { listarRutinas } from "../api/rutinas";
import { listarSeries } from "../api/series";
import { fechaCorta } from "../inicio/resumen";
import { enlace } from "../navegacion";
import type { Rutina } from "../rutinas/rutina";
import { hoyISO, type Serie } from "../series/serie";
import { CalendarioMes } from "./CalendarioMes";
import { diasDeLaSemana, limitesMes, sumarDias, type Plan } from "./calendario";
import { resumenEntrada } from "./entrada";
import { HojaDia } from "./HojaDia";
import { HojaPlanSemanal } from "./HojaPlanSemanal";
import { VACIO } from "../textos";
import { Progreso } from "./Progreso";

type Props = { onSesionCaducada: () => void };

/** Diario: arriba el calendario (planeado frente a hecho) y debajo los entrenos guardados. */
export function DiarioPage({ onSesionCaducada }: Props) {
  const hoy = useMemo(() => hoyISO(), []);
  const [mes, setMes] = useState(() => ({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) - 1 }));
  const [entradas, setEntradas] = useState<EntradaDiario[] | null>(null);
  const [rutinas, setRutinas] = useState<Rutina[]>([]);
  const [series, setSeries] = useState<Serie[]>([]);
  const [plan, setPlan] = useState<Plan>({ semana: Array(7).fill(null), cambios: [] });
  const [dia, setDia] = useState<string | null>(null);
  const [editandoPlan, setEditandoPlan] = useState(false);
  // El calendario empieza plegado en la semana de hoy (Fase 9i); «Ver el mes» lo despliega
  const [vista, setVista] = useState<"semana" | "mes">("semana");
  const [semanaDe, setSemanaDe] = useState(hoy);
  const dias = diasDeLaSemana(semanaDe);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorHoja, setErrorHoja] = useState<string | null>(null);

  const fallo = useCallback(
    (e: Error) => {
      if (e instanceof ApiError && e.status === 401) onSesionCaducada();
      else setError(e.message);
    },
    [onSesionCaducada],
  );

  useEffect(() => {
    Promise.all([listarEntrenamientos(), listarRutinas(), leerSemana(), listarSeries()])
      .then(([d, r, semana, s]) => {
        setEntradas(d);
        setRutinas(r);
        setPlan((p) => ({ ...p, semana }));
        setSeries(s);
      })
      .catch(fallo);
  }, [fallo]);

  // Los cambios de días concretos se piden por meses enteros: en la vista de semana, el mes (o
  // los dos meses) de esa semana; así la de hoy coincide con lo precargado
  const mesDe = (f: string) => [Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1] as const;
  const desde = vista === "mes" ? limitesMes(mes.anio, mes.mes).desde : limitesMes(...mesDe(dias[0])).desde;
  const hasta = vista === "mes" ? limitesMes(mes.anio, mes.mes).hasta : limitesMes(...mesDe(dias[6])).hasta;
  useEffect(() => {
    leerCambios(desde, hasta)
      .then((cambios) => setPlan((p) => ({ ...p, cambios })))
      .catch(fallo);
  }, [desde, hasta, fallo]);

  function cambiarVista() {
    if (vista === "semana") {
      const [anio, m] = mesDe(semanaDe);
      setMes({ anio, mes: m });
      setVista("mes");
    } else {
      const primero = limitesMes(mes.anio, mes.mes).desde;
      setSemanaDe(hoy.slice(0, 7) === primero.slice(0, 7) ? hoy : primero);
      setVista("semana");
    }
  }

  function cambiarMes(delta: -1 | 1) {
    if (vista === "semana") {
      setSemanaDe((f) => sumarDias(f, 7 * delta));
      return;
    }
    setMes(({ anio, mes: m }) => {
      const nuevo = m + delta;
      return { anio: anio + Math.floor(nuevo / 12), mes: (nuevo + 12) % 12 };
    });
  }

  async function ejecutar(accion: () => Promise<void>, alTerminar?: () => void) {
    setOcupado(true);
    setErrorHoja(null);
    try {
      await accion();
      alTerminar?.();
    } catch (e) {
      setErrorHoja(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setOcupado(false);
    }
  }

  const sinCambio = (fecha: string) => plan.cambios.filter((c) => c.fecha !== fecha);

  return (
    <section>
      <h2>Diario</h2>
      {error && <p role="alert">{error}</p>}

      <CalendarioMes
        anio={mes.anio}
        mes={mes.mes}
        hoy={hoy}
        plan={plan}
        diario={entradas ?? []}
        onCambiarMes={cambiarMes}
        vista={vista}
        semana={dias}
        onCambiarVista={cambiarVista}
        onElegirDia={(f) => {
          setErrorHoja(null);
          setDia(f);
        }}
      />
      <button
        type="button"
        className="boton-anadir"
        onClick={() => {
          setErrorHoja(null);
          setEditandoPlan(true);
        }}
      >
        Editar plan semanal
      </button>

      {entradas !== null && <Progreso hoy={hoy} diario={entradas} series={series} />}

      <h3>Entrenos</h3>
      {entradas === null && !error && <p>Cargando…</p>}
      {entradas?.length === 0 && (
        <p className="vacio">
          {VACIO.entrenos}{" "}
          <a className="boton" href={enlace({ pantalla: "rutinas" })}>
            Ir a rutinas
          </a>
        </p>
      )}
      {entradas && entradas.length > 0 && (
        <ul aria-label="Entrenamientos" className="lista-entrenos">
          {entradas.map((e) => (
            <li key={e.id}>
              {/* La fila entera se toca, con › (Fase 9i) */}
              <a className="fila-tocable" href={enlace({ pantalla: "entrenamiento", entrenamientoId: e.id })}>
                <span>
                  <strong>{fechaCorta(e.fecha)}</strong> · {e.rutina_nombre}
                  <small className="subtitulo">{resumenEntrada(e)}</small>
                </span>
                <span aria-hidden="true" className="flecha">
                  ›
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {dia && (
        <HojaDia
          fecha={dia}
          hoy={hoy}
          plan={plan}
          diario={entradas ?? []}
          rutinas={rutinas}
          ocupado={ocupado}
          error={errorHoja}
          onCambiar={(rutinaId) =>
            ejecutar(async () => {
              const cambio = await cambiarDia(dia, rutinaId);
              setPlan((p) => ({ ...p, cambios: [...sinCambio(dia), cambio] }));
            })
          }
          onVolverAlPlan={() =>
            ejecutar(async () => {
              await volverAlPlan(dia);
              setPlan((p) => ({ ...p, cambios: sinCambio(dia) }));
            })
          }
          onCerrar={() => setDia(null)}
        />
      )}

      {editandoPlan && (
        <HojaPlanSemanal
          semana={plan.semana}
          rutinas={rutinas}
          ocupado={ocupado}
          error={errorHoja}
          onGuardar={(dias) =>
            ejecutar(
              async () => {
                const semana = await guardarSemana(dias);
                setPlan((p) => ({ ...p, semana }));
              },
              () => setEditandoPlan(false),
            )
          }
          onCerrar={() => setEditandoPlan(false)}
        />
      )}
    </section>
  );
}
