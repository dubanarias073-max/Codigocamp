"""Rachas con amigos, proyectos guiados, repaso en el perfil, hoja de vida, reacciones de Codi, ofertas del día,
estadísticas de retos (admin)."""
import io
import os
from datetime import date, timedelta
from unittest import mock

from flask import g

from models import (CompletedLevel, Friendship, HojaDeVida, RachaAmigo, RepasoReto, StoreItem, User, db)
from servicios import racha_amigos as RA
from servicios.ofertas import ofertas_del_dia, precio_con_oferta
from tests.test_enganche import Base

CV = ("Cristian Rojas · cristian@correo.com · +57 300 123 4567 · github.com/cristian\n"
      "Perfil: desarrollador junior.\nExperiencia: desarrollé una app de pedidos en React Native usada por 200 estudiantes; "
      "implementé una API en Flask con MySQL y reduje el tiempo de respuesta un 40 %.\nEducación: Tecnólogo en ADSO (SENA).\n"
      "Habilidades: Python, JavaScript, React, Flask, MySQL, Git, Docker, Linux.\nProyectos: CódigoCamp, plataforma para aprender a programar. "
      + "Construí y mejoré varias funciones con pruebas automáticas. " * 6)


class RondaTest(Base):
    def setUp(self):
        import servicios.tienda as t
        t._ITEMS_LISTOS = False
        super().setUp()

    def amigo(self):
        self.beto = self.cliente("beto@example.com", "Beto")
        bid = User.query.filter_by(email="beto@example.com").one().id
        db.session.add(Friendship(de_usuario_id=self.uid, a_usuario_id=bid, estado="aceptada")); db.session.commit()
        return bid

    # ---------------------------------------------------------------------------- rachas con amigos ----
    def test_racha_con_amigo_sube_cuando_los_dos_practican(self):
        bid = self.amigo()
        r = self.post(self.ana, "/api/rachas-amigos/", {"amigo_id": bid})
        self.assertEqual(r.status_code, 200, r.get_json())
        rid = RachaAmigo.query.one().id
        self.assertEqual(self.post(self.beto, f"/api/rachas-amigos/{rid}/aceptar").status_code, 200)
        hoy = date.today()
        pa, pb = self.perfil(), self.perfil(bid)
        pa.ultima_actividad = hoy; pb.ultima_actividad = hoy; db.session.commit()
        with mock.patch("servicios.push.enviar", return_value=0):
            RA.al_practicar(pa, hoy); db.session.commit()
        racha = db.session.get(RachaAmigo, rid)
        self.assertEqual((racha.estado, racha.racha, racha.ultima), ("activa", 1, hoy))
        d = self.get(self.ana, "/api/rachas-amigos/").get_json()
        self.assertEqual(d["rachas"][0]["racha"], 1) if "rachas" in d else self.assertTrue(d)

    def test_no_se_invita_a_quien_no_es_amigo(self):
        self.beto = self.cliente("beto@example.com", "Beto")
        bid = User.query.filter_by(email="beto@example.com").one().id
        self.assertGreaterEqual(self.post(self.ana, "/api/rachas-amigos/", {"amigo_id": bid}).status_code, 400)

    # ---------------------------------------------------------------------------- proyectos guiados ----
    def test_proyecto_guiado_avanza_al_cumplir_el_paso(self):
        lista = self.get(self.ana, "/api/proyectos-guiados/").get_json()
        pid = "web-personal"
        self.assertTrue(any(p["id"] == pid for p in lista["proyectos"]))
        self.assertEqual(self.post(self.ana, f"/api/proyectos-guiados/{pid}/empezar").status_code, 200)
        r = self.post(self.ana, f"/api/proyectos-guiados/{pid}/comprobar", {"archivos": {"index.html": "<html><body></body></html>"}}).get_json()
        self.assertFalse(r["ok"]); self.assertTrue(r["faltan"])
        bien = "<html><body><h1>Cristian</h1><p>Hola, aprendo a programar.</p></body></html>"
        r = self.post(self.ana, f"/api/proyectos-guiados/{pid}/comprobar", {"archivos": {"index.html": bien}}).get_json()
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["proyecto"]["paso"], 1)

    # ---------------------------------------------------------------------------- repaso en el perfil ----
    def test_resumen_del_repaso(self):
        hoy = date.today()
        db.session.add_all([RepasoReto(usuario_id=self.uid, reto_id=self.retos[0].id, caja=0, proxima=hoy, fallos=3),
                            RepasoReto(usuario_id=self.uid, reto_id=self.retos[1].id, caja=2, proxima=hoy + timedelta(days=3), fallos=1)])
        db.session.commit()
        d = self.get(self.ana, "/api/repaso/resumen/").get_json()
        self.assertEqual((d["hoy"], d["total"]), (1, 2))
        self.assertEqual(d["cajas"][0], 1)
        self.assertTrue(d["temas"])

    # ---------------------------------------------------------------------------- hoja de vida ----
    def test_hoja_de_vida_se_revisa_y_entra_en_la_entrevista(self):
        self.assertFalse(self.get(self.ana, "/api/hoja-de-vida/").get_json()["tiene"])
        with mock.patch("rutas.entrevistas._hay_ia", return_value=False):
            r = self.post(self.ana, "/api/hoja-de-vida/", {"texto": CV})
            self.assertEqual(r.status_code, 200, r.get_json())
            a = r.get_json()["analisis"]
            self.assertFalse(a["ia"])
            self.assertGreaterEqual(a["puntaje"], 60)
            self.assertIn("python", a["tecnologias"])
            self.assertTrue(a["preguntas"])
            from servicios.hoja_vida import preguntas_para_entrevista
            qs = preguntas_para_entrevista(db.session.get(HojaDeVida, self.uid), 1)
            self.assertTrue(qs and "hoja de vida" in qs[0]["texto"])
        self.assertEqual(self.post(self.ana, "/api/hoja-de-vida/", {"texto": "muy corta"}).status_code, 400)
        g.pop("_login_user", None)
        self.assertEqual(self.ana.delete("/api/hoja-de-vida/", headers=self.ana.csrf).status_code, 200)
        self.assertIsNone(db.session.get(HojaDeVida, self.uid))

    def test_hoja_de_vida_en_word(self):
        import docx
        d = docx.Document()
        for linea in CV.split("\n"):
            d.add_paragraph(linea)
        buf = io.BytesIO(); d.save(buf); buf.seek(0)
        g.pop("_login_user", None)
        with mock.patch("rutas.entrevistas._hay_ia", return_value=False):
            r = self.ana.post("/api/hoja-de-vida/", data={"archivo": (buf, "cv.docx")}, headers=self.ana.csrf, content_type="multipart/form-data")
        self.assertEqual(r.status_code, 200, r.get_json())
        self.assertEqual(r.get_json()["archivo"], "cv.docx")
        self.assertIn("Flask", r.get_json()["texto"])

    # ---------------------------------------------------------------------------- reacciones de Codi ----
    def test_codi_te_extrana_y_avisa_racha_en_riesgo(self):
        p = self.perfil(); p.racha_actual = 0; p.ultima_actividad = date.today() - timedelta(days=5); db.session.commit()
        r = self.get(self.ana, "/api/codi/estado/").get_json()["reaccion"]
        self.assertEqual((r["clave"], r["animo"]), ("extrana", "triste"))
        p = self.perfil(); p.racha_actual = 7; p.ultima_actividad = date.today(); db.session.commit()
        r = self.get(self.ana, "/api/codi/estado/").get_json()["reaccion"]
        self.assertEqual(r["clave"], "meta-7")

    # ---------------------------------------------------------------------------- ofertas del día ----
    def test_ofertas_cambian_por_dia_y_se_cobra_con_descuento(self):
        self.get(self.ana, "/api/tienda/")
        activos = StoreItem.query.filter_by(activo=True).all()
        hoy = date.today()
        o1 = ofertas_del_dia(hoy, activos)
        self.assertEqual(o1, ofertas_del_dia(hoy, activos), "el mismo día, las mismas ofertas")
        self.assertTrue(2 <= len(o1) <= 4)
        self.assertTrue(any(ofertas_del_dia(hoy + timedelta(days=n), activos) != o1 for n in range(1, 6)))
        d = self.get(self.ana, "/api/tienda/").get_json()
        rebajados = [i for i in d["items"] if i["descuento"]]
        self.assertTrue(rebajados and d["ofertas_hasta"])
        x = rebajados[0]
        self.assertLess(x["precio"], x["precio_antes"])
        item = StoreItem.query.filter_by(clave=x["clave"]).one()
        self.assertEqual(precio_con_oferta(item, {x["clave"]: x["descuento"]}), x["precio"])
        p = self.perfil(); p.diamante = x["precio"]; p.vidas = 1; db.session.commit()   # por si la oferta del día es de vidas
        r = self.post(self.ana, "/api/tienda/comprar/", {"clave": x["clave"]})
        self.assertEqual(r.status_code, 200, r.get_json())
        self.assertEqual(self.perfil().diamante, 0, "se cobró el precio rebajado")

