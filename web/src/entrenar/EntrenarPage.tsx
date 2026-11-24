import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError } from "../api/http";
import { deshacerSustitucion, sustituirHoy, type Alternativa } from "../api/entrenador";
import { obtenerRutina } from "../api/rutinas";
import { conSustituciones } from "../entrenador/logica";
import { HojaAlternativas } from "../entrenador/HojaAlternativas";
import { aplicarSustitucion } from "../rutinas/recomendaciones";
import { borrarSerie, listarSeries } from "../api/series";
import { guardarUltimaRutina } from "../inicio/resumen";
import { precargarHistoriales } from "../precarga";
import { enlace, enlaceRutina } from "../navegacion";
import type { Rutina } from "../rutinas/rutina";
import { hoyISO, pesoPorReps, type Serie } from "../series/serie";
import { Aviso } from "../ui/Aviso";
import { HojaInferior } from "../ui/HojaInferior";
import { IconoCerrar, IconoEjercicios } from "../ui/iconos";
import { desbloquearAudio, useMantenerPantalla } from "./aviso";
import {
  guardarCronometro,
  guardarDuracion,
  iniciar,
  leerCronometro,
  leerDuracion,
  restante,
  type Cronometro,
} from "./cronometro";
import { CronometroPanel } from "./CronometroPanel";
import { leerInicio, marcarInicio } from "./estadisticas";
import { guardarAjustes, leerAjustes } from "./plan";
import { PasoEjercicio } from "./PasoEjercicio";
import { pareja, trasGuardar } from "./superserie";
import { contarHoy } from "./progreso";
import { RelojDescanso } from "./RelojDescanso";
import { DescansoGrande } from "./DescansoGrande";
import { queViene } from "./descanso";
import { valoresIniciales } from "./progreso";
import { ResumenEntreno } from "./ResumenEntreno";
import { TiempoEntreno } from "./TiempoEntreno";

type Props = { rutinaId: number; paso: number | "fin"; onSesionCaducada: () => void };

