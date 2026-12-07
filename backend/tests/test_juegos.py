from unittest.mock import patch
"""Álbum de cartas, regalos, perfil a tu gusto, minijuegos, eventos (XP / diamantes dobles), logros secretos con pistas
y el álbum en el panel de administrador."""
import os
from datetime import datetime, timedelta
from unittest import mock

from models import CartaObtenida, Friendship, LogroObtenido, OwnedCosmetic, Regalo, StoreItem, User, db
from servicios import album as A
from servicios import eventos_juego as EV
from tests.test_enganche import Base
from tests.test_terminal_servidor import SOL, correr



def _terminal(t, cuerpo, clave, comandos):
    """Escribe comandos en la terminal del servidor, como el jugador: los ejecuta el servidor (ruta real)."""
    for cmd in comandos:
        if cmd == "kill KILL_VIEJO":
            pid = next(p["pid"] for p in A.leer(t.uid, "ciudad", {})["pc_sesiones"][clave]["procesos"] if "tienda_vieja" in p["comando"])
            cmd = f"kill {pid}"
        r = t.post(t.ana, "/api/ciudad/pc/accion", {**cuerpo, "accion": "cmd", "linea": cmd}).get_json()
        t.assertTrue(r["ok"], cmd)


def _fijar_sesion(t, clave, estado):
    """Deja el computador de una misión en el estado arreglado DENTRO del servidor (como si el jugador lo hubiera hecho)."""
    d = A.leer(t.uid, "ciudad", {})
    d.setdefault("pc_sesiones", {})[clave] = estado
    A.guardar(t.uid, "ciudad", d); db.session.commit()


def arreglar_pc(pc):
    """Arregla un computador de soporte técnico como lo haría una persona (para las pruebas)."""
    from servicios import computador as PC
    e = PC.escenario(pc); p = pc["problema"]
    if p == "lento":
        malo = next(x for x in e["procesos"] if x["cpu"] >= 80)["nombre"]
        e["procesos"] = [x for x in e["procesos"] if x["nombre"] != malo]
        for i in e["inicio"]:
            if i["nombre"] == malo.replace(".exe", ""): i["activo"] = False
    elif p == "internet":
        e["red"].update(avion=False, wifi=True, puerta="192.168.1.1", dns="1.1.1.1", ip="192.168.1.50")
    elif p == "disco":
        e["archivos"] = [x for x in e["archivos"] if not any(k in x["ruta"] for k in ("Temp", "Papelera", "instalador", "(copia)", ".iso"))]
    elif p == "virus":
        e["seguridad"]["antivirus"] = True
        e["archivos"] = [x for x in e["archivos"] if not x["ruta"].endswith(".pdf.exe")]
        e["procesos"] = [x for x in e["procesos"] if x["nombre"] != "factura_mayo.pdf.exe"]
        e["seguridad"]["extensiones"] = [x for x in e["seguridad"]["extensiones"] if x["nombre"] not in PC.VIRUS_EXT]
        e["inicio"] = [x for x in e["inicio"] if x["nombre"] != "FacturaViewer"]
    elif p == "impresora":
        e["impresoras"].update(predeterminada="ImprimeYa Láser Oficina", cola=[])
    elif p == "fecha":
        e["fecha"]["auto"] = True
    elif p == "sonido":
        e["sonido"].update(salida="Parlantes", silencio=False, volumen=70)
    elif p == "logs":
        del e["archivos"]["/var/log/app/debug.log"]; e["servicios"].update(postgrex="activo", app="activo")
    elif p == "puerto":
        e["procesos"] = [x for x in e["procesos"] if "tienda_vieja" not in x["comando"]]; e["servicios"]["app"] = "activo"
    elif p == "ssl":
        e["cert"].update(renovado=True, vencido=False); e["webx_recargado"] = True
    return e


class JuegosBase(Base):
    FIJAR_HORA = True

    def setUp(self):
        import servicios.tienda as t
        t._ITEMS_LISTOS = False
        super().setUp()
        # los logros por la hora (búho de 0 a 5 a. m., madrugador de 5 a 7) dan premios extra: se marcan ya ganados
        # para que las cuentas de diamantes y XP no dependan de la hora en que se corren las pruebas
        from models import LogroObtenido
        for clave in ("buho", "madrugador") if self.FIJAR_HORA else ():
            db.session.add(LogroObtenido(usuario_id=self.uid, clave=clave, visto=True))
        db.session.commit()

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
    FIJAR_HORA = False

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
            desafios = sum((x.get("datos") or {}).get("xp", 0) for x in r["desafios_completados"])   # el desafío del día cambia según la fecha
            self.assertEqual(self.perfil().xp_total - antes - desafios, self.nivel.xp * 2)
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


class PremiumNuevoTest(JuegosBase):
    def test_cofre_premium_diario_y_mazo_mas_grande(self):
        from unittest import mock
        import servicios.premium as P
        self.assertEqual(self.post(self.ana, "/api/premium/cofre", {}).status_code, 403, "sin Premium no hay cofre")
        with mock.patch.object(P, "premium_real", lambda uid: True):
            antes = self.perfil().diamante
            r = self.post(self.ana, "/api/premium/cofre", {})
            self.assertEqual(r.status_code, 200, r.get_json())
            self.assertEqual(self.perfil().diamante, antes + P.COFRE_DIAMANTES)
            self.assertEqual(A.sobres(self.uid), P.COFRE_SOBRES_SEMANA)
            self.assertEqual(self.post(self.ana, "/api/premium/cofre", {}).status_code, 400, "una vez al día")
            self.assertEqual(A.tam_mazo(self.uid), A.config_poderes()["mazo"] + 1)
            import rutas.juegos as J
            self.assertEqual(J.premiadas_de(self.uid), J.PREMIADAS_PREMIUM)


