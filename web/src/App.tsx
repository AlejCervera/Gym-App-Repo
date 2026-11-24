import { useCallback, useEffect, useState } from "react";
import { cerrarSesion, usuarioActual, type Usuario } from "./api/auth";
import { alVaciar, vaciar } from "./api/cache";
import { AuthScreen } from "./auth/AuthScreen";
import { Bienvenida } from "./bienvenida/Bienvenida";
import { marcarBienvenida } from "./api/perfil";
import { MisEjerciciosPage } from "./ejercicios/MisEjerciciosPage";
import { EntrenarPage } from "./entrenar/EntrenarPage";
import { HistorialPage } from "./historial/HistorialPage";
import { Empezar } from "./inicio/Empezar";
import { InicioPage } from "./inicio/InicioPage";
import { enlace, ir, useRuta } from "./navegacion";
import { PerfilPage } from "./perfil/PerfilPage";
import { precargarPestanas } from "./precarga";
import { RutinaPage } from "./rutinas/RutinaPage";
import { RutinasPage } from "./rutinas/RutinasPage";
import { DiarioPage } from "./diario/DiarioPage";
import { EntrenamientoPage } from "./diario/EntrenamientoPage";
import { saludo } from "./textos";
import { BarraPestanas } from "./ui/BarraPestanas";

export const APP_NAME = "Gym Log";

export function App() {
  // undefined = comprobando la sesión; null = sin sesión.
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const ruta = useRuta();

  useEffect(() => {
    usuarioActual()
      .then(setUsuario)
      .catch((e: Error) => setError(e.message));
  }, []);

  const sinSesion = useCallback(() => {
    vaciar(); // nada de la cuenta anterior se queda en memoria
    setUsuario(null);
  }, []);

  // Con sesión, se precargan las pestañas (y otra vez tras cada cambio): abrirlas no espera a la red
  const idUsuario = usuario?.id;
  useEffect(() => {
    if (idUsuario === undefined) return;
    void precargarPestanas();
    return alVaciar(() => void precargarPestanas());
  }, [idUsuario]);

  // Lo que se desliza es #root (no el documento): al cambiar de pantalla, vuelve arriba.
  const pagina = enlace(ruta);
  useEffect(() => {
    document.getElementById("root")?.scrollTo?.(0, 0);
  }, [pagina]);

  // Primeros pasos: salen solos a las cuentas nuevas, y desde Perfil si se quieren ver otra vez
  const enBienvenida = !!usuario && (usuario.bienvenida_vista === false || ruta.pantalla === "bienvenida");

  async function terminarBienvenida() {
    if (usuario?.bienvenida_vista === false) {
      try {
        await marcarBienvenida();
      } catch {
        // si no se pudo guardar, se volverá a ofrecer la próxima vez: no bloquea
      }
    }
    setUsuario((u) => u && { ...u, bienvenida_vista: true });
    ir({ pantalla: "inicio" });
  }

  async function salir() {
    await cerrarSesion();
    // Quien entre después empieza en Inicio, no en el Perfil de la cuenta anterior.
    ir({ pantalla: "inicio" });
    setUsuario(null);
  }

  return (
    <main>
      {usuario ? (
        <h1 className="oculto">{APP_NAME}</h1>
      ) : (
        <h1 className="marca">
          Gym <span>Log</span>
        </h1>
      )}
      {error && <p role="alert">{error}</p>}
      {usuario === null && <AuthScreen onEntrar={setUsuario} />}
      {usuario && enBienvenida && (
        <div className="pantalla" key="bienvenida">
          <Bienvenida nombre={usuario.nombre_usuario} onTerminar={terminarBienvenida} />
        </div>
      )}
      {usuario && !enBienvenida && (
        <>
          {/* Cada pantalla entra con un fundido corto (ui/animaciones.css) */}
          <div className="pantalla" key={ruta.pantalla}>
          {ruta.pantalla === "inicio" && (
            <p className="saludo">{saludo(usuario.nombre_usuario, new Date())}</p>
          )}
          {ruta.pantalla === "inicio" && <InicioPage key={usuario.id} onSesionCaducada={sinSesion} />}
          {ruta.pantalla === "empezar" && <Empezar />}
          {ruta.pantalla === "diario" && <DiarioPage key={usuario.id} onSesionCaducada={sinSesion} />}
          {ruta.pantalla === "entrenamiento" && (
            <EntrenamientoPage
              key={`${usuario.id}-${ruta.entrenamientoId}`}
              entrenamientoId={ruta.entrenamientoId}
              onSesionCaducada={sinSesion}
            />
          )}
          {ruta.pantalla === "rutinas" && <RutinasPage key={usuario.id} onSesionCaducada={sinSesion} />}
          {ruta.pantalla === "entrenar" && (
            <EntrenarPage
              key={`${usuario.id}-${ruta.rutinaId}`}
              rutinaId={ruta.rutinaId}
              paso={ruta.paso}
              onSesionCaducada={sinSesion}
            />
          )}
          {ruta.pantalla === "rutina" && (
            <RutinaPage
              key={`${usuario.id}-${ruta.rutinaId}`}
              rutinaId={ruta.rutinaId}
              onSesionCaducada={sinSesion}
            />
          )}
          {ruta.pantalla === "historial" && (
            <HistorialPage
              key={`${usuario.id}-${ruta.ejercicioId}`}
              ejercicioId={ruta.ejercicioId}
              onSesionCaducada={sinSesion}
            />
          )}
          {ruta.pantalla === "perfil" && (
            <PerfilPage
              key={usuario.id}
              usuario={usuario}
              onSalir={salir}
              onSesionCaducada={sinSesion}
            />
          )}
          {ruta.pantalla === "ejercicios" && (
            <MisEjerciciosPage key={usuario.id} onSesionCaducada={sinSesion} />
          )}
          </div>
          {/* Mientras se entrena no hay pestañas, para no distraer (se sale con la ✕);
              en el resumen final vuelven. */}
          {!(ruta.pantalla === "entrenar" && ruta.paso !== "fin") && (
            <BarraPestanas actual={ruta.pantalla} />
          )}
        </>
      )}
    </main>
  );
}
