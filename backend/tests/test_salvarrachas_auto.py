"""El salvarrachas se gasta solo al terminar el día sin práctica (no cuando la persona vuelve) y se ve azul."""
from datetime import date, timedelta
from unittest import mock

from models import DailyActivity, db
from servicios import racha as R
from servicios.perfil import update_streak
from tests.test_enganche import Base


class SalvarrachasAutoTest(Base):
    def test_se_gasta_al_pasar_el_dia(self):
        p = self.perfil(); p.racha_actual = 6; p.ultima_actividad = date(2026, 3, 1); p.salvarrachas = 2; db.session.commit()
        salvadas = R.aplicar_salvarrachas(p, date(2026, 3, 3)); db.session.commit()
        self.assertEqual(salvadas, [date(2026, 3, 2)])
        self.assertEqual((p.salvarrachas, p.racha_actual, p.ultima_actividad), (1, 6, date(2026, 3, 2)))
        self.assertTrue(DailyActivity.query.filter_by(usuario_id=p.usuario_id, fecha=date(2026, 3, 2)).one().salvada)
        # El mismo día no se gasta otro
        self.assertEqual(R.aplicar_salvarrachas(p, date(2026, 3, 3)), [])
        # Al practicar hoy, la racha sigue (+1)
        with mock.patch("servicios.zona.hoy_de", return_value=date(2026, 3, 3)):
            update_streak(p)
        self.assertEqual(p.racha_actual, 7)

    def test_varios_dias_y_sin_suficientes(self):
        p = self.perfil(); p.racha_actual = 10; p.ultima_actividad = date(2026, 3, 1); p.salvarrachas = 2; db.session.commit()
        self.assertEqual(len(R.aplicar_salvarrachas(p, date(2026, 3, 6))), 2)
        self.assertEqual((p.salvarrachas, p.ultima_actividad), (0, date(2026, 3, 3)))
        with mock.patch("servicios.zona.hoy_de", return_value=date(2026, 3, 6)):
            update_streak(p)
        self.assertEqual(p.racha_actual, 1, "faltaron más días que salvarrachas: se pierde")

    def test_dias_de_racha_saltan_los_salvados(self):
        p = self.perfil(); p.racha_actual = 2; p.ultima_actividad = date(2026, 3, 2); p.salvarrachas = 1; db.session.commit()
        R.aplicar_salvarrachas(p, date(2026, 3, 4)); db.session.commit()
        practicados, hielo = R.dias_de_racha(p, date(2026, 3, 4))
        self.assertEqual((practicados, hielo), ({date(2026, 3, 2), date(2026, 3, 1)}, {date(2026, 3, 3)}))

    def test_calendario_y_aviso(self):
        hoy = date.today()
        p = self.perfil(); p.racha_actual = 3; p.ultima_actividad = hoy - timedelta(days=2); p.salvarrachas = 1; db.session.commit()
        d = self.get(self.ana, f"/api/racha/calendario/?mes={hoy:%Y-%m}").get_json()   # abrir la página ya lo gasta
        ayer = (hoy - timedelta(days=1)).isoformat()
        if ayer[:7] == f"{hoy:%Y-%m}":
            self.assertTrue(any(x["fecha"] == ayer and x.get("salvado") for x in d["dias"]), d["dias"])
        self.assertEqual(d["salvarrachas"], 0)
        self.assertEqual(d["racha_actual"], 3)
        r = self.get(self.ana, "/api/racha/recuperar").get_json()
        self.assertEqual((r["puede"], r["salvadas"]), (False, [ayer]))