class AdminMinijuegosTest(JuegosBase):
    def test_estadisticas_y_ajustes(self):
        import os
        self.post(self.ana, "/api/minijuegos/resultado", {"juego": "verdadero", "puntos": 70, "precision": 90})
        self.assertEqual(self.get(self.ana, "/api/admin/minijuegos").status_code, 404)
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        try:
            adm = self.cliente("dubanarias073@gmail.com", "Cristian")
            self.assertEqual(self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"}).status_code, 200)
            d = self.get(adm, "/api/admin/minijuegos").get_json()
            v = next(j for j in d["juegos"] if j["id"] == "verdadero")
            self.assertEqual(v["partidas"], 1); self.assertEqual(v["mejor"]["valor"], 70)
            r = self.post(adm, "/api/admin/minijuegos/config", {"premiadas": 3, "premiadas_premium": 9, "cofre_diamantes": 50, "cofre_polvo": 10, "cofre_sobres": 1}).get_json()
            self.assertEqual(r["config"]["premiadas"], 3); self.assertEqual(r["cofre"]["diamantes"], 50)
            self.assertEqual(self.get(self.ana, "/api/minijuegos/").get_json()["max_premiadas"], 3)
        finally:
            os.environ.pop("ADMIN_CLAVE", None)


class CiudadTest(JuegosBase):
    def setUp(self):
        super().setUp()
        from unittest import mock
        from servicios import ciudad as CI
        p = mock.patch.dict(CI.IMPREVISTO, {k: 0 for k in CI.IMPREVISTO})   # sin imprevistos al azar en las pruebas
        p.start(); self.addCleanup(p.stop)

    def test_encargos_pagan_y_no_revelan_la_respuesta(self):
        from servicios import ciudad as CI
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertEqual([i["id"] for i in d["islas"]][:5], CI.BASE)
        self.assertNotIn("correcta", d["misiones"][0]); self.assertNotIn("explicacion", d["misiones"][0])
        m = CI.MISIONES[0]
        buena = next(k for k in range(4) if CI.es_correcta(m, self.uid, k))
        mala = next(k for k in range(4) if k != buena)
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "opcion": mala}).get_json()
        self.assertFalse(r["ok"])
        antes = self.perfil().diamante
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "opcion": buena}).get_json()
        self.assertTrue(r["ok"]); self.assertTrue(r["nueva"]); self.assertEqual(r["dinero"], round(m["pago"] * CI.factor_confianza(CI.CONFIANZA_INICIAL))); self.assertIn(m["id"], r["hechas"])
        self.assertEqual(self.perfil().diamante, antes + r["diamantes"]); self.assertIn(r["diamantes"], (CI.premio_de(m)["gemas"], 2 * CI.premio_de(m)["gemas"]))
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "opcion": buena}).get_json()
        self.assertFalse(r["nueva"]); self.assertEqual(r["pago"], round(m["pago"] // 4 * CI.factor_confianza(CI.CONFIANZA_INICIAL + CI.SUBE_CONFIANZA[m["dif"]])))


    def _resolver(self, m, respuesta=None):
        """Hace el trabajo completo según su modalidad (entrega: aceptar; doble: dos problemas)."""
        from servicios import ciudad as CI
        if CI.modalidad(m) in ("entrega", "urgente"):
            self.post(self.ana, "/api/ciudad/aceptar", {"id": m["id"]})
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "respuesta": self._buena(m) if respuesta is None else respuesta}).get_json()
        if r.get("sigue"):
            r = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "paso": 2, "respuesta": self._buena(CI.mision(r["reto"]["id"]))}).get_json()
        return r

    def _buena(self, m):
        from servicios import ciudad as CI
        if m["tipo"] == "opcion":
            return next(k for k in range(4) if CI.es_correcta(m, self.uid, k))
        if m["tipo"] == "linea":
            return m["correcta"]
        if m["tipo"] == "ordenar":
            o = CI.orden_de(m, self.uid)
            return [o.index(k) for k in range(len(o))]
        return m["aceptadas"][0]

    def test_trabajos_de_lenguajes_abren_datos(self):
        A.guardar(self.uid, "ciudad", {"por_isla": {"web": 99}}); db.session.commit()
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertIn("python", d["islas_abiertas"]); self.assertNotIn("sql", d["islas_abiertas"])
        from servicios import ciudad as CI
        islas = CI.islas(); mis = CI.misiones(islas, d["hoy"]) if "hoy" in d else CI.misiones(islas)
        grupo = {b["id"]: b["isla"] for b in islas}
        leng = [m for m in mis if grupo.get(m["distrito"]) == "lenguajes" and m["distrito"] in d["islas_abiertas"]]
        self.assertGreaterEqual(len(leng), 15)
        hechos = 0
        for m in leng:
            r = self._resolver(m)
            if r.get("ok"):
                hechos += 1
            if hechos >= 15:
                break
        self.assertEqual(hechos, 15)
        self.assertEqual(A.leer(self.uid, "ciudad", {})["por_isla"].get("lenguajes"), 15)
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertIn("sql", d["islas_abiertas"])

    def test_islas_se_abren_en_orden_y_tipos_variados(self):
        from servicios import ciudad as CI
        pyt = CI.POR_ID["p1"]
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": "p1", "respuesta": self._buena(pyt)})
        self.assertEqual(r.status_code, 400)
        web = [m for m in CI.MISIONES if m["distrito"] in ("html", "css", "javascript")]
        self.assertEqual({m["tipo"] for m in web}, {"opcion", "linea", "ordenar", "escribir"})
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertIn("css", d["islas_abiertas"]); self.assertEqual(d["islas"][0]["isla"], "web")
        ultima = None
        for m in [m for m in web if m["id"] != "w12"][:CI.TRABAJOS_ISLA]:
            ultima = self._resolver(m)
            self.assertTrue(ultima["ok"], m["id"])
        self.assertEqual(ultima["isla_nueva"], "lenguajes")
        self.assertIn("python", ultima["islas_abiertas"])
        r = self._resolver(pyt)
        self.assertTrue(r["ok"])
        jefe = CI.POR_ID["w12"]
        self.assertTrue(jefe["jefe"])
        r = self._resolver(CI.POR_ID["w12"], "  ALIGN-ITEMS ; ")
        self.assertTrue(r["ok"])
        self.assertGreater(r["pago"], 400)

    def test_tiendas_paquetes_pistas_y_renta(self):
        from servicios import ciudad as CI
        r = self.post(self.ana, "/api/ciudad/comprar", {"tipo": "vehiculo", "id": "bici"})
        self.assertEqual(r.status_code, 400)
        r = self.post(self.ana, "/api/ciudad/paquete", {"id": "pk-html-1"}).get_json()
        self.assertTrue(r["nuevo"]); self.assertEqual(r["dinero"], 75)
        self.assertFalse(self.post(self.ana, "/api/ciudad/paquete", {"id": "pk-html-1"}).get_json()["nuevo"])
        self.assertEqual(self.post(self.ana, "/api/ciudad/paquete", {"id": "pk-python-1"}).status_code, 400)
        self.assertEqual(self.post(self.ana, "/api/ciudad/paquete", {"id": "pk-html-9"}).status_code, 400)
        A.guardar(self.uid, "ciudad", {"dinero": 2000}); db.session.commit()
        r = self.post(self.ana, "/api/ciudad/comprar", {"tipo": "vehiculo", "id": "bici"}).get_json()
        self.assertEqual(r["garaje"], ["bici"]); self.assertEqual(r["vehiculo"], "bici"); self.assertEqual(r["dinero"], 1850)
        self.assertEqual(self.post(self.ana, "/api/ciudad/comprar", {"tipo": "vehiculo", "id": "bici"}).status_code, 400)
        r = self.post(self.ana, "/api/ciudad/comprar", {"tipo": "propiedad", "id": "loft"}).get_json()
        self.assertEqual(r["renta_pendiente"], CI.PROPIEDADES["loft"]["renta"])
        self.assertEqual(self.post(self.ana, "/api/ciudad/comprar", {"tipo": "propiedad", "id": "penthouse"}).status_code, 400)
        r = self.post(self.ana, "/api/ciudad/renta").get_json()
        self.assertEqual(r["cobrado"], 30); self.assertEqual(r["renta_pendiente"], 0)
        self.assertEqual(self.post(self.ana, "/api/ciudad/pista", {"id": "w1"}).status_code, 400)
        self.post(self.ana, "/api/ciudad/comprar", {"tipo": "kiosco", "id": "pista"})
        r = self.post(self.ana, "/api/ciudad/pista", {"id": "w1"}).get_json()
        self.assertEqual(len(r["quitar"]), 2); self.assertEqual(r["pistas"], 0)
        self.assertEqual(self.post(self.ana, "/api/ciudad/usar", {"color": "#111827"}).status_code, 400)


    def test_estrellas_se_acumulan_si_estas_fichado(self):
        A.guardar(self.uid, "ciudad", {"dinero": 100, "por_isla": {"web": 99}}); db.session.commit()
        self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "kiosco"})
        r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "kiosco", "respuesta": self._respuesta_fechoria()}).get_json()
        primera = r["busqueda"]; self.assertGreater(primera, 0)
        while r["busqueda"]:
            r = self.post(self.ana, "/api/ciudad/escapar", {}).get_json()   # te escapaste…
        self.assertEqual((r["busqueda"], r["ficha"]), (0, primera))      # …pero quedaste fichado
        self.assertTrue(r["ficha_hasta"])
        self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "kiosco"})
        r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "kiosco", "respuesta": self._respuesta_fechoria()}).get_json()
        if not r.get("fallo"):
            self.assertGreater(r["busqueda"], primera)   # se suman encima de la ficha
        d = A.leer(self.uid, "ciudad", {}); d["ficha"]["hasta"] = "2000-01-01T00:00:00+00:00"; d["busqueda"] = 0; A.guardar(self.uid, "ciudad", d); db.session.commit()
        self.assertEqual(self.get(self.ana, "/api/ciudad/").get_json()["ficha"], 0)   # pasado el tiempo se borra
        d["ficha"] = {"nivel": 3, "hasta": "2999-01-01T00:00:00+00:00"}; d["busqueda"] = 2; A.guardar(self.uid, "ciudad", d); db.session.commit()
        r = self.post(self.ana, "/api/ciudad/arresto", {}).get_json()
        self.assertEqual(r["ficha"], 0)   # pagar la multa borra la ficha

    def test_robar_una_casa(self):
        from servicios import ciudad as CI
        A.guardar(self.uid, "ciudad", {"dinero": 100, "por_isla": {"web": 99}}); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "casa", "id": "marte-1"}).status_code, 400)
        r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "casa", "id": "html-1"}).get_json()
        self.assertIn("sistema", r["reto"])
        with patch("rutas.juegos.random.random", return_value=.99):   # sin imprevistos
            r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "casa", "id": "html-1", "respuesta": self._respuesta_fechoria()}).get_json()
        self.assertFalse(r["fallo"]); self.assertEqual(r["busqueda"], 0)   # entrar no hace ruido
        ab = r["casa_abierta"]; self.assertEqual(len(ab["objetos"]), 4)
        dinero = r["dinero"]
        for k, obj in enumerate(ab["objetos"][:3]):
            x = self.post(self.ana, "/api/ciudad/casa", {"id": "html-1", "objeto": obj}).get_json()
            self.assertTrue(x["ok"]); self.assertEqual(x["ruido"], k >= CI.CASA_SIN_RUIDO)
        self.assertEqual(x["dinero"], dinero); self.assertEqual(x["busqueda"], 1)   # el tercero hizo ruido; la plata llega al vender
        self.assertEqual(sum(x["bolsa"].values()), 3)
        v = self.post(self.ana, "/api/ciudad/vender", {"objeto": ab["objetos"][0]}).get_json()
        self.assertEqual(v["cobrado"], int(CI.OBJETOS_CASA[ab["objetos"][0]][1] * CI.VENTA_FICHADO))   # fichado: paga menos
        self.assertEqual(v["dinero"], dinero + v["cobrado"])
        conf = v["confianza"]
        dv = self.post(self.ana, "/api/ciudad/devolver", {"objeto": ab["objetos"][1]}).get_json()
        self.assertEqual(dv["confianza"], conf + CI.DEVOLVER_CONFIANZA); self.assertEqual(dv["busqueda"], 0)
        self.assertEqual(self.post(self.ana, "/api/ciudad/vender", {"objeto": ab["objetos"][1]}).status_code, 400)   # ya no lo tienes
        self.assertEqual(self.post(self.ana, "/api/ciudad/casa", {"id": "html-1", "objeto": ab["objetos"][0]}).status_code, 400)   # ya lo tienes
        self.assertEqual(self.post(self.ana, "/api/ciudad/casa", {"id": "html-2", "objeto": ab["objetos"][3]}).status_code, 400)   # otra casa
        self.assertEqual(self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "casa", "id": "html-1"}).status_code, 400)   # ya robada hoy
        d = A.leer(self.uid, "ciudad", {}); d["casa_abierta"]["hasta"] = "2000-01-01T00:00:00+00:00"; A.guardar(self.uid, "ciudad", d); db.session.commit()
        x = self.post(self.ana, "/api/ciudad/casa", {"id": "html-1", "objeto": ab["objetos"][3]}).get_json()
        self.assertFalse(x["ok"]); self.assertTrue(x["tarde"])

    def test_el_rol_cambia_con_los_actos(self):
        from servicios import ciudad as CI
        A.guardar(self.uid, "ciudad", {"dinero": 0, "por_isla": {"web": 99}, "historia": {"cap": 4, "paso": 0}, "confianza": 35,
                                       "camino": {"tipo": "policia", "nivel": 7, "paso": 1, "honor": 3}}); db.session.commit()
        with patch("rutas.juegos.random.random", return_value=.99):
            self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "kiosco", "id": "x"})
            r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "kiosco", "id": "x", "respuesta": self._respuesta_fechoria()}).get_json()
        cam = r["camino"]
        self.assertEqual(cam["tipo"], "delincuente"); self.assertEqual(cam["nivel"], 1)
        self.assertEqual(cam["giro"]["de"], "policia"); self.assertEqual(cam["otros"], {"policia": 7})
        # se porta bien y vuelve a ser ciudadano; el avance del ladrón queda guardado
        d = A.leer(self.uid, "ciudad", {}); d["camino"]["nivel"] = 4; d["confianza"] = 69; d["busqueda"] = 0; d.pop("ficha", None); A.guardar(self.uid, "ciudad", d); db.session.commit()
        with patch("rutas.juegos.random.random", return_value=.99):
            r = self.post(self.ana, "/api/ciudad/evento", {"tipo": "vaca", "opcion": "guiar"}).get_json()
        self.assertEqual(r["camino"]["tipo"], "ciudadano"); self.assertEqual(r["camino"]["otros"], {"policia": 7, "delincuente": 4})
        self.assertEqual(self.post(self.ana, "/api/ciudad/evento", {"tipo": "vaca", "opcion": "guiar"}).status_code, 429)   # espera entre eventos

    def test_eventos_locos(self):
        from servicios import ciudad as CI
        A.guardar(self.uid, "ciudad", {"dinero": 0, "por_isla": {"web": 99}, "eventos_total": CI.EVENTOS_OVNI - 1}); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/ciudad/evento", {"tipo": "vaca", "opcion": "robar"}).status_code, 400)
        r = self.post(self.ana, "/api/ciudad/evento", {"tipo": "cajero_loco", "opcion": "llenar"}).get_json()
        self.assertTrue(r["malo"]); self.assertEqual(r["dinero"], 200); self.assertEqual(r["busqueda"], 2)
        self.assertEqual(r["vehiculo_nuevo"], "ovni"); self.assertIn("ovni", r["garaje"])
        self.assertEqual(r["eventos_hoy"], 1)

    def test_soporte_tecnico_de_verdad(self):
        from servicios import computador as PC
        # cada problema: sin tocar nada falla; arreglado como en la vida real, pasa; y dañar algo también falla
        arreglar = arreglar_pc
        for prob in PC.PROBLEMAS + PC.SERVIDOR:
            for dif, var in (("facil", "avion"), ("medio", "dns"), ("dificil", "puerta")):
                pc = {"problema": prob, "variante": var if prob == "internet" else "", "semilla": 7, "dif": dif, "servidor": prob in PC.SERVIDOR}
                if pc["servidor"]:   # el servidor se juzga por lo que hace en su terminal, no por lo que mande el navegador
                    self.assertFalse(PC.revisar_pc(pc, None, PC.sesion_nueva(pc))[0], (prob, dif))
                    self.assertEqual(PC.revisar_pc(pc, None, correr(PC.sesion_nueva(pc), SOL[prob])), (True, ""), (prob, dif))
                    continue
                self.assertFalse(PC.revisar(pc, PC.escenario(pc))[0], (prob, dif))
                self.assertEqual(PC.revisar(pc, arreglar(pc)), (True, ""), (prob, dif))
        pc = {"problema": "disco", "variante": "", "semilla": 3, "dif": "medio"}
        e = arreglar(pc); e["archivos"] = [x for x in e["archivos"] if "boda" not in x["ruta"]]
        self.assertIn("boda_2019", PC.revisar(pc, e)[1])
        pc = {"problema": "logs", "variante": "", "semilla": 3, "dif": "dificil", "servidor": True}
        self.assertIn("base de datos", PC.revisar_pc(pc, None, correr(PC.sesion_nueva(pc), ["rm /var/lib/postgrex/16/main"]))[1])
        # por la API: hay encargos de soporte, se abre el computador y se cobra al arreglarlo
        A.guardar(self.uid, "ciudad", {"dinero": 0}); db.session.commit()
        r = self.get(self.ana, "/api/ciudad/").get_json()
        m = next(x for x in r["misiones"] if x["tipo"] == "pc" and x["distrito"] in r["islas_abiertas"])
        pc = self.get(self.ana, f"/api/ciudad/pc?id={m['id']}").get_json()["pc"]
        mal = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "respuesta": pc}).get_json()
        self.assertFalse(mal["ok"]); self.assertNotIn("código", mal["mensaje"])
        from servicios import ciudad as CI
        dia = m["id"].rsplit("-", 1)[1]; mm = CI.mision(m["id"], CI.misiones(CI.islas(), f"{dia[:4]}-{dia[4:6]}-{dia[6:]}" if dia != "" else ""))
        if mm["pc"].get("servidor"):
            _terminal(self, {"id": m["id"]}, f"m:{m['id']}", SOL[mm["pc"]["problema"]])
            bien = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "respuesta": {}}).get_json()
        else:
            _fijar_sesion(self, f"m:{m['id']}", arreglar(mm["pc"]))
            bien = self.post(self.ana, "/api/ciudad/resolver", {"id": m["id"], "respuesta": {}}).get_json()
        self.assertTrue(bien["ok"]); self.assertGreater(bien["pago"], 0)

    def test_muebles_y_viajes(self):
        from servicios import ciudad as CI
        A.guardar(self.uid, "ciudad", {"dinero": 2000, "por_isla": {"web": 99}}); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/ciudad/hogar", {"accion": "comprar", "id": "sofa"}).status_code, 400)   # sin casa
        d = A.leer(self.uid, "ciudad", {}); d["propiedades"] = ["loft"]; A.guardar(self.uid, "ciudad", d); db.session.commit()
        r = self.post(self.ana, "/api/ciudad/hogar", {"accion": "comprar", "id": "sofa"}).get_json()
        self.assertEqual(r["muebles"], {"sofa": 1}); self.assertEqual(r["dinero"], 2000 - CI.MUEBLES["sofa"][1])
        self.assertEqual(self.post(self.ana, "/api/ciudad/hogar", {"accion": "poner", "id": "sofa", "c": 9, "r": 0}).status_code, 400)   # no cabe
        r = self.post(self.ana, "/api/ciudad/hogar", {"accion": "poner", "id": "sofa", "c": 1, "r": 1}).get_json()
        self.assertEqual(r["casa_muebles"], [{"id": "sofa", "c": 1, "r": 1}]); self.assertEqual(r["muebles"], {})
        self.post(self.ana, "/api/ciudad/hogar", {"accion": "comprar", "id": "planta"})
        self.assertEqual(self.post(self.ana, "/api/ciudad/hogar", {"accion": "poner", "id": "planta", "c": 2, "r": 1}).status_code, 400)   # encima del sofá
        r = self.post(self.ana, "/api/ciudad/hogar", {"accion": "quitar", "id": "sofa", "c": 1, "r": 1}).get_json()
        self.assertEqual(r["muebles"], {"sofa": 1, "planta": 1})
        # taxi y metro
        din = r["dinero"]
        t = self.post(self.ana, "/api/ciudad/viaje", {"medio": "taxi", "metros": 999999}).get_json()
        self.assertEqual(t["precio"], CI.TAXI_MAX); self.assertEqual(t["dinero"], din - CI.TAXI_MAX)
        self.assertEqual(self.post(self.ana, "/api/ciudad/viaje", {"medio": "metro"}).get_json()["precio"], CI.METRO_PRECIO)

    def test_hackeo_de_videojuego(self):
        from servicios import ciudad as CI
        from servicios.zona import hoy_de
        A.guardar(self.uid, "ciudad", {"dinero": 0, "por_isla": {"web": 99}}); db.session.commit()
        h = self.get(self.ana, "/api/ciudad/hackeo").get_json()["hackeo"]
        self.assertEqual(len(h["archivos"]), 5); self.assertNotIn("clave", h)
        self.assertEqual(self.post(self.ana, "/api/ciudad/hackeo", {"accion": "descargar", "archivo": h["archivos"][0]}).status_code, 400)   # sin abrir
        r = self.post(self.ana, "/api/ciudad/hackeo", {"accion": "probar", "intento": [0, 0, 0, 0]}).get_json()
        self.assertEqual(len(r["hackeo"]["intentos"]), 1)
        self.assertEqual(CI.pistas_clave([1, 2, 3, 4], [1, 3, 2, 9]), (1, 2))
        # con la clave real se abre
        from models import User
        from servicios.perfil import get_profile
        hoy = hoy_de(get_profile(db.session.get(User, self.uid))).isoformat()
        c = CI.hackeo_del_dia(f"hackeo-{self.uid}-{hoy}"); clave, obj = c["clave"], c["objetivo"]
        r = self.post(self.ana, "/api/ciudad/hackeo", {"accion": "probar", "intento": clave}).get_json()
        self.assertTrue(r["hackeo"]["abierto"])
        r = self.post(self.ana, "/api/ciudad/hackeo", {"accion": "descargar", "archivo": obj}).get_json()
        self.assertGreater(r["pago"], 0); self.assertEqual(r["busqueda"], 2)
        self.assertEqual(self.post(self.ana, "/api/ciudad/hackeo", {"accion": "probar", "intento": [1, 1, 1, 1]}).status_code, 400)   # una vez al día

    def test_regalos_ranking_y_lista(self):
        from models import CiudadPresencia, utcnow
        A.guardar(self.uid, "ciudad", {"dinero": 1000}); db.session.commit()
        from models import User
        self.cliente("beto@example.com", "Beto"); otro = User.query.filter_by(email="beto@example.com").one()
        for uid, x in ((self.uid, 100), (otro.id, 200)):
            db.session.add(CiudadPresencia(usuario_id=uid, x=x, y=100, dir=1, ang=0, barrio="html", en_auto=False, actualizado_en=utcnow()))
        db.session.commit()
        r = self.post(self.ana, "/api/ciudad/regalar", {"id": otro.id, "monto": 300}).get_json()
        self.assertTrue(r["ok"]); self.assertEqual(r["dinero"], 700)
        self.assertEqual(A.leer(otro.id, "ciudad", {})["dinero"], 300)
        self.assertEqual(self.post(self.ana, "/api/ciudad/regalar", {"id": otro.id, "monto": 9999}).status_code, 400)
        rk = self.get(self.ana, "/api/ciudad/ranking").get_json()
        self.assertEqual(rk["dinero"]["lista"][0]["valor"], 700)
        self.assertEqual(len(self.get(self.ana, "/api/ciudad/jugadores").get_json()["jugadores"]), 2)

    def test_ciudad_al_cien(self):
        from servicios import ciudad as CI
        A.guardar(self.uid, "ciudad", {"dinero": 0, "por_isla": {"web": 99}}); db.session.commit()
        c = self.get(self.ana, "/api/ciudad/").get_json()["cien"]
        self.assertLess(c["porcentaje"], 25)
        self.assertEqual(self.post(self.ana, "/api/ciudad/cien", {"hito": "25"}).status_code, 400)
        r = self.get(self.ana, "/api/ciudad/").get_json()
        fijas = [m["id"] for m in r["misiones"] if not m.get("diario")]
        A.guardar(self.uid, "ciudad", {"dinero": 0, "por_isla": {"web": 99, "lenguajes": 99, "datos": 99}, "historia": {"cap": 4, "paso": 0},
                                       "camino": {"tipo": "ciudadano", "nivel": 101, "paso": 0}, "hechas": fijas, "propiedades": list(CI.PROPIEDADES),
                                       "paquetes": [f"pk-{b['id']}-{j}" for b in r["islas"] for j in (1, 2, 3)],
                                       "carreras_mejor": {f"b{k}": 30 for k in range(8)}, "garaje": ["bici", "moto", "compacto", "taxi", "jeep", "scooter"]})
        db.session.commit()
        c = self.get(self.ana, "/api/ciudad/").get_json()["cien"]
        self.assertEqual(c["porcentaje"], 100, c["partes"])
        r = self.post(self.ana, "/api/ciudad/cien", {"hito": "100"}).get_json()
        self.assertTrue(r["ok"]); self.assertEqual(r["titulo"], "Leyenda de la Ciudad"); self.assertIn("dorado", r["garaje"]); self.assertEqual(r["dinero"], 50000)
        self.assertEqual(self.post(self.ana, "/api/ciudad/cien", {"hito": "100"}).status_code, 400)   # una sola vez

    def _respuesta_fechoria(self):
        """Lo que encontraría el jugador en la terminal (se recalcula con la semilla guardada)."""
        from servicios import caminos as K
        pend = A.leer(self.uid, "ciudad", {})["fechoria_pendiente"]
        return K.fechoria(pend["tipo"], pend["semilla"])["respuesta"]

    def test_policia_confianza_y_fechorias(self):
        from servicios import ciudad as CI
        m = CI.POR_ID["w1"]
        reto = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "virus", "id": "w1"}).get_json()["reto"]
        self.assertIn("tablas", reto["sistema"]); self.assertNotIn("respuesta", reto)
        r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "virus", "id": "w1", "respuesta": self._respuesta_fechoria()}).get_json()
        self.assertFalse(r["fallo"])
        self.assertEqual(r["busqueda"], 2); self.assertEqual(r["confianza"], CI.CONFIANZA_INICIAL - 25); self.assertEqual(r["dinero"], m["pago"] * 2)
        self.assertIn("w1", r["hackeadas"])
        w2 = CI.POR_ID["w5"]
        self.assertEqual(self.post(self.ana, "/api/ciudad/resolver", {"id": "w5", "respuesta": self._buena(w2)}).status_code, 409)
        r = self.post(self.ana, "/api/ciudad/escapar").get_json()
        self.assertEqual(r["busqueda"], 1)
        r = self.post(self.ana, "/api/ciudad/arresto", {}).get_json()
        self.assertEqual(r["busqueda"], 0); self.assertGreater(r["multa"], 0); self.assertEqual(r["confianza"], CI.CONFIANZA_INICIAL - 45)
        # con poca confianza pagan menos y sin diamantes
        antes = self.perfil().diamante
        r = self._resolver(w2)
        self.assertTrue(r["ok"]); self.assertTrue(r["sin_confianza"]); self.assertLess(r["pago"], w2["pago"])
        self.assertEqual(self.perfil().diamante, antes)
        # arreglar bien al que hackeaste limpia la deuda
        r = self._resolver(m)
        self.assertNotIn("w1", r["hackeadas"])
        # tres fallos seguidos: el cliente llama a la policía
        w3 = CI.POR_ID["w6"]
        mala = next(k for k in range(4) if not CI.es_correcta(w3, self.uid, k))
        for k in range(3):
            r = self.post(self.ana, "/api/ciudad/resolver", {"id": "w6", "respuesta": mala}).get_json()
        self.assertTrue(r.get("policia")); self.assertEqual(r["busqueda"], 1)
        A.guardar(self.uid, "ciudad", {**A.leer(self.uid, "ciudad", {}), "reputacion": 400}); db.session.commit()
        self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "robo"})
        r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "robo", "respuesta": "zzz-mal"}).get_json()
        self.assertTrue(r["fallo"]); self.assertEqual(r["busqueda"], 2); self.assertEqual(r["robos_hoy"], 1)
        self.assertEqual(r["reputacion"], 400 - CI.REP_CASTIGO["mal_trabajo"])
        A.guardar(self.uid, "ciudad", {**A.leer(self.uid, "ciudad", {}), "propiedades": ["loft"]}); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/ciudad/escapar", {"casa": "loft"}).get_json()["busqueda"], 0)


    def test_modalidades_y_fechorias_con_hackeo(self):
        from servicios import ciudad as CI
        w3 = CI.POR_ID["w3"]
        self.assertEqual(CI.modalidad(w3), "entrega")
        self.assertEqual(self.post(self.ana, "/api/ciudad/resolver", {"id": "w3", "respuesta": self._buena(w3)}).status_code, 400)
        r = self._resolver(w3)
        self.assertTrue(r["ok"]); self.assertEqual(r["bono"], 30)
        doble = next(m for m in CI.MISIONES if CI.modalidad(m) == "doble")
        A.guardar(self.uid, "ciudad", {"hechas": [m["id"] for m in CI.MISIONES]}); db.session.commit()
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": doble["id"], "respuesta": self._buena(doble)}).get_json()
        self.assertTrue(r["sigue"]); self.assertIn("reto", r)
        r = self.post(self.ana, "/api/ciudad/resolver", {"id": doble["id"], "paso": 2, "respuesta": self._buena(CI.mision(r["reto"]["id"]))}).get_json()
        self.assertTrue(r["ok"]); self.assertEqual(r["bono"], 60)
        # robar un carro: hay que hackear la cerradura
        reto = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "auto"}).get_json()
        self.assertIn("cerradura", reto["titulo"])
        r = self.post(self.ana, "/api/ciudad/fechoria", {"tipo": "auto", "respuesta": self._respuesta_fechoria()}).get_json()
        self.assertTrue(r["robado"]); self.assertEqual(r["busqueda"], 1)
        r = self.post(self.ana, "/api/ciudad/arresto", {}).get_json()
        self.assertEqual(r["robado"], "")


