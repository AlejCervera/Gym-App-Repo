"""Los scripts que se lanzan a mano cierran sus conexiones a Postgres al acabar. Si el pool se
queda abierto, al salir Python avisa con «couldn't stop thread 'pool-1-worker-…'»."""

import io

import pytest

from app import db, importar_imagenes_wger, importar_wger
from app.entrenador import probar


class IASinRespuesta:
    def generar(self, *_args):
        raise probar.ErrorIA("sin IA en las pruebas")


@pytest.fixture(autouse=True)
def sin_pools(conn):
    db.cerrar()
    yield
    db.cerrar()


def test_importar_catalogo_cierra_las_conexiones(monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO("[]"))
    importar_wger.main(["--archivo", "-"])
    assert db._pools == {}


def test_importar_imagenes_cierra_las_conexiones(monkeypatch):
    monkeypatch.setattr(importar_imagenes_wger, "paginas", lambda *_: [])
    importar_imagenes_wger.main()
    assert db._pools == {}


def test_probar_prompts_cierra_las_conexiones(monkeypatch, catalogo):
    monkeypatch.setattr(probar, "cliente_desde_entorno", IASinRespuesta)
    probar.main()
    assert db._pools == {}


def test_las_conexiones_se_cierran_tambien_si_el_script_falla(monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO("[]"))

    def fallar(*_args):
        raise RuntimeError("fallo a mitad")

    monkeypatch.setattr(importar_wger, "importar", fallar)
    with pytest.raises(RuntimeError):
        importar_wger.main(["--archivo", "-"])
    assert db._pools == {}
