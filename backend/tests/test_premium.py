"""Premium (interruptor, pagos manuales, límites) y lecciones sin conexión."""
import base64
import io
import json
import os
import tempfile

from flask import g

from models import Challenge, CompletedLevel, Course, Level, Profile, Section, Stage, User, db
from tests.test_enganche import Base

ADMIN = "dubanarias073@gmail.com"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 40


class PremiumTest(Base):
    def setUp(self):
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        os.environ.pop("ADMIN_EMAIL", None)
        os.environ["PAGO_DAVIPLATA"] = "3001234567"
        os.environ["PAGO_TITULAR"] = "Cristian"
        super().setUp()
        self.app.config["ALMACEN_ARCHIVOS"] = tempfile.mkdtemp()
        self.admin = self.cliente(ADMIN, "Admin")
        self.assertEqual(self.post(self.admin, "/api/admin/entrar", {"clave": "ClaveAdmin-123"}).status_code, 200)

    def tearDown(self):
        for k in ("ADMIN_CLAVE", "PAGO_DAVIPLATA", "PAGO_TITULAR"):
            os.environ.pop(k, None)
        super().tearDown()

    def premium(self, c):
        return self.get(c, "/api/premium/").get_json()

    def test_apagado_todos_tienen_todo(self):
        d = self.premium(self.ana)
        self.assertFalse(d["estado"]["activo"])
        self.assertTrue(d["estado"]["tiene"])
        self.assertEqual(d["planes"], [])
        self.assertEqual(d["metodos"], [])          # los datos de pago no se muestran con Premium apagado
        me = self.get(self.ana, "/api/auth/me/").get_json()["user"]
        self.assertTrue(me["premium"]["tiene"])
        r = self.app.test_client()
        g.pop("_login_user", None)
        self.assertEqual(self.ana.post("/api/premium/pagos", data={"plan": "mensual"}, headers=self.ana.csrf).status_code, 400)

    def test_por_defecto_el_pago_espera_al_administrador(self):
        """Mientras no haya pasarela: el Premium NO se activa hasta que el administrador apruebe el pago."""
        os.environ.pop("PAGO_AL_INSTANTE", None)
        self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True})
        self.assertFalse(self.premium(self.ana)["al_instante"])
        g.pop("_login_user", None)
        r = self.ana.post("/api/premium/pagos", data={"plan": "mensual", "metodo": "daviplata", "referencia": "M1",
                                                      "comprobante": (io.BytesIO(PNG), "pago.png")}, headers=self.ana.csrf, content_type="multipart/form-data")
        self.assertEqual(r.status_code, 201, r.get_json())
        self.assertTrue(r.get_json()["pendiente"])
        pid = r.get_json()["pago"]["id"]
        self.assertEqual(r.get_json()["pago"]["estado"], "pendiente")
        e = self.premium(self.ana)["estado"]
        self.assertFalse(e["pagado"])
        self.assertFalse(e["tiene"], "sin aprobar no hay Premium")
        p = Profile.query.filter_by(usuario_id=self.uid).first()
        antes = p.diamante
        adm = self.get(self.admin, "/api/admin/premium").get_json()
        self.assertEqual(adm["pendientes"], 1)
        self.assertEqual(self.post(self.admin, f"/api/admin/premium/pagos/{pid}/aprobar", {}).status_code, 200)
        self.assertTrue(self.premium(self.ana)["estado"]["pagado"])
        db.session.refresh(p)
        self.assertEqual(p.diamante, antes + 10000)
        # Rechazar otro pago: no da nada
        g.pop("_login_user", None)
        r = self.ana.post("/api/premium/pagos", data={"plan": "mensual", "metodo": "daviplata", "comprobante": (io.BytesIO(PNG), "p.png")},
                          headers=self.ana.csrf, content_type="multipart/form-data")
        pid2 = r.get_json()["pago"]["id"]
        self.assertEqual(self.post(self.admin, f"/api/admin/premium/pagos/{pid2}/rechazar", {"nota": "No llegó"}).status_code, 200)
        db.session.refresh(p)
        self.assertEqual(p.diamante, antes + 10000)

    def test_encendido_pago_manual_aprobado(self):
        os.environ["PAGO_AL_INSTANTE"] = "1"
        self.addCleanup(os.environ.pop, "PAGO_AL_INSTANTE", None)
        self.assertEqual(self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True}).get_json()["activo"], True)
        d = self.premium(self.ana)
        self.assertTrue(d["estado"]["activo"])
        self.assertFalse(d["estado"]["tiene"])
        self.assertEqual([p["clave"] for p in d["planes"]], ["mensual", "trimestral", "anual"])
        self.assertEqual(d["metodos"][0]["dato"], "3001234567")
        # Sube el comprobante
        g.pop("_login_user", None)
        r = self.ana.post("/api/premium/pagos", data={"plan": "mensual", "metodo": "daviplata", "referencia": "M123",
                                                      "comprobante": (io.BytesIO(PNG), "pago.png")}, headers=self.ana.csrf, content_type="multipart/form-data")
        self.assertEqual(r.status_code, 201, r.get_json())
        pid = r.get_json()["pago"]["id"]
        self.assertEqual(r.get_json()["pago"]["estado"], "aprobado")          # al instante
        self.assertTrue(self.premium(self.ana)["estado"]["pagado"])
        # No es una imagen: rechazado
        from rutas import premium as rp
        g.pop("_login_user", None)
        r = self.ana.post("/api/premium/pagos", data={"plan": "mensual", "metodo": "daviplata", "comprobante": (io.BytesIO(b"MZ\x90"), "x.exe")},
                          headers=self.ana.csrf, content_type="multipart/form-data")
        self.assertEqual(r.status_code, 400)
        # El administrador lo ve y lo aprueba
        adm = self.get(self.admin, "/api/admin/premium").get_json()
        self.assertEqual(adm["pendientes"], 1)                       # aprobado, pero falta que lo revises
        self.assertEqual(adm["pagos"][0]["usuario"]["email"], "ana@example.com")
        self.assertEqual(self.get(self.admin, f"/api/premium/pagos/{pid}/comprobante").data[:4], b"\x89PNG")
        # Era falso: revocar quita el Premium y los diamantes
        p = Profile.query.filter_by(usuario_id=self.uid).first()
        diamantes = p.diamante
        self.assertEqual(self.post(self.admin, f"/api/admin/premium/pagos/{pid}/revocar", {"nota": "Falso"}).status_code, 200)
        db.session.refresh(p)
        self.assertEqual(p.diamante, diamantes - 10000)
        e = self.premium(self.ana)["estado"]
        self.assertFalse(e["pagado"])
        self.assertEqual(self.get(self.admin, "/api/admin/premium").get_json()["pendientes"], 0)
        self.post(self.admin, "/api/admin/premium/dar", {"correo": "ana@example.com", "dias": 30})
        self.assertTrue(self.premium(self.ana)["estado"]["pagado"])
        # Quitar a mano
        self.post(self.admin, "/api/admin/premium/dar", {"correo": "ana@example.com", "dias": 0})
        self.assertFalse(self.premium(self.ana)["estado"]["tiene"])
        # Un usuario normal no entra al panel
        self.assertEqual(self.get(self.ana, "/api/admin/premium").status_code, 404)

    def test_limites_gratis_con_premium_encendido(self):
        self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True})
        self.assertEqual(self.post(self.ana, "/api/equipos/", {"nombre": "Uno"}).status_code, 201)
        r = self.post(self.ana, "/api/equipos/", {"nombre": "Dos"})
        self.assertEqual(r.status_code, 402)
        self.assertIn("Premium", r.get_json()["error"])
        # El administrador siempre tiene todo
        r = self.post(self.admin, "/api/equipos/", {"nombre": "Equipo A"})
        self.assertEqual(r.status_code, 201, r.get_json())
        self.assertEqual(self.post(self.admin, "/api/equipos/", {"nombre": "Equipo B"}).status_code, 201)


