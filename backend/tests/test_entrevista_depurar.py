"""Pruebas de software en la entrevista: el código «del compañero» corre pero FALLA alguna prueba (en Python y en JS),
y la entrevista lo incluye como un proceso real (QA siempre depura; las técnicas largas tienen escribir + depurar)."""
from servicios import depurar as DP
from servicios import entrevistas as E
from servicios import katas as kt
from tests.test_enganche import Base


class DepurarTest(Base):
    def test_cada_codigo_malo_corre_pero_falla(self):
        from rutas.entrevistas import _correr_kata
        with self.app.app_context():
            for clave, d in DP.DEPURAR.items():
                self.assertIn(clave, kt.POR_CLAVE)
                for lenguaje in ("python", "javascript"):
                    r, err = _correr_kata(clave, lenguaje, d[lenguaje], False)
                    self.assertIsNone(err, f"{clave}/{lenguaje}")
                    self.assertLess(r["pasan"], r["total"], f"{clave}/{lenguaje}: el código con errores no debería pasar todo")
                    self.assertTrue(d["errores"])

    def test_niveles_validos(self):
        for claves in DP.POR_NIVEL.values():
            for c in claves:
                self.assertIn(c, DP.DEPURAR)

    def test_planes_reales(self):
        for semilla in range(12):
            qa = E.armar_plan("qa", 1, "completa", "normal", semilla=semilla)
            self.assertTrue(any(q.get("depurar") for q in qa), "QA siempre tiene prueba de software")
            tec = E.armar_plan("backend", 1, "tecnica", "normal", semilla=semilla)
            self.assertTrue(any(q.get("depurar") for q in tec) and any(q["tipo"] == "codigo" and not q.get("depurar") for q in tec))
            comp = E.armar_plan("backend", 1, "completa", "normal", semilla=semilla)
            self.assertTrue(any(q["tipo"] == "codigo" for q in comp), "en desarrollo hay prueba técnica por defecto")
            self.assertFalse(any(q["tipo"] == "codigo" for q in E.armar_plan("backend", 1, "completa", "normal", semilla=semilla, codigo=False)))
            self.assertFalse(any(q["tipo"] == "codigo" for q in E.armar_plan("backend", 1, "rrhh", "normal", semilla=semilla)))
            self.assertFalse(any(q["tipo"] == "codigo" for q in E.armar_plan("soporte", 1, "completa", "normal", semilla=semilla)))
            ids = [q["id"] for q in tec]
            self.assertEqual(len(ids), len(set(ids)))
            katas = [q["kata"] for q in tec if q["tipo"] == "codigo"]
            self.assertEqual(len(katas), len(set(katas)), "no repite la misma kata")


class DepurarEnVivoTest(Base):
    def test_probar_muestra_el_fallo(self):
        """En la prueba de software, «Probar» corre toda la batería y el código del compañero muestra al menos un ❌."""
        from rutas.entrevistas import _correr_kata
        with self.app.app_context():
            for clave, d in DP.DEPURAR.items():
                for lenguaje in ("python", "javascript"):
                    r, _ = _correr_kata(clave, lenguaje, d[lenguaje], True, todas_visibles=True)
                    self.assertTrue(any(not x["ok"] for x in r["ejemplos"]) or r["pasan"] < r["total"], f"{clave}/{lenguaje}")
                    self.assertEqual(len(r["ejemplos"]), r["total"])
