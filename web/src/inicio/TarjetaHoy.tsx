import type { EntradaDiario } from "../api/entrenamientos";
import { enlace } from "../navegacion";
import { resumen, type Rutina } from "../rutinas/rutina";
import type { Hoy } from "./hoy";
import { delDia, FRASES } from "../textos";
import { haceDias } from "./resumen";

type Props = {
  hoy: string;
  que: Hoy;
  diario: EntradaDiario[];
  /** «Repetir el último» (Fase 9f): sale en días de descanso o sin nada que tocar. */
  repetir: { rutina: Rutina; fecha: string } | null;
  /** Lo que toca mañana según el plan (null = descanso); undefined si no hay plan. */
  manana?: { nombre: string } | null;
};

/** Tarjeta principal de Inicio: lo que toca hoy (o descanso, o hecho) y el botón para empezar. */
export function TarjetaHoy({ hoy, que, diario, repetir, manana }: Props) {
  const frase = (tipo: keyof typeof FRASES) => (
    <p className="frase-dia">{delDia(FRASES[tipo], hoy, tipo)}</p>
  );
  return (
    <article className="tarjeta destacada hoy-hero" aria-label="Entrenar">
      {que.tipo === "toca" && (
        <>
          <p className="etiqueta">Hoy toca</p>
          <h2 className="hoy-toca">{que.rutina.nombre}</h2>
          {frase("toca")}
          <p className="subtitulo">
            {resumen(que.rutina)} · {ultimaVez(que.rutina.id, hoy, diario)}
          </p>
          <a className="boton primario grande" href={enlace({ pantalla: "entrenar", rutinaId: que.rutina.id, paso: 0 })}>
            Empezar
          </a>
          <a className="enlace-secundario" href={enlace({ pantalla: "rutinas" })}>
            Elegir otra rutina
          </a>
          {!que.segunPlan && (
            <a className="enlace-secundario" href={enlace({ pantalla: "diario" })}>
              Planificar la semana
            </a>
          )}
        </>
      )}
      {que.tipo === "descanso" && (
        <>
          <p className="etiqueta">Hoy</p>
          <h2 className="hoy-toca">Toca descanso</h2>
          {frase("descanso")}
          <a className="boton grande" href={enlace({ pantalla: "rutinas" })}>
            Entrenar igualmente
          </a>
          <Repetir hoy={hoy} repetir={repetir} />
        </>
      )}
      {que.tipo === "hecho" && (
        <>
          <p className="etiqueta">Hoy</p>
          <h2 className="hoy-toca">¡Hecho! ✓</h2>
          {frase("hecho")}
          {manana !== undefined && (
            <p className="subtitulo manana">
              Mañana: <strong>{manana ? manana.nombre : "descanso"}</strong>
            </p>
          )}
          <a className="boton grande" href={enlace({ pantalla: "entrenamiento", entrenamientoId: que.entrada.id })}>
            Ver el entreno
          </a>
        </>
      )}
      {que.tipo === "elegir" && (
        <>
          <p className="etiqueta">Hoy</p>
          <h2 className="hoy-toca">¿Qué entrenas hoy?</h2>
          {frase("elegir")}
          <a className="boton primario grande" href={enlace({ pantalla: "rutinas" })}>
            Elegir rutina
          </a>
          <Repetir hoy={hoy} repetir={repetir} />
        </>
      )}
    </article>
  );
}

/** Enlace para empezar otra vez la rutina del último entreno, con sus valores serie a serie. */
function Repetir({ hoy, repetir }: { hoy: string; repetir: Props["repetir"] }) {
  if (!repetir) return null;
  return (
    <a
      className="enlace-secundario"
      href={enlace({ pantalla: "entrenar", rutinaId: repetir.rutina.id, paso: 0 })}
    >
      Repetir el último: {repetir.rutina.nombre} · {haceDias(repetir.fecha, hoy)}
    </a>
  );
}

/** «la última vez hace 3 días» o «aún sin entrenar» (el diario va del más reciente al más antiguo). */
function ultimaVez(rutinaId: number, hoy: string, diario: EntradaDiario[]): string {
  const vez = diario.find((d) => d.rutina_id === rutinaId);
  return vez ? `la última vez ${haceDias(vez.fecha, hoy)}` : "aún sin entrenar";
}
