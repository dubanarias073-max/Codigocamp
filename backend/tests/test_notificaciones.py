"""Notificaciones como Duolingo: recordatorio a su hora, las 3 últimas horas de la racha (una a la vez), ajustes y la app."""
from datetime import date, datetime
from zoneinfo import ZoneInfo

from models import db
from servicios import notificaciones as N
from tests.test_enganche import Base

BOG = ZoneInfo("America/Bogota")


def hora(h, m=0, dia=4):
    return datetime(2026, 3, dia, h, m, tzinfo=BOG)


class NotificacionesTest(Base):
    def preparar(self, racha=5, ultima=date(2026, 3, 3)):
        p = self.perfil(); p.racha_actual = racha; p.ultima_actividad = ultima; p.hora_habitual = 18; db.session.commit()
        return p

    def tipos(self, p, ahora, canal="app"):
        r = [x["tipo"] for x in N.pendientes(p, ahora, canal=canal)]
        db.session.commit()
        return r

    def test_ultimas_tres_horas_una_por_hora(self):
        p = self.preparar()
        self.assertEqual(self.tipos(p, hora(10)), [])
        self.assertEqual(self.tipos(p, hora(18, 5)), ["racha"])
        self.assertEqual(self.tipos(p, hora(18, 30)), [], "una vez al día")
        self.assertEqual(self.tipos(p, hora(21, 1)), ["racha-3h"])
        self.assertEqual(self.tipos(p, hora(21, 40)), [])
        self.assertEqual(self.tipos(p, hora(22, 1)), ["racha-2h"])
        self.assertEqual(self.tipos(p, hora(23, 1)), ["racha-1h"])
        self.assertEqual(self.tipos(p, hora(23, 30)), [])

    def test_si_llega_tarde_solo_el_mas_urgente(self):
        p = self.preparar()
        self.assertEqual(self.tipos(p, hora(23, 15)), ["racha-1h"])
        self.assertEqual(self.tipos(p, hora(23, 40)), [])

    def test_si_ya_practico_no_hay_aviso_de_racha(self):
        p = self.preparar(ultima=date(2026, 3, 4))
        self.assertNotIn("racha-3h", self.tipos(p, hora(21, 5)))

    def test_ajustes_apagan_y_hora_elegida(self):
        p = self.preparar()
        r = self.post(self.ana, "/api/notificaciones/ajustes", {"ultimas_horas": False, "hora": 9}).get_json()["ajustes"]
        self.assertEqual((r["ultimas_horas"], r["hora"]), (False, 9))
        self.assertEqual(self.tipos(p, hora(9, 10)), ["racha"])
        self.assertEqual(self.tipos(p, hora(22, 5)), [])
        self.assertEqual(self.post(self.ana, "/api/notificaciones/ajustes", {"hora": "x"}).status_code, 400)

    def test_canales_separados_y_proxima(self):
        p = self.preparar()
        self.assertEqual(self.tipos(p, hora(21, 5), canal="push"), ["racha-3h"])
        self.assertEqual(self.tipos(p, hora(21, 5), canal="app"), ["racha-3h"], "la app y el navegador se cuentan aparte")
        seg = N.proxima_revision(p, hora(20, 30))
        self.assertTrue(1700 <= seg <= 1900, seg)   # a las 21:00 (quedan 3 horas)

    def test_ruta_de_la_app_con_sesion(self):
        self.preparar()
        r = self.get(self.ana, "/api/notificaciones/app/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("proxima", r.get_json())
        self.assertEqual(self.app.test_client().get("/api/notificaciones/app/?t=malo").status_code, 401)
