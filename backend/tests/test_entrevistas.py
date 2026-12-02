"""Entrevistas de trabajo simuladas con Codi (sin IA en las pruebas: banco de preguntas + evaluación local)."""
import utilidades
from tests.test_enganche import Base
from tests.test_practica_completa import JS

BUENA = ("Cuando estaba en el SENA trabajé en un proyecto de inventario con Flask y MySQL. Me encargué de la base de datos y de "
         "la API. Hubo un desacuerdo con un compañero sobre el diseño; lo escuché, hablamos, propuse hacer una prueba pequeña "
         "y llegamos a un acuerdo. Entregamos a tiempo, el resultado funcionó y aprendí a comunicarme mejor con el equipo, "
         "a usar Git con ramas y a documentar lo que hago.")


class BaseEntrevista(Base):
    """Arranque común (sin pruebas propias)."""
    def setUp(self):
        super().setUp()
        import rutas.entrevistas as re_
        import rutas.practica as rp
        self._l = (utilidades.too_many, re_.too_many, rp.too_many)
        utilidades.too_many = re_.too_many = rp.too_many = lambda *a, **k: False
        self.app.config["GEMINI_API_KEY"] = ""     # sin IA: el banco y la evaluación local

    def tearDown(self):
        import rutas.entrevistas as re_
        import rutas.practica as rp
        utilidades.too_many, re_.too_many, rp.too_many = self._l
        super().tearDown()

    def crear(self, **kw):
        datos = {"rol": "backend", "nivel": 1, "tipo": "completa", "duracion": "normal", **kw}
        return self.post(self.ana, "/api/entrevistas/", datos)


