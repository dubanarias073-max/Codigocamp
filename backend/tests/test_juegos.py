"""Álbum de cartas, regalos, perfil a tu gusto, minijuegos, eventos (XP / diamantes dobles), logros secretos con pistas
y el álbum en el panel de administrador."""
import os
from datetime import datetime, timedelta
from unittest import mock

from models import CartaObtenida, Friendship, LogroObtenido, OwnedCosmetic, Regalo, StoreItem, User, db
from servicios import album as A
from servicios import eventos_juego as EV
from tests.test_enganche import Base


class JuegosBase(Base):
    def setUp(self):
        import servicios.tienda as t
        t._ITEMS_LISTOS = False
        super().setUp()

    def amigo(self):
        self.beto = self.cliente("beto@example.com", "Beto")
        bid = User.query.filter_by(email="beto@example.com").one().id
        db.session.add(Friendship(de_usuario_id=self.uid, a_usuario_id=bid, estado="aceptada")); db.session.commit()
        return bid

    def borrar(self, c, url, datos):
        from flask import g
        g.pop("_login_user", None)
        return c.delete(url, json=datos, headers=c.csrf)

    def diamantes(self, n):
        p = self.perfil(); p.diamante = n; db.session.commit()


class AlbumTest(JuegosBase):
    @mock.patch.object(A, "PROB_BRILLANTE", 0)
    def test_sobres_repetidas_polvo_y_crear(self):
        d = self.get(self.ana, "/api/album/").get_json()
        self.assertGreater(d["total"], 40)
        self.assertEqual({p["id"] for p in d["paginas"]} >= {"conceptos", "leyendas", "codi"}, True)
        self.assertGreaterEqual(self.post(self.ana, "/api/album/sobre", {"modo": "comprar"}).status_code, 400, "sin diamantes")
        self.diamantes(1000)
        r = self.post(self.ana, "/api/album/sobre", {"modo": "comprar"}).get_json()
        self.assertEqual(len(r["cartas"]), 3)
        extra = sum(x["diamantes"] for x in r["paginas"]) + (80 if r["paginas"] else 0)   # en la base de prueba hay 1 curso: su página se llena fácil
        self.assertEqual(r["diamantes"], 1000 - A.SOBRE_PRECIO + extra)
        r = self.post(self.ana, "/api/album/sobre", {"modo": "dorado"}).get_json()
        self.assertIn(r["cartas"][2]["rareza"], ("epica", "legendaria"))
        # repetidas → polvo → crear
        A.dar_carta(self.uid, "concepto:variable"); A.dar_carta(self.uid, "concepto:variable"); db.session.commit()
        r = self.post(self.ana, "/api/album/polvo", {"todas": True}).get_json()
        self.assertGreaterEqual(r["ganado"], 5)
        A.guardar(self.uid, "polvo", 1000); db.session.commit()
        falta = next(c for c in self.get(self.ana, "/api/album/").get_json()["cartas"] if not c["tengo"] and c["en_sobres"] and c["rareza"] == "comun")
        self.assertEqual(self.post(self.ana, "/api/album/crear", {"clave": falta["clave"]}).status_code, 200)
        self.assertTrue(CartaObtenida.query.filter_by(usuario_id=self.uid, clave=falta["clave"]).first())

    def test_sobre_diario_solo_si_practicaste(self):
        self.assertEqual(self.post(self.ana, "/api/album/sobre", {"modo": "diario"}).status_code, 400)
        from servicios.zona import hoy_de
        p = self.perfil(); p.ultima_actividad = hoy_de(p); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/album/sobre", {"modo": "diario"}).status_code, 200)
        self.assertEqual(self.post(self.ana, "/api/album/sobre", {"modo": "diario"}).status_code, 400, "uno al día")

    def test_pagina_completa_da_premio_titulo_y_logro(self):
        for clave, c in A.catalogo().items():
            if c["pagina"] == "codi":
                A.dar_carta(self.uid, clave)
        p = self.perfil(); antes = p.diamante
        premios = A.revisar_paginas(p); db.session.commit()
        self.assertEqual(premios[0]["pagina"], "codi")
        self.assertEqual(self.perfil().diamante, antes + A.PAGINAS["codi"]["premio"] + 80)   # + logro «coleccionista»
        self.assertIn("Mejor amigo de Codi", A.titulos_de(self.uid))
        self.assertEqual(A.revisar_paginas(self.perfil()), [], "solo una vez")

    def test_carta_del_lenguaje_al_primer_nivel(self):
        self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0})
        self.assertTrue(CartaObtenida.query.filter(CartaObtenida.usuario_id == self.uid, CartaObtenida.clave.like("curso:%")).first())


