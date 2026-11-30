"""Equipos: miembros, repositorios Git alojados (con el Git de verdad por HTTP), tareas y solicitudes de cambio."""
import os
import shutil
import subprocess
import tempfile
import threading
import unittest

from flask import g
from werkzeug.serving import make_server

import utilidades
from app import create_app
from models import ActividadEquipo, User, db
from tests.test_enganche import Base


class EquiposTest(Base):
    def setUp(self):
        super().setUp()
        self.app.config["ALMACEN_ARCHIVOS"] = tempfile.mkdtemp()
        self.luis = self.cliente("luis@example.com", "Luis")
        self.luis_id = User.query.filter_by(email="luis@example.com").one().id

    def patch(self, c, url, datos):
        g.pop("_login_user", None)
        return c.patch(url, json=datos, headers=c.csrf)

    def borrar(self, c, url, datos=None):
        g.pop("_login_user", None)
        return c.delete(url, json=datos or {}, headers=c.csrf)

    def equipo_con_luis(self, rol="editor"):
        eid = self.post(self.ana, "/api/equipos/", {"nombre": "Los Pythonistas"}).get_json()["id"]
        r = self.post(self.ana, f"/api/equipos/{eid}/invitar", {"quien": "luis@example.com", "rol": rol})
        self.assertEqual(r.status_code, 201, r.get_json())
        inv = self.get(self.luis, "/api/equipos/").get_json()["invitaciones"]
        self.assertEqual(inv[0]["id"], eid)
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/responder", {"aceptar": True}).status_code, 200)
        return eid

    def test_equipo_miembros_y_permisos(self):
        eid = self.equipo_con_luis("lector")
        d = self.get(self.luis, f"/api/equipos/{eid}").get_json()
        self.assertEqual(d["mi_rol"], "lector")
        self.assertEqual(len(d["miembros"]), 2)
        # Un lector no crea repositorios; un extraño ni ve el equipo
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/repos", {"nombre": "x"}).status_code, 403)
        otro = self.cliente("eva@example.com", "Eva")
        self.assertEqual(self.get(otro, f"/api/equipos/{eid}").status_code, 404)
        # El dueño no puede salir sin pasar el equipo; se lo pasa a Luis
        self.assertEqual(self.borrar(self.ana, f"/api/equipos/{eid}/miembros/{self.uid}").status_code, 400)
        self.assertEqual(self.patch(self.ana, f"/api/equipos/{eid}/miembros/{self.luis_id}", {"rol": "dueno"}).status_code, 200)
        self.assertEqual(self.get(self.luis, f"/api/equipos/{eid}").get_json()["mi_rol"], "dueno")
        self.assertEqual(self.borrar(self.ana, f"/api/equipos/{eid}/miembros/{self.uid}").status_code, 200)
        self.assertEqual(self.get(self.ana, f"/api/equipos/{eid}").status_code, 404)

    def test_repo_tareas_y_solicitud_fusionada(self):
        from servicios import repos_equipo as R
        eid = self.equipo_con_luis()
        r = self.post(self.ana, f"/api/equipos/{eid}/repos", {"nombre": "mi app", "descripcion": "Tienda"})
        self.assertEqual(r.status_code, 201, r.get_json())
        repo = r.get_json()["repo"]
        self.assertEqual(repo["nombre"], "mi-app")
        self.assertTrue(repo["url"].endswith(f"/git/{eid}/mi-app.git"))
        d = self.get(self.luis, f"/api/equipos/{eid}/repos/{repo['id']}").get_json()
        self.assertEqual([e["nombre"] for e in d["entradas"]], ["README.md"])
        self.assertIn("Tienda", d["readme"]["texto"])
        # Una rama con un cambio (como si Luis hubiera hecho push)
        g_ = R.abrir(R.ruta_repo(self.app, eid, repo["id"]))
        from dulwich.objects import Blob, Tree
        base = g_[g_.refs[b"refs/heads/main"]]
        blob = Blob.from_string(b"print('hola')\n")
        arbol = Tree()
        for e in g_[base.tree].items():
            arbol.add(e.path, e.mode, e.sha)
        arbol.add(b"app.py", 0o100644, blob.id)
        g_.object_store.add_object(blob); g_.object_store.add_object(arbol)
        g_.refs[b"refs/heads/luis"] = R._commit(g_, arbol.id, [base.id], "Agrega app.py", b"Luis <luis@example.com>")
        # Solicitud de cambio
        s = self.post(self.luis, f"/api/equipos/{eid}/repos/{repo['id']}/solicitudes", {"origen": "luis", "titulo": "App"})
        self.assertEqual(s.status_code, 201, s.get_json())
        n = s.get_json()["solicitud"]["numero"]
        v = self.get(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}/solicitudes/{n}").get_json()
        self.assertEqual(v["comparacion"]["estado"], "directo")
        self.assertEqual(v["comparacion"]["cambios"][0]["ruta"], "app.py")
        self.assertIn("+print('hola')", v["comparacion"]["cambios"][0]["diff"])
        # Rama protegida: Luis no fusiona sin aprobación de otro
        self.patch(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}", {"protegida": True})
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/repos/{repo['id']}/solicitudes/{n}/fusionar").status_code, 409)
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/repos/{repo['id']}/solicitudes/{n}/aprobar").status_code, 400)  # la propia no
        self.assertEqual(self.post(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}/solicitudes/{n}/aprobar").status_code, 200)
        r = self.post(self.luis, f"/api/equipos/{eid}/repos/{repo['id']}/solicitudes/{n}/fusionar", {"borrar_rama": True})
        self.assertEqual(r.status_code, 200, r.get_json())
        d = self.get(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}").get_json()
        self.assertIn("app.py", [e["nombre"] for e in d["entradas"]])
        self.assertEqual([x["nombre"] for x in d["ramas"]], ["main"])
        # Commits y detalle
        cs = self.get(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}/commits").get_json()["commits"]
        self.assertEqual(cs[0]["titulo"], "Agrega app.py")
        det = self.get(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}/commits/{cs[0]['sha']}").get_json()
        self.assertEqual(det["cambios"][0]["tipo"], "nuevo")
        # Tareas
        t = self.post(self.ana, f"/api/equipos/{eid}/tareas", {"titulo": "Hacer el login", "asignado_id": self.luis_id, "etiqueta": "mejora"})
        self.assertEqual(t.status_code, 201)
        tid = t.get_json()["tarea"]["id"]
        self.assertEqual(self.patch(self.luis, f"/api/equipos/{eid}/tareas/{tid}", {"estado": "hecha"}).get_json()["tarea"]["estado"], "hecha")
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/tareas/{tid}/comentarios", {"texto": "Listo"}).status_code, 201)
        act = self.get(self.ana, f"/api/equipos/{eid}/actividad").get_json()["actividad"]
        self.assertTrue(any("fusionó" in a["texto"] for a in act))
        self.assertTrue(any("terminó la tarea" in a["texto"] for a in act))
        # Zip
        z = self.get(self.ana, f"/api/equipos/{eid}/repos/{repo['id']}/zip")
        self.assertEqual(z.status_code, 200)
        self.assertEqual(z.data[:2], b"PK")

    def test_conflicto_no_se_fusiona(self):
        from servicios import repos_equipo as R
        from dulwich.objects import Blob, Tree
        eid = self.post(self.ana, "/api/equipos/", {"nombre": "Solo"}).get_json()["id"]
        rid = self.post(self.ana, f"/api/equipos/{eid}/repos", {"nombre": "web"}).get_json()["repo"]["id"]
        g_ = R.abrir(R.ruta_repo(self.app, eid, rid))
        base = g_.refs[b"refs/heads/main"]

        def commit(padre, texto, rama):
            b = Blob.from_string(texto.encode()); t = Tree(); t.add(b"README.md", 0o100644, b.id)
            g_.object_store.add_object(b); g_.object_store.add_object(t)
            g_.refs[b"refs/heads/" + rama] = R._commit(g_, t.id, [padre], texto, b"Ana <a@a.co>")
        commit(base, "uno", b"main")
        commit(base, "dos", b"otra")
        n = self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/solicitudes", {"origen": "otra"}).get_json()["solicitud"]["numero"]
        v = self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}/solicitudes/{n}").get_json()
        self.assertEqual(v["comparacion"]["estado"], "conflictos")
        self.assertEqual(v["comparacion"]["conflictos"], ["README.md"])
        self.assertFalse(v["puede_fusionar"])

    def test_claves_git(self):
        r = self.post(self.ana, "/api/equipos/claves", {"nombre": "PC casa"})
        self.assertEqual(r.status_code, 201)
        self.assertTrue(r.get_json()["clave"].startswith("ccg_"))
        lista = self.get(self.ana, "/api/equipos/claves").get_json()["claves"]
        self.assertEqual(lista[0]["nombre"], "PC casa")
        self.assertNotIn("clave", lista[0])