class EntrevistasTest(BaseEntrevista):

    def test_opciones(self):
        d = self.get(self.ana, "/api/entrevistas/opciones").get_json()
        self.assertEqual(len(d["roles"]), 10)
        self.assertIn("soporte", [r["clave"] for r in d["roles"]])
        self.assertTrue(d["cupo"]["premium"], "con Premium apagado todos tienen todo")
        self.assertFalse(d["ia"])

    def test_entrevista_completa_con_codigo_e_informe(self):
        r = self.crear(codigo=True)
        self.assertEqual(r.status_code, 201, r.get_json())
        e = r.get_json()["entrevista"]
        self.assertIn("Codi", e["transicion"])
        self.assertIn("CódigoCamp Labs", e["transicion"], "Codi presenta la empresa de práctica")
        self.assertIn("CodiPay", e["transicion"])
        self.assertEqual(e["pregunta"]["tipo"], "rompehielo")
        self.assertTrue(e["con_codigo"])
        from models import Entrevista, db
        ids = [q["id"] for q in db.session.get(Entrevista, e["id"]).plan]
        for fase in ("rompehielo", "presentacion", "proyecto", "salario", "disponibilidad", "cierre"):
            self.assertIn(fase, ids, "es una entrevista de verdad, no solo código")
        eid = e["id"]
        vistas = 0
        while e["estado"] == "en_curso":
            q = e["pregunta"]
            vistas += 1
            if q["tipo"] == "codigo":
                k = q["kata"]
                # Probar ejemplos primero (con un error) y luego entregar la buena
                p = self.post(self.ana, f"/api/entrevistas/{eid}/probar", {"lenguaje": "python", "codigo": "def x(): pass"}).get_json()
                self.assertEqual(p["pasan"], 0)
                r = self.post(self.ana, f"/api/entrevistas/{eid}/responder", {"lenguaje": "javascript", "codigo": JS[k["clave"]], "segundos": 300})
            else:
                r = self.post(self.ana, f"/api/entrevistas/{eid}/responder", {"texto": BUENA, "segundos": 90})
            self.assertEqual(r.status_code, 200, r.get_json())
            e = r.get_json()["entrevista"]
            self.assertLess(vistas, 20)
        inf = e["informe"]
        self.assertIn("siguientes pasos", e["transicion"])
        self.assertEqual(e["estado"], "terminada")
        self.assertIn("palabras_promedio", inf["comunicacion"])
        self.assertTrue(0 <= inf["puntaje"] <= 100)
        self.assertIn(inf["veredicto"], ("contratado", "segunda", "casi", "aun_no"))
        cod = [p for p in inf["preguntas"] if p["tipo"] == "codigo"]
        self.assertEqual(len(cod), 1)
        self.assertGreaterEqual(cod[0]["puntaje"], 90, "el código correcto pasa todas las pruebas ocultas")
        self.assertTrue(all(p["modelo"] for p in inf["preguntas"] if p["tipo"] not in ("codigo",)))
        self.assertIsNotNone(inf["competencias"]["codigo"])
        hist = self.get(self.ana, "/api/entrevistas/opciones").get_json()
        self.assertEqual(hist["historial"][0]["puntaje"], inf["puntaje"])
        # Ya terminada: no se puede seguir respondiendo
        self.assertEqual(self.post(self.ana, f"/api/entrevistas/{eid}/responder", {"texto": "x"}).status_code, 400)

    def test_respuestas_flojas_bajan_la_nota_y_codi_repregunta(self):
        e = self.crear(rol="soporte", tipo="rrhh", duracion="corta").get_json()["entrevista"]
        eid = e["id"]
        self.assertFalse(e["con_codigo"], "recursos humanos no lleva código")
        self.post(self.ana, f"/api/entrevistas/{eid}/responder", {"texto": "Bien, gracias, ¿y tú?"})
        r = self.post(self.ana, f"/api/entrevistas/{eid}/responder", {"texto": "no sé"}).get_json()["entrevista"]
        self.assertEqual(r["pregunta"]["tipo"], "repregunta", "con una respuesta floja Codi vuelve a preguntar")
        while r["estado"] == "en_curso":
            r = self.post(self.ana, f"/api/entrevistas/{eid}/responder", {"saltar": True}).get_json()["entrevista"]
        self.assertLess(r["informe"]["puntaje"], 40)
        self.assertEqual(r["informe"]["veredicto"], "aun_no")

    def test_terminar_antes_y_otra_persona_no_la_ve(self):
        e = self.crear(duracion="corta").get_json()["entrevista"]
        self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": BUENA})
        d = self.post(self.ana, f"/api/entrevistas/{e['id']}/terminar").get_json()["entrevista"]
        self.assertEqual(d["estado"], "terminada")
        self.assertTrue(any("No llegaste" in " ".join([p["comentario"]]) for p in d["informe"]["preguntas"]))
        otro = self.cliente("eva@example.com", "Eva")
        self.assertEqual(self.get(otro, f"/api/entrevistas/{e['id']}").status_code, 404)

    def test_gratis_una_por_semana_premium_sin_limite(self):
        from models import db
        from servicios import premium as P
        P.poner_ajuste("premium_activo", True)
        db.session.commit()
        self.assertEqual(self.crear().status_code, 201)
        r = self.crear()
        self.assertEqual(r.status_code, 402)
        self.assertIn("Premium", r.get_json()["error"])
        p = __import__("models").Profile.query.filter_by(usuario_id=self.uid).first()
        P.dar_dias(p, 30)
        db.session.commit()
        self.assertEqual(self.crear().status_code, 201)


class EntrevistaConIATest(EntrevistasTest):
    def setUp(self):
        super().setUp()
        import json
        import rutas.tutor as tutor
        self.app.config["GEMINI_API_KEY"] = "falsa"
        self._ia = tutor._texto_gemini
        self.llamadas = []

        def falsa(prompt, sistema, **kw):
            self.llamadas.append(prompt[:40])
            if "preguntas técnicas" in prompt:
                return "```json\n" + json.dumps([{"texto": "¿Cómo usarías Django REST Framework para crear una API de pedidos?", "claves": ["serializer", "viewset", "router"],
                                                  "modelo": "Con serializers, viewsets y routers.", "consejo": "Menciona permisos."}]) + "\n```"
            if "repregunta" in prompt:
                return '{"repreguntar": true, "pregunta": "¿Y qué harías diferente hoy?"}'
            return json.dumps({"puntaje": 77, "resumen": "Buen candidato.", "fortalezas": ["Claro"], "mejoras": ["Más ejemplos"],
                               "competencias": {"comunicacion": 80, "tecnica": 70, "problemas": 75, "codigo": None, "actitud": 85},
                               "preguntas": [{"puntaje": 80, "comentario": "Bien", "mejor_respuesta": "Así"}]})
        tutor._texto_gemini = falsa

    def tearDown(self):
        import rutas.tutor as tutor
        tutor._texto_gemini = self._ia
        super().tearDown()

    def test_opciones(self):
        self.assertTrue(self.get(self.ana, "/api/entrevistas/opciones").get_json()["ia"])

    def test_vacante_repregunta_e_informe_ia(self):
        e = self.crear(rol="backend", tipo="tecnica", duracion="corta", tecnologias=["Django"], vacante="Buscamos junior con Django y PostgreSQL").get_json()["entrevista"]
        self.assertTrue(e["con_ia"])
        from models import Entrevista, db
        plan = db.session.get(Entrevista, e["id"]).plan
        self.assertTrue(any("Django REST" in q["texto"] for q in plan), "la pregunta se adaptó a la vacante")
        self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": "¡Muy bien, gracias!"})
        r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": "Soy Ana."}).get_json()["entrevista"]
        self.assertEqual(r["pregunta"]["texto"], "¿Y qué harías diferente hoy?")
        d = self.post(self.ana, f"/api/entrevistas/{e['id']}/terminar").get_json()["entrevista"]
        self.assertEqual(d["informe"]["puntaje"], 77)
        self.assertTrue(d["informe"]["ia"])
        self.assertEqual(d["informe"]["resumen"], "Buen candidato.")
        self.assertEqual(d["informe"]["veredicto"], "segunda")


