import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { obtenerHistorial, type Historial } from "../api/historial";
import { urlImagen } from "../api/imagenes";
import { anotarSerie, borrarSerie, crearSerie } from "../api/series";
import { enlaceHistorial } from "../navegacion";
import { MAX_SERIES, textoPlan } from "../rutinas/rutina";
import { aPeticion, formatearFecha, pesoPorReps, type Serie } from "../series/serie";
import { Aviso } from "../ui/Aviso";
import { BotonFijo } from "../ui/BotonFijo";
import { ContadorBotones } from "../ui/ContadorBotones";
import { FotoCirculo } from "../ui/FotoCirculo";
import { IconoCheck, IconoMas, IconoMenos, IconoReloj } from "../ui/iconos";
import { leerNumero } from "../ui/pasos";
import { formatear } from "./cronometro";
import { PASO_KG, pistaProgresion } from "./estadisticas";
import { FotoHoja } from "./FotoHoja";
import { HojaDiscos } from "./HojaDiscos";
import { HojaNota } from "../ui/HojaNota";
import { casillas, puedeQuitar } from "./plan";
import { seriesDeHoy, ultimaSesion, valoresIniciales } from "./progreso";

type Props = {
  ejercicioId: number;
  hoy: string;
  /** Series previstas para hoy y repeticiones objetivo. */
  previstas: number;
  repsMin: number | null;
  repsMax: number | null;
  /** Descanso de este ejercicio (ms); al tocarlo se abre la hoja del descanso. */
  descanso: number;
  onAbrirDescanso: () => void;
  onCambiarPrevistas: (n: number) => void;
  /** Se llama tras guardar cada serie (arranca el cronómetro de descanso). */
  onGuardada: (s: Serie) => void;
  /** Se llama al deshacer una serie recién guardada. */
  onBorrada: (id: number) => void;
  /** A dónde lleva el botón fijo al completar el ejercicio. */
  siguiente: { href: string; texto: string };
  /** Si va en superserie (Fase 9g): con qué ejercicio y si es el 1.º o el 2.º. */
  superserie?: { con: string; posicion: 1 | 2 } | null;
  /** «Máquina ocupada» (9i2): abre las alternativas del entrenador. */
  onMaquinaOcupada?: () => void;
  /** Si hoy este ejercicio sustituye a otro de la rutina: su nombre. */
  sustituye?: string;
  onVolverAlOriginal?: () => void;
};

const KILOS = { paso: PASO_KG, min: 0, max: 999 };
const REPS = { paso: 1, min: 1, max: 100 };