export function EntrenarPage({ rutinaId, paso, onSesionCaducada }: Props) {
  const [rutina, setRutina] = useState<Rutina | null>(null);
  const [series, setSeries] = useState<Serie[]>([]);
  // Superserie: al saltar al otro ejercicio, el aviso «Deshacer» lo muestra esta pantalla (9i)
  const [saltada, setSaltada] = useState<{ serie: Serie; desde: number } | null>(null);
  const cerrarSaltada = useCallback(() => setSaltada(null), []);
  const [buscandoAlternativa, setBuscandoAlternativa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Paso en el que se abrió la lista de ejercicios: al cambiar de paso se cierra sola.
  const [listaEnPaso, setListaEnPaso] = useState<number | "fin" | null>(null);
  const listaAbierta = listaEnPaso === paso;
  const setListaAbierta = (abierta: boolean) => setListaEnPaso(abierta ? paso : null);
  // Igual con la hoja del descanso
  const [descansoEnPaso, setDescansoEnPaso] = useState<number | "fin" | null>(null);
  const descansoAbierto = descansoEnPaso === paso;
  // Descanso protagonista (9i3): el reloj grande, en el paso donde empezó (o al recargar a mitad)
  const [grandeEnPaso, setGrandeEnPaso] = useState<number | "fin" | null>(() => {
    const c = leerCronometro();
    return c && restante(c, Date.now()) > 0 ? paso : null;
  });
  const cerrarGrande = useCallback(() => setGrandeEnPaso(null), []);
  const hoy = useMemo(() => hoyISO(), []);
  // Inicio del entreno de hoy: con la primera serie guardada (no al abrir la pantalla)
  const [inicio, setInicio] = useState<number | null>(() => leerInicio(rutinaId, hoy));
  // El descanso de cada ejercicio se guarda en el navegador; esto solo fuerza a repintar.
  const [, setVersionDescanso] = useState(0);
  // Series previstas para hoy cuando difieren de la rutina (+/− durante el entrenamiento)
  const [ajustes, setAjustes] = useState<Record<number, number>>(() => leerAjustes(rutinaId, hoy));

  useEffect(() => {
    // Con la fecha de hoy: trae los ejercicios cambiados solo hoy («máquina ocupada», 9i2)
    Promise.all([obtenerRutina(rutinaId, hoy), listarSeries()])
      .then(([r, s]) => {
        setRutina(r);
        setSeries(s);
        guardarUltimaRutina(r); // para «Continuar con…» en el inicio
        void precargarHistoriales(r.ejercicios.map((e) => e.id)); // pasar al siguiente sin esperar
      })
      .catch((e: Error) => {
        if (e instanceof ApiError && e.status === 401) onSesionCaducada();
        else setError(e.message);
      });
  }, [rutinaId, onSesionCaducada]);

  // Descanso: se recuerda para no perderlo al recargar; arranca solo al guardar una serie.
  const [cronometro, setCronometro] = useState<Cronometro | null>(() => leerCronometro());
  useMantenerPantalla();
  // Al llegar al resumen el entreno ha terminado: sin descanso pendiente para el próximo (9i3)
  useEffect(() => {
    if (paso !== "fin") return;
    setCronometro(null);
    guardarCronometro(null);
  }, [paso]);

  function cambiarAjustes(nuevos: Record<number, number>) {
    setAjustes(nuevos);
    guardarAjustes(rutinaId, hoy, nuevos);
  }

  function cambiarCronometro(c: Cronometro | null) {
    setCronometro(c);
    guardarCronometro(c);
  }

  function cambiarDescanso(ejercicioId: number, ms: number) {
    guardarDuracion(ms, ejercicioId);
    setVersionDescanso((v) => v + 1);
  }

  const salir = (
    <a href={enlaceRutina(rutinaId)} className="entreno-salir" aria-label="Salir del entreno">
      <IconoCerrar />
    </a>
  );
  if (!rutina) {
    return (
      <section>
        {salir}
        {error ? <p role="alert">{error}</p> : <p>Cargando…</p>}
      </section>
    );
  }

  // La rutina tal como se entrena hoy: con los ejercicios cambiados solo hoy en su sitio
  const { rutina: deHoy, originales } = conSustituciones(rutina);
  const ejercicios = deHoy.ejercicios;
  if (ejercicios.length === 0) {
    return (
      <section>
        {salir}
        <p>Esta rutina no tiene ejercicios: añade alguno antes de entrenar.</p>
      </section>
    );
  }

  const ir = (p: number | "fin") => enlace({ pantalla: "entrenar", rutinaId, paso: p });
  const cuenta = contarHoy(series, hoy);
  const previstas = (id: number, base: number) => ajustes[id] ?? base;
  const actual = paso === "fin" ? null : Math.min(Math.max(paso, 0), ejercicios.length - 1);

  if (actual === null) {
    // Resumen final: el entreno ha terminado, sin reloj ni lista de ejercicios.
    return (
      <section className="entreno">
        <ResumenEntreno
          rutina={deHoy}
          sustituidos={[...originales.keys()]}
          series={series}
          hoy={hoy}
          inicio={inicio}
          ajustes={ajustes}
          onRutinaGuardada={(r) => {
            setRutina(r);
            cambiarAjustes({});
          }}
        />
      </section>
    );
  }

  const e = ejercicios[actual];

  // «Máquina ocupada» (9i2): el id del ejercicio de la rutina al que corresponde el actual
  const original = (id: number) => originales.get(id)?.id ?? id;
  async function cambiarHoy(id: number, a: Alternativa) {
    const lista = await sustituirHoy(rutinaId, original(id), a.ejercicio_id, hoy);
    setRutina((r) => r && { ...r, sustituciones: lista });
  }
  async function cambiarEnLaRutina(id: number, a: Alternativa) {
    const quitar = rutina!.ejercicios.find((x) => x.id === original(id))!;
    const nueva = await aplicarSustitucion(rutina!, {
      quitar_id: quitar.id,
      quitar_nombre: quitar.nombre,
      poner_id: a.ejercicio_id,
      poner_nombre: a.nombre,
      motivo: a.motivo,
    });
    setRutina({ ...nueva, sustituciones: rutina!.sustituciones?.filter((s) => s.original_id !== quitar.id) });
  }
  async function volverAlOriginal(id: number) {
    const o = original(id);
    await deshacerSustitucion(rutinaId, o, hoy);
    setRutina((r) => r && { ...r, sustituciones: r.sustituciones?.filter((s) => s.original_id !== o) });
  }
  const esUltimo = actual === ejercicios.length - 1;
  const otro = pareja(ejercicios, actual);
  const verGrande = grandeEnPaso === paso && cronometro !== null;
  const viene = queViene(
    ejercicios,
    actual,
    (i) => cuenta.get(ejercicios[i].id) ?? 0,
    (i) => previstas(ejercicios[i].id, ejercicios[i].series) - (cuenta.get(ejercicios[i].id) ?? 0),
    (i) => valoresIniciales(series.filter((x) => x.ejercicio_id === ejercicios[i].id), hoy),
  );
  const superserie =
    otro === null ? null : { con: ejercicios[otro].nombre, posicion: otro > actual ? (1 as const) : (2 as const) };

  return (
    // Cualquier toque desbloquea el sonido (iPhone solo lo permite tras una pulsación).
    <section onPointerDown={desbloquearAudio} className="entreno">
      <header className="entreno-cabecera">
        {salir}
        <div className="entreno-titulo">
          <h2>
            <span className="oculto">Entrenando: </span>
            {rutina.nombre}
          </h2>
          <TiempoEntreno inicio={inicio} />
        </div>
        <div className="entreno-derecha">
          <RelojDescanso
            cronometro={cronometro}
            onAbrir={() => setGrandeEnPaso(paso)}
            soloAviso={verGrande}
          />
          <button type="button" className="entreno-lista" onClick={() => setListaAbierta(true)}>
            <IconoEjercicios />
            <span className="oculto">Ejercicios</span>
          </button>
        </div>
      </header>

      <div className="progreso" aria-hidden="true">
        {ejercicios.map((x, i) => {
          const completo = (cuenta.get(x.id) ?? 0) >= previstas(x.id, x.series);
          const clase = i === actual ? "actual" : completo ? "hecho" : "";
          return <span key={x.id} className={clase} />;
        })}
      </div>
      <p className="oculto">
        Ejercicio {actual + 1} de {ejercicios.length}
      </p>

      {listaAbierta && (
        <HojaInferior titulo="Ejercicios de hoy" onCerrar={() => setListaAbierta(false)}>
          <ol aria-label="Ejercicios del entrenamiento" className="lista-entreno">
            {ejercicios.map((x, i) => {
              const hechas = cuenta.get(x.id) ?? 0;
              const total = previstas(x.id, x.series);
              return (
                <li key={x.id}>
                  <a
                    href={ir(i)}
                    aria-current={i === actual ? "step" : undefined}
                    onClick={() => {
                      setListaAbierta(false);
                      setGrandeEnPaso(null); // elegir un ejercicio: verlo, con el descanso en el anillo pequeño
                    }}
                  >
                    {x.nombre}
                  </a>{" "}
                  {hechas}/{total}
                  {hechas >= total ? " ✓" : ""}
                </li>
              );
            })}
          </ol>
          <div className="hoja-acciones">
            <a className="boton" href={ir("fin")} onClick={() => setListaAbierta(false)}>
              Terminar entreno
            </a>
          </div>
        </HojaInferior>
      )}

      {descansoAbierto && (
        <CronometroPanel
          cronometro={cronometro}
          onCambiar={cambiarCronometro}
          ejercicio={e.nombre}
          duracion={leerDuracion(e.id)}
          onCambiarDuracion={(ms) => cambiarDescanso(e.id, ms)}
          onCerrar={() => setDescansoEnPaso(null)}
        />
      )}
      {buscandoAlternativa && (
        <HojaAlternativas
          ejercicio={{ id: e.id, nombre: e.nombre }}
          onSoloHoy={(a) => cambiarHoy(e.id, a)}
          onEnLaRutina={rutina.predefinida ? undefined : (a) => cambiarEnLaRutina(e.id, a)}
          onCerrar={() => setBuscandoAlternativa(false)}
        />
      )}
      {verGrande && cronometro && (
        <DescansoGrande
          cronometro={cronometro}
          onCambiar={(c) => {
            cambiarCronometro(c);
            if (c === null) setGrandeEnPaso(null); // «Saltar»
          }}
          viene={viene}
          onPreparar={() => {
            setGrandeEnPaso(null);
            if (viene.tipo === "ejercicio") window.location.hash = ir(viene.indice);
            if (viene.tipo === "fin") window.location.hash = ir("fin");
          }}
          onAjustes={() => setDescansoEnPaso(paso)}
          onTerminado={cerrarGrande}
        />
      )}
      <div className={verGrande ? "paso-en-descanso" : undefined}>
      <PasoEjercicio
        key={e.id}
        onMaquinaOcupada={() => setBuscandoAlternativa(true)}
        sustituye={originales.get(e.id)?.nombre}
        onVolverAlOriginal={() => volverAlOriginal(e.id)}
        ejercicioId={e.id}
        hoy={hoy}
        previstas={previstas(e.id, e.series)}
        repsMin={e.reps_min}
        repsMax={e.reps_max}
        descanso={leerDuracion(e.id)}
        onAbrirDescanso={() => setDescansoEnPaso(paso)}
        onCambiarPrevistas={(n) => cambiarAjustes({ ...ajustes, [e.id]: n })}
        superserie={superserie}
        onGuardada={(s) => {
          setSeries((prev) => [s, ...prev]);
          setInicio(marcarInicio(rutinaId, hoy, Date.now()));
          // Superserie: tras el 1.º se pasa al 2.º sin descanso; tras el 2.º, descanso y vuelta al 1.º
          const hechasAhora = new Map(cuenta).set(e.id, (cuenta.get(e.id) ?? 0) + 1);
          const quedan = (j: number) =>
            previstas(ejercicios[j].id, ejercicios[j].series) - (hechasAhora.get(ejercicios[j].id) ?? 0);
          const siguiente = trasGuardar(ejercicios, actual, quedan);
          if (siguiente.descanso) {
            cambiarCronometro(iniciar(leerDuracion(e.id), Date.now()));
            setGrandeEnPaso(siguiente.ir ?? actual); // el reloj grande, donde se va a seguir
          }
          if (siguiente.ir !== null) {
            setSaltada({ serie: s, desde: actual });
            window.location.hash = ir(siguiente.ir);
          }
        }}
        onBorrada={(id) => {
          setSeries((prev) => prev.filter((s) => s.id !== id));
          cambiarCronometro(null);
        }}
        siguiente={
          esUltimo
            ? { href: ir("fin"), texto: "Terminar entreno" }
            : { href: ir(actual + 1), texto: "Siguiente ejercicio" }
        }
      />
      </div>
      {saltada && (
        <Aviso
          key={saltada.serie.id}
          mensaje={`Serie guardada: ${pesoPorReps(saltada.serie)}`}
          onDeshacer={async () => {
            const { serie, desde } = saltada;
            await borrarSerie(serie.id);
            setSeries((prev) => prev.filter((x) => x.id !== serie.id));
            cambiarCronometro(null);
            window.location.hash = ir(desde);
          }}
          onCerrar={cerrarSaltada}
        />
      )}
      <nav aria-label="Pasos" className="pasos">
        {actual > 0 && <a href={ir(actual - 1)}>← Anterior</a>}
        {actual < ejercicios.length - 1 && <a href={ir(actual + 1)}>Siguiente →</a>}
        {/* Se puede terminar en cualquier momento (p. ej. si hoy te saltas un ejercicio) */}
        <a href={ir("fin")}>Terminar</a>
      </nav>
    </section>
  );
}