class ComunicacionTest(EntrevistasTest):
    def test_muletillas_salario_y_completa_sin_codigo_por_defecto(self):
        from servicios import entrevistas as E
        c = E.comunicacion([{"tipo": "conductual", "respuesta": "Eh, pues, o sea, este proyecto pues lo hice, eh, digamos que bien", "segundos": 40}])
        self.assertGreaterEqual(c["muletillas"]["pues"], 2)
        sal = next(q for q in E.CONDICIONES if q["id"] == "salario")
        self.assertLessEqual(E.evaluar_respuesta(sal, "Lo que me quieran pagar está bien")["puntaje"], 30)
        self.assertGreater(E.evaluar_respuesta(sal, "Investigué el mercado y mi aspiración está en un rango entre 2.000.000 y 2.500.000, negociable según los beneficios")["puntaje"], 70)
        e = self.crear().get_json()["entrevista"]
        self.assertTrue(e["con_codigo"], "como en un proceso real, el cargo de desarrollo trae prueba técnica por defecto")


class BorrarEntrevistasTest(EntrevistasTest):
    def test_borrar_una_y_todas_sin_saltar_el_limite(self):
        from models import Entrevista
        e = self.crear().get_json()["entrevista"]
        from flask import g
        g.pop("_login_user", None)
        r = self.ana.delete(f"/api/entrevistas/{e['id']}", headers=self.ana.csrf)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.get(self.ana, f"/api/entrevistas/{e['id']}").status_code, 404)
        op = self.get(self.ana, "/api/entrevistas/opciones").get_json()
        self.assertEqual(op["historial"], [], "ya no aparece en el historial")
        from models import db
        db.session.expire_all()
        fila = db.session.get(Entrevista, e["id"])
        self.assertTrue(fila.borrada)
        self.assertEqual(fila.respuestas, [])
        self.assertEqual(fila.plan, [])
        if not op["cupo"]["premium"]:
            self.assertEqual(op["cupo"]["restantes"], 0, "borrar no devuelve la entrevista gratis de la semana")
            self.assertEqual(self.crear().status_code, 402)
        g.pop("_login_user", None)
        r = self.ana.delete("/api/entrevistas/", headers=self.ana.csrf)
        self.assertEqual(r.status_code, 200)


class CodiEscuchaTest(BaseEntrevista):
    """Codi reacciona a lo que dijiste (también si viene del dictado por voz) con el modelo rápido."""
    def setUp(self):
        super().setUp()
        import rutas.tutor as tutor
        self.app.config["GEMINI_API_KEY"] = "falsa"
        self._ia = tutor._texto_gemini
        self.vistos = []

        def falsa(prompt, sistema, **kw):
            self.vistos.append((prompt, kw))
            if "dictado por voz" in prompt:
                return '{"reaccion": "Qué bien que hayas usado Django en tu proyecto de pedidos.", "repreguntar": false, "pregunta": ""}'
            return "{}"
        tutor._texto_gemini = falsa

    def tearDown(self):
        import rutas.tutor as tutor
        tutor._texto_gemini = self._ia
        super().tearDown()

    def test_reacciona_a_lo_que_dijiste(self):
        e = self.crear(rol="backend", tipo="completa", duracion="corta").get_json()["entrevista"]
        r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": "bien gracias hice un proyecto de pedidos con jango"}).get_json()["entrevista"]
        self.assertIn("Django", r["transicion"])
        prompt, kw = next(x for x in self.vistos if "dictado por voz" in x[0])
        self.assertTrue(kw.get("rapido"), "usa el modelo rápido para no hacer esperar")
        self.assertIn("jango", prompt)


