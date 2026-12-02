"""Medallas del mes creadas desde el panel y medallas del mes sin depender de amigos."""
from datetime import date

from servicios import medallas as M
from tests.test_enganche import Base


class MedallaMesAdminTest(Base):
    def test_ruta_medallas_acepta_otro_anio(self):
        c = self.app.test_client()
        r = c.get("/api/medallas/?anio=2027")
        self.assertIn(r.status_code, (200, 302, 401))

    def test_ninguna_experiencia_necesita_amigos(self):
        for anio in (2027, 2028):
            for mes in range(1, 13):
                for e in M.experiencias_del_mes(date(anio, mes, 1)):
                    self.assertNotEqual(e["medida"], "mensajes")
                    self.assertNotIn("amig", e["titulo"].lower())

    def test_admin_crea_medalla_del_mes(self):
        from flask import g
        from models import MedallaEspecial, db
        exps = [{"medida": "lecciones", "meta": 5, "diamante": 200}, {"medida": "dias", "meta": 3, "diamante": 0}, {"medida": "mensajes", "meta": 9}]
        m = MedallaEspecial(nombre="Copa de Enero", descripcion="Año nuevo, código nuevo", icono="🏆", mes="2027-01",
                            experiencias=M.limpiar_experiencias(exps))
        db.session.add(m); db.session.commit()
        self.assertEqual([e["medida"] for e in m.experiencias], ["lecciones", "dias"], "solo medidas válidas (nada de amigos)")
        exps_mes = M.experiencias_del_mes(date(2027, 1, 15))
        self.assertEqual([e["medida"] for e in exps_mes], ["lecciones", "dias"])
        self.assertEqual(exps_mes[0]["premio"], {"diamante": 200})
        d = M.diseno(1, 2027)
        self.assertEqual(d["nombre"], "Copa de Enero")
        self.assertIn("especial", d)
        # febrero sigue con las de siempre
        self.assertNotIn("especial", M.diseno(2, 2027))
        m.activa = False; db.session.commit()
        self.assertNotEqual(M.diseno(1, 2027)["nombre"], "Copa de Enero")
