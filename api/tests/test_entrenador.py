"""Fase 9i2: el entrenador con IA (siempre con una IA falsa: nunca se llama a Gemini)."""

import json
from datetime import date

import pytest

from app.entrenador.logica import validar_alternativas, validar_comentario, validar_propuesta
from app.main import app
from app.recomendaciones.contexto import Contexto
from app.recomendaciones.gemini import ErrorIA, LimiteAlcanzado
from app.recomendaciones.routes import obtener_ia
from app.recomendaciones.validacion import RespuestaInvalida

HOY = date.today().isoformat()


class IaFalsa:
    def __init__(self, *respuestas: dict, error: Exception | None = None):
        self.respuestas, self.error, self.prompts = list(respuestas), error, []

    def generar(self, prompt, esquema):
        self.prompts.append(prompt)
        if self.error:
            raise self.error
        return json.dumps(self.respuestas.pop(0) if len(self.respuestas) > 1 else self.respuestas[0])


@pytest.fixture
def usar_ia():
    def instalar(ia):
        app.dependency_overrides[obtener_ia] = lambda: ia
        return ia

    yield instalar
    app.dependency_overrides.pop(obtener_ia, None)


@pytest.fixture
def cupo_de_2(monkeypatch):
    monkeypatch.setenv("IA_CUPO_DIARIO", "2")


CATALOGO = (
    (1, "Press de banca"),
    (2, "Press militar"),
    (3, "Sentadilla"),
    (4, "Peso muerto"),
    (5, "Remo con barra"),
)
CTX = Contexto(altura_cm=180, peso_corporal_kg=80, rutina="", ejercicios=(), catalogo=CATALOGO)

PROPUESTA = {
    "nombre": "Pierna sin máquinas",
    "resumen": "Básicos con barra.",
    "ejercicios": [
        {"ejercicio": "Sentadilla", "series": 4, "reps_min": 6, "reps_max": 8},
        {"ejercicio": "peso muerto", "series": 3, "reps_min": 5, "reps_max": 5},
    ],
    "dias": [0, 3],
}

# --- Lógica pura: validar lo que responde la IA ----------------------------------------------


def test_propuesta_valida_con_ids_del_catalogo():
    p = validar_propuesta(json.dumps(PROPUESTA), CTX)
    assert p["nombre"] == "Pierna sin máquinas"
    assert [(e["ejercicio_id"], e["nombre"]) for e in p["ejercicios"]] == [(3, "Sentadilla"), (4, "Peso muerto")]
    assert p["dias"] == [0, 3]


@pytest.mark.parametrize(
    "cambio",
    [
        {"ejercicios": [{"ejercicio": "Curl inventado", "series": 3, "reps_min": 8, "reps_max": 12}]},
        {"ejercicios": []},
        {"ejercicios": [PROPUESTA["ejercicios"][0]] * 2},  # repetido
        {"ejercicios": [{"ejercicio": "Sentadilla", "series": 99, "reps_min": 8, "reps_max": 12}]},
        {"ejercicios": [{"ejercicio": "Sentadilla", "series": 3, "reps_min": 12, "reps_max": 8}]},
        {"dias": [7]},
        {"dias": [1, 1]},
        {"nombre": ""},
    ],
)
def test_propuestas_invalidas(cambio):
    with pytest.raises(RespuestaInvalida):
        validar_propuesta(json.dumps({**PROPUESTA, **cambio}), CTX)


def test_json_roto():
    with pytest.raises(RespuestaInvalida):
        validar_propuesta("no es json", CTX)


def test_alternativas_del_catalogo_sin_repetir_ni_el_original():
    r = {"alternativas": [{"ejercicio": "Press militar", "motivo": "Hombro"}, {"ejercicio": "Remo con barra", "motivo": "x"}]}
    assert [a["ejercicio_id"] for a in validar_alternativas(json.dumps(r), CTX, original_id=1)] == [2, 5]
    for malo in (
        [{"ejercicio": "Press de banca", "motivo": "el mismo"}],
        [{"ejercicio": "Inventado", "motivo": "x"}],
        [],
        [{"ejercicio": "Press militar", "motivo": "x"}] * 2,
    ):
        with pytest.raises(RespuestaInvalida):
            validar_alternativas(json.dumps({"alternativas": malo}), CTX, original_id=1)