class CierreEntrevistaTest(BaseEntrevista):
    """Al final, cuando TÚ le preguntas a la empresa, el entrevistador te responde y luego se despide bien."""

    def _hasta_cierre(self):
        e = self.crear(duracion="corta").get_json()["entrevista"]
        for _ in range(25):
            if e["pregunta"].get("cierre"):
                return e
            r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": BUENA, "segundos": 60})
            e = r.get_json()["entrevista"]
        self.fail("no llegó al cierre")

    def test_responde_tus_preguntas_y_te_deja_preguntar_mas(self):
        e = self._hasta_cierre()
        r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder",
                      {"texto": "Sí, ¿cómo es un día normal en el cargo? ¿y cuáles son los siguientes pasos?"}).get_json()["entrevista"]
        self.assertEqual(r["estado"], "en_curso", "no se despide sin responder")
        self.assertIn("reunión corta", r["transicion"])
        self.assertIn("siguientes pasos", r["transicion"])
        self.assertTrue(r["pregunta"]["cierre"])
        self.assertIn("pregunta", r["pregunta"]["texto"].lower() + "duda saber")
        r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": "¿Trabajan remoto?"}).get_json()["entrevista"]
        self.assertIn("híbrida", r["transicion"])
        r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": "No, todo claro. ¡Muchas gracias!"}).get_json()["entrevista"]
        self.assertEqual(r["estado"], "terminada")
        nombre = r["entrevistador"]["nombre"]
        self.assertIn(f"Te saluda {nombre}", r["transicion"])
        self.assertIn("siguientes pasos", r["transicion"])
        cierre = next(p for p in r["informe"]["preguntas"] if p["tipo"] == "cierre")
        self.assertGreaterEqual(cierre["puntaje"], 70)

    def test_sin_preguntas_se_despide(self):
        e = self._hasta_cierre()
        r = self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": "No, ninguna"}).get_json()["entrevista"]
        self.assertEqual(r["estado"], "terminada")
        self.assertIn("Muchas gracias por tu tiempo", r["transicion"])

    def test_banco_local(self):
        from servicios import entrevistas as E
        self.assertIn("recursos humanos", E.responder_candidato_local("¿cuál es el salario?"))
        self.assertIn("mentor", E.responder_candidato_local("¿tienen acompañamiento para los nuevos?"))
        self.assertTrue(E.no_mas_preguntas("no, gracias"))
        self.assertFalse(E.no_mas_preguntas("¿cómo es el equipo?"))


class AdminEntrevistasTest(BaseEntrevista):
    def test_panel_entrevistas_y_resumen(self):
        import os
        self.assertEqual(self.get(self.ana, "/api/admin/entrevistas").status_code, 404)
        e = self.crear(duracion="corta").get_json()["entrevista"]
        self.post(self.ana, f"/api/entrevistas/{e['id']}/responder", {"texto": BUENA})
        self.post(self.ana, f"/api/entrevistas/{e['id']}/terminar", {})
        os.environ["ADMIN_CLAVE"] = "ClaveAdmin-123"
        try:
            adm = self.cliente("dubanarias073@gmail.com", "Cristian")
            self.assertEqual(self.post(adm, "/api/admin/entrar", {"clave": "ClaveAdmin-123"}).status_code, 200)
            d = self.get(adm, "/api/admin/entrevistas?dias=7").get_json()
            self.assertEqual(d["total"], 1); self.assertEqual(d["terminadas"], 1)
            self.assertIsNotNone(d["promedio"]); self.assertTrue(d["por_rol"]); self.assertTrue(d["recientes"][0]["entrevistador"])
            r = self.get(adm, "/api/admin/resumen").get_json()
            self.assertEqual(r["juego"]["entrevistas"], 1)
        finally:
            os.environ.pop("ADMIN_CLAVE", None)
