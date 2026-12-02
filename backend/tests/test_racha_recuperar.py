"""Recuperar la racha perdida con diamantes (como «reparar racha» de Duolingo)."""
from datetime import date, timedelta
from unittest import mock

from models import DailyActivity, db
from servicios import racha as R
from servicios.perfil import update_streak
from tests.test_enganche import Base


class RecuperarRachaTest(Base):
    def test_antes_de_volver(self):
        p = self.perfil(); p.racha_actual = 12; p.ultima_actividad = date(2026, 3, 1); p.diamante = 1000; p.salvarrachas = 0; db.session.commit()
        e = R.estado(p, date(2026, 3, 3))
        self.assertEqual((e["modo"], e["racha"], len(e["faltan"]), e["costo"]), ("pendiente", 12, 1, 320))
        self.assertIsNone(R.estado(p, date(2026, 3, 8)), "pasó el plazo")
        ok, _, n = R.recuperar(p, date(2026, 3, 3)); db.session.commit()
        self.assertTrue(ok); self.assertEqual((n, p.diamante, p.ultima_actividad), (12, 680, date(2026, 3, 2)))
        self.assertTrue(DailyActivity.query.filter_by(usuario_id=p.usuario_id, fecha=date(2026, 3, 2)).one().salvada)
        self.assertIsNone(R.estado(p, date(2026, 3, 3)))

    def test_con_salvarrachas_no_hace_falta(self):
        p = self.perfil(); p.racha_actual = 5; p.ultima_actividad = date(2026, 3, 1); p.salvarrachas = 1; db.session.commit()
        self.assertIsNone(R.estado(p, date(2026, 3, 3)))

    def test_despues_de_volver_y_sin_diamantes(self):
        p = self.perfil(); p.racha_actual = 9; p.ultima_actividad = date(2026, 3, 1); p.salvarrachas = 0; p.diamante = 10; db.session.commit()
        with mock.patch("servicios.zona.hoy_de", return_value=date(2026, 3, 4)):
            update_streak(p); db.session.commit()
        self.assertEqual(p.racha_actual, 1)
        e = R.estado(p, date(2026, 3, 4))
        self.assertEqual((e["modo"], e["racha"], len(e["faltan"])), ("reiniciada", 9, 2))
        ok, msg, _ = R.recuperar(p, date(2026, 3, 4))
        self.assertFalse(ok); self.assertIn("faltan", msg)
        p.diamante = 500
        ok, _, n = R.recuperar(p, date(2026, 3, 4)); db.session.commit()
        self.assertEqual((ok, n), (True, 10))

    def test_rutas(self):
        p = self.perfil(); p.racha_actual = 4; p.ultima_actividad = date.today() - timedelta(days=2); p.salvarrachas = 0; p.diamante = 900; db.session.commit()
        d = self.get(self.ana, "/api/racha/recuperar").get_json()
        self.assertTrue(d["puede"]); self.assertEqual(d["costo"], 240)
        r = self.post(self.ana, "/api/racha/recuperar", {}).get_json()
        self.assertTrue(r["ok"]); self.assertFalse(self.get(self.ana, "/api/racha/recuperar").get_json()["puede"])