class CiudadOnlineTest(JuegosBase):
    def test_presencia_chat_emociones_y_filtro(self):
        self.amigo()
        r = self.post(self.ana, "/api/ciudad/online", {"x": 500, "y": 400, "dir": 1, "barrio": "html"}).get_json()
        self.assertEqual(r["jugadores"], [])
        r = self.post(self.beto, "/api/ciudad/online", {"x": 600, "y": 420, "dir": -1, "barrio": "html", "en_auto": True, "vehiculo": "moto", "color": "#ff0000"}).get_json()
        self.assertEqual(len(r["jugadores"]), 1); self.assertEqual(r["en_linea"], 2)
        self.assertEqual(self.post(self.ana, "/api/ciudad/decir", {"frase": "¡Hola!"}).status_code, 200)
        self.assertEqual(self.post(self.ana, "/api/ciudad/decir", {"frase": "inventada"}).status_code, 400)
        r = self.post(self.ana, "/api/ciudad/decir", {"texto": "mi whatsapp es 3001234567 gonorrea"}).get_json()
        self.assertNotIn("3001234567", r["texto"]); self.assertNotIn("gonorrea", r["texto"])
        self.assertEqual(self.post(self.ana, "/api/ciudad/emote", {"emote": "baila"}).status_code, 200)
        self.assertEqual(self.post(self.ana, "/api/ciudad/emote", {"emote": "xx"}).status_code, 400)
        yo = self.post(self.beto, "/api/ciudad/online", {"x": 600, "y": 420}).get_json()["jugadores"][0]
        self.assertEqual(yo["emote"], "baila"); self.assertIn("####", yo["mensaje"]["texto"])
        chat = self.post(self.beto, "/api/ciudad/online", {"x": 600, "y": 420, "desde": 0}).get_json()["chat"]
        self.assertEqual([c["texto"] for c in chat][0], "¡Hola!"); self.assertEqual(len(chat), 2)
        self.assertEqual(self.post(self.beto, "/api/ciudad/online", {"x": 600, "y": 420, "desde": chat[-1]["id"]}).get_json()["chat"], [])
        # lejos no se ve
        self.post(self.ana, "/api/ciudad/online", {"x": 20000, "y": 20000})
        self.assertEqual(self.post(self.beto, "/api/ciudad/online", {"x": 600, "y": 420}).get_json()["jugadores"], [])
        # reporte con evidencia del chat
        r = self.post(self.beto, "/api/reportes/usuario", {"usuario_id": self.uid, "categoria": "otro", "motivo": "me insultó", "donde": "ciudad"})
        self.assertEqual(r.status_code, 201)
        self.post(self.ana, "/api/ciudad/salir", {})
        self.assertEqual(self.post(self.beto, "/api/ciudad/online", {"x": 600, "y": 420}).get_json()["en_linea"], 1)


    def test_policia_arresta_a_otro_jugador_en_linea(self):
        bid = self.amigo()
        A.guardar(self.uid, "ciudad", {"dinero": 100, "camino": {"tipo": "policia", "nivel": 3, "paso": 0}})
        A.guardar(bid, "ciudad", {"dinero": 1000, "busqueda": 3})
        db.session.commit()
        self.post(self.ana, "/api/ciudad/online", {"x": 500, "y": 400})
        self.post(self.beto, "/api/ciudad/online", {"x": 900, "y": 400})
        self.assertEqual(self.post(self.ana, "/api/ciudad/arrestar", {"id": bid}).status_code, 400)   # muy lejos
        self.post(self.beto, "/api/ciudad/online", {"x": 560, "y": 420})
        self.assertEqual(self.post(self.beto, "/api/ciudad/arrestar", {"id": self.uid}).status_code, 400)   # Beto no es policía
        yo = self.post(self.beto, "/api/ciudad/online", {"x": 560, "y": 420}).get_json()["jugadores"][0]
        self.assertEqual(yo["camino"], "policia")
        r = self.post(self.ana, "/api/ciudad/arrestar", {"id": bid}).get_json()
        self.assertTrue(r["ok"]); self.assertEqual(r["recompensa"], 180); self.assertEqual(r["dinero"], 280)
        beto = A.leer(bid, "ciudad", {})
        self.assertEqual(beto["busqueda"], 0); self.assertLess(beto["dinero"], 1000)
        r = self.post(self.beto, "/api/ciudad/online", {"x": 560, "y": 420}).get_json()
        self.assertEqual(r["arrestado"]["nombre"], "Ana"); self.assertEqual(r["arrestado"]["estrellas"], 3)
        self.assertIsNone(self.post(self.beto, "/api/ciudad/online", {"x": 560, "y": 420}).get_json()["arrestado"])   # se avisa una vez
        self.assertEqual(self.post(self.ana, "/api/ciudad/arrestar", {"id": bid}).status_code, 400)   # ya no lo buscan

    def test_trabajos_del_dia_cambian_y_el_avance_queda(self):
        from servicios import ciudad as CI
        isla = {"id": "python", "curso": "Python"}
        hoy = CI.generadas(isla, CI.DIARIOS, True, "2026-12-07")
        manana = CI.generadas(isla, CI.DIARIOS, True, "2026-12-08")
        self.assertTrue(hoy); self.assertTrue(all(CI.es_diaria(m) or m.get("reto") for m in hoy))
        self.assertNotEqual([m["id"] for m in hoy], [m["id"] for m in manana])
        # lo hecho de otro día ya no cuenta como hecho, pero el avance por isla se guarda
        A.guardar(self.uid, "ciudad", {"hechas": ["w1"], "hechas_dia": {"2000-01-01": ["a1"]}, "por_isla": {"web": 15}}); db.session.commit()
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertEqual(d["hechas"], ["w1"]); self.assertIn("python", d["islas_abiertas"])


