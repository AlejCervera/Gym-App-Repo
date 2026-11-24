import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../api/http";
import { crearRutina, listarRutinas } from "../api/rutinas";
import { enlace, enlaceRutina, ir } from "../navegacion";
import { HojaCrearRutina } from "../entrenador/HojaCrearRutina";
import { HojaInferior } from "../ui/HojaInferior";
import { IconoMas } from "../ui/iconos";
import { VACIO } from "../textos";
import { nombresEjercicios, resumen, separar, type Rutina } from "./rutina";

type Props = { onSesionCaducada: () => void };

/**
 * Una fila por rutina: su nombre, qué ejercicios tiene y «Empezar». Solo las tuyas llevan
 * «Empezar» en lima (Fase 9i: una sola acción destacada por pantalla).
 */
function Lista({ rutinas, etiqueta, principal }: { rutinas: Rutina[]; etiqueta: string; principal: boolean }) {
  return (
    <ul aria-label={etiqueta} className="lista-rutinas">
      {rutinas.map((r) => (
        <li key={r.id} className="tarjeta-rutina">
          <div className="tarjeta-rutina-texto">
            <a href={enlaceRutina(r.id)}>{r.nombre}</a>
            <small>
              {resumen(r)} · {nombresEjercicios(r)}
            </small>
          </div>
          {r.ejercicios.length > 0 && (
            <a
              className={principal ? "boton primario" : "boton"}
              href={enlace({ pantalla: "entrenar", rutinaId: r.id, paso: 0 })}
              aria-label={`Empezar ${r.nombre}`}
            >
              Empezar
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

export function RutinasPage({ onSesionCaducada }: Props) {
  const [rutinas, setRutinas] = useState<Rutina[] | null>(null);
  const [creando, setCreando] = useState(false);
  const [conEntrenador, setConEntrenador] = useState(false); // IA (Fase 9i2)
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listarRutinas()
      .then(setRutinas)
      .catch((e: Error) => {
        if (e instanceof ApiError && e.status === 401) onSesionCaducada();
        else setError(e.message);
      });
  }, [onSesionCaducada]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const nueva = await crearRutina(nombre);
      ir({ pantalla: "rutina", rutinaId: nueva.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    }
  }

  const { predefinidas, mias } = separar(rutinas ?? []);
  // Las predefinidas, plegadas si ya tienes rutinas tuyas; abiertas si aún no tienes ninguna
  const [verPredefinidas, setVerPredefinidas] = useState<boolean | null>(null);
  const abiertas = verPredefinidas ?? mias.length === 0;

  return (
    <section>
      <div className="cabecera-pantalla">
        <h2>Rutinas</h2>
        <button
          type="button"
          className="boton-redondo"
          aria-label="Crear rutina"
          onClick={() => {
            setError(null);
            setCreando(true);
          }}
        >
          <IconoMas />
        </button>
      </div>
      {rutinas === null && !error && <p>Cargando…</p>}
      {!creando && error && <p role="alert">{error}</p>}

      <h3>Mis rutinas</h3>
      {rutinas && mias.length === 0 && <p className="vacio">{VACIO.rutinas}</p>}
      {mias.length > 0 && <Lista rutinas={mias} etiqueta="Mis rutinas" principal />}

      {predefinidas.length > 0 && (
        <>
          <h3>
            <button
              type="button"
              className="desplegable"
              aria-expanded={abiertas}
              onClick={() => setVerPredefinidas(!abiertas)}
            >
              Predefinidas <span className="contador-desplegable">{predefinidas.length}</span>
              <span aria-hidden="true" className="flecha-desplegable">
                ›
              </span>
            </button>
          </h3>
          {abiertas && (
            <>
              <p className="subtitulo">Cópiala a las tuyas para cambiarla.</p>
              <Lista rutinas={predefinidas} etiqueta="Rutinas predefinidas" principal={false} />
            </>
          )}
        </>
      )}

      {creando && (
        <HojaInferior titulo="Nueva rutina" onCerrar={() => setCreando(false)}>
          <form onSubmit={crear} aria-label="Crear rutina" className="formulario-hoja">
            <label>
              Nombre de la rutina
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej.: Pecho"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="grande">
              Crear
            </button>
          </form>
          <button
            type="button"
            className="enlace-secundario"
            onClick={() => {
              setCreando(false);
              setConEntrenador(true);
            }}
          >
            O que te la prepare el entrenador
          </button>
        </HojaInferior>
      )}
      {conEntrenador && (
        <HojaCrearRutina
          onGuardada={(r) => ir({ pantalla: "rutina", rutinaId: r.id })}
          onCerrar={() => setConEntrenador(false)}
        />
      )}
    </section>
  );
}
