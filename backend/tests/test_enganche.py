"""Repaso inteligente, ligas semanales, logros secretos, eventos de temporada y resumen del año."""
import json
import os
import unittest
from datetime import date, datetime, timedelta
from unittest import mock

from flask import g

import utilidades
from app import create_app
from models import (Challenge, Course, DailyActivity, EventoProgreso, Level, LigaMiembro, LogroObtenido, OwnedCosmetic, Profile,
                    RepasoReto, Section, Stage, User, db)
from servicios import enganche as en


class Base(unittest.TestCase):
    def setUp(self):
        utilidades._RATE_LIMITS.clear()
        self.app = create_app({"TESTING": True, "SECRET_KEY": "x", "SQLALCHEMY_DATABASE_URI": "sqlite://", "SESSION_COOKIE_SECURE": False,
                               "GOOGLE_CLIENT_ID": "", "GOOGLE_CLIENT_SECRET": ""})
        self.ctx = self.app.app_context(); self.ctx.push(); db.create_all()
        c = Course(slug="python", nombre="Python", tipo="lenguaje", sigla="PY", color="#4ade80", descripcion="", orden=1, activo=True)
        db.session.add(c); db.session.flush()
        e = Stage(curso_id=c.id, orden=1, titulo="Etapa", descripcion=""); db.session.add(e); db.session.flush()
        s = Section(etapa_id=e.id, orden=1, titulo="Sección"); db.session.add(s); db.session.flush()
        self.nivel = Level(seccion_id=s.id, orden=1, titulo="Lección", tipo="leccion", xp=10); db.session.add(self.nivel); db.session.flush()
        self.retos = []
        for i in range(3):
            r = Challenge(nivel_id=self.nivel.id, orden=i + 1, tipo="opcion", enunciado=f"Pregunta {i}", codigo="", opciones=["a", "b", "c", "d"],
                          respuesta="a", explicacion="porque sí", datos={})
            db.session.add(r); self.retos.append(r)
        db.session.commit()
        self.ana = self.cliente("ana@example.com", "Ana")
        self.uid = User.query.filter_by(email="ana@example.com").one().id

    def tearDown(self):
        db.session.remove(); db.drop_all(); db.engine.dispose(); self.ctx.pop()

    def cliente(self, email, nombre):
        c = self.app.test_client()
        c.get("/api/auth/me/")
        c.csrf = {"X-CSRFToken": c.get_cookie("csrftoken").value}
        r = c.post("/api/auth/register/", json={"nombre": nombre, "email": email, "password": "Clave123"}, headers=c.csrf)
        self.assertEqual(r.status_code, 201, r.get_json())
        g.pop("_login_user", None)
        return c

    def get(self, c, url):
        g.pop("_login_user", None)
        return c.get(url)

    def post(self, c, url, datos=None):
        g.pop("_login_user", None)
        return c.post(url, json=datos if datos is not None else {}, headers=c.csrf)

    def perfil(self, uid=None):
        db.session.expire_all()
        return Profile.query.filter_by(usuario_id=uid or self.uid).one()


class RepasoTest(Base):
    def test_lo_fallado_vuelve_y_al_acertarlo_se_espacia(self):
        r0 = self.retos[0].id
        self.assertFalse(self.post(self.ana, f"/api/reto/{r0}/responder/", {"respuesta": "b"}).get_json()["correcto"])
        vidas_antes = self.perfil().vidas
        d = self.get(self.ana, "/api/repaso/").get_json()
        self.assertEqual(d["pendientes"], 1)
        self.assertEqual([x["id"] for x in d["retos"]], [r0])
        # En el repaso no se pierden vidas
        self.assertFalse(self.post(self.ana, f"/api/reto/{r0}/responder/?repaso=1", {"respuesta": "c"}).get_json()["correcto"])
        self.assertEqual(self.perfil().vidas, vidas_antes)
        self.assertTrue(self.post(self.ana, f"/api/reto/{r0}/responder/?repaso=1", {"respuesta": "a"}).get_json()["correcto"])
        fila = RepasoReto.query.filter_by(usuario_id=self.uid, reto_id=r0).one()
        self.assertEqual(fila.caja, 1)
        self.assertGreater(fila.proxima, date.today() - timedelta(days=1))
        self.assertEqual(self.get(self.ana, "/api/repaso/").get_json()["pendientes"], 0)
        fin = self.post(self.ana, "/api/repaso/terminar/", {"aciertos": 1, "fallos": 1}).get_json()
        self.assertEqual(fin["xp_ganado"], 6)
        self.assertEqual(self.perfil().racha_actual, 1)

    def test_repaso_no_abre_retos_ajenos(self):
        # Un reto que nunca falló no se puede responder «como repaso» para saltarse el bloqueo
        otro = Challenge(nivel_id=self.nivel.id, orden=9, tipo="opcion", enunciado="x", codigo="", opciones=["a", "b"], respuesta="a", explicacion="", datos={})
        db.session.add(otro); db.session.commit()
        p = self.perfil(); p.vidas = 0; db.session.commit()
        self.assertEqual(self.post(self.ana, f"/api/reto/{otro.id}/responder/?repaso=1", {"respuesta": "a"}).status_code, 403)

    def test_dominar_un_reto_da_logro_secreto(self):
        r0 = self.retos[0]
        hoy = date.today()
        db.session.add(RepasoReto(usuario_id=self.uid, reto_id=r0.id, caja=len(en.DIAS_CAJA) - 1, proxima=hoy - timedelta(days=2), fallos=1, aciertos=4))
        db.session.commit()
        self.post(self.ana, f"/api/reto/{r0.id}/responder/?repaso=1", {"respuesta": "a"})
        self.assertIsNone(RepasoReto.query.filter_by(usuario_id=self.uid, reto_id=r0.id).first())
        self.assertTrue(LogroObtenido.query.filter_by(usuario_id=self.uid, clave="memoria").first())


