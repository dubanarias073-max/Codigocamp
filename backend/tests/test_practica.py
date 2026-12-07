"""Retos de código con pruebas ocultas, proyectos guiados, rutas «quiero ser» y certificados."""
import unittest

from models import Certificado, CompletedLevel, KataResuelta, Level, ProyectoGuiado, db
from tests.test_enganche import Base

BIEN_PY = "def sumar(a, b):\n    return a + b\n"


class KataTest(Base):
    def setUp(self):
        super().setUp()
        # el doble de XP de fin de semana depende del día: se apaga para que las pruebas den igual todos los días
        from servicios.premium import poner_ajuste
        poner_ajuste("eventos_juego", {"fin_de_semana": "apagado"}); db.session.commit()

    def test_probar_solo_ejemplos_y_enviar_con_ocultas(self):
        lista = self.get(self.ana, "/api/katas/").get_json()["katas"]
        suma = next(k for k in lista if k["clave"] == "suma")
        self.assertNotIn("ocultas_casos", suma)
        self.assertIsInstance(suma["ocultas"], int)                     # solo cuántas, no cuáles
        r = self.post(self.ana, "/api/katas/suma/probar", {"lenguaje": "python", "codigo": BIEN_PY}).get_json()
        self.assertTrue(r["ok"]) ; self.assertIsNone(r["ocultas"])
        trampa = "def sumar(a, b):\n    return {(2,3): 5, (-1,1): 0}.get((a, b), 0)\n"   # solo sirve para los ejemplos
        r = self.post(self.ana, "/api/katas/suma/enviar", {"lenguaje": "python", "codigo": trampa}).get_json()
        self.assertFalse(r["ok"])
        self.assertLess(r["ocultas"]["pasan"], r["ocultas"]["total"])
        antes = self.perfil().xp_total
        r = self.post(self.ana, "/api/katas/suma/enviar", {"lenguaje": "python", "codigo": BIEN_PY}).get_json()
        self.assertTrue(r["ok"]) ; self.assertTrue(r["nueva"])
        self.assertEqual(self.perfil().xp_total, antes + 10)
        r = self.post(self.ana, "/api/katas/suma/enviar", {"lenguaje": "python", "codigo": BIEN_PY}).get_json()
        self.assertFalse(r["nueva"])                                        # el premio es una sola vez
        self.assertEqual(KataResuelta.query.count(), 1)

    def test_errores_claros(self):
        r = self.post(self.ana, "/api/katas/suma/probar", {"lenguaje": "python", "codigo": "def otra():\n    pass\n"}).get_json()
        self.assertIn("No encontramos la función «sumar»", r["salida"])
        r = self.post(self.ana, "/api/katas/suma/probar", {"lenguaje": "python", "codigo": "def sumar(a, b) return"}).get_json()
        self.assertIn("SyntaxError", r["salida"])
        self.assertNotIn("cc_kata_", r["salida"])
        self.assertEqual(self.post(self.ana, "/api/katas/no-existe/probar", {"codigo": "x"}).status_code, 404)


class RutasCertificadosTest(Base):
    def test_elegir_ruta(self):
        d = self.get(self.ana, "/api/rutas-carrera/").get_json()
        self.assertTrue(any(r["clave"] == "backend" for r in d["rutas"]))
        self.assertEqual(self.post(self.ana, "/api/rutas-carrera/elegir", {"ruta": "backend"}).get_json()["curso"], "python")
        self.assertEqual(self.get(self.ana, "/api/rutas-carrera/").get_json()["elegida"], "backend")
        self.assertEqual(self.post(self.ana, "/api/rutas-carrera/elegir", {"ruta": "astronauta"}).status_code, 400)

    def test_certificado_de_etapa_pdf_y_verificacion(self):
        self.assertEqual(self.get(self.ana, "/api/certificados/").get_json()["disponibles"], [])
        self.assertEqual(self.post(self.ana, "/api/certificados/", {"curso_id": 1, "etapa_id": 1}).status_code, 400)
        for n in Level.query.all():
            db.session.add(CompletedLevel(usuario_id=self.uid, nivel_id=n.id, estrellas=3))
        db.session.commit()
        disp = self.get(self.ana, "/api/certificados/").get_json()["disponibles"]
        self.assertEqual({d["etapa_id"] is None for d in disp}, {True, False})     # la etapa y el curso completo
        etapa = next(d for d in disp if d["etapa_id"])
        r = self.post(self.ana, "/api/certificados/", {"curso_id": etapa["curso_id"], "etapa_id": etapa["etapa_id"]})
        self.assertEqual(r.status_code, 201, r.get_json())
        codigo = r.get_json()["certificado"]["codigo"]
        pdf = self.app.test_client().get(f"/api/certificados/{codigo}.pdf")
        self.assertEqual(pdf.mimetype, "application/pdf")
        self.assertTrue(pdf.data.startswith(b"%PDF"))
        v = self.app.test_client().get(f"/certificado/{codigo}")
        self.assertIn("Certificado válido", v.get_data(as_text=True))
        self.assertEqual(self.app.test_client().get("/certificado/FALSO123").status_code, 404)
        self.assertEqual(Certificado.query.count(), 1)


if __name__ == "__main__":
    unittest.main()