@unittest.skipUnless(shutil.which("git"), "Git no está instalado")
class GitDeVerdadTest(unittest.TestCase):
    """Clonar, enviar y la rama protegida con el Git de la terminal, contra un servidor de verdad."""

    def setUp(self):
        utilidades._RATE_LIMITS.clear()
        self.tmp = tempfile.mkdtemp()
        self.app = create_app({"TESTING": True, "SECRET_KEY": "x", "SQLALCHEMY_DATABASE_URI": f"sqlite:///{self.tmp}/bd.db",
                               "SESSION_COOKIE_SECURE": False, "ALMACEN_ARCHIVOS": f"{self.tmp}/almacen"})
        with self.app.app_context():
            db.create_all()
        self.servidor = make_server("127.0.0.1", 0, self.app, threaded=True)
        self.puerto = self.servidor.server_port
        threading.Thread(target=self.servidor.serve_forever, daemon=True).start()
        self.c = self.app.test_client()
        self.c.get("/api/auth/me/")
        self.h = {"X-CSRFToken": self.c.get_cookie("csrftoken").value}
        self.c.post("/api/auth/register/", json={"nombre": "Ana", "email": "ana@example.com", "password": "Clave123"}, headers=self.h)

    def tearDown(self):
        self.servidor.shutdown()
        with self.app.app_context():
            db.session.remove(); db.engine.dispose()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def git(self, *args, cwd=None, ok=True):
        env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_AUTHOR_NAME": "Ana", "GIT_AUTHOR_EMAIL": "ana@example.com",
               "GIT_COMMITTER_NAME": "Ana", "GIT_COMMITTER_EMAIL": "ana@example.com", "HOME": self.tmp}
        r = subprocess.run(["git", *args], cwd=cwd or self.tmp, env=env, capture_output=True, text=True, timeout=60)
        if ok:
            self.assertEqual(r.returncode, 0, r.stderr)
        return r

    def test_clonar_enviar_y_proteger(self):
        eid = self.c.post("/api/equipos/", json={"nombre": "Equipo"}, headers=self.h).get_json()["id"]
        rid = self.c.post(f"/api/equipos/{eid}/repos", json={"nombre": "app"}, headers=self.h).get_json()["repo"]["id"]
        clave = self.c.post("/api/equipos/claves", json={}, headers=self.h).get_json()["clave"]
        url = f"http://127.0.0.1:{self.puerto}/git/{eid}/app.git"
        # Sin clave: pide usuario y contraseña (401)
        r = self.git("clone", url, "sin", ok=False)
        self.assertNotEqual(r.returncode, 0)
        con = url.replace("http://", f"http://ana%40example.com:{clave}@")
        self.git("clone", con, "copia")
        dest = os.path.join(self.tmp, "copia")
        self.assertTrue(os.path.exists(os.path.join(dest, "README.md")))
        with open(os.path.join(dest, "app.py"), "w") as f:
            f.write("print('hola')\n")
        self.git("add", ".", cwd=dest)
        self.git("commit", "-m", "Primera versión", cwd=dest)
        self.git("push", "origin", "main", cwd=dest)
        with self.app.app_context():
            textos = [a.texto for a in ActividadEquipo.query.all()]
        self.assertTrue(any("envió 1 commit a main" in t for t in textos), textos)
        # Rama protegida: push directo a main rechazado con mensaje claro; una rama nueva sí entra
        self.c.patch(f"/api/equipos/{eid}/repos/{rid}", json={"protegida": True}, headers=self.h)
        # (el dueño puede; probamos con un editor)
        c2 = self.app.test_client(); c2.get("/api/auth/me/"); h2 = {"X-CSRFToken": c2.get_cookie("csrftoken").value}
        c2.post("/api/auth/register/", json={"nombre": "Luis", "email": "luis@example.com", "password": "Clave123"}, headers=h2)
        self.c.post(f"/api/equipos/{eid}/invitar", json={"quien": "luis@example.com"}, headers=self.h)
        c2.post(f"/api/equipos/{eid}/responder", json={"aceptar": True}, headers=h2)
        clave2 = c2.post("/api/equipos/claves", json={}, headers=h2).get_json()["clave"]
        self.git("remote", "set-url", "origin", url.replace("http://", f"http://luis:{clave2}@"), cwd=dest)
        with open(os.path.join(dest, "app.py"), "a") as f:
            f.write("print('chao')\n")
        self.git("commit", "-am", "Otro cambio", cwd=dest)
        r = self.git("push", "origin", "main", cwd=dest, ok=False)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("protegida", r.stderr)
        self.git("switch", "-c", "cambio-luis", cwd=dest)
        self.git("push", "-u", "origin", "cambio-luis", cwd=dest)
        ramas = [x["nombre"] for x in c2.get(f"/api/equipos/{eid}/repos/{rid}").get_json()["ramas"]]
        self.assertIn("cambio-luis", ramas)
        # Clonar desde el navegador pasa por /api/git/<este servidor>/… con la sesión
        r = c2.get(f"/api/git/localhost/git/{eid}/app.git/info/refs?service=git-upload-pack", headers={"Host": "localhost"})
        self.assertEqual(r.status_code, 200)
        self.assertIn(b"refs/heads/main", r.data)


