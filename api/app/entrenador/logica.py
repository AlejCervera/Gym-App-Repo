"""El entrenador con IA (Fase 9i2): esquemas que se piden a la IA y validación de sus respuestas.

Lógica pura. Como en las recomendaciones, si algo no cuadra (JSON roto, ejercicio que no está en
el catálogo, valores fuera de rango…) se rechaza la respuesta entera con RespuestaInvalida.
"""

import json
from typing import Any

from app.recomendaciones.contexto import Contexto
from app.recomendaciones.validacion import RespuestaInvalida

MAX_EJERCICIOS = 10
MAX_ALTERNATIVAS = 3
MAX_DESCRIPCION = 300
MAX_COMENTARIO = 600
MAX_NOMBRE = 60
MAX_TEXTO = 300

_TEXTO = {"type": "string"}
_ENTERO = {"type": "integer"}

ESQUEMA_RUTINA = {
    "type": "object",
    "properties": {
        "nombre": _TEXTO,
        "resumen": _TEXTO,
        "ejercicios": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"ejercicio": _TEXTO, "series": _ENTERO, "reps_min": _ENTERO, "reps_max": _ENTERO},
                "required": ["ejercicio", "series", "reps_min", "reps_max"],
            },
        },
        "dias": {"type": "array", "items": _ENTERO},
    },
    "required": ["nombre", "resumen", "ejercicios", "dias"],
}

ESQUEMA_ALTERNATIVAS = {
    "type": "object",
    "properties": {
        "alternativas": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"ejercicio": _TEXTO, "motivo": _TEXTO},
                "required": ["ejercicio", "motivo"],
            },
        }
    },
    "required": ["alternativas"],
}

ESQUEMA_COMENTARIO = {
    "type": "object",
    "properties": {"comentario": _TEXTO},
    "required": ["comentario"],
}


class DescripcionInvalida(ValueError):
    pass


def validar_descripcion(datos: Any) -> str:
    """Lo que escribe la persona para pedir una rutina."""
    texto = datos.get("descripcion") if isinstance(datos, dict) else None
    if not isinstance(texto, str) or not texto.strip():
        raise DescripcionInvalida("Describe la rutina que quieres")
    texto = " ".join(texto.split())
    if len(texto) > MAX_DESCRIPCION:
        raise DescripcionInvalida(f"La descripción no puede pasar de {MAX_DESCRIPCION} caracteres")
    return texto


def _json(texto: str) -> dict:
    try:
        datos = json.loads(texto)
    except (json.JSONDecodeError, TypeError):
        raise RespuestaInvalida("La respuesta no es JSON") from None
    if not isinstance(datos, dict):
        raise RespuestaInvalida("La respuesta no es un objeto")
    return datos


def _entero(valor: Any, campo: str, minimo: int, maximo: int) -> int:
    if isinstance(valor, bool) or not isinstance(valor, int) or not minimo <= valor <= maximo:
        raise RespuestaInvalida(f"«{campo}» debe ser un entero entre {minimo} y {maximo}")
    return valor


def _texto(valor: Any, campo: str, maximo: int, obligatorio: bool = True) -> str:
    if not isinstance(valor, str) or (obligatorio and not valor.strip()):
        raise RespuestaInvalida(f"Falta «{campo}»")
    return valor.strip()[:maximo]


def _del_catalogo(c: Contexto, nombre: Any) -> tuple[int, str]:
    if not isinstance(nombre, str):
        raise RespuestaInvalida("Ejercicio sin nombre")
    encontrado = c.en_catalogo(nombre)
    if encontrado is None:
        raise RespuestaInvalida(f"«{nombre}» no está en el catálogo")
    return encontrado


def validar_propuesta(texto: str, c: Contexto) -> dict[str, Any]:
    """Rutina propuesta: nombre, resumen, 1-10 ejercicios del catálogo sin repetir, días 0-6."""
    datos = _json(texto)
    nombre = _texto(datos.get("nombre"), "nombre", MAX_NOMBRE)
    resumen = _texto(datos.get("resumen", ""), "resumen", MAX_TEXTO, obligatorio=False)
    items = datos.get("ejercicios")
    if not isinstance(items, list) or not 1 <= len(items) <= MAX_EJERCICIOS:
        raise RespuestaInvalida(f"La rutina debe tener entre 1 y {MAX_EJERCICIOS} ejercicios")
    ejercicios, vistos = [], set()
    for item in items:
        if not isinstance(item, dict):
            raise RespuestaInvalida("Ejercicio mal formado")
        ejercicio_id, nombre_ej = _del_catalogo(c, item.get("ejercicio"))
        if ejercicio_id in vistos:
            raise RespuestaInvalida(f"«{nombre_ej}» está repetido")
        vistos.add(ejercicio_id)
        reps_min = _entero(item.get("reps_min"), "reps_min", 1, 50)
        reps_max = _entero(item.get("reps_max"), "reps_max", 1, 50)
        if reps_min > reps_max:
            raise RespuestaInvalida("reps_min no puede ser mayor que reps_max")
        ejercicios.append(
            {
                "ejercicio_id": ejercicio_id,
                "nombre": nombre_ej,
                "series": _entero(item.get("series"), "series", 1, 10),
                "reps_min": reps_min,
                "reps_max": reps_max,
            }
        )
    dias = datos.get("dias", [])
    if not isinstance(dias, list):
        raise RespuestaInvalida("«dias» debe ser una lista")
    dias = [_entero(d, "dias", 0, 6) for d in dias]
    if len(set(dias)) != len(dias):
        raise RespuestaInvalida("Hay días repetidos")
    return {"nombre": nombre, "resumen": resumen, "ejercicios": ejercicios, "dias": sorted(dias)}


def validar_alternativas(texto: str, c: Contexto, original_id: int) -> list[dict[str, Any]]:
    """1-3 ejercicios del catálogo, distintos entre sí y del original."""
    items = _json(texto).get("alternativas")
    if not isinstance(items, list) or not 1 <= len(items) <= MAX_ALTERNATIVAS:
        raise RespuestaInvalida(f"Debe haber entre 1 y {MAX_ALTERNATIVAS} alternativas")
    resultado, vistos = [], {original_id}
    for item in items:
        if not isinstance(item, dict):
            raise RespuestaInvalida("Alternativa mal formada")
        ejercicio_id, nombre = _del_catalogo(c, item.get("ejercicio"))
        if ejercicio_id in vistos:
            raise RespuestaInvalida(f"«{nombre}» está repetido o es el mismo ejercicio")
        vistos.add(ejercicio_id)
        resultado.append(
            {"ejercicio_id": ejercicio_id, "nombre": nombre, "motivo": _texto(item.get("motivo"), "motivo", MAX_TEXTO)}
        )
    return resultado


def validar_comentario(texto: str) -> str:
    comentario = _json(texto).get("comentario")
    if not isinstance(comentario, str) or not comentario.strip():
        raise RespuestaInvalida("Falta el comentario")
    comentario = comentario.strip()
    if len(comentario) > MAX_COMENTARIO:
        raise RespuestaInvalida("El comentario es demasiado largo")
    return comentario
