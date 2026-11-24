"""El entrenador con IA (Fase 9i2): cupo, rutina descrita, comentario, alternativas y sustituciones."""

from datetime import date
from typing import Annotated, Any

from fastapi import APIRouter, Body, Depends, Response
from fastapi.responses import JSONResponse

from app import db
from app.auth.dependencies import usuario_actual
from app.ejercicios import repository as ejercicios
from app.ejercicios.nombres import normalizar
from app.entrenador import cupo, prompts
from app.entrenador import repository as repo
from app.entrenador.ia import NO_CONFIGURADO, con_cupo, error
from app.entrenador.logica import (
    ESQUEMA_ALTERNATIVAS,
    ESQUEMA_COMENTARIO,
    ESQUEMA_RUTINA,
    DescripcionInvalida,
    validar_alternativas,
    validar_comentario,
    validar_descripcion,
    validar_propuesta,
)
from app.entrenamientos import repository as entrenamientos
from app.entrenamientos.logica import agrupar_por_ejercicio
from app.perfil import repository as perfiles
from app.plan import repository as plan
from app.plan.logica import PlanInvalido, leer_fecha
from app.recomendaciones import repository as recos
from app.recomendaciones.contexto import Contexto
from app.recomendaciones.gemini import Generador
from app.recomendaciones.routes import obtener_ia
from app.rutinas import repository as rutinas
from app.rutinas.logica import Plan, RutinaInvalida, nombre_copia, validar_nombre, validar_plan

router = APIRouter()
Usuario = Annotated[dict, Depends(usuario_actual)]
Ia = Annotated[Generador | None, Depends(obtener_ia)]
Datos = Annotated[Any, Body()]

MAX_EJERCICIOS = 10


def _contexto(conn, usuario_id: int) -> Contexto:
    perfil = perfiles.obtener(conn, usuario_id)
    return Contexto(
        altura_cm=perfil.altura_cm,
        peso_corporal_kg=perfil.peso_corporal_kg,
        rutina="",
        ejercicios=(),
        catalogo=recos.catalogo(conn, usuario_id),
    )


@router.get("/ia/cupo")
def ver_cupo(usuario: Usuario):
    with db.connect() as conn:
        usados = cupo.usados(conn, usuario["id"], date.today())
    return {"restantes": max(0, cupo.limite() - usados), "limite": cupo.limite()}


# --- Crear una rutina describiéndola -------------------------------------------------------------


@router.post("/entrenador/rutina")
def proponer_rutina(usuario: Usuario, ia: Ia, datos: Datos = None):
    """Propuesta de rutina (sin guardar): nombre, ejercicios del catálogo y días de la semana."""
    try:
        descripcion = validar_descripcion(datos)
    except DescripcionInvalida as e:
        return error(str(e), 400)
    if ia is None:
        return error(NO_CONFIGURADO, 503)
    with db.connect() as conn:
        c = _contexto(conn, usuario["id"])
    return con_cupo(
        usuario["id"],
        lambda: validar_propuesta(ia.generar(prompts.crear_rutina(c, descripcion), ESQUEMA_RUTINA), c),
    )


def _leer_propuesta(datos: Any) -> tuple[str, list[tuple[int, Plan]], list[int]]:
    nombre = validar_nombre(datos)
    items = datos.get("ejercicios")
    if not isinstance(items, list) or not 1 <= len(items) <= MAX_EJERCICIOS:
        raise RutinaInvalida(f"La rutina debe tener entre 1 y {MAX_EJERCICIOS} ejercicios")
    lista = []
    for item in items:
        ejercicio_id = item.get("ejercicio_id") if isinstance(item, dict) else None
        if isinstance(ejercicio_id, bool) or not isinstance(ejercicio_id, int):
            raise RutinaInvalida("Ejercicio no válido")
        lista.append((ejercicio_id, validar_plan(item)))
    if len({i for i, _ in lista}) != len(lista):
        raise RutinaInvalida("Hay ejercicios repetidos")
    dias = datos.get("dias", [])
    if (
        not isinstance(dias, list)
        or any(isinstance(d, bool) or not isinstance(d, int) or not 0 <= d <= 6 for d in dias)
        or len(set(dias)) != len(dias)
    ):
        raise RutinaInvalida("Los días no son válidos")
    return nombre, lista, dias


@router.post("/rutinas/desde-propuesta", status_code=201)
def guardar_propuesta(usuario: Usuario, datos: Datos = None):
    """Crea la rutina propuesta (revisada por la persona) y la pone en esos días del plan."""
    try:
        nombre, lista, dias = _leer_propuesta(datos)
    except RutinaInvalida as e:
        return error(str(e), 400)
    with db.connect() as conn:
        if not all(ejercicios.visible(conn, usuario["id"], i) for i, _ in lista):
            return error("Algún ejercicio no existe", 400)
        with conn.transaction():
            nombre = nombre_copia(nombre, rutinas.nombres_propios(conn, usuario["id"]))
            rutina_id = rutinas.crear(conn, usuario["id"], nombre, normalizar(nombre))
            if rutina_id is None:
                return error(f"Ya tienes una rutina llamada «{nombre}»", 409)
            rutinas.poner_ejercicios(conn, rutina_id, lista)
            if dias:
                semana = [d["id"] if d else None for d in plan.leer_semana(conn, usuario["id"])]
                plan.guardar_semana(conn, usuario["id"], [rutina_id if i in dias else s for i, s in enumerate(semana)])
        return JSONResponse(rutinas.obtener(conn, usuario["id"], rutina_id), status_code=201)


