"""Panel: archivos de cada cuenta (ver y borrar) y papelera de virus."""
import unittest

from flask import g

from models import Incidente, WorkspaceFile, db
from tests.test_avisos_cuarentena import EICAR, AvisosTest

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


class AlmacenTest(unittest.TestCase):
    setUp, tearDown, _g, cliente, guardar = AvisosTest.setUp, AvisosTest.tearDown, AvisosTest._g, AvisosTest.cliente, AvisosTest.guardar

    def _uid(self):
        from models import User
        return User.query.filter_by(email="ana@example.com").one().id

    def borrar(self, c, url, datos):
        g.pop("_login_user", None)
        return c.delete(url, json=datos, headers=c.h)

    def test_papelera_lista_y_elimina_virus(self):
        r = self.guardar({"main.py": "print(1)", "eicar.txt": EICAR}).get_json()
        iid = r["bloqueados"][0]["incidente"]
        lista = self._g() or self.admin.get("/api/admin/papelera").get_json()["archivos"]
        self.assertEqual((len(lista), lista[0]["nombre"], lista[0]["incidente"]), (1, "eicar.txt", iid))
        self.assertEqual(self._g() or self.u.get("/api/admin/papelera").status_code, 404, "solo el administrador")
        r = self.borrar(self.admin, "/api/admin/papelera", {"todos": True})
        self.assertEqual(r.get_json()["eliminados"], 1)
        self.assertEqual(self._g() or self.admin.get("/api/admin/papelera").get_json()["archivos"], [])
        inc = db.session.get(Incidente, iid)
        db.session.refresh(inc)
        self.assertIsNone(inc.cuarentena, "el aviso se queda, sin archivo")

    def test_eliminar_virus_desde_el_aviso(self):
        iid = self.guardar({"eicar.txt": EICAR}).get_json()["bloqueados"][0]["incidente"]
        g.pop("_login_user", None)
        self.assertEqual(self.admin.delete(f"/api/admin/incidentes/{iid}/archivo", headers=self.admin.h).status_code, 200)
        aviso = (self._g() or self.admin.get("/api/admin/incidentes").get_json())["incidentes"][0]
        self.assertFalse(aviso["en_cuarentena"])

    def test_ver_y_borrar_archivos_de_la_cuenta(self):
        self.guardar({"index.html": "<h1>Hola</h1>", "css/estilo.css": "h1{color:red}"})
        r = self._g() or self.u.post("/api/trabajo/archivos/?nombre=foto.png", data=PNG, headers={**self.u.h, "Content-Type": "application/octet-stream"})
        self.assertIn(r.status_code, (200, 201), r.get_json())
        huella = r.get_json().get("hash") or WorkspaceFile.query.first().hash
        uid = self._uid()
        a = self._g() or self.admin.get(f"/api/admin/usuarios/{uid}/almacen").get_json()
        self.assertEqual({x["ruta"] for x in a["proyecto"]}, {"index.html", "css/estilo.css"})
        self.assertEqual(a["subidos"][0]["hash"], huella)
        texto = (self._g() or self.admin.get(f"/api/admin/usuarios/{uid}/almacen/ver?zona=proyecto&ref=index.html")).get_json()
        self.assertEqual(texto["texto"], "<h1>Hola</h1>")
        img = self._g() or self.admin.get(f"/api/admin/usuarios/{uid}/almacen/ver?zona=subido&ref={huella}")
        self.assertEqual((img.status_code, img.mimetype), (200, "image/png"))
        self.assertEqual(self.borrar(self.admin, f"/api/admin/usuarios/{uid}/almacen", {"zona": "proyecto", "refs": ["css/estilo.css"]}).get_json()["borrados"], 1)
        files = (self._g() or self.u.get("/api/trabajo/").get_json())["proyecto"]["files"]
        self.assertEqual(set(files), {"index.html"})
        self.assertEqual(self.borrar(self.admin, f"/api/admin/usuarios/{uid}/almacen", {"zona": "subido", "refs": [huella]}).get_json()["borrados"], 1)
        self.assertEqual(WorkspaceFile.query.count(), 0)
        # nada de salirse de la carpeta de la cuenta
        mal = self.borrar(self.admin, f"/api/admin/usuarios/{uid}/almacen", {"zona": "cuenta", "refs": ["../../etc/passwd"]})
        self.assertEqual(mal.get_json()["borrados"], 0)
        self.assertEqual(self._g() or self.u.get(f"/api/admin/usuarios/{uid}/almacen").status_code, 404)


class AlmacenGeneralTest(AlmacenTest):
    def test_lista_cuentas_con_lo_que_ocupan(self):
        self.guardar({"main.py": "print(1)"})
        g.pop("_login_user", None)
        r = self.admin.get("/api/admin/almacen").get_json()
        fila = next(c for c in r["cuentas"] if c["id"] == self._uid())
        self.assertGreater(fila["bytes"], 0)
        self.assertEqual(r["total"], sum(c["bytes"] for c in r["cuentas"]))
        g.pop("_login_user", None)
        self.assertEqual(self.u.get("/api/admin/almacen").status_code, 404, "solo el administrador")


class ExploradorCarpetaTest(AlmacenTest):
    def test_ver_y_borrar_en_la_carpeta(self):
        self.guardar({"main.py": "print(1)"})
        uid = str(self._uid())
        g.pop("_login_user", None)
        raiz = self.admin.get("/api/admin/almacen/explorar").get_json()
        self.assertIn(uid, [x["nombre"] for x in raiz["items"]])
        dentro = self.admin.get(f"/api/admin/almacen/explorar?ruta={uid}").get_json()
        proyecto = next(x for x in dentro["items"] if x["nombre"] == "proyecto.json")
        g.pop("_login_user", None)
        r = self.admin.get(f"/api/admin/almacen/archivo?ruta={proyecto['ruta']}")
        self.assertEqual(r.status_code, 200); self.assertIn(b"main.py", r.data)
        g.pop("_login_user", None)
        self.assertEqual(self.admin.get("/api/admin/almacen/explorar?ruta=../..").status_code, 400, "no se sale de la carpeta")
        self.assertEqual(self.borrar(self.admin, "/api/admin/almacen/archivo", {"rutas": [proyecto["ruta"]]}).get_json()["borrados"], 1)
        g.pop("_login_user", None)
        self.assertNotIn("proyecto.json", [x["nombre"] for x in self.admin.get(f"/api/admin/almacen/explorar?ruta={uid}").get_json()["items"]])
        self.assertEqual(self.borrar(self.admin, "/api/admin/almacen/archivo", {"rutas": [""]}).get_json()["borrados"], 0, "la raíz no se borra")
        g.pop("_login_user", None)
        self.assertEqual(self.u.get("/api/admin/almacen/explorar").status_code, 404, "solo el administrador")