class PremiumBeneficiosTest(PremiumTest):
    def test_cupo_ia_se_renueva(self):
        from datetime import timedelta
        from servicios import premium as P
        from models import utcnow
        self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True})
        p = Profile.query.filter_by(usuario_id=self.uid).first()
        for _ in range(50):
            self.assertTrue(P.cupo_ia(p, gastar=True)["permitido"])
        c = P.cupo_ia(p, gastar=True)
        self.assertFalse(c["permitido"])
        self.assertEqual(c["restantes"], 0)
        p.ia_ventana = utcnow() - timedelta(hours=5, minutes=1)   # 5 horas después: completo otra vez
        self.assertEqual(P.cupo_ia(p)["restantes"], 50)
        d = self.get(self.ana, "/api/premium/cupo-ia").get_json()
        self.assertFalse(d["ilimitado"])

    def test_premium_vidas_infinitas_y_regalo(self):
        from servicios.perfil import lose_life
        self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True})
        p = Profile.query.filter_by(usuario_id=self.uid).first()
        antes = p.diamante
        self.post(self.admin, "/api/admin/premium/dar", {"correo": "ana@example.com", "dias": 30})
        db.session.refresh(p)
        self.assertEqual(p.diamante, antes + 10000)
        v = p.vidas
        lose_life(p)
        self.assertEqual(p.vidas, v)
        self.assertTrue(self.get(self.ana, "/api/premium/cupo-ia").get_json()["ilimitado"])
        # Equipos sin tope
        for n in ("Uno", "Dos", "Tres"):
            self.assertEqual(self.post(self.ana, "/api/equipos/", {"nombre": n}).status_code, 201)


