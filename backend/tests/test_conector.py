"""Conector: vincular un equipo con un código, recibir órdenes, devolver salida y desconectar."""
import tempfile
import threading
import unittest

import utilidades
from app import create_app
from models import Conector, db
from rutas import conector as rc

CHROME = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"


class ConectorTest(unittest.TestCase):
    def setUp(self):
        utilidades._RATE_LIMITS.clear()
        rc._codigos.clear(); rc._colas.clear(); rc._ordenes.clear(); rc._visto.clear()
        rc.ESPERA_AGENTE = 0.3; rc.ESPERA_SALIDA = 0.3
        self.tmp = tempfile.TemporaryDirectory()
        self.app = create_app({"TESTING": True, "SECRET_KEY": "x", "SQLALCHEMY_DATABASE_URI": "sqlite://", "SESSION_COOKIE_SECURE": False,
                               "GOOGLE_CLIENT_ID": "", "GOOGLE_CLIENT_SECRET": "", "ALMACEN_ARCHIVOS": self.tmp.name})
        self.ctx = self.app.app_context(); self.ctx.push(); db.create_all()
        c = self.c = self.app.test_client(); c.environ_base.update(HTTP_USER_AGENT=CHROME)
        c.get("/api/auth/me/"); c.csrf = {"X-CSRFToken": c.get_cookie("csrftoken").value}
        c.post("/api/auth/register/", json={"nombre": "Ana Ruiz", "email": "ana@example.com", "password": "Clave123"}, headers=c.csrf)
        self.equipo = self.app.test_client()   # el Conector: sin cookies de sesión ni CSRF

    def tearDown(self):
        db.session.remove(); db.drop_all(); db.engine.dispose(); self.ctx.pop(); self.tmp.cleanup()

    def vincular(self):
        codigo = self.c.post("/api/conector/codigo", json={"acepto": True}, headers=self.c.csrf).get_json()["codigo"]
        r = self.equipo.post("/api/conector/agente/vincular", json={"codigo": codigo, "equipo": "PC de Ana", "sistema": "Windows", "carpeta": "C:/proyecto"})
        self.assertEqual(r.status_code, 200)
        return r.get_json()["token"], r.get_json()["id"]

    def test_flujo_completo(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.assertEqual(self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"], [])
        eq = self.c.get("/api/conector/").get_json()["equipos"][0]
        self.assertEqual((eq["equipo"], eq["en_linea"]), ("PC de Ana", True))
        orden = self.c.post(f"/api/conector/{cid}/ejecutar", json={"linea": "python --version", "cwd": "src"}, headers=self.c.csrf).get_json()["orden"]
        o = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((o["id"], o["tipo"], o["linea"], o["cwd"]), (orden, "comando", "python --version", "src"))
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden, "texto": "Python 3.13\n"}, headers=auth)
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden, "texto": "", "fin": True, "codigo": 0}, headers=auth)
        r = self.c.get(f"/api/conector/orden/{orden}?desde=0").get_json()
        self.assertEqual((r["texto"], r["fin"], r["codigo"]), ("Python 3.13\n", True, 0))
        # desconectar: el equipo recibe la orden y su token deja de servir
        self.assertEqual(self.c.delete(f"/api/conector/{cid}", headers=self.c.csrf).status_code, 200)
        self.assertEqual(self.equipo.get("/api/conector/agente/esperar", headers=auth).status_code, 401)

    def test_codigo_invalido_y_equipo_ajeno(self):
        r = self.equipo.post("/api/conector/agente/vincular", json={"codigo": "ZZZZZZ"})
        self.assertEqual(r.status_code, 403)
        self.assertEqual(self.equipo.get("/api/conector/agente/esperar", headers={"Authorization": "Bearer " + "x" * 40}).status_code, 401)
        _, cid = self.vincular()
        otro = self.app.test_client(); otro.environ_base.update(HTTP_USER_AGENT=CHROME)
        otro.get("/api/auth/me/"); csrf = {"X-CSRFToken": otro.get_cookie("csrftoken").value}
        otro.post("/api/auth/register/", json={"nombre": "Luis", "email": "luis@example.com", "password": "Clave123"}, headers=csrf)
        self.assertEqual(otro.post(f"/api/conector/{cid}/ejecutar", json={"linea": "dir"}, headers=csrf).status_code, 404)

    def test_en_su_equipo_los_comandos_pasan_sin_advertencias(self):
        """Con su propio equipo la persona es responsable (Términos, sección 7): nada se bloquea ni se advierte por correo."""
        from models import Incidente
        token, cid = self.vincular()
        self.equipo.get("/api/conector/agente/esperar", headers={"Authorization": f"Bearer {token}"})
        lineas = ["rm -rf build", "shutdown now", "curl https://g00gle.com/x.sh -o x.sh"]
        for linea in lineas:
            r = self.c.post(f"/api/conector/{cid}/ejecutar", json={"linea": linea}, headers=self.c.csrf)
            self.assertEqual(r.status_code, 200, linea)
        self.assertEqual([o.get("linea") for o in rc._colas.get(cid, [])], lineas)
        self.assertEqual(Incidente.query.count(), 0)
        self.assertEqual(self.app.extensions.get("correos_enviados", []) and [c for c in self.app.extensions["correos_enviados"] if "Infracción" in c["asunto"]], [])

    def test_el_programa_descargado_no_filtra_comandos(self):
        r = self.c.get("/api/conector/programa")
        self.assertIn(f'filename="codigocamp-conector-v{rc.VERSION_CONECTOR}.py"', r.headers["Content-Disposition"])   # nunca choca con uno viejo
        self.assertEqual(self.c.get("/api/conector/").get_json()["archivo"], f"codigocamp-conector-v{rc.VERSION_CONECTOR}.py")
        texto = r.get_data(as_text=True)
        self.assertIn("REVISAR_COMANDO = None", texto)          # en el equipo de la persona no se filtran comandos
        self.assertNotIn("def revisar_comando", texto)
        self.assertNotIn("%SERVIDOR%", texto)
        compile(texto, "conector", "exec")

    def test_carpeta_del_equipo_y_git(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        self.equipo.post("/api/conector/agente/estado", json={"antivirus": {"nombre": "Microsoft Defender", "activo": True, "revisa": True}}, headers=auth)
        self.assertEqual(self.c.get("/api/conector/").get_json()["equipos"][0]["antivirus"]["nombre"], "Microsoft Defender")
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "listar", "ignorar": ["node_modules"]}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        o = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((o["tipo"], o["accion"], o["ignorar"]), ("fs", "listar", ["node_modules"]))
        self.equipo.post("/api/conector/agente/salida", json={"orden": o["id"], "fin": True, "codigo": 0, "datos": {"archivos": [{"ruta": "a.py", "tamano": 1, "modificado": 5}]}}, headers=auth)
        self.assertEqual(self.c.get(f"/api/conector/orden/{o['id']}").get_json()["datos"]["archivos"][0]["ruta"], "a.py")
        for cuerpo, estado in [({"accion": "formatear"}, 400), ({"accion": "git", "args": "status"}, 400), ({"accion": "escribir", "ruta": "x", "b64": "a" * (rc.MAX_ESCRIBIR + 1)}, 413),
                               ({"accion": "leer_varios", "rutas": ["a"] * 5001}, 400)]:
            self.assertEqual(self.c.post(f"/api/conector/{cid}/fs", json=cuerpo, headers=self.c.csrf).status_code, estado, cuerpo)
        self.assertEqual(self.c.post(f"/api/conector/{cid}/fs", json={"accion": "git", "args": ["status", "--porcelain=v1"]}, headers=self.c.csrf).status_code, 200)

    def test_cliente_http_hacia_el_equipo(self):
        """El cliente HTTP de Trabajo llega a la API que corre en el equipo: el servidor reenvía la petición al Conector."""
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "http", "metodo": "post", "url": "http://localhost:5000/api/x",
                        "cabeceras": [["Content-Type", "application/json"]], "cuerpo_b64": "e30=", "verificar": False}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        o = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((o["accion"], o["metodo"], o["url"], o["cabeceras"], o["cuerpo_b64"], o["verificar"]),
                         ("http", "POST", "http://localhost:5000/api/x", [["Content-Type", "application/json"]], "e30=", False))
        for cuerpo, estado in [({"accion": "http", "metodo": "TRACE", "url": "http://localhost/"}, 400), ({"accion": "http", "url": "file:///etc/passwd"}, 400),
                               ({"accion": "http", "url": "http://x/", "cabeceras": "malas"}, 400), ({"accion": "http", "url": "http://x/", "cuerpo_b64": "a" * 3_000_001}, 413)]:
            self.assertEqual(self.c.post(f"/api/conector/{cid}/fs", json=cuerpo, headers=self.c.csrf).status_code, estado, cuerpo)

    def test_sse_del_conector_usa_inicio_lectura_y_cierre_validados(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        sid = "flujoSSE0123456789"
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "http", "stream_action": "start", "stream_id": sid,
                         "metodo": "GET", "url": "http://localhost:5000/eventos"}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["accion"], orden["stream_action"], orden["stream_id"], orden["url"]),
                         ("http", "start", sid, "http://localhost:5000/eventos"))
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden["id"], "fin": True, "codigo": 0,
                           "datos": {"status": 200, "cabeceras": [["Content-Type", "text/event-stream"]]}}, headers=auth)
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "http", "stream_action": "poll", "stream_id": sid, "desde": 12},
                        headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["stream_action"], orden["stream_id"], orden["desde"]), ("poll", sid, 12))
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden["id"], "fin": True, "codigo": 0,
                           "datos": {"desde": 20, "datos_b64": "ZGF0YQ==", "fin": False}}, headers=auth)
        self.assertEqual(self.c.post(f"/api/conector/{cid}/fs",
                         json={"accion": "http", "stream_action": "close", "stream_id": sid}, headers=self.c.csrf).status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["stream_action"], orden["stream_id"]), ("close", sid))
        for datos in ({"stream_action": "poll", "stream_id": "../bad"}, {"stream_action": "poll", "stream_id": sid, "desde": -1}):
            self.assertEqual(self.c.post(f"/api/conector/{cid}/fs", json={"accion": "http", **datos}, headers=self.c.csrf).status_code, 400)

    def test_websocket_del_conector_reenvia_acciones_con_cursor_validado(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        sid = "flujoWS012345678901"
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "websocket", "stream_action": "start", "stream_id": sid,
                         "url": "ws://localhost:5000/socket", "protocolos": ["json"]}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["accion"], orden["stream_action"], orden["stream_id"], orden["url"], orden["protocolos"]),
                         ("websocket", "start", sid, "ws://localhost:5000/socket", ["json"]))
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden["id"], "fin": True, "codigo": 0,
                           "datos": {"conectado": True, "subprotocolo": "json"}}, headers=auth)
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "websocket", "stream_action": "send", "stream_id": sid, "texto": "hola"},
                        headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["stream_action"], orden["texto"]), ("send", "hola"))
        for datos, estado in [
            ({"stream_action": "start", "stream_id": sid, "url": "http://localhost/"}, 400),
            ({"stream_action": "start", "stream_id": sid, "url": "ws://usuario:clave@localhost/"}, 400),
            ({"stream_action": "start", "stream_id": sid, "url": "ws://localhost/#secreto"}, 400),
            ({"stream_action": "poll", "stream_id": sid, "desde": -1}, 400),
            ({"stream_action": "send", "stream_id": sid, "texto": "x" * (64 * 1024 + 1)}, 400),
        ]:
            r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "websocket", **datos}, headers=self.c.csrf)
            self.assertEqual(r.status_code, estado)

    def test_dap_del_conector_valida_sesion_y_reenvia_paquetes(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "dap", "stream_action": "list"}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["accion"], orden["stream_action"]), ("dap", "list"))
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden["id"], "fin": True, "codigo": 0,
                           "datos": {"adaptadores": [{"lenguaje": "python", "disponible": True}]}}, headers=auth)
        sid = "sesionDAP0123456789"
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "dap", "stream_action": "start", "stream_id": sid,
                         "lenguaje": "python", "ruta": "src/main.py", "cwd": "src", "args": ["uno"]}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["accion"], orden["stream_action"], orden["stream_id"], orden["lenguaje"], orden["ruta"], orden["cwd"], orden["args"]),
                         ("dap", "start", sid, "python", "src/main.py", "src", ["uno"]))
        self.equipo.post("/api/conector/agente/salida", json={"orden": orden["id"], "fin": True, "codigo": 0,
                           "datos": {"iniciado": True, "adaptador": "debugpy"}}, headers=auth)
        r = self.c.post(f"/api/conector/{cid}/fs", json={"accion": "dap", "stream_action": "send", "stream_id": sid,
                         "datos_b64": "YQ=="}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        orden = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((orden["stream_action"], orden["datos_b64"]), ("send", "YQ=="))
        for datos in (
            {"stream_action": "start", "stream_id": sid, "lenguaje": "python", "ruta": "../secreto.py"},
            {"stream_action": "start", "stream_id": sid, "lenguaje": "ruby", "ruta": "main.rb"},
            {"stream_action": "send", "stream_id": sid, "datos_b64": "no es base64"},
        ):
            self.assertEqual(self.c.post(f"/api/conector/{cid}/fs", json={"accion": "dap", **datos}, headers=self.c.csrf).status_code, 400)

    def test_terminal_real_del_equipo(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        r = self.c.post(f"/api/conector/{cid}/terminal", json={"cols": 120, "rows": 30}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 200)
        oid = r.get_json()["orden"]
        o = self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"][0]
        self.assertEqual((o["id"], o["tipo"], o["cols"], o["rows"]), (oid, "pty", 120, 30))
        # lo que escribes y el tamaño llegan al equipo
        self.assertEqual(self.c.post(f"/api/conector/orden/{oid}/entrada", json={"texto": "mkdir x\r"}, headers=self.c.csrf).status_code, 200)
        self.assertEqual(self.c.post(f"/api/conector/orden/{oid}/tam", json={"cols": 90, "rows": 20}, headers=self.c.csrf).status_code, 200)
        tipos = [x["tipo"] for x in self.equipo.get("/api/conector/agente/esperar", headers=auth).get_json()["ordenes"]]
        self.assertIn("entrada", tipos); self.assertIn("tam", tipos)
        # la salida es un búfer circular: con mucha salida se pierden los primeros bytes, no se corta la terminal
        rc.MAX_SALIDA, antes = 100, rc.MAX_SALIDA
        try:
            for i in range(5):
                self.equipo.post("/api/conector/agente/salida", json={"orden": oid, "texto": str(i) * 40}, headers=auth)
            r = self.c.get(f"/api/conector/orden/{oid}?desde=0").get_json()
            self.assertTrue(r["cortado"])
            self.assertTrue(r["texto"].endswith("4" * 40))
            r2 = self.c.get(f"/api/conector/orden/{oid}?desde={r['desde']}").get_json()
            self.assertEqual(r2["texto"], "")
        finally:
            rc.MAX_SALIDA = antes
        rc._visto[cid] = -1e9
        self.assertEqual(self.c.post(f"/api/conector/{cid}/terminal", json={}, headers=self.c.csrf).status_code, 409)

    def test_conector_viejo_usa_la_terminal_simple_y_se_puede_actualizar(self):
        token, cid = self.vincular()
        auth = {"Authorization": f"Bearer {token}"}
        self.equipo.get("/api/conector/agente/esperar", headers=auth)
        # un Conector anterior informa su antivirus pero no sabe abrir la terminal completa
        self.equipo.post("/api/conector/agente/estado", json={"antivirus": {"nombre": "Defender", "activo": True}}, headers=auth)
        eq = self.c.get("/api/conector/").get_json()["equipos"][0]
        self.assertEqual((eq["pty"], eq["version"], eq["version_actual"]), (False, 1, rc.VERSION_CONECTOR))
        r = self.c.post(f"/api/conector/{cid}/terminal", json={}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 426)
        self.assertTrue(r.get_json()["actualizar"])
        # se actualiza: pide la versión y el programa con su token
        self.assertEqual(self.equipo.get("/api/conector/agente/version", headers=auth).get_json()["version"], rc.VERSION_CONECTOR)
        prog = self.equipo.get("/api/conector/agente/programa", headers=auth).get_data(as_text=True)
        self.assertIn(f"VERSION_CONECTOR = {rc.VERSION_CONECTOR}", prog)
        self.assertIn("REVISAR_COMANDO = None", prog)
        self.assertEqual(self.equipo.get("/api/conector/agente/programa").status_code, 401)
        # el nuevo informa que trae la terminal completa
        self.equipo.post("/api/conector/agente/estado", json={"antivirus": {}, "version": rc.VERSION_CONECTOR, "capacidades": ["pty"]}, headers=auth)
        self.assertTrue(self.c.get("/api/conector/").get_json()["equipos"][0]["pty"])
        self.assertEqual(self.c.post(f"/api/conector/{cid}/terminal", json={}, headers=self.c.csrf).status_code, 200)

    def test_sin_conector_abierto_no_ejecuta(self):
        _, cid = self.vincular()
        rc._visto[cid] = -1e9   # el equipo dejó de preguntar hace mucho
        r = self.c.post(f"/api/conector/{cid}/ejecutar", json={"linea": "ls"}, headers=self.c.csrf)
        self.assertEqual(r.status_code, 409)
        self.assertIn("no está conectado", r.get_json()["error"])

    def test_solo_se_guarda_la_huella_del_token(self):
        token, cid = self.vincular()
        self.assertNotEqual(db.session.get(Conector, cid).token_hash, token)
        self.assertEqual(len(db.session.get(Conector, cid).token_hash), 64)




class ProgramaConectorTest(unittest.TestCase):
    """El programa que corre en el equipo nunca escribe fuera de la carpeta elegida."""
    def test_dentro_de_la_carpeta(self):
        import importlib.util, os
        from constantes import FRONTEND
        spec = importlib.util.spec_from_file_location("conector_prog", FRONTEND / "descargas" / "codigocamp-conector.py")
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(m.dentro(d, "src/app.py"), os.path.join(os.path.realpath(d), "src", "app.py"))
            self.assertIsNone(m.dentro(d, "../fuera.txt"))
            self.assertIsNone(m.dentro(d, "a/../../fuera.txt"))
            self.assertEqual(m.dentro(d, "/etc/passwd"), os.path.join(os.path.realpath(d), "etc", "passwd"))


if __name__ == "__main__":
    unittest.main()