class RegalosTest(JuegosBase):
    def test_regalar_cosmetico_y_carta(self):
        bid = self.amigo()
        self.get(self.ana, "/api/tienda/")
        item = StoreItem.query.filter(StoreItem.clave.like("codi_%"), StoreItem.activo.is_(True)).first()
        self.diamantes(item.precio + 10)
        r = self.post(self.ana, "/api/regalos/", {"amigo_id": bid, "tipo": "cosmetico", "clave": item.clave, "mensaje": "¡Para ti!"})
        self.assertEqual(r.status_code, 200, r.get_json())
        self.assertTrue(LogroObtenido.query.filter_by(usuario_id=self.uid, clave="generoso").first())
        self.assertEqual(self.get(self.beto, "/api/progreso/").get_json()["regalos"], 1)
        pend = self.get(self.beto, "/api/regalos/").get_json()["pendientes"]
        self.assertEqual(pend[0]["mensaje"], "¡Para ti!")
        self.assertEqual(self.post(self.beto, f"/api/regalos/{pend[0]['id']}/abrir").status_code, 200)
        self.assertTrue(OwnedCosmetic.query.filter_by(usuario_id=bid, clave=item.clave).first())
        # carta: solo repetidas
        A.dar_carta(self.uid, "leyenda:ada_lovelace"); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/regalos/", {"amigo_id": bid, "tipo": "carta", "clave": "leyenda:ada_lovelace"}).status_code, 400)
        A.dar_carta(self.uid, "leyenda:ada_lovelace"); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/regalos/", {"amigo_id": bid, "tipo": "carta", "clave": "leyenda:ada_lovelace"}).status_code, 200)

    def test_no_a_desconocidos(self):
        self.cliente("eva@example.com", "Eva")
        eid = User.query.filter_by(email="eva@example.com").one().id
        self.assertEqual(self.post(self.ana, "/api/regalos/", {"amigo_id": eid, "tipo": "carta", "clave": "x"}).status_code, 400)


class PerfilGustoTest(JuegosBase):
    def test_banner_frase_logro_y_se_ve_en_amigos(self):
        d = self.get(self.ana, "/api/perfil/personalizar").get_json()
        self.assertEqual(d["actual"]["banner"], "ninguno")
        self.assertEqual(self.post(self.ana, "/api/perfil/personalizar", {"banner": "oro"}).status_code, 400, "nivel 50")
        self.assertEqual(self.post(self.ana, "/api/perfil/personalizar", {"frase": "x" * 81}).status_code, 400)
        self.assertEqual(self.post(self.ana, "/api/perfil/personalizar", {"logro": "racha_7"}).status_code, 400, "no lo tiene")
        db.session.add(LogroObtenido(usuario_id=self.uid, clave="racha_7")); db.session.commit()
        r = self.post(self.ana, "/api/perfil/personalizar", {"banner": "aurora", "frase": "Aprendo Python 🐍", "logro": "racha_7", "lenguaje": "python"})
        self.assertEqual(r.status_code, 200, r.get_json())
        a = r.get_json()["actual"]
        self.assertEqual((a["banner"], a["frase"], a["logro"]["clave"], a["lenguaje"]["slug"]), ("aurora", "Aprendo Python 🐍", "racha_7", "python"))
        bid = self.amigo()
        fid = Friendship.query.filter_by(a_usuario_id=bid).one().id
        e = self.get(self.beto, f"/api/amigos/{fid}/perfil/").get_json()["estilo"]
        self.assertEqual(e["frase"], "Aprendo Python 🐍")