class AdminCiudadTest(JuegosBase):
    def _adm(self):
        import os
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        self.addCleanup(os.environ.pop, "ADMIN_CLAVE", None)
        adm = self.cliente("dubanarias073@gmail.com", "Cristian")
        self.assertEqual(self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"}).status_code, 200)
        return adm

    def test_solo_admin_y_validacion_estricta(self):
        self.assertEqual(self.get(self.ana, "/api/admin/ciudad").status_code, 404)
        adm = self._adm()
        d = self.get(adm, "/api/admin/ciudad").get_json()
        self.assertIn("hover", d["catalogos"]["vehiculos"])
        self.assertEqual(self.post(adm, "/api/admin/ciudad/ajustes", {"reglas": {"trabajos_isla": 0}}).status_code, 400)
        self.assertEqual(self.post(adm, "/api/admin/ciudad/ajustes", {"reglas": {"inventada": 3}}).status_code, 400)
        self.assertEqual(self.post(adm, "/api/admin/ciudad/catalogo", {"catalogo": "vehiculos", "id": "Mal Id", "accion": "guardar"}).status_code, 400)
        self.assertEqual(self.post(adm, "/api/admin/ciudad/catalogo", {"catalogo": "vehiculos", "id": "bici", "accion": "borrar"}).status_code, 400)
        self.assertEqual(self.post(adm, "/api/admin/ciudad/jugador", {"usuario_id": self.uid, "accion": "expulsar", "horas": 2}).status_code, 400)

    def test_cambios_del_admin_llegan_al_juego(self):
        from servicios import ciudad as CI
        adm = self._adm()
        # nuevo vehículo, otro sale de la venta, regla cambiada
        r = self.post(adm, "/api/admin/ciudad/catalogo", {"catalogo": "vehiculos", "id": "tanque", "accion": "guardar",
                      "datos": {"nombre": "Tanque de juguete", "precio": 10, "vel": 1.2, "forma": "jeep"}})
        self.assertEqual(r.status_code, 200)
        self.post(adm, "/api/admin/ciudad/catalogo", {"catalogo": "vehiculos", "id": "bici", "accion": "borrar", "confirmo": True})
        self.post(adm, "/api/admin/ciudad/ajustes", {"reglas": {"robos_dia": 1}, "palabras": ["banano"]})
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertIn("tanque", d["tiendas"]["vehiculos"]); self.assertNotIn("bici", d["tiendas"]["vehiculos"])
        self.assertNotIn("glitchmovil", d["tiendas"]["vehiculos"]); self.assertEqual(d["robos_dia"], 1)
        # encargo propio
        r = self.post(adm, "/api/admin/ciudad/mision", {"mision": {"distrito": "html", "tipo": "escribir", "lenguaje": "html", "quien": "Tienda Admin",
                      "historia": "Una prueba del panel.", "pregunta": "¿Qué etiqueta hace un párrafo?", "aceptadas": ["p"], "explicacion": "Es <p>."}}).get_json()
        mid = r["id"]
        d = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertIn(mid, [m["id"] for m in d["misiones"]])
        self.assertTrue(self.post(self.ana, "/api/ciudad/resolver", {"id": mid, "respuesta": "p"}).get_json()["ok"])
        self.post(adm, "/api/admin/ciudad/ocultar", {"id": "w1", "oculta": True})
        self.assertNotIn("w1", [m["id"] for m in self.get(self.ana, "/api/ciudad/").get_json()["misiones"]])
        # interruptores y sanciones
        self.post(adm, "/api/admin/ciudad/ajustes", {"interruptores": {"chat": False}})
        self.assertEqual(self.post(self.ana, "/api/ciudad/decir", {"texto": "hola"}).status_code, 400)
        self.post(adm, "/api/admin/ciudad/ajustes", {"interruptores": {"chat": True}})
        self.assertIn("####", self.post(self.ana, "/api/ciudad/decir", {"texto": "me gusta el banano"}).get_json()["texto"])
        self.post(adm, "/api/admin/ciudad/jugador", {"usuario_id": self.uid, "accion": "silenciar", "horas": 1, "motivo": "insultos en el chat"})
        self.assertEqual(self.post(self.ana, "/api/ciudad/decir", {"texto": "hola"}).status_code, 403)
        self.post(adm, "/api/admin/ciudad/jugador", {"usuario_id": self.uid, "accion": "expulsar", "horas": 3, "motivo": "spam repetido"})
        self.assertEqual(self.get(self.ana, "/api/ciudad/").status_code, 403)
        self.post(adm, "/api/admin/ciudad/jugador", {"usuario_id": self.uid, "accion": "perdonar"})
        self.assertEqual(self.get(self.ana, "/api/ciudad/").status_code, 200)
        self.post(adm, "/api/admin/ciudad/ajustes", {"interruptores": {"abierta": False}})
        self.assertEqual(self.get(self.ana, "/api/ciudad/").status_code, 503)
        bit = self.get(adm, "/api/admin/ciudad").get_json()["bitacora"]
        self.assertGreaterEqual(len(bit), 8)
        self.post(adm, "/api/admin/ciudad/ajustes", {"interruptores": {"abierta": True}, "restaurar": "reglas"})
        CI.aplicar()


class CiudadHistoriaTest(JuegosBase):
    def test_historia_completa_y_carreras(self):
        from servicios import ciudad as CI
        A.guardar(self.uid, "ciudad", {"por_isla": {"web": 99, "lenguajes": 99, "datos": 99}}); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/ciudad/historia", {"cap": 0, "paso": 3}).status_code, 409)
        r = None
        for ci, cap in enumerate(CI.HISTORIA):
            for pi, paso in enumerate(cap["pasos"]):
                cuerpo = {"cap": ci, "paso": pi}
                if paso["tipo"] == "decidir":
                    cuerpo["opcion"] = 0   # siempre lo correcto: termina de policía
                if paso["tipo"] == "reto":
                    mal = self.post(self.ana, "/api/ciudad/historia", {**cuerpo, "respuesta": "zzz" if "aceptadas" in paso else 99}).get_json()
                    self.assertFalse(mal["ok"])
                    cuerpo["respuesta"] = paso["aceptadas"][0] if "aceptadas" in paso else paso["correcta"]
                r = self.post(self.ana, "/api/ciudad/historia", cuerpo).get_json()
                self.assertTrue(r["ok"], (ci, pi, r))
        self.assertEqual(r["evento"], "final"); self.assertTrue(r["historia"]["terminada"])
        self.assertEqual(r["titulo"], "Héroe del Código"); self.assertIn("glitchmovil", r["garaje"])
        self.assertEqual(r["camino"]["tipo"], "policia"); self.assertEqual(r["camino"]["nivel"], 1)
        self.assertNotIn("respuesta", r["camino"]["actual"])
        r = self.post(self.ana, "/api/ciudad/carrera", {"barrio": "html", "segundos": 30}).get_json()
        self.assertEqual(r["medalla"], "oro"); self.assertGreater(r["ganado"], 0)
        self.assertEqual(self.post(self.ana, "/api/ciudad/carrera", {"barrio": "html", "segundos": 3}).status_code, 400)


class CiudadCaminoTest(JuegosBase):
    def _avanzar(self, r):
        """Juega el paso en el que va (con la respuesta correcta, recalculada como en el servidor)."""
        from servicios import caminos as K
        cam = r["camino"]
        d = A.leer(self.uid, "ciudad", {})
        nv = K.nivel(cam["tipo"], cam["nivel"], d["camino"]["sitios"])
        paso = nv["pasos"][cam["paso"]]
        cuerpo = {"nivel": cam["nivel"], "paso": cam["paso"]}
        if paso["tipo"] in ("consola", "golpe"):
            cuerpo["respuesta"] = nv["respuesta"]
        if paso["tipo"] == "pc":
            from servicios import computador as PC
            mal = self.post(self.ana, "/api/ciudad/camino", {**cuerpo, "respuesta": PC.escenario(paso["pc"])}).get_json()
            self.assertFalse(mal["ok"])
            if paso["pc"].get("servidor"):
                _terminal(self, {"camino": True}, f"c:{cam['tipo']}:{cam['nivel']}:{cam['paso']}", SOL[paso["pc"]["problema"]])
                cuerpo["respuesta"] = {}
            else:
                _fijar_sesion(self, f"c:{cam['tipo']}:{cam['nivel']}:{cam['paso']}", arreglar_pc(paso["pc"]))
                cuerpo["respuesta"] = {}
        if paso["tipo"] == "decidir":
            cuerpo["opcion"] = len(paso["opciones"]) - 1
        if paso["tipo"] == "escapar":
            for _ in range(6):
                self.post(self.ana, "/api/ciudad/escapar", {})
        out = self.post(self.ana, "/api/ciudad/camino", cuerpo).get_json()
        self.assertTrue(out["ok"], (cam["nivel"], cam["paso"], paso["tipo"], out))
        return out

    def test_servidor_de_la_historia_se_arregla_en_su_terminal(self):
        """Un servidor en un paso de la historia: lo corre el servidor. Un estado inventado o a medias no pasa."""
        from servicios import caminos as K
        from servicios import computador as PC
        servidor = lambda rnd, dif: {"problema": "ssl", "variante": "", "semilla": 11, "dif": dif, "servidor": True}
        with mock.patch("servicios.computador.nuevo", side_effect=servidor):
            A.guardar(self.uid, "ciudad", {"por_isla": {"web": 99}, "historia": {"cap": 4, "paso": 0}}); db.session.commit()
            self.post(self.ana, "/api/ciudad/camino", {"eleccion": "ciudadano"})
            d = A.leer(self.uid, "ciudad", {})
            # el primer nivel que tiene un computador en el paso; lo ponemos ahí (el resto del camino no es lo que se prueba)
            n, idx = next((n, i) for n in range(1, K.NIVELES + 1)
                          for i, p in enumerate(K.nivel("ciudadano", n, d["camino"]["sitios"])["pasos"]) if p["tipo"] == "pc")
            d["camino"].update(nivel=n, paso=idx); A.guardar(self.uid, "ciudad", d); db.session.commit()
            cam = self.get(self.ana, "/api/ciudad/").get_json()["camino"]
            pc = K.nivel("ciudadano", n, d["camino"]["sitios"])["pasos"][idx]["pc"]
            self.assertTrue(pc.get("servidor"))
            clave = f"c:{cam['tipo']}:{cam['nivel']}:{cam['paso']}"
            cuerpo = {"nivel": cam["nivel"], "paso": cam["paso"]}
            # lo que mandaba el navegador (todo arreglado, sin tocar nada) no sirve
            self.assertFalse(self.post(self.ana, "/api/ciudad/camino", {**cuerpo, "respuesta": PC.escenario(pc)}).get_json()["ok"])
            # un arreglo a medias no pasa; la sesión sigue donde la dejaste
            _terminal(self, {"camino": True}, clave, SOL["ssl_sin_recargar"])
            self.assertFalse(self.post(self.ana, "/api/ciudad/camino", {**cuerpo, "respuesta": {}}).get_json()["ok"])
            _terminal(self, {"camino": True}, clave, ["systemctl reload webx"])
            self.assertTrue(self.post(self.ana, "/api/ciudad/camino", {**cuerpo, "respuesta": {}}).get_json()["ok"])
            self.assertNotIn(clave, A.leer(self.uid, "ciudad", {}).get("pc_sesiones", {}))

    def test_elegir_y_jugar_los_100_niveles(self):
        from servicios import caminos as K
        A.guardar(self.uid, "ciudad", {"por_isla": {"web": 99}, "historia": {"cap": 0, "paso": 0}}); db.session.commit()
        self.assertEqual(self.post(self.ana, "/api/ciudad/camino", {"eleccion": "delincuente"}).status_code, 400)   # falta el prólogo
        A.guardar(self.uid, "ciudad", {"por_isla": {"web": 99}, "historia": {"cap": 4, "paso": 0}}); db.session.commit()
        r = self.get(self.ana, "/api/ciudad/").get_json()
        self.assertTrue(r["camino"]["puede_elegir"]); self.assertEqual(r["camino"]["sugerido"], "ciudadano")
        self.assertEqual(self.post(self.ana, "/api/ciudad/camino", {"eleccion": "pirata"}).status_code, 400)
        r = self.post(self.ana, "/api/ciudad/camino", {"eleccion": "delincuente"}).get_json()
        self.assertEqual((r["camino"]["tipo"], r["camino"]["nivel"], r["camino"]["rango"]), ("delincuente", 1, "Ratero"))
        self.assertEqual(self.post(self.ana, "/api/ciudad/camino", {"eleccion": "policia"}).status_code, 400)   # no se cambia
        # la terminal: respuesta mala no avanza; ojo con los pasos que no son el actual
        self.assertEqual(self.post(self.ana, "/api/ciudad/camino", {"nivel": 1, "paso": 3}).status_code, 409)
        r = self._avanzar(r); r = self._avanzar(r)
        mal = self.post(self.ana, "/api/ciudad/camino", {"nivel": 1, "paso": r["camino"]["paso"], "respuesta": "no-es"}).get_json()
        self.assertFalse(mal["ok"])
        r = self._avanzar(r); r = self._avanzar(r)
        self.assertEqual(r["camino"]["actual"]["pasos"][r["camino"]["paso"]]["tipo"], "golpe")
        r = self._avanzar(r)
        self.assertGreater(r["busqueda"], 0)
        no = self.post(self.ana, "/api/ciudad/camino", {"nivel": 1, "paso": r["camino"]["paso"]}).get_json()
        self.assertFalse(no["ok"])   # todavía te busca la policía
        arr = self.post(self.ana, "/api/ciudad/arresto", {}).get_json()   # te atrapan: pierdes el botín y repites el golpe
        self.assertTrue(arr["perdio_botin"])
        self.assertEqual(arr["camino"]["actual"]["pasos"][arr["camino"]["paso"]]["tipo"], "golpe")
        r = arr
        while not r["camino"]["terminado"]:
            r = self._avanzar(r)
            if r.get("vehiculo_nuevo"):
                self.assertEqual(r["vehiculo_nuevo"], "fantasma")
        self.assertEqual(r["evento"], "final")
        self.assertIn("fantasma", r["garaje"])
        self.assertEqual(r["final"]["titulo"], K.CAMINOS["delincuente"]["finales"]["mal"]["titulo"])   # siempre la última opción: el final oscuro
        self.assertEqual(r["titulo"], r["final"]["titulo"])
        self.assertEqual(self.post(self.ana, "/api/ciudad/camino", {"nivel": 101, "paso": 0}).status_code, 400)

    def test_niveles_tienen_respuesta_unica_y_texto(self):
        from servicios import caminos as K
        for tipo in K.CAMINOS:
            for n in range(1, K.NIVELES + 1):
                nv = K.nivel(tipo, n, K.sitios_nivel(tipo, n, ["html", "css"]))
                self.assertTrue(nv["respuesta"]); self.assertTrue(K.correcta(nv, f"  {nv['respuesta'].upper()} "))
                self.assertNotIn("respuesta", K.publico(nv))
                self.assertEqual(sum(1 for p in nv["pasos"] if p["tipo"] == "consola"), 1)
                self.assertEqual(sum(1 for p in nv["pasos"] if p["tipo"] == "decidir"), 1 if n % 10 in (0, 4, 7) else 0)
        # que no se repitan: en cada arco hay varios giros distintos y nunca el mismo dos niveles seguidos
        for tipo in K.CAMINOS:
            giros = [K._giro(tipo, n) for n in range(1, K.NIVELES + 1)]
            self.assertTrue(all(a != b or a is None for a, b in zip(giros, giros[1:])))
            for a in range(10):
                self.assertGreaterEqual(len({g for g in giros[a * 10:a * 10 + 10] if g}), 4)

