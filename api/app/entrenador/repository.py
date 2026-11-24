"""Tablas del entrenador (Fase 9i2): comentario del entreno y sustituciones del día."""

from datetime import date
from typing import Any

import psycopg


def guardar_comentario(conn: psycopg.Connection, usuario_id: int, entrenamiento_id: int, texto: str) -> None:
    conn.execute(
        "UPDATE entrenamientos SET comentario = %s WHERE id = %s AND usuario_id = %s",
        (texto, entrenamiento_id, usuario_id),
    )


def sustituciones(conn: psycopg.Connection, usuario_id: int, rutina_id: int, fecha: date) -> list[dict[str, Any]]:
    rows = conn.execute(
        "SELECT s.original_id, s.nuevo_id, e.nombre FROM sustituciones_dia s "
        "JOIN ejercicios e ON e.id = s.nuevo_id "
        "WHERE s.usuario_id = %s AND s.rutina_id = %s AND s.fecha = %s ORDER BY s.original_id",
        (usuario_id, rutina_id, fecha),
    ).fetchall()
    return [{"original_id": o, "nuevo_id": n, "nombre": nombre} for o, n, nombre in rows]


def sustituir(
    conn: psycopg.Connection, usuario_id: int, rutina_id: int, fecha: date, original_id: int, nuevo_id: int
) -> None:
    conn.execute(
        "INSERT INTO sustituciones_dia (usuario_id, rutina_id, fecha, original_id, nuevo_id) "
        "VALUES (%s, %s, %s, %s, %s) ON CONFLICT (usuario_id, rutina_id, fecha, original_id) "
        "DO UPDATE SET nuevo_id = EXCLUDED.nuevo_id",
        (usuario_id, rutina_id, fecha, original_id, nuevo_id),
    )


def quitar_sustitucion(conn: psycopg.Connection, usuario_id: int, rutina_id: int, fecha: date, original_id: int) -> None:
    conn.execute(
        "DELETE FROM sustituciones_dia WHERE usuario_id = %s AND rutina_id = %s AND fecha = %s AND original_id = %s",
        (usuario_id, rutina_id, fecha, original_id),
    )
