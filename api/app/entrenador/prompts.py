"""Prompts del entrenador (Fase 9i2), a partir de las plantillas de prompts/. Lógica pura."""

from app.recomendaciones.contexto import Contexto, Sesion
from app.recomendaciones.prompt import carpeta_prompts, texto_catalogo

CREAR_RUTINA = "crear_rutina.md"
ALTERNATIVAS = "alternativas.md"
COMENTAR = "comentar_entreno.md"


def leer(nombre: str) -> str:
    return (carpeta_prompts() / nombre).read_text(encoding="utf-8")


def _perfil(c: Contexto) -> str:
    if c.altura_cm is None or c.peso_corporal_kg is None:
        return "Sin datos de altura ni peso."
    return f"Altura {c.altura_cm} cm, peso corporal {c.peso_corporal_kg:g} kg."


def _series(series: tuple[tuple[float, int], ...]) -> str:
    return ", ".join(f"{peso:g} kg × {reps}" for peso, reps in series)


def crear_rutina(c: Contexto, descripcion: str, plantilla: str | None = None) -> str:
    # Lo que escribe la persona va entre <<< >>>: no puede cerrar el delimitador
    limpia = descripcion.replace("<<<", "").replace(">>>", "")
    return (
        (plantilla or leer(CREAR_RUTINA))
        .replace("{{perfil}}", _perfil(c))
        .replace("{{catalogo}}", texto_catalogo(c))
        .replace("{{descripcion}}", limpia)
    )


def alternativas(c: Contexto, ejercicio: str, plantilla: str | None = None) -> str:
    return (
        (plantilla or leer(ALTERNATIVAS))
        .replace("{{ejercicio}}", ejercicio)
        .replace("{{catalogo}}", texto_catalogo(c))
    )


def comentar(
    fecha: str,
    rutina: str,
    hoy: list[tuple[str, tuple[tuple[float, int], ...]]],
    anterior: dict[str, Sesion | None],
    plantilla: str | None = None,
) -> str:
    """`hoy`: (ejercicio, series) en orden; `anterior`: la sesión anterior de cada ejercicio."""
    lineas_hoy = [f"- {nombre}: {_series(series)}" for nombre, series in hoy]
    lineas_antes = []
    for nombre, _ in hoy:
        sesion = anterior.get(nombre)
        lineas_antes.append(
            f"- {nombre}: {sesion.fecha}: {_series(sesion.series)}" if sesion else f"- {nombre}: primera vez"
        )
    return (
        (plantilla or leer(COMENTAR))
        .replace("{{fecha}}", fecha)
        .replace("{{rutina}}", rutina)
        .replace("{{hoy}}", "\n".join(lineas_hoy))
        .replace("{{anterior}}", "\n".join(lineas_antes))
    )