def test_comentario_recortado_y_no_vacio():
    assert validar_comentario(json.dumps({"comentario": "  Buen entreno.  "})) == "Buen entreno."
    with pytest.raises(RespuestaInvalida):
        validar_comentario(json.dumps({"comentario": "   "}))
    with pytest.raises(RespuestaInvalida):
        validar_comentario(json.dumps({"comentario": "x" * 601}))


# --- Cupo diario --------------------------------------------------------------------------------


def test_cupo_empieza_lleno_y_baja_con_cada_consulta(ana, catalogo, usar_ia, cupo_de_2):
    usar_ia(IaFalsa(PROPUESTA))
    assert ana.get("/ia/cupo").json() == {"restantes": 2, "limite": 2}
    assert ana.post("/entrenador/rutina", json={"descripcion": "pierna"}).status_code == 200
    assert ana.get("/ia/cupo").json()["restantes"] == 1
    assert ana.post("/entrenador/rutina", json={"descripcion": "pierna"}).status_code == 200
    r = ana.post("/entrenador/rutina", json={"descripcion": "pierna"})
    assert r.status_code == 429
    assert "Vuelve mañana" in r.json()["error"]
    assert ana.get("/ia/cupo").json()["restantes"] == 0


def test_si_la_ia_falla_no_gasta_cupo(ana, catalogo, usar_ia, cupo_de_2):
    for error, status in [(ErrorIA("caída"), 502), (LimiteAlcanzado(), 429)]:
        usar_ia(IaFalsa(error=error))
        assert ana.post("/entrenador/rutina", json={"descripcion": "pierna"}).status_code == status
    usar_ia(IaFalsa({"nombre": "x", "resumen": "", "ejercicios": [], "dias": []}))  # inválida
    assert ana.post("/entrenador/rutina", json={"descripcion": "pierna"}).status_code == 502
    assert ana.get("/ia/cupo").json()["restantes"] == 2


def test_el_cupo_es_por_persona(ana, bea, catalogo, usar_ia, cupo_de_2):
    usar_ia(IaFalsa(PROPUESTA))
    ana.post("/entrenador/rutina", json={"descripcion": "pierna"})
    assert bea.get("/ia/cupo").json()["restantes"] == 2


def test_las_recomendaciones_de_siempre_tambien_gastan_cupo(ana, catalogo, usar_ia, cupo_de_2):
    rutina = ana.post("/rutinas", json={"nombre": "Empuje"}).json()
    ana.post(f"/rutinas/{rutina['id']}/ejercicios", json={"ejercicio_id": catalogo["Press de banca"]})
    ana.put("/perfil", json={"altura_cm": 180, "peso_corporal_kg": 85})
    usar_ia(IaFalsa({"resumen": "Bien.", "anadir": [], "sustituir": [], "objetivos": []}))
    assert ana.post(f"/rutinas/{rutina['id']}/recomendaciones").status_code == 200
    assert ana.get("/ia/cupo").json()["restantes"] == 1


# --- Crear una rutina describiéndola -----------------------------------------------------------


def test_propuesta_de_rutina_y_guardarla_con_sus_dias(ana, catalogo, usar_ia):
    ia = usar_ia(IaFalsa(PROPUESTA))
    r = ana.post("/entrenador/rutina", json={"descripcion": "3 días, sin máquinas, más pierna"})
    assert r.status_code == 200
    propuesta = r.json()
    # La descripción va al prompt como dato, delimitada
    assert "<<<3 días, sin máquinas, más pierna>>>" in ia.prompts[0]
    assert "Sentadilla" in ia.prompts[0]  # el catálogo

    g = ana.post("/rutinas/desde-propuesta", json=propuesta)
    assert g.status_code == 201
    rutina = g.json()
    assert rutina["nombre"] == "Pierna sin máquinas"
    assert [(e["nombre"], e["series"], e["reps_min"], e["reps_max"]) for e in rutina["ejercicios"]] == [
        ("Sentadilla", 4, 6, 8),
        ("Peso muerto", 3, 5, 5),
    ]
    semana = ana.get("/plan/semana").json()["dias"]
    assert [d and d["id"] for d in semana] == [rutina["id"], None, None, rutina["id"], None, None, None]