class EspacioTest(PremiumTest):
    def test_espacio_1gb_gratis_5gb_premium_y_al_vencer(self):
        from datetime import timedelta
        from servicios import premium as P
        from models import utcnow
        self.app.config["CUOTA_ARCHIVOS"] = 50 * 1024 ** 3
        self.assertEqual(P.cuota(self.uid), 5 * 1024 ** 3)          # apagado: todos 5 GB
        self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True})
        self.assertEqual(P.cuota(self.uid), 1024 ** 3)              # gratis: 1 GB
        self.post(self.admin, "/api/admin/premium/dar", {"correo": "ana@example.com", "dias": 30})
        self.assertEqual(P.cuota(self.uid), 5 * 1024 ** 3)
        p = Profile.query.filter_by(usuario_id=self.uid).first()
        p.premium_hasta = utcnow() - timedelta(minutes=1)           # se acabó
        db.session.commit()
        e = self.premium(self.ana)["estado"]
        self.assertFalse(e["tiene"])
        self.assertIsNotNone(e["vencio"])
        self.assertEqual(P.cuota(self.uid), 1024 ** 3)
        # Pasado del límite: no guarda lo nuevo, pero no se borra nada
        self.app.config["ESPACIO_GRATIS_GB"] = "0.000001"
        g.pop("_login_user", None)
        r = self.ana.put("/api/trabajo/", json={"files": {"a.txt": "x" * 5000}, "folders": [], "git": {}}, headers=self.ana.csrf)
        self.assertEqual(r.status_code, 413, r.get_json())
        self.assertIn("Premium terminó", r.get_json()["error"])
        self.assertIn("a salvo", r.get_json()["error"])