class MinijuegosTest(JuegosBase):
    @mock.patch("rutas.juegos.juego_del_dia", lambda f: "parejas")
    def test_premio_record_logros_y_tope(self):
        r = self.post(self.ana, "/api/minijuegos/resultado", {"juego": "carrera_texto", "puntos": 85, "precision": 96, "posicion": 1}).get_json()
        self.assertTrue(r["record"]); self.assertEqual(r["diamantes"], 3); self.assertGreaterEqual(r["xp"], 15)
        claves = {l.clave for l in LogroObtenido.query.filter_by(usuario_id=self.uid).all()}
        self.assertTrue({"carrera", "dedos_fuego"} <= claves)
        for _ in range(8):
            r = self.post(self.ana, "/api/minijuegos/resultado", {"juego": "imprime", "puntos": 30, "precision": 100}).get_json()
        self.assertEqual(r["xp"], 0, "más de 6 partidas al día ya no dan premio")
        d = self.get(self.ana, "/api/minijuegos/").get_json()
        self.assertEqual(d["records"]["carrera_texto"]["mejor"], 85)
        self.assertEqual(self.post(self.ana, "/api/minijuegos/resultado", {"juego": "otro"}).status_code, 400)

    def test_cosquillas(self):
        self.assertTrue(self.post(self.ana, "/api/codi/cosquillas").get_json()["logro"])


class LogrosSecretosTest(JuegosBase):
    def test_pistas_y_sobre(self):
        from servicios.enganche import dar_logro, lista_logros
        buho = next(l for l in lista_logros(self.uid) if l["clave"] == "buho")
        self.assertEqual(buho["nombre"], "???")
        self.assertIn("búhos", buho["pista"])
        dar_logro(self.perfil(), "buho"); db.session.commit()
        self.assertEqual(A.sobres(self.uid), 1, "los secretos traen un sobre del álbum")


class EventosTest(JuegosBase):
    def test_fin_de_semana_turna_y_se_puede_apagar(self):
        sabado = datetime(2026, 12, 12, 10)
        tipos = {EV.evento_en(sabado + timedelta(weeks=k))["tipo"] for k in range(3)}
        self.assertEqual(tipos, {"xp", "diamantes", "todo"})
        self.assertIsNone(EV.evento_en(datetime(2026, 12, 9, 10)), "miércoles: nada")
        from servicios.premium import poner_ajuste
        poner_ajuste("eventos_juego", {"fin_de_semana": "apagado"}); db.session.commit()
        self.assertIsNone(EV.evento_en(sabado))

    def test_evento_doble_de_todo_y_cofre_legendario(self):
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        try:
            adm = self.cliente("dubanarias073@gmail.com", "Cristian")
            self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"})
            ahora = datetime.now()
            r = self.post(adm, "/api/admin/eventos", {"fin_de_semana": "apagado", "manuales": [
                {"nombre": "Semana loca", "tipo": "todo", "desde": (ahora - timedelta(days=2)).isoformat(), "hasta": (ahora + timedelta(days=2)).isoformat()}]})
            self.assertEqual(r.status_code, 200, r.get_json())
            self.assertEqual(self.get(self.ana, "/api/eventos/activo/").get_json()["evento"]["nombre"], "Semana loca")
            antes = self.perfil().xp_total
            r = self.post(self.ana, f"/api/nivel/{self.nivel.id}/completar/", {"fallos": 0}).get_json()
            self.assertEqual(self.perfil().xp_total - antes, self.nivel.xp * 2)
            self.assertEqual(r["xp_ganado"], self.nivel.xp * 2)
            self.assertEqual(r["minerales_ganados"]["diamante"], 30, "15 diamantes × 2")
            self.assertTrue(any(x.get("cofre") == "legendario" for x in r["desafios_completados"]))
            self.assertEqual(self.post(adm, "/api/admin/eventos", {"manuales": [{"tipo": "xp", "desde": "2026-01-02T00:00", "hasta": "2026-01-01T00:00"}]}).status_code, 400)
        finally:
            os.environ.pop("ADMIN_CLAVE", None)