class LigaTest(Base):
    def setUp(self):
        super().setUp()
        # el doble de XP de fin de semana depende del día: se apaga para que la liga dé lo mismo todos los días
        from servicios.premium import poner_ajuste
        poner_ajuste("eventos_juego", {"fin_de_semana": "apagado"}); db.session.commit()

    def test_ganar_xp_te_mete_en_la_liga_y_ordena(self):
        luis = self.cliente("luis@example.com", "Luis")
        self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0})
        self.post(luis, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0})
        self.post(luis, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0})   # repetir da 5 XP más
        d = self.get(self.ana, "/api/liga/").get_json()
        self.assertTrue(d["unido"])
        self.assertEqual(d["division"]["nombre"], "Bronce")
        self.assertEqual([m["nombre"] for m in d["miembros"]], ["Luis", "Ana"])
        self.assertEqual(d["miembros"][0]["xp"], 15)
        self.assertGreater(d["termina_en"], 0)

    def test_al_cerrar_la_semana_sube_y_gana_premio(self):
        hoy = date.today()
        pasada = en.lunes(hoy) - timedelta(days=7)
        otros = []
        for i in range(5):
            u = User(nombre=f"U{i}", email=f"u{i}@x.com", password_hash="x"); db.session.add(u); db.session.flush()
            db.session.add(Profile(usuario_id=u.id)); otros.append(u)
        db.session.add(LigaMiembro(usuario_id=self.uid, semana=pasada, division=1, grupo=1, xp=500))
        for i, u in enumerate(otros):
            db.session.add(LigaMiembro(usuario_id=u.id, semana=pasada, division=1, grupo=1, xp=10 * i))
        db.session.commit()
        diamantes = self.perfil().diamante
        d = self.get(self.ana, "/api/liga/").get_json()
        self.assertEqual(d["resultado"]["resultado"], "subio")
        self.assertEqual(d["resultado"]["puesto"], 1)
        self.assertEqual(d["resultado"]["ahora"]["nombre"], "Oro")
        self.assertEqual(self.perfil().diamante, diamantes + 100 + en.POR_CLAVE_LOGRO["liga_primero"][5] + en.POR_CLAVE_LOGRO["liga_oro"][5])
        # Al ganar XP esta semana entra directo en Oro
        self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0})
        self.assertEqual(self.get(self.ana, "/api/liga/").get_json()["division"]["nombre"], "Oro")
        self.post(self.ana, "/api/liga/visto")
        self.assertIsNone(self.get(self.ana, "/api/liga/").get_json()["resultado"])

    def test_sin_xp_baja_de_division(self):
        pasada = en.lunes(date.today()) - timedelta(days=7)
        db.session.add(LigaMiembro(usuario_id=self.uid, semana=pasada, division=3, grupo=1, xp=0)); db.session.commit()
        d = self.get(self.ana, "/api/liga/").get_json()
        self.assertEqual(d["resultado"]["resultado"], "bajo")
        self.assertEqual(d["division"]["nombre"], "Oro")

    def test_grupos_de_30(self):
        semana = en.lunes(date.today())
        for i in range(30):
            u = User(nombre=f"U{i}", email=f"g{i}@x.com", password_hash="x"); db.session.add(u); db.session.flush()
            db.session.add(LigaMiembro(usuario_id=u.id, semana=semana, division=0, grupo=1, xp=1))
        db.session.commit()
        self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0})
        self.assertEqual(LigaMiembro.query.filter_by(usuario_id=self.uid, semana=semana).one().grupo, 2)