class ModeracionComunidadTest(PremiumTest):
    def test_reporte_ocultar_y_advertir(self):
        from models import Incidente, ProyectoPublicado, ReporteProyecto
        p = ProyectoPublicado(usuario_id=self.uid, titulo="Página fea", archivos={"index.html": "<h1>x</h1>"}, lenguaje="HTML", web=True)
        db.session.add(p); db.session.commit()
        luis = self.cliente("luis@example.com", "Luis")
        # Un reporte grave lo oculta de una vez
        r = self.post(luis, f"/api/comunidad/{p.id}/reportar", {"categoria": "sexual", "motivo": "imagen para adultos"})
        self.assertTrue(r.get_json()["oculto"])
        self.assertEqual(self.post(luis, f"/api/comunidad/{p.id}/reportar", {"categoria": "spam"}).status_code, 400)   # ya oculto
        d = self.get(self.admin, "/api/admin/comunidad").get_json()
        self.assertEqual(d["por_revisar"], 1)
        self.assertEqual(d["reportados"][0]["categorias"][0]["clave"], "sexual")
        self.assertEqual(self.get(self.admin, "/api/admin/resumen").get_json()["reportes_comunidad"], 1)
        # El autor ve el motivo
        self.assertIn("revisa", self.get(self.ana, f"/api/comunidad/{p.id}").get_json()["proyecto"]["motivo_oculto"])
        # Ocultar y advertir
        r = self.post(self.admin, f"/api/admin/comunidad/{p.id}/ocultar", {"motivo": "Contenido para adultos.", "advertir": True, "gravedad": "alta"})
        self.assertEqual(r.status_code, 200, r.get_json())
        self.assertIn("Página fea", r.get_json()["advertencia"])
        inc = Incidente.query.filter_by(usuario_id=self.uid).one()
        self.assertEqual((inc.gravedad, inc.estado), ("alta", "advertido"))
        self.assertTrue(ReporteProyecto.query.filter_by(proyecto_id=p.id).one().revisado)
        self.assertEqual(self.get(self.admin, "/api/admin/comunidad").get_json()["por_revisar"], 0)
        self.assertEqual(self.get(self.ana, f"/api/comunidad/{p.id}").get_json()["proyecto"]["motivo_oculto"], "Contenido para adultos.")
        # Restaurar lo devuelve
        self.post(self.admin, f"/api/admin/comunidad/{p.id}/restaurar")
        db.session.expire_all()
        self.assertFalse(db.session.get(ProyectoPublicado, p.id).oculto)


class ReporteUsuarioTest(PremiumTest):
    def test_reportar_en_chat_y_advertir(self):
        from models import Friendship, Incidente, Message, ReporteUsuario
        luis = self.cliente("luis@example.com", "Luis")
        luis_id = User.query.filter_by(email="luis@example.com").one().id
        a = Friendship(de_usuario_id=self.uid, a_usuario_id=luis_id, estado="aceptada")
        db.session.add(a); db.session.flush()
        db.session.add(Message(amistad_id=a.id, autor_id=luis_id, texto="eres un tonto"))
        db.session.commit()
        r = self.post(self.ana, "/api/reportes/usuario", {"amistad_id": a.id, "categoria": "acoso", "motivo": "Me insulta", "donde": "chat"})
        self.assertEqual(r.status_code, 201, r.get_json())
        rep = ReporteUsuario.query.one()
        self.assertEqual((rep.reportado_id, rep.evidencia["mensajes"][0]["texto"]), (luis_id, "eres un tonto"))
        self.assertEqual(self.post(self.ana, "/api/reportes/usuario", {"usuario_id": luis_id, "categoria": "spam"}).get_json()["ya"], True)
        # No a sí mismo ni al administrador
        self.assertEqual(self.post(self.ana, "/api/reportes/usuario", {"usuario_id": self.uid, "categoria": "spam"}).status_code, 400)
        d = self.get(self.admin, "/api/admin/reportes").get_json()
        self.assertEqual(d["por_revisar"], 1)
        self.assertEqual(d["grupos"][0]["usuario"]["email"], "luis@example.com")
        self.assertEqual(d["grupos"][0]["reportes"][0]["reportante"]["email"], "ana@example.com")
        self.assertEqual(self.get(self.admin, "/api/admin/resumen").get_json()["reportes_usuarios"], 1)
        r = self.post(self.admin, f"/api/admin/reportes/usuario/{luis_id}/advertir", {"mensaje": "No insultes a otros estudiantes.", "gravedad": "media"})
        self.assertEqual(r.get_json()["revisados"], 1)
        self.assertEqual(Incidente.query.filter_by(usuario_id=luis_id).count(), 1)
        self.assertEqual(self.get(self.admin, "/api/admin/reportes").get_json()["por_revisar"], 0)
        # Bloquear con un nuevo reporte
        self.post(self.ana, "/api/reportes/usuario", {"usuario_id": luis_id, "categoria": "acoso", "motivo": "otra vez"})
        self.post(self.admin, f"/api/admin/reportes/usuario/{luis_id}/bloquear", {"nota": "Reincidente"})
        db.session.expire_all()
        self.assertFalse(db.session.get(User, luis_id).activo)