/** Un ejercicio en modo foco: series de hoy, kilos y repeticiones en grande y «Hecha». */
export function PasoEjercicio(props: Props) {
  const { ejercicioId, hoy, previstas, repsMin, repsMax, onCambiarPrevistas, onGuardada, onBorrada } = props;
  const [historial, setHistorial] = useState<Historial | null>(null);
  const [peso, setPeso] = useState("");
  const [repeticiones, setRepeticiones] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [recienGuardada, setRecienGuardada] = useState<Serie | null>(null);
  const [fotoAbierta, setFotoAbierta] = useState(false);
  const [versionFoto, setVersionFoto] = useState(0);
  const [anotando, setAnotando] = useState<Serie | null>(null);
  const [discosAbierto, setDiscosAbierto] = useState(false);
  const idFormulario = useId();
  const cerrarAviso = useCallback(() => setRecienGuardada(null), []);

  useEffect(() => {
    // Si la carga se repite o se cancela, su respuesta tardía no debe pisar lo ya escrito.
    let vigente = true;
    obtenerHistorial(ejercicioId)
      .then((h) => {
        if (!vigente) return;
        setHistorial(h);
        const v = valoresIniciales(h.series, hoy);
        setPeso(v.peso);
        setRepeticiones(v.repeticiones || (repsMin ? String(repsMin) : ""));
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
    // repsMin solo sirve para el valor inicial: no se recarga el historial si cambia
  }, [ejercicioId, hoy]);

  if (!historial) return error ? <p role="alert">{error}</p> : <p>Cargando…</p>;

  const { ejercicio, series } = historial;
  const anterior = ultimaSesion(series, hoy);
  const hechas = seriesDeHoy(series, hoy);
  const estado = casillas(hechas.length, previstas);
  const pista = estado.completado ? null : pistaProgresion(leerNumero(peso), repsMax);

  /** Tras guardar o deshacer: los valores de la serie que toca ahora (repetir la última vez). */
  function proponerSiguiente(todas: Serie[]) {
    const v = valoresIniciales(todas, hoy);
    if (v.peso) setPeso(v.peso);
    if (v.repeticiones) setRepeticiones(v.repeticiones);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const nueva = await crearSerie(aPeticion({ fecha: hoy, ejercicio, peso, repeticiones }));
      setHistorial((h) => h && { ...h, series: [nueva, ...h.series] });
      proponerSiguiente([nueva, ...series]);
      setRecienGuardada(nueva);
      onGuardada(nueva);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setGuardando(false);
    }
  }

  async function deshacer(s: Serie) {
    setError(null);
    try {
      await borrarSerie(s.id);
      setHistorial((h) => h && { ...h, series: h.series.filter((x) => x.id !== s.id) });
      proponerSiguiente(series.filter((x) => x.id !== s.id));
      onBorrada(s.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido deshacer");
    }
  }

  return (
    <article aria-label={ejercicio.nombre} className="paso">
      <div className="paso-cabecera">
        <FotoCirculo
          nombre={ejercicio.nombre}
          src={ejercicio.imagen ? urlImagen(ejercicio.id, versionFoto) : null}
          onAbrir={() => setFotoAbierta(true)}
        />
        <div>
          <h2>{ejercicio.nombre}</h2>
          <p className="paso-objetivo">
            Objetivo: {textoPlan({ series: previstas, reps_min: repsMin, reps_max: repsMax })}
            <span aria-hidden="true"> · </span>
            <button
              type="button"
              className="paso-descanso"
              onClick={props.onAbrirDescanso}
              aria-label={`Descanso ${formatear(props.descanso)}: cambiarlo`}
            >
              <span className="pildora">
                <IconoReloj tamano={15} />
                {formatear(props.descanso)}
              </span>
            </button>
          </p>
        </div>
      </div>

      {props.sustituye && (
        <p className="paso-sustituye">
          Hoy en lugar de <strong>{props.sustituye}</strong>{" "}
          <button type="button" className="chip" onClick={props.onVolverAlOriginal}>
            Volver a {props.sustituye}
          </button>
        </p>
      )}
      {props.superserie && (
        <p className="paso-superserie">
          <span className="pildora">Superserie {props.superserie.posicion} de 2</span> con{" "}
          <strong>{props.superserie.con}</strong>
        </p>
      )}

      <div className="paso-series">
        <ol aria-label="Series de hoy" className="puntos">
          {hechas.map((s, i) => (
            <li key={s.id} className={s.nota ? "hecha con-nota" : "hecha"}>
              <button type="button" className="pildora-serie" onClick={() => setAnotando(s)}>
                <IconoCheck />
                <span className="oculto"> Serie {i + 1} ·</span> {pesoPorReps(s)}
                {s.nota && <span className="oculto"> · con nota</span>}
              </button>
            </li>
          ))}
          {estado.siguiente !== null && (
            <li aria-current="step" className="siguiente">
              <span className="oculto">Ahora: serie </span>
              {estado.siguiente}
            </li>
          )}
          {Array.from({ length: estado.pendientes }, (_, i) => (
            <li key={`pendiente-${i}`} className="pendiente">
              <span className="oculto">Serie </span>
              {(estado.siguiente ?? 0) + i + 1}
            </li>
          ))}
        </ol>
        <div className="ajuste-series">
          <button
            type="button"
            aria-label="Quitar serie"
            disabled={!puedeQuitar(hechas.length, previstas)}
            onClick={() => onCambiarPrevistas(previstas - 1)}
          >
            <IconoMenos tamano={18} />
          </button>
          <button
            type="button"
            aria-label="Añadir serie"
            disabled={previstas >= MAX_SERIES}
            onClick={() => onCambiarPrevistas(previstas + 1)}
          >
            <IconoMas tamano={18} />
          </button>
        </div>
      </div>

      {estado.completado ? (
        <p role="status" className="completado">
          ¡Ejercicio completado!
        </p>
      ) : (
        <form id={idFormulario} onSubmit={guardar} noValidate aria-label={`Serie ${estado.siguiente}`}>
          <div className="contadores">
            <ContadorBotones
              etiqueta="Peso (kg)"
              unidad="kg"
              modoTeclado="decimal"
              valor={peso}
              onCambio={setPeso}
              {...KILOS}
            />
            <ContadorBotones
              etiqueta="Repeticiones"
              unidad="rep."
              modoTeclado="numeric"
              valor={repeticiones}
              onCambio={setRepeticiones}
              {...REPS}
            />
          </div>
        </form>
      )}

      {/* Acciones secundarias juntas, en botones pequeños (Fase 9i) */}
      <div className="acciones-paso">
        {!estado.completado && (
          <button type="button" className="chip" onClick={() => setDiscosAbierto(true)}>
            Discos
          </button>
        )}
        <a className="chip" href={enlaceHistorial(ejercicio.id)}>
          Ver historial
        </a>
        {!estado.completado && hechas.length === 0 && props.onMaquinaOcupada && !props.sustituye && (
          <button type="button" className="chip" onClick={props.onMaquinaOcupada}>
            Máquina ocupada
          </button>
        )}
      </div>

      <p className="paso-referencia">
        {anterior ? (
          <>
            La última vez ({formatearFecha(anterior.fecha)}):{" "}
            <strong>{anterior.series.map(pesoPorReps).join(" · ")}</strong>
          </>
        ) : (
          "Primera vez con este ejercicio."
        )}
      </p>
      {anterior?.series.some((x) => x.nota) && (
        <ul className="notas-anteriores" aria-label="Notas de la última vez">
          {anterior.series
            .filter((x) => x.nota)
            .map((x) => (
              <li key={x.id}>
                <span className="oculto">{pesoPorReps(x)}: </span>«{x.nota}»
              </li>
            ))}
        </ul>
      )}
      {pista && <p className="pista">{pista}</p>}
      {error && <p role="alert">{error}</p>}

      <BotonFijo sinPestanas>
        {estado.completado ? (
          <a className="boton primario" href={props.siguiente.href}>
            {props.siguiente.texto}
          </a>
        ) : (
          <button type="submit" form={idFormulario} disabled={guardando}>
            Hecha · empezar descanso
          </button>
        )}
      </BotonFijo>

      {recienGuardada && (
        <Aviso
          key={recienGuardada.id}
          mensaje={`Serie guardada: ${pesoPorReps(recienGuardada)}`}
          onDeshacer={() => deshacer(recienGuardada)}
          onCerrar={cerrarAviso}
        />
      )}
      {anotando && (
        <HojaNota
          titulo={`Nota de la serie ${hechas.findIndex((x) => x.id === anotando.id) + 1}`}
          nota={anotando.nota}
          maximo={200}
          ejemplo="Molestia en el hombro, agarre cerrado…"
          onGuardar={async (nota) => {
            const anotada = await anotarSerie(anotando.id, nota);
            setHistorial((h) => h && { ...h, series: h.series.map((x) => (x.id === anotada.id ? anotada : x)) });
          }}
          onCerrar={() => setAnotando(null)}
        />
      )}
      {discosAbierto && <HojaDiscos peso={leerNumero(peso)} onCerrar={() => setDiscosAbierto(false)} />}
      {fotoAbierta && (
        <FotoHoja
          ejercicio={ejercicio}
          series={series}
          hoy={hoy}
          onCambio={(e) => {
            setHistorial((h) => h && { ...h, ejercicio: e });
            setVersionFoto(Date.now());
          }}
          onCerrar={() => setFotoAbierta(false)}
        />
      )}
    </article>
  );
}