def test_guardar_propuesta_con_nombre_repetido_le_pone_numero(ana, catalogo):
    ana.post("/rutinas", json={"nombre": "Pierna"})
    datos = {"nombre": "Pierna", "ejercicios": [{"ejercicio_id": catalogo["Sentadilla"], "series": 3}], "dias": []}
    assert ana.post("/rutinas/desde-propuesta", json=datos).json()["nombre"] == "Pierna (2)"


def test_guardar_propuesta_invalida(ana, catalogo):
    malos = [
        {"nombre": "X", "ejercicios": [], "dias": []},
        {"nombre": "X", "ejercicios": [{"ejercicio_id": 99999, "series": 3}], "dias": []},
        {"nombre": "X", "ejercicios": [{"ejercicio_id": catalogo["Sentadilla"], "series": 3}], "dias": [9]},
    ]
    for datos in malos:
        assert ana.post("/rutinas/desde-propuesta", json=datos).status_code == 400


@pytest.mark.parametrize("descripcion", ["", "  ", "x" * 301, 5])
def test_descripcion_invalida_no_llama_a_la_ia(ana, catalogo, usar_ia, descripcion):
    ia = usar_ia(IaFalsa(PROPUESTA))
    assert ana.post("/entrenador/rutina", json={"descripcion": descripcion}).status_code == 400
    assert ia.prompts == []


def test_sin_ia_configurada(ana, catalogo, usar_ia):
    usar_ia(None)
    assert ana.post("/entrenador/rutina", json={"descripcion": "pierna"}).status_code == 503


# --- Comentario del entrenador ----------------------------------------------------------------


def serie(cliente, ejercicio_id, peso, reps, fecha=HOY):
    r = cliente.post(
        "/series", json={"fecha": fecha, "ejercicio_id": ejercicio_id, "peso_kg": peso, "repeticiones": reps}
    )
    assert r.status_code == 201
    return r.json()


@pytest.fixture
def entreno(ana, catalogo):
    rutina = ana.post("/rutinas", json={"nombre": "Pecho"}).json()
    ana.post(f"/rutinas/{rutina['id']}/ejercicios", json={"ejercicio_id": catalogo["Press de banca"]})
    serie(ana, catalogo["Press de banca"], 80, 8, "2026-01-05")  # la vez anterior
    serie(ana, catalogo["Press de banca"], 82.5, 8)
    r = ana.post("/entrenamientos", json={"rutina_id": rutina["id"], "fecha": HOY})
    return {**r.json(), "rutina_id": rutina["id"]}


def test_comentario_se_genera_una_vez_y_se_guarda(ana, entreno, usar_ia, cupo_de_2):
    ia = usar_ia(IaFalsa({"comentario": "Has subido 2,5 kg en banca. ¡Bien!"}))
    r = ana.post(f"/entrenamientos/{entreno['id']}/comentario")
    assert r.json() == {"comentario": "Has subido 2,5 kg en banca. ¡Bien!"}
    assert "82.5 kg × 8" in ia.prompts[0] and "80 kg × 8" in ia.prompts[0]  # hoy y la vez anterior
    # La segunda vez sale de la base de datos: ni llama a la IA ni gasta cupo
    assert ana.post(f"/entrenamientos/{entreno['id']}/comentario").json()["comentario"].startswith("Has subido")
    assert len(ia.prompts) == 1
    assert ana.get("/ia/cupo").json()["restantes"] == 1
    assert ana.get(f"/entrenamientos/{entreno['id']}").json()["comentario"].startswith("Has subido")


def test_comentario_de_otro_no(ana, bea, entreno, usar_ia):
    usar_ia(IaFalsa({"comentario": "x"}))
    assert bea.post(f"/entrenamientos/{entreno['id']}/comentario").status_code == 404


# --- Máquina ocupada: alternativas y sustitución del día -----------------------------------------