class SubirTest(EquiposTest):
    def test_subir_archivos_y_reemplazar(self):
        import base64
        eid = self.post(self.ana, "/api/equipos/", {"nombre": "Subir"}).get_json()["id"]
        rid = self.post(self.ana, f"/api/equipos/{eid}/repos", {"nombre": "web", "readme": False}).get_json()["repo"]["id"]
        d = self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}").get_json()
        self.assertTrue(d["vacio"])
        r = self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/subir", {"archivos": {"index.html": "<h1>Hola</h1>", "css/a.css": "body{}",
                                                                                     "logo.png": {"b64": base64.b64encode(b"\x89PNG\x00\x01").decode()}}, "reemplazar": True})
        self.assertEqual(r.status_code, 200, r.get_json())
        d = self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}").get_json()
        self.assertEqual([e["nombre"] for e in d["entradas"]], ["css", "index.html", "logo.png"])
        self.assertTrue(self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}/archivo?ruta=logo.png").get_json()["binario"])
        # Agregar uno sin borrar los demás; luego reemplazar todo
        self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/subir", {"archivos": {"app.js": "1"}})
        self.assertEqual(len(self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}").get_json()["entradas"]), 4)
        self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/subir", {"archivos": {"solo.txt": "x"}, "reemplazar": True})
        self.assertEqual([e["nombre"] for e in self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}").get_json()["entradas"]], ["solo.txt"])
        # Sin cambios: avisa
        self.assertEqual(self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/subir", {"archivos": {"solo.txt": "x"}, "reemplazar": True}).status_code, 400)
        # A una rama nueva
        r = self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/subir", {"archivos": {"b.txt": "b"}, "rama": "nueva"})
        self.assertEqual(r.get_json()["rama"], "nueva")
        self.assertEqual(len(self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}?rama=nueva").get_json()["entradas"]), 2)


class EspacioEnTrabajoTest(EquiposTest):
    """El repositorio se abre DENTRO de Trabajo (misma interfaz) y se envía con un commit; chat del equipo."""

    def test_abrir_enviar_choque_y_borrar(self):
        eid = self.equipo_con_luis()
        rid = self.post(self.ana, f"/api/equipos/{eid}/repos", {"nombre": "web"}).get_json()["repo"]["id"]
        self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/subir", {"archivos": {"index.html": "<h1>Hola</h1>", "src/app.py": "print(1)\n"}})
        d = self.get(self.luis, f"/api/equipos/{eid}/repos/{rid}/espacio").get_json()
        self.assertIn("src/app.py", d["archivos"])
        self.assertEqual(d["archivos"]["src/app.py"], "print(1)\n")
        self.assertEqual(d["equipo"]["nombre"], "Los Pythonistas")
        base = d["sha"]
        # Luis cambia app.py y borra el README
        r = self.post(self.luis, f"/api/equipos/{eid}/repos/{rid}/enviar", {"base": base, "rama": d["rama"], "mensaje": "Arreglo",
                                                                         "cambios": {"src/app.py": "print(2)\n"}, "borrados": ["README.md"]})
        self.assertEqual(r.status_code, 200, r.get_json())
        d2 = self.get(self.ana, f"/api/equipos/{eid}/repos/{rid}/espacio").get_json()
        self.assertEqual(d2["archivos"]["src/app.py"], "print(2)\n")
        self.assertNotIn("README.md", d2["archivos"])
        # Ana trabajaba desde la versión vieja y toca el mismo archivo: choque (409) con la lista
        r = self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/enviar", {"base": base, "cambios": {"src/app.py": "print(3)\n"}})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.get_json()["choques"], ["src/app.py"])
        # Otro archivo distinto sí entra aunque su copia sea vieja
        self.assertEqual(self.post(self.ana, f"/api/equipos/{eid}/repos/{rid}/enviar", {"base": base, "cambios": {"nuevo.txt": "x"}}).status_code, 200)
        # A una rama nueva: arranca con lo de la principal
        r = self.post(self.luis, f"/api/equipos/{eid}/repos/{rid}/enviar", {"rama": "luis/arreglo", "cambios": {"b.txt": "b"}})
        self.assertEqual(r.get_json()["rama"], "luis/arreglo")
        d3 = self.get(self.luis, f"/api/equipos/{eid}/repos/{rid}/espacio?rama=luis/arreglo").get_json()
        self.assertIn("index.html", d3["archivos"])
        self.assertIn("b.txt", d3["archivos"])

    def test_lector_no_envia_y_extrano_no_ve(self):
        eid = self.equipo_con_luis("lector")
        rid = self.post(self.ana, f"/api/equipos/{eid}/repos", {"nombre": "web"}).get_json()["repo"]["id"]
        self.assertEqual(self.get(self.luis, f"/api/equipos/{eid}/repos/{rid}/espacio").status_code, 200)
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/repos/{rid}/enviar", {"cambios": {"a": "b"}}).status_code, 403)
        otro = self.cliente("eva@example.com", "Eva")
        self.assertEqual(self.get(otro, f"/api/equipos/{eid}/repos/{rid}/espacio").status_code, 404)
        self.assertEqual(self.get(otro, f"/api/equipos/{eid}/chat").status_code, 404)

    def test_chat_del_equipo_y_quien_esta(self):
        eid = self.equipo_con_luis()
        r = self.post(self.luis, f"/api/equipos/{eid}/chat", {"texto": "¿Reviso el login?", "datos": {"archivo": "app.py"}})
        self.assertEqual(r.status_code, 201)
        d = self.get(self.ana, f"/api/equipos/{eid}/chat?repo=web&archivo=index.html").get_json()
        self.assertEqual(d["mensajes"][-1]["texto"], "¿Reviso el login?")
        self.assertEqual(d["mensajes"][-1]["datos"]["archivo"], "app.py")
        self.assertEqual(d["mensajes"][-1]["autor"]["nombre"], "Luis")
        self.assertIn("index.html", [p["archivo"] for p in d["en_linea"]])
        ultimo = d["mensajes"][-1]["id"]
        self.assertEqual(self.get(self.ana, f"/api/equipos/{eid}/chat?desde={ultimo}").get_json()["mensajes"], [])
        self.assertEqual(self.post(self.luis, f"/api/equipos/{eid}/chat", {"texto": "  "}).status_code, 400)