class AlbumAdminTest(JuegosBase):
    def test_crear_editar_ocultar_dar_y_borrar(self):
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        try:
            adm = self.cliente("dubanarias073@gmail.com", "Cristian")
            self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"})
            self.assertEqual(self.get(self.ana, "/api/admin/album").status_code, 404)
            r = self.post(adm, "/api/admin/album/pagina", {"nombre": "Navidad", "emoji": "🎄", "premio": 200, "titulo": "Elfo del código"})
            pid = r.get_json()["id"]
            clave = self.post(adm, "/api/admin/album/carta", {"pagina": pid, "nombre": "Árbol de Git", "emoji": "🌲", "rareza": "epica", "texto": "Ramas con luces"}).get_json()["clave"]
            cartas = {c["clave"]: c for c in self.get(self.ana, "/api/album/").get_json()["cartas"]}
            self.assertEqual(cartas[clave]["nombre"], "Árbol de Git")
            self.post(adm, "/api/admin/album/carta", {"clave": "concepto:variable", "pagina": "conceptos", "nombre": "Variable 2.0", "rareza": "rara"})
            self.post(adm, "/api/admin/album/ocultar", {"clave": "leyenda:alan_turing", "ocultar": True})
            cartas = {c["clave"]: c for c in self.get(self.ana, "/api/album/").get_json()["cartas"]}
            self.assertEqual((cartas["concepto:variable"]["nombre"], cartas["concepto:variable"]["rareza"]), ("Variable 2.0", "rara"))
            self.assertNotIn("leyenda:alan_turing", cartas)
            self.post(adm, "/api/admin/album/dar", {"usuario_id": self.uid, "sobres": 3})
            self.post(adm, "/api/admin/album/dar", {"usuario_id": self.uid, "clave": clave})
            self.assertEqual(A.sobres(self.uid), 3)
            self.assertEqual(self.borrar(adm, "/api/admin/album/carta", {"clave": "concepto:variable"}).status_code, 400, "las de fábrica solo se ocultan")
            self.assertEqual(self.borrar(adm, "/api/admin/album/pagina", {"id": pid}).status_code, 200)
            self.assertIsNone(CartaObtenida.query.filter_by(clave=clave).first())
        finally:
            os.environ.pop("ADMIN_CLAVE", None)


class CorredoresTest(JuegosBase):
    def test_elegir_personaje_y_desbloquear(self):
        self.assertEqual(self.post(self.ana, "/api/minijuegos/corredor", {"id": "chip"}).status_code, 200)
        self.assertEqual(self.get(self.ana, "/api/minijuegos/").get_json()["corredor"], "chip")
        self.assertEqual(self.post(self.ana, "/api/minijuegos/corredor", {"id": "glitch"}).status_code, 400, "pide 5 carreras ganadas")
        self.assertEqual(self.post(self.ana, "/api/minijuegos/corredor", {"id": "nadie"}).status_code, 400)
        self.post(self.ana, "/api/minijuegos/resultado", {"juego": "carrera_texto", "puntos": 65, "precision": 95, "posicion": 1})
        self.assertEqual(self.post(self.ana, "/api/minijuegos/corredor", {"id": "deploy"}).status_code, 400, "Deploy ya no existe")
        self.assertEqual(self.get(self.ana, "/api/minijuegos/").get_json()["ganadas"], 1)


class CompaneroTest(JuegosBase):
    def test_elegir_companero_y_se_ve_en_progreso(self):
        self.assertEqual(self.get(self.ana, "/api/progreso/").get_json()["companero"], "codi")
        self.assertEqual(self.post(self.ana, "/api/perfil/personalizar", {"companero": "chip"}).status_code, 200)
        self.assertEqual(self.get(self.ana, "/api/progreso/").get_json()["companero"], "chip")
        self.assertEqual(self.post(self.ana, "/api/perfil/personalizar", {"companero": "glitch"}).status_code, 400, "se desbloquea ganando 5 carreras")
        self.assertEqual(self.post(self.ana, "/api/perfil/personalizar", {"companero": "nadie"}).status_code, 400)


class LenguajesServidorTest(JuegosBase):
    def test_estado_y_panel(self):
        from servicios.lenguajes import estado
        e = estado()
        self.assertEqual(e["total"], len(e["lenguajes"]))
        self.assertTrue(any(x["clave"] == "python" and x["instalado"] for x in e["lenguajes"]))
        self.assertEqual(self.get(self.ana, "/api/admin/lenguajes").status_code, 404, "solo el administrador")


