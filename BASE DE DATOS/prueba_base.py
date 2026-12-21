"""Pruebas de la base de datos (no usa internet):  py prueba_base.py"""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import base
from base import Base, ErrorBase, clasificar, telefono

URL = "https://script.google.com/macros/s/ABC/exec"


def release(tag, *assets, fecha="2026-12-12T10:00:00Z"):
    return {"tag_name": tag, "published_at": fecha, "draft": False,
            "assets": [{"id": i, "name": n, "download_count": d} for i, n, d in assets]}


def sug(ident, texto="Una idea buena", **k):
    return {"id": ident, "recibida": "2026-12-21T15:00:00.000Z", "tipo": "mejora", "texto": texto, **k}


class Pruebas(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.dir = Path(t.name)
        self.b = Base(self.dir / "x.db")

    def test_clasificar(self):
        for nombre, clase in {
            "PK-PENTECOSTAL-Instalador.exe": "instalador", "PK-PENTECOSTAL-Portable-2.0.7.exe": "portable",
            "PK-PENTECOSTAL-mac.dmg": "mac", "PK-PENTECOSTAL-2.0.9-mac.zip": "mac", "PK-PENTECOSTAL-linux-amd64.deb": "linux",
            "PK-PENTECOSTAL-codigo-fuente.zip": "codigo", "PK-PENTECOSTAL-1.0.2.zip": "codigo",
            "latest.yml": None, "latest-linux.yml": None, "PK-PENTECOSTAL-Instalador.exe.blockmap": None}.items():
            self.assertEqual(clasificar(nombre), clase, nombre)

    def test_descargas_e_historial(self):
        self.b.guardar_descargas([release("v1", (1, "A-Instalador.exe", 10), (2, "latest.yml", 99))], "2026-12-20")
        self.b.guardar_descargas([release("v1", (1, "A-Instalador.exe", 13))], "2026-12-21")
        self.assertEqual(self.b.totales()["instalador"], 13)
        self.assertEqual([(d["dia"], d["total"], d["nuevas"]) for d in self.b.por_dia()],
                         [("2026-12-21", 13, 3), ("2026-12-20", 10, None)])

    def test_archivo_reemplazado_sigue_sumando(self):
        self.b.guardar_descargas([release("v1", (1, "A-Instalador.exe", 10))])
        self.b.guardar_descargas([release("v1", (7, "A-Instalador.exe", 2))])
        self.assertEqual(self.b.totales()["instalador"], 12)
        self.assertEqual(self.b.por_version()[0]["total"], 12)

    def test_sugerencias_no_se_repiten_ni_pierden_estado(self):
        self.assertEqual(self.b.guardar_sugerencias([sug("a"), sug("b"), {"id": "c", "texto": ""}]), 2)
        self.b.marcar("a", "Hecha", "listo")
        self.assertEqual(self.b.guardar_sugerencias([sug("a"), sug("d")]), 1)
        a = next(s for s in self.b.sugerencias() if s["id"] == "a")
        self.assertEqual((a["estado"], a["nota"]), ("Hecha", "listo"))

    def test_configurar(self):
        c = self.dir / "contacto.json"
        c.write_text('{"whatsapp": "573175358547", "buzon": ""}', encoding="utf-8")
        for mala in ("http://script.google.com/x/exec", "https://malo.com/exec", "https://script.google.com/x/dev"):
            with self.assertRaises(ErrorBase):
                self.b.configurar(mala, c, self.dir / "web.json")
        with mock.patch.object(base, "pedir_json", return_value={"ok": False, "error": "Clave incorrecta"}):
            with self.assertRaisesRegex(ErrorBase, "Clave incorrecta"):
                self.b.configurar(URL, c, self.dir / "web.json")
        self.assertEqual(json.loads(c.read_text(encoding="utf-8"))["buzon"], "")
        with mock.patch.object(base, "pedir_json", return_value={"ok": True, "sugerencias": [sug("a")]}) as p:
            self.assertEqual(self.b.configurar(f" {URL} ", c, self.dir / "web.json"), 1)
            self.assertEqual(p.call_args.args[1]["clave"], self.b.clave())
        self.assertEqual(json.loads(c.read_text(encoding="utf-8")), {"whatsapp": "573175358547", "buzon": URL})
        self.assertEqual(json.loads((self.dir / "web.json").read_text(encoding="utf-8")), {"whatsapp": "573175358547", "buzon": URL})

    def test_codigo_lleva_la_clave_y_es_estable(self):
        self.assertIn(f"var CLAVE = '{self.b.clave()}'", self.b.codigo_google())
        self.assertNotIn("__CLAVE__", self.b.codigo_google())

    def test_exportar_no_deja_formulas(self):
        self.b.guardar_sugerencias([sug("a", "=HYPERLINK(1)"), sug("b", "Más ñandúes")])
        self.assertEqual(self.b.exportar(self.dir / "s.csv"), 2)
        t = (self.dir / "s.csv").read_text(encoding="utf-8-sig")
        self.assertIn(";'=HYPERLINK(1);", t)
        self.assertIn("Más ñandúes", t)

    def test_telefono(self):
        for contacto, n in {"317 535 8547": "573175358547", "+57 317 535 8547": "573175358547",
                            "yo@correo.com": "", "": "", "123": ""}.items():
            self.assertEqual(telefono(contacto), n, contacto)


if __name__ == "__main__":
    unittest.main()