class LogrosEventosTest(Base):
    def test_buho_secreto_y_lista_oculta(self):
        lista = self.get(self.ana, "/api/logros/").get_json()["logros"]
        buho = next(l for l in lista if l["clave"] == "buho")
        self.assertEqual(buho["nombre"], "???")
        from zoneinfo import ZoneInfo
        noche = datetime(2026, 3, 4, 2, 30, tzinfo=ZoneInfo("America/Bogota"))
        with mock.patch("servicios.zona.ahora_de", return_value=noche):
            r = self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0}).get_json()
        self.assertTrue(any(p["clave"] == "logro_buho" for p in r["desafios_completados"]))
        lista = self.get(self.ana, "/api/logros/").get_json()["logros"]
        self.assertEqual(next(l for l in lista if l["clave"] == "buho")["nombre"], "Búho programador")

    def test_evento_de_navidad_da_fondo_exclusivo(self):
        from zoneinfo import ZoneInfo
        diciembre = datetime(2026, 12, 10, 15, 0, tzinfo=ZoneInfo("America/Bogota"))
        with mock.patch("servicios.zona.ahora_de", return_value=diciembre), mock.patch("servicios.zona.hoy_de", return_value=diciembre.date()):
            nav = next(e for e in self.get(self.ana, "/api/eventos/").get_json()["eventos"] if e["clave"] == "navidad")
            self.assertTrue(nav["activo"])
            fila = EventoProgreso(usuario_id=self.uid, evento="navidad_2026", xp=nav["meta"] - 5, premio=False)
            db.session.add(fila); db.session.commit()
            r = self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0}).get_json()
        self.assertTrue(any(p["clave"] == "evento_navidad" for p in r["desafios_completados"]))
        self.assertTrue(OwnedCosmetic.query.filter_by(usuario_id=self.uid, clave="ev_navidad").first())

    def test_navidad_cruza_el_anio(self):
        self.assertTrue(any(e[0] == "navidad" for e in en.eventos_activos(date(2027, 1, 3))))
        self.assertFalse(any(e[0] == "navidad" for e in en.eventos_activos(date(2027, 1, 10))))

    def test_resumen_anual(self):
        for k in range(5):
            db.session.add(DailyActivity(usuario_id=self.uid, fecha=date(2026, 3, 1) + timedelta(days=k), xp=20, niveles=1, perfectos=1,
                                         lecciones=0, mensajes=2, ia=1, ejecuciones=3))
        db.session.commit()
        d = self.get(self.ana, "/api/resumen-anual/?anio=2026").get_json()
        self.assertEqual(d["xp"], 100)
        self.assertEqual(d["dias_activos"], 5)
        self.assertEqual(d["racha_mas_larga"], 5)
        self.assertEqual(d["mes_top"], "marzo")
        self.assertEqual(d["ejecuciones"], 15)

    def test_inicio_resume_todo(self):
        self.post(self.ana, f"/api/reto/{self.retos[1].id}/responder/", {"respuesta": "z"})
        d = self.get(self.ana, "/api/enganche/inicio/").get_json()
        self.assertEqual(d["repaso"], 1)
        self.assertEqual(d["liga"]["nombre"], "Bronce")


if __name__ == "__main__":
    unittest.main()


class PushTest(Base):
    def test_suscribir_y_avisar_racha_en_peligro_una_vez(self):
        import tempfile
        import servicios.push as push
        push._claves = None
        self.app.config["ALMACEN_ARCHIVOS"] = tempfile.mkdtemp()
        clave = self.get(self.ana, "/api/push/clave").get_json()["clave"]
        self.assertGreater(len(clave), 80)
        sub = {"endpoint": "https://push.example.com/abc", "keys": {"p256dh": "x" * 87, "auth": "y" * 22}}
        self.assertEqual(self.post(self.ana, "/api/push/suscribir", {"suscripcion": sub}).status_code, 200)
        self.assertEqual(self.post(self.ana, "/api/push/suscribir", {"suscripcion": {"endpoint": "http://malo"}}).status_code, 400)
        p = self.perfil(); p.racha_actual = 5; p.ultima_actividad = date(2026, 3, 3); p.hora_habitual = 18; db.session.commit()
        from zoneinfo import ZoneInfo
        tarde = lambda _p: datetime(2026, 3, 4, 19, 0, tzinfo=ZoneInfo("America/Bogota"))
        temprano = lambda _p: datetime(2026, 3, 4, 10, 0, tzinfo=ZoneInfo("America/Bogota"))
        llamadas = []
        with mock.patch("pywebpush.webpush", side_effect=lambda *a, **k: llamadas.append(a[1])):
            self.assertEqual(push.revisar(self.app, temprano), [])
            self.assertEqual(push.revisar(self.app, tarde), [(self.uid, "racha")])
            self.assertEqual(push.revisar(self.app, tarde), [])     # una vez al día
        self.assertIn("racha de 5 días", json.loads(llamadas[0])["titulo"])
        push._claves = None