class MejorasJuegosTest(JuegosBase):
    def test_juego_del_dia_da_premio_doble_y_verdadero_falso_existe(self):
        import rutas.juegos as J
        d = self.get(self.ana, "/api/minijuegos/").get_json()
        self.assertIn(d["juego_del_dia"], J.JUEGOS)
        self.assertIn("verdadero", d["juegos"])
        with mock.patch("rutas.juegos.juego_del_dia", lambda f: "verdadero"):
            r = self.post(self.ana, "/api/minijuegos/resultado", {"juego": "verdadero", "puntos": 70, "precision": 90}).get_json()
        self.assertTrue(r["del_dia"]); self.assertGreaterEqual(r["xp"], 30); self.assertEqual(r["diamantes"], 6)
        with mock.patch("rutas.juegos.juego_del_dia", lambda f: "parejas"):
            r = self.post(self.ana, "/api/minijuegos/resultado", {"juego": "verdadero", "puntos": 70, "precision": 90}).get_json()
        self.assertFalse(r["del_dia"]); self.assertEqual(r["diamantes"], 3)

    def test_legendaria_asegurada_y_coleccion_por_rareza(self):
        d = self.get(self.ana, "/api/album/").get_json()
        self.assertEqual(d["legendaria_en"], A.LEGENDARIA_ASEGURADA)
        self.assertEqual(sum(x["total"] for x in d["por_rareza"].values()), d["total"])
        A.guardar(self.uid, "sin_legendaria", A.LEGENDARIA_ASEGURADA - 1); db.session.commit()
        self.diamantes(1000)
        r = self.post(self.ana, "/api/album/sobre", {"modo": "comprar"}).get_json()
        self.assertIn("legendaria", [x["rareza"] for x in r["cartas"]])
        self.assertEqual(self.get(self.ana, "/api/album/").get_json()["legendaria_en"], A.LEGENDARIA_ASEGURADA)


class PoderesCartasTest(JuegosBase):
    def test_mazo_da_xp_diamantes_vidas_y_salvarrachas(self):
        from servicios.perfil import award_xp
        for k in ("concepto:variable", "leyenda:ada_lovelace", "codi:feliz"):
            A.dar_carta(self.uid, k)
        db.session.commit()
        cat = A.catalogo()
        claves = [k for k in ("concepto:variable", "leyenda:ada_lovelace", "codi:feliz") if k in cat]
        self.assertEqual(self.post(self.ana, "/api/album/mazo", {"clave": "concepto:no_existe"}).status_code, 400)
        for k in claves:
            r = self.post(self.ana, "/api/album/mazo", {"clave": k, "poner": True})
            self.assertEqual(r.status_code, 200, r.get_json())
        d = self.get(self.ana, "/api/album/").get_json()
        self.assertEqual(d["poderes"]["mazo"], claves)
        self.assertGreater(d["poderes"]["efectos"]["xp"], 0)
        p = self.perfil(); antes = p.xp
        award_xp(p, 100); db.session.commit()
        self.assertGreater(self.perfil().xp - antes, 100, "las cartas de conceptos dan más XP")
        if "leyenda:ada_lovelace" in claves:
            p = self.perfil(); p.vidas = 1; db.session.commit()
            r = self.post(self.ana, "/api/album/poder", {"tipo": "vidas"})
            self.assertEqual(r.status_code, 200, r.get_json()); self.assertGreater(r.get_json()["vidas"], 1)
            self.assertEqual(self.post(self.ana, "/api/album/poder", {"tipo": "vidas"}).status_code, 400, "una vez al día")
        if "codi:feliz" in claves:
            r = self.post(self.ana, "/api/album/poder", {"tipo": "racha"})
            self.assertEqual(r.status_code, 200, r.get_json())
            self.assertEqual(self.post(self.ana, "/api/album/poder", {"tipo": "racha"}).status_code, 400)
        # quitar y mazo lleno
        self.post(self.ana, "/api/album/mazo", {"clave": claves[0], "poner": False})
        self.assertNotIn(claves[0], self.get(self.ana, "/api/album/").get_json()["poderes"]["mazo"])

    def test_admin_apaga_poderes(self):
        A.dar_carta(self.uid, "concepto:variable"); db.session.commit()
        self.post(self.ana, "/api/album/mazo", {"clave": "concepto:variable"})
        from servicios.premium import poner_ajuste
        poner_ajuste("album_poderes", {"activo": False, "mazo": 3}); db.session.commit()
        self.assertEqual(A.efectos(self.uid)["xp"], 0)
        self.assertEqual(self.post(self.ana, "/api/album/mazo", {"clave": "concepto:variable"}).status_code, 400)
