import logging
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app import db
from app.auth.dependencies import usuario_actual
from app.entrenador import cupo
from app.entrenador.ia import INVALIDA, LIMITE, NO_CONFIGURADO, SIN_CONEXION, con_cupo
from app.perfil import repository as perfiles
from app.recomendaciones import repository
from app.recomendaciones.contexto import Contexto, EjercicioRutina
from app.recomendaciones.gemini import Generador, cliente_desde_entorno
from app.recomendaciones.servicio import recomendar
from app.rutinas import repository as rutinas

router = APIRouter()
Usuario = Annotated[dict, Depends(usuario_actual)]
log = logging.getLogger(__name__)

SIN_PERFIL = "Completa tu altura y tu peso en «Mi perfil» para pedir recomendaciones"
# Mensajes compartidos con el entrenador (app/entrenador/ia.py); aquí se reexportan
__all__ = ["INVALIDA", "LIMITE", "NO_CONFIGURADO", "SIN_CONEXION", "SIN_PERFIL", "obtener_ia"]


def obtener_ia() -> Generador | None:
    """Se sustituye en las pruebas por una IA falsa."""
    return cliente_desde_entorno()


def _error(mensaje: str, status: int) -> JSONResponse:
    return JSONResponse({"error": mensaje}, status_code=status)


@router.post("/rutinas/{rutina_id}/recomendaciones")
def recomendaciones(
    rutina_id: int, usuario: Usuario, ia: Annotated[Generador | None, Depends(obtener_ia)]
):
    with db.connect() as conn:
        rutina = rutinas.obtener(conn, usuario["id"], rutina_id)
        if rutina is None:
            return _error("La rutina no existe", 404)
        if rutina["predefinida"]:
            return _error("Copia la rutina a tus rutinas para pedir recomendaciones", 403)
        perfil = perfiles.obtener(conn, usuario["id"])
        if not perfil.completo:
            return _error(SIN_PERFIL, 400)
        if ia is None:
            return _error(NO_CONFIGURADO, 503)
        ejercicios = tuple(
            EjercicioRutina(e["id"], e["nombre"], e["series"], e["reps_min"], e["reps_max"])
            for e in rutina["ejercicios"]
        )
        contexto = Contexto(
            altura_cm=perfil.altura_cm,
            peso_corporal_kg=perfil.peso_corporal_kg,
            rutina=rutina["nombre"],
            ejercicios=ejercicios,
            historial=repository.historial(conn, usuario["id"], [e.id for e in ejercicios]),
            catalogo=repository.catalogo(conn, usuario["id"]),
        )
    # La conexión ya está cerrada: no la tenemos ocupada mientras responde Gemini.
    # Gasta una consulta del cupo diario (Fase 9i2); si la IA falla, no cuenta.
    resultado = con_cupo(usuario["id"], lambda: recomendar(contexto, ia))
    if isinstance(resultado, dict):
        with db.connect() as conn:
            usados = cupo.usados(conn, usuario["id"], date.today())
        resultado["cupo_restante"] = max(0, cupo.limite() - usados)
    return resultado
