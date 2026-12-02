"""Panel → Medallas: se ven las 12 medallas del mes del año (de fábrica o diseñadas) y se pueden personalizar y restaurar."""
from datetime import date

from models import Medal, MedallaEspecial, User, db
from servicios import medallas as M
import unittest

from tests import test_admin as _ta


class CalendarioMedallasTest(unittest.TestCase):
    # mismas utilidades del panel (sin repetir las pruebas de test_admin)
    setUp, tearDown, cliente, get, post, admin = (_ta.AdminTest.setUp, _ta.AdminTest.tearDown, _ta.AdminTest.cliente,
                                                  _ta.AdminTest.get, _ta.AdminTest.post, _ta.AdminTest.admin)

    def test_calendario_trae_los_12_meses_con_la_de_fabrica(self):
        cal = M.calendario_admin(2026, hoy=date(2026, 12, 2))
        self.assertEqual(len(cal), 12)
        dic = cal[11]
        self.assertEqual((dic["clave"], dic["estado"], dic["personalizada_id"]), ("2026-12", "actual", None))
        self.assertIn(dic["nombre"], M.MEDALLAS[12]["nombres"])
        self.assertFalse(dic["antes_de_inicio"])
        self.assertTrue(cal[10]["antes_de_inicio"], "noviembre 2026 es antes del lanzamiento")
        self.assertEqual(cal[0]["estado"], "pasada")
        self.assertTrue(dic["experiencias"] and all({"medida", "meta", "diamante"} <= set(x) for x in dic["experiencias"]))

    def test_personalizar_y_volver_a_la_de_fabrica(self):
        a = self.admin()
        r = self.get(a, "/api/admin/medallas/calendario?anio=2026").get_json()
        dic = next(c for c in r["meses"] if c["clave"] == "2026-12")
        nueva = self.post(a, "/api/admin/medallas", {"nombre": "Navidad Pro", "descripcion": "Navidad", "mes": "2026-12",
                                                      "experiencias": dic["experiencias"]}).get_json()["medalla"]
        uid = User.query.first().id
        db.session.add(Medal(usuario_id=uid, clave="2026-12")); db.session.commit()
        r = self.get(a, "/api/admin/medallas/calendario?anio=2026").get_json()
        dic = next(c for c in r["meses"] if c["clave"] == "2026-12")
        self.assertEqual((dic["nombre"], dic["personalizada_id"], dic["ganadores"]), ("Navidad Pro", nueva["id"], 1))
        self.assertEqual(M.diseno(12, 2026)["nombre"], "Navidad Pro")
        # ↺ de fábrica: se apaga la propia
        self.post(a, f"/api/admin/medallas/{nueva['id']}", {"activa": False}, metodo="patch")
        r = self.get(a, "/api/admin/medallas/calendario?anio=2026").get_json()
        self.assertIsNone(next(c for c in r["meses"] if c["clave"] == "2026-12")["personalizada_id"])
        self.assertFalse(db.session.get(MedallaEspecial, nueva["id"]).activa)

    def test_otro_anio_y_solo_admin(self):
        a = self.admin()
        self.assertEqual(self.get(a, "/api/admin/medallas/calendario?anio=2027").get_json()["meses"][0]["clave"], "2027-01")
        ana = self.cliente("ana@example.com")
        self.assertEqual(self.get(ana, "/api/admin/medallas/calendario").status_code, 404)
