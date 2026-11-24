"""Cupo diario de consultas a la IA por persona (Fase 9i2). Compartido por todas las funciones."""

import os
from datetime import date

import psycopg

CUPO_POR_DEFECTO = 5


def limite() -> int:
    """IA_CUPO_DIARIO en .env (5 por defecto)."""
    try:
        return max(0, int(os.environ.get("IA_CUPO_DIARIO", CUPO_POR_DEFECTO)))
    except ValueError:
        return CUPO_POR_DEFECTO


def usados(conn: psycopg.Connection, usuario_id: int, hoy: date) -> int:
    row = conn.execute(
        "SELECT usos FROM ia_usos WHERE usuario_id = %s AND fecha = %s", (usuario_id, hoy)
    ).fetchone()
    return row[0] if row else 0


def consumir(conn: psycopg.Connection, usuario_id: int, hoy: date) -> bool:
    """Gasta una consulta si queda alguna (en una sola sentencia: sin carreras). False si no."""
    if limite() == 0:
        return False
    row = conn.execute(
        "INSERT INTO ia_usos (usuario_id, fecha, usos) VALUES (%s, %s, 1) "
        "ON CONFLICT (usuario_id, fecha) DO UPDATE SET usos = ia_usos.usos + 1 "
        "WHERE ia_usos.usos < %s RETURNING usos",
        (usuario_id, hoy, limite()),
    ).fetchone()
    return row is not None


def devolver(conn: psycopg.Connection, usuario_id: int, hoy: date) -> None:
    """Si la IA falla, la consulta no cuenta."""
    conn.execute(
        "UPDATE ia_usos SET usos = usos - 1 WHERE usuario_id = %s AND fecha = %s AND usos > 0",
        (usuario_id, hoy),
    )