class FondoPropioTest(PremiumTest):
    """Premium: tu propia imagen de fondo en toda la app (solo la ves tú)."""

    def imagen(self, tam=(800, 500), formato="PNG"):
        from PIL import Image
        b = io.BytesIO()
        Image.new("RGB", tam, (40, 120, 200)).save(b, formato)
        b.seek(0)
        return b

    def subir(self, c, archivo, nombre="fondo.png", oscurecer="40"):
        g.pop("_login_user", None)
        return c.post("/api/premium/fondo", data={"imagen": (archivo, nombre), "oscurecer": oscurecer}, headers=c.csrf, content_type="multipart/form-data")

    def test_subir_ver_ajustar_y_quitar(self):
        r = self.subir(self.ana, self.imagen((4000, 2000)))
        self.assertEqual(r.status_code, 200, r.get_json())
        f = r.get_json()["fondo"]
        self.assertEqual(f["oscurecer"], 40)
        self.assertTrue(f["url"].endswith(".webp"))
        # Se aplica como fondo en tus cosméticos (por delante del de la Tienda)
        me = self.get(self.ana, "/api/auth/me/").get_json()["user"]
        self.assertEqual(me["cosmeticos"]["fondo"], f"propio:{f['url']}|40")
        # La imagen se reescala y solo la ve su dueño
        img = self.get(self.ana, f["url"])
        self.assertEqual(img.status_code, 200)
        from PIL import Image
        self.assertLessEqual(max(Image.open(io.BytesIO(img.data)).size), 2560)
        luis = self.cliente("luisf@example.com", "Luis")
        self.assertEqual(self.get(luis, f["url"]).status_code, 404)
        # Apagar / oscurecer
        d = self.post(self.ana, "/api/premium/fondo/ajustes", {"activo": False}).get_json()
        self.assertFalse(d["fondo"]["activo"])
        self.assertNotEqual(self.get(self.ana, "/api/auth/me/").get_json()["user"]["cosmeticos"]["fondo"] or "", f"propio:{f['url']}|40")
        d = self.post(self.ana, "/api/premium/fondo/ajustes", {"activo": True, "oscurecer": 70}).get_json()
        self.assertEqual(d["cosmetico"], f"propio:{f['url']}|70")
        # Quitar
        g.pop("_login_user", None)
        self.assertEqual(self.ana.delete("/api/premium/fondo", headers=self.ana.csrf).status_code, 200)
        self.assertIsNone(self.get(self.ana, "/api/premium/fondo").get_json()["fondo"])

    def test_no_imagen_y_sin_premium(self):
        self.assertEqual(self.subir(self.ana, io.BytesIO(b"<script>alert(1)</script>"), "x.png").status_code, 400)
        self.post(self.admin, "/api/admin/premium/interruptor", {"activo": True})
        r = self.subir(self.ana, self.imagen())
        self.assertEqual(r.status_code, 402)