def test_alternativas_de_un_ejercicio(ana, catalogo, usar_ia):
    ia = usar_ia(IaFalsa({"alternativas": [{"ejercicio": "Press militar", "motivo": "Empuje vertical"}]}))
    r = ana.post("/entrenador/alternativas", json={"ejercicio_id": catalogo["Press de banca"]})
    assert r.json() == [{"ejercicio_id": catalogo["Press militar"], "nombre": "Press militar", "motivo": "Empuje vertical"}]
    assert "Press de banca" in ia.prompts[0]
    assert ana.post("/entrenador/alternativas", json={"ejercicio_id": 99999}).status_code == 404


def test_sustitucion_del_dia_cuenta_en_el_entreno_del_diario(ana, catalogo):
    banca, militar = catalogo["Press de banca"], catalogo["Press militar"]
    rutina = ana.post("/rutinas", json={"nombre": "Pecho"}).json()
    ana.post(f"/rutinas/{rutina['id']}/ejercicios", json={"ejercicio_id": banca})
    url = f"/rutinas/{rutina['id']}/sustituciones"

    r = ana.put(f"{url}/{banca}", json={"fecha": HOY, "nuevo_id": militar})
    assert r.status_code == 200
    assert ana.get(url, params={"fecha": HOY}).json() == [
        {"original_id": banca, "nuevo_id": militar, "nombre": "Press militar"}
    ]
    serie(ana, militar, 40, 10)
    e = ana.post("/entrenamientos", json={"rutina_id": rutina["id"], "fecha": HOY}).json()
    assert [x["nombre"] for x in e["ejercicios"]] == ["Press militar"]

    assert ana.delete(f"{url}/{banca}", params={"fecha": HOY}).status_code == 204
    assert ana.get(url, params={"fecha": HOY}).json() == []


def test_sustitucion_invalida(ana, bea, catalogo):
    banca, militar = catalogo["Press de banca"], catalogo["Press militar"]
    rutina = ana.post("/rutinas", json={"nombre": "Pecho"}).json()
    ana.post(f"/rutinas/{rutina['id']}/ejercicios", json={"ejercicio_id": banca})
    url = f"/rutinas/{rutina['id']}/sustituciones"
    assert ana.put(f"{url}/{militar}", json={"fecha": HOY, "nuevo_id": banca}).status_code == 404  # no está
    assert ana.put(f"{url}/{banca}", json={"fecha": HOY, "nuevo_id": banca}).status_code == 400  # el mismo
    assert ana.put(f"{url}/{banca}", json={"fecha": "ayer", "nuevo_id": militar}).status_code == 400
    assert bea.put(f"{url}/{banca}", json={"fecha": HOY, "nuevo_id": militar}).status_code == 404


def test_la_rutina_pedida_con_fecha_trae_las_sustituciones_de_ese_dia(ana, catalogo):
    banca, militar = catalogo["Press de banca"], catalogo["Press militar"]
    rutina = ana.post("/rutinas", json={"nombre": "Pecho"}).json()
    ana.post(f"/rutinas/{rutina['id']}/ejercicios", json={"ejercicio_id": banca})
    ana.put(f"/rutinas/{rutina['id']}/sustituciones/{banca}", json={"fecha": HOY, "nuevo_id": militar})
    con_fecha = ana.get(f"/rutinas/{rutina['id']}", params={"fecha": HOY}).json()
    assert con_fecha["sustituciones"] == [{"original_id": banca, "nuevo_id": militar, "nombre": "Press militar"}]
    assert "sustituciones" not in ana.get(f"/rutinas/{rutina['id']}").json()  # sin fecha, como siempre
    assert ana.get(f"/rutinas/{rutina['id']}", params={"fecha": "2026-01-05"}).json()["sustituciones"] == []


def test_las_recomendaciones_dicen_cuantas_consultas_quedan(ana, catalogo, usar_ia, cupo_de_2):
    rutina = ana.post("/rutinas", json={"nombre": "Empuje"}).json()
    ana.post(f"/rutinas/{rutina['id']}/ejercicios", json={"ejercicio_id": catalogo["Press de banca"]})
    ana.put("/perfil", json={"altura_cm": 180, "peso_corporal_kg": 85})
    usar_ia(IaFalsa({"resumen": "Bien.", "anadir": [], "sustituir": [], "objetivos": []}))
    assert ana.post(f"/rutinas/{rutina['id']}/recomendaciones").json()["cupo_restante"] == 1
