"""Programas que leen del teclado (input, scanf, Scanner…) se ejecutan de forma interactiva en el servidor."""
import shutil
import time
import unittest

import pytest

import utilidades
from app import create_app
from models import db
from servicios import ejecutor, sesiones_ejecucion as se


class EjecucionInteractivaTest(unittest.TestCase):
    def setUp(self):
        utilidades._RATE_LIMITS.clear()
        self.app = create_app({"TESTING": True, "SECRET_KEY": "x", "SQLALCHEMY_DATABASE_URI": "sqlite://", "SESSION_COOKIE_SECURE": False,
                               "GOOGLE_CLIENT_ID": "", "GOOGLE_CLIENT_SECRET": ""})
        self.ctx = self.app.app_context(); self.ctx.push(); db.create_all()
        self.c = self.app.test_client()
        self.c.get("/api/auth/me/")
        self.h = {"X-CSRFToken": self.c.get_cookie("csrftoken").value}
        self.c.post("/api/auth/register/", json={"nombre": "Ana", "email": "ana@example.com", "password": "Clave123"}, headers=self.h)

    def tearDown(self):
        db.session.remove(); db.drop_all(); db.engine.dispose(); self.ctx.pop()

    def salida_hasta(self, sid, desde, buscar, segundos=20):
        texto, limite = "", time.monotonic() + segundos
        while time.monotonic() < limite:
            r = self.c.get(f"/api/run/{sid}?desde={desde}").get_json()
            texto += r["texto"]; desde = r["desde"]
            if buscar in texto or r["fin"]:
                return texto, desde, r
            time.sleep(0.1)
        return texto, desde, r

    def conversar(self, lenguaje, codigo, intercambio):
        r = self.c.post("/api/run", json={"lenguaje": lenguaje, "codigo": codigo, "interactivo": True}, headers=self.h).get_json()
        self.assertIn("sesion", r, r)
        sid, desde = r["sesion"], 0
        for espera, escribir in intercambio:
            texto, desde, ult = self.salida_hasta(sid, desde, espera)
            self.assertIn(espera, texto, f"{lenguaje}: esperaba ver «{espera}» ANTES de escribir; salió {texto!r}")
            if escribir is not None:
                self.assertTrue(self.c.post(f"/api/run/{sid}/entrada", json={"texto": escribir + "\n"}, headers=self.h).get_json()["ok"])
        texto, desde, ult = self.salida_hasta(sid, desde, "\0")
        return ult

    @pytest.mark.skipif(not shutil.which("gcc"), reason="sin gcc")
    def test_c_muestra_la_pregunta_antes_de_leer(self):
        codigo = '#include <stdio.h>\nint main(){char n[40];int e;printf("Nombre: ");scanf("%39s",n);printf("Edad: ");scanf("%d",&e);printf("Hola %s, %d\\n",n,e);return 0;}'
        self.conversar("c", codigo, [("Nombre: ", "Ana"), ("Edad: ", "20"), ("Hola Ana, 20", None)])

    @pytest.mark.skipif(not (shutil.which("javac") and shutil.which("java")), reason="sin Java")
    def test_java_scanner(self):
        codigo = ('import java.util.Scanner;\npublic class Main { public static void main(String[] a) { Scanner sc = new Scanner(System.in);'
                  ' System.out.print("Número: "); int n = sc.nextInt(); System.out.println("Doble: " + (n * 2)); } }')
        self.conversar("java", codigo, [("Número: ", "21"), ("Doble: 42", None)])

    def test_detener_y_limites(self):
        if not shutil.which("gcc"):
            self.skipTest("sin gcc")
        codigo = '#include <stdio.h>\nint main(){int x; printf("? "); scanf("%d",&x); return 0;}'
        sids = [self.c.post("/api/run", json={"lenguaje": "c", "codigo": codigo, "interactivo": True}, headers=self.h).get_json().get("sesion") for _ in range(2)]
        self.assertTrue(all(sids))
        r = self.c.post("/api/run", json={"lenguaje": "c", "codigo": codigo, "interactivo": True}, headers=self.h)
        self.assertEqual(r.status_code, 400, "máximo 2 programas esperando datos por persona")
        for sid in sids:
            self.assertTrue(self.c.post(f"/api/run/{sid}/detener", json={}, headers=self.h).get_json()["ok"])
            texto, desde, ult = self.salida_hasta(sid, 0, "\0")
            self.assertTrue(ult["fin"])
        self.assertEqual(self.c.get("/api/run/no-existe?desde=0").status_code, 404)

    def test_sin_compilador_pide_los_datos_antes(self):
        viejo = ejecutor._hay
        ejecutor._hay = lambda *n: None
        try:
            r = self.c.post("/api/run", json={"lenguaje": "c", "codigo": "int main(){return 0;}", "interactivo": True}, headers=self.h).get_json()
            self.assertEqual(r, {"interactivo": False})
        finally:
            ejecutor._hay = viejo