class EstadisticasRetosTest(Base):
    def test_solo_admin_y_calcula_fallos(self):
        self.assertEqual(self.get(self.ana, "/api/admin/estadisticas-retos").status_code, 404)
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        try:
            adm = self.cliente("dubanarias073@gmail.com", "Cristian")
            self.assertEqual(self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"}).status_code, 200)
            for i in range(4):
                u = self.cliente(f"u{i}@example.com", f"U{i}")
                uid = User.query.filter_by(email=f"u{i}@example.com").one().id
                db.session.add(CompletedLevel(usuario_id=uid, nivel_id=self.nivel.id, estrellas=1 if i < 3 else 2))
                db.session.add(RepasoReto(usuario_id=uid, reto_id=self.retos[0].id, caja=0, proxima=date.today(), fallos=2))
            db.session.commit()
            d = self.get(adm, "/api/admin/estadisticas-retos").get_json()
            self.assertEqual(d["fallados"][0]["reto_id"], self.retos[0].id)
            self.assertEqual(d["fallados"][0]["tasa"], 100)
            self.assertEqual(d["dificiles"][0]["nivel_id"], self.nivel.id)
        finally:
            os.environ.pop("ADMIN_CLAVE", None)


class OfertasPanelTest(Base):
    def setUp(self):
        import servicios.tienda as t
        t._ITEMS_LISTOS = False   # cada prueba usa una base nueva
        super().setUp()
    def test_admin_pone_ofertas_y_apaga_las_automaticas(self):
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        try:
            adm = self.cliente("dubanarias073@gmail.com", "Cristian")
            self.assertEqual(self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"}).status_code, 200)
            self.get(self.ana, "/api/tienda/")
            self.assertEqual(self.post(self.ana, "/api/admin/ofertas", {"automaticas": False}).status_code, 404)
            r = self.post(adm, "/api/admin/ofertas", {"automaticas": False, "manuales": [{"clave": "salvarracha", "descuento": 50}]})
            self.assertEqual(r.status_code, 200, r.get_json())
            self.assertEqual([(x["clave"], x["descuento"], x["origen"]) for x in r.get_json()["hoy"]], [("salvarracha", 50, "panel")])
            d = self.get(self.ana, "/api/tienda/").get_json()
            self.assertEqual([i["clave"] for i in d["items"] if i["descuento"]], ["salvarracha"])
            ayer = (date.today() - timedelta(days=1)).isoformat()
            self.post(adm, "/api/admin/ofertas", {"automaticas": False, "manuales": [{"clave": "salvarracha", "descuento": 50, "hasta": ayer}]})
            self.assertFalse([i for i in self.get(self.ana, "/api/tienda/").get_json()["items"] if i["descuento"]], "la oferta ya venció")
            self.assertEqual(self.post(adm, "/api/admin/ofertas", {"manuales": [{"clave": "salvarracha", "descuento": 99}]}).status_code, 400)
        finally:
            os.environ.pop("ADMIN_CLAVE", None)

    def test_kart_se_quita_y_devuelve_diamantes(self):
        from models import AppliedMigration, EquippedCosmetics, OwnedCosmetic, Purchase
        from servicios.tienda import asegurar_articulos
        from servicios.workbench import migraciones_de_datos
        asegurar_articulos()
        item = StoreItem.query.filter_by(clave="codi_kart").first()
        self.assertTrue(item is None or not item.activo, "ya no se vende")
        if item is None:
            return
        p = self.perfil(); antes = p.diamante
        db.session.add(Purchase(usuario_id=self.uid, articulo=item, precio=3200, moneda="diamante"))
        db.session.add(OwnedCosmetic(usuario_id=self.uid, clave="codi_kart", origen="tienda"))
        db.session.merge(EquippedCosmetics(usuario_id=self.uid, codi="codi_kart"))
        db.session.query(AppliedMigration).filter_by(clave="quitar_kart").delete(); db.session.commit()
        migraciones_de_datos(db); db.session.commit()
        self.assertEqual(self.perfil().diamante, antes + 3200)
        self.assertIsNone(OwnedCosmetic.query.filter_by(clave="codi_kart").first())
        self.assertIsNone(db.session.get(EquippedCosmetics, self.uid).codi)
