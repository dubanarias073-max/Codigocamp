"""Panel: rediseñar cosméticos de fábrica (sin venderlos aparte) y medallas «estilo Codi» como las del mes."""
from tests.test_admin_contenido import Base


class RedisenoTest(Base):
    def test_redisenar_fondo_de_fabrica(self):
        r = self.post(self.yo, "/api/admin/cosmeticos", {"tipo": "fondo", "nombre": "Aurora nueva", "precio": 0, "rareza": "raro",
                                                         "diseno": {"estilo": "aurora", "colores": ["#000000", "#22d3ee"], "reemplaza": "fondo_aurora"}})
        self.assertEqual(r.status_code, 201, r.get_json())
        c = r.get_json()["cosmetico"]
        self.assertEqual(c["diseno"]["reemplaza"], "fondo_aurora")
        items = {i["clave"] for i in self.get(self.ana, "/api/tienda/").get_json()["items"]}
        self.assertNotIn(c["clave"], items, "el rediseño no se vende aparte")
        self.assertIn("fondo_aurora", items)
        publicos = self.get(self.ana, "/api/cosmeticos/disenos/").get_json()["disenos"]
        self.assertTrue(any(x["diseno"].get("reemplaza") == "fondo_aurora" and x["activo"] for x in publicos))
        # solo uno por cosmético, y del mismo tipo
        self.assertEqual(self.post(self.yo, "/api/admin/cosmeticos", {"tipo": "fondo", "nombre": "Otra", "precio": 0, "diseno": {"reemplaza": "fondo_aurora"}}).status_code, 409)
        self.assertEqual(self.post(self.yo, "/api/admin/cosmeticos", {"tipo": "tema", "nombre": "Mal", "precio": 0, "diseno": {"reemplaza": "fondo_aurora"}}).status_code, 400)

    def test_medalla_estilo_codi(self):
        r = self.post(self.yo, "/api/admin/medallas", {"nombre": "Navidad Codi", "descripcion": "x", "mes": "2026-12",
                                                       "diseno": {"estilo": "codi", "forma": "gota", "c1": "#a5f3fc", "c2": "#7c3aed", "borde": "#3b0764", "cinta": "#7c3aed",
                                                                  "cara": "celebra", "acc": "codi_navidad", "adorno": "❄", "etiqueta": "DIC 26"},
                                                       "experiencias": [{"medida": "xp", "meta": 100, "diamante": 50}]})
        self.assertIn(r.status_code, (200, 201), r.get_json())
        d = r.get_json()["medalla"]["diseno"]
        self.assertEqual((d["estilo"], d["forma"], d["acc"], d["etiqueta"]), ("codi", "gota", "codi_navidad", "DIC 26"))
