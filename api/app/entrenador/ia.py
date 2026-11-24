"""Llamar a la IA gastando cupo (Fase 9i2): si la llamada falla, el cupo se devuelve.

Lo usan el entrenador y las recomendaciones de siempre."""

import logging
from collections.abc import Callable
from datetime import date
from typing import Any

from fastapi.responses import JSONResponse

from app import db
from app.entrenador import cupo
from app.recomendaciones.gemini import ErrorIA, LimiteAlcanzado
from app.recomendaciones.validacion import RespuestaInvalida

log = logging.getLogger(__name__)

NO_CONFIGURADO = "Las recomendaciones no están configuradas (falta GEMINI_API_KEY o GEMINI_MODEL)"
LIMITE = (
    "Gemini ha recibido demasiadas peticiones o se ha agotado la cuota gratuita. "
    "Prueba de nuevo en un rato."
)
INVALIDA = "La IA ha dado una respuesta que no es válida. Prueba de nuevo."
SIN_CONEXION = "No se ha podido contactar con Gemini. Prueba de nuevo."


def cupo_agotado() -> str:
    return f"Has usado las {cupo.limite()} consultas al entrenador de hoy. Vuelve mañana."


def error(mensaje: str, status: int) -> JSONResponse:
    return JSONResponse({"error": mensaje}, status_code=status)


def con_cupo(usuario_id: int, llamada: Callable[[], Any]) -> Any:
    """Gasta una consulta y hace `llamada` (sin conexión a la base de datos abierta mientras
    responde la IA). Si falla, devuelve la consulta y responde el error adecuado."""
    hoy = date.today()
    with db.connect() as conn:
        if not cupo.consumir(conn, usuario_id, hoy):
            return error(cupo_agotado(), 429)
    try:
        return llamada()
    except (LimiteAlcanzado, RespuestaInvalida, ErrorIA) as e:
        with db.connect() as conn:
            cupo.devolver(conn, usuario_id, hoy)
        if isinstance(e, LimiteAlcanzado):
            return error(LIMITE, 429)
        if isinstance(e, RespuestaInvalida):
            log.warning("Respuesta de Gemini rechazada: %s", e)
            return error(INVALIDA, 502)
        log.warning("Error al llamar a Gemini: %s", e)
        return error(SIN_CONEXION, 502)