# --- Comentario del entrenador al acabar ---------------------------------------------------------


@router.post("/entrenamientos/{entrenamiento_id}/comentario")
def comentario(entrenamiento_id: int, usuario: Usuario, ia: Ia):
    """1-2 frases sobre el entreno. Se genera una sola vez y se guarda (no vuelve a gastar cupo)."""
    with db.connect() as conn:
        encontrado = entrenamientos.obtener(conn, usuario["id"], entrenamiento_id)
        if encontrado is None:
            return error("El entrenamiento no existe", 404)
        cabecera, series = encontrado
        if cabecera["comentario"]:
            return {"comentario": cabecera["comentario"]}
        grupos = agrupar_por_ejercicio(series)
        historial = recos.historial(conn, usuario["id"], [g["id"] for g in grupos])
    if ia is None:
        return error(NO_CONFIGURADO, 503)
    hoy = [(g["nombre"], tuple((s["peso_kg"], s["repeticiones"]) for s in g["series"])) for g in grupos]
    anterior = {
        g["nombre"]: next((s for s in historial.get(g["id"], ()) if s.fecha < cabecera["fecha"]), None)
        for g in grupos
    }
    texto = prompts.comentar(cabecera["fecha"], cabecera["rutina_nombre"], hoy, anterior)
    resultado = con_cupo(usuario["id"], lambda: validar_comentario(ia.generar(texto, ESQUEMA_COMENTARIO)))
    if isinstance(resultado, JSONResponse):
        return resultado
    with db.connect() as conn:
        repo.guardar_comentario(conn, usuario["id"], entrenamiento_id, resultado)
    return {"comentario": resultado}


# --- Máquina ocupada ------------------------------------------------------------------------------


@router.post("/entrenador/alternativas")
def alternativas(usuario: Usuario, ia: Ia, datos: Datos = None):
    ejercicio_id = datos.get("ejercicio_id") if isinstance(datos, dict) else None
    if isinstance(ejercicio_id, bool) or not isinstance(ejercicio_id, int):
        return error("Ejercicio no válido", 400)
    with db.connect() as conn:
        c = _contexto(conn, usuario["id"])
    nombre = next((n for i, n in c.catalogo if i == ejercicio_id), None)
    if nombre is None:
        return error("El ejercicio no existe", 404)
    if ia is None:
        return error(NO_CONFIGURADO, 503)
    return con_cupo(
        usuario["id"],
        lambda: validar_alternativas(
            ia.generar(prompts.alternativas(c, nombre), ESQUEMA_ALTERNATIVAS), c, ejercicio_id
        ),
    )


def _rutina_visible(conn, usuario_id: int, rutina_id: int) -> dict | None:
    return rutinas.obtener(conn, usuario_id, rutina_id)


@router.get("/rutinas/{rutina_id}/sustituciones")
def ver_sustituciones(rutina_id: int, usuario: Usuario, fecha: str = ""):
    try:
        dia = leer_fecha(fecha)
    except PlanInvalido as e:
        return error(str(e), 400)
    with db.connect() as conn:
        if _rutina_visible(conn, usuario["id"], rutina_id) is None:
            return error("La rutina no existe", 404)
        return repo.sustituciones(conn, usuario["id"], rutina_id, dia)


@router.put("/rutinas/{rutina_id}/sustituciones/{original_id}")
def sustituir(rutina_id: int, original_id: int, usuario: Usuario, datos: Datos = None):
    """Solo ese día, `original_id` se cambia por `nuevo_id` (sus series cuentan para el diario)."""
    datos = datos if isinstance(datos, dict) else {}
    try:
        dia = leer_fecha(datos.get("fecha"))
    except PlanInvalido as e:
        return error(str(e), 400)
    nuevo_id = datos.get("nuevo_id")
    if isinstance(nuevo_id, bool) or not isinstance(nuevo_id, int):
        return error("Ejercicio no válido", 400)
    with db.connect() as conn:
        rutina = _rutina_visible(conn, usuario["id"], rutina_id)
        if rutina is None:
            return error("La rutina no existe", 404)
        en_rutina = {e["id"] for e in rutina["ejercicios"]}
        if original_id not in en_rutina:
            return error("Ese ejercicio no está en la rutina", 404)
        if nuevo_id in en_rutina or not ejercicios.visible(conn, usuario["id"], nuevo_id):
            return error("No se puede cambiar por ese ejercicio", 400)
        repo.sustituir(conn, usuario["id"], rutina_id, dia, original_id, nuevo_id)
        return repo.sustituciones(conn, usuario["id"], rutina_id, dia)


@router.delete("/rutinas/{rutina_id}/sustituciones/{original_id}", status_code=204)
def deshacer_sustitucion(rutina_id: int, original_id: int, usuario: Usuario, fecha: str = ""):
    try:
        dia = leer_fecha(fecha)
    except PlanInvalido as e:
        return error(str(e), 400)
    with db.connect() as conn:
        repo.quitar_sustitucion(conn, usuario["id"], rutina_id, dia, original_id)
    return Response(status_code=204)
