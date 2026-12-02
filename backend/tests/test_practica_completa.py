"""Revisión COMPLETA de Práctica: cada reto (en Python y en JavaScript) se resuelve con una solución correcta y debe
pasar TODAS las pruebas (ejemplos + ocultas). También se comprueba que una solución equivocada NO pase, que los premios
se den una sola vez, las rutas «quiero ser» y el certificado en PDF."""
import io

import utilidades
from servicios import katas as kt
from tests.test_enganche import Base

PY = {
    "suma": "def sumar(a, b):\n    return a + b\n",
    "par": "def es_par(n):\n    return n % 2 == 0\n",
    "mayor": "def mayor(l):\n    m = l[0]\n    for x in l:\n        if x > m:\n            m = x\n    return m\n",
    "saludo": "def saludar(n):\n    return f'Hola, {n}!'\n",
    "vocales": "def contar_vocales(t):\n    return sum(1 for c in t.lower() if c in 'aeiou')\n",
    "invertir": "def invertir(t):\n    return t[::-1]\n",
    "tabla": "def tabla(n):\n    return [n * i for i in range(1, 11)]\n",
    "celsius": "def a_fahrenheit(c):\n    return c * 9 / 5 + 32\n",
    "palindromo": "def es_palindromo(t):\n    s = t.replace(' ', '').lower()\n    return s == s[::-1]\n",
    "fizzbuzz": "def fizzbuzz(n):\n    r = []\n    for i in range(1, n + 1):\n        r.append('FizzBuzz' if i % 15 == 0 else 'Fizz' if i % 3 == 0 else 'Buzz' if i % 5 == 0 else str(i))\n    return r\n",
    "factorial": "def factorial(n):\n    r = 1\n    for i in range(2, n + 1):\n        r *= i\n    return r\n",
    "primo": "def es_primo(n):\n    if n < 2:\n        return False\n    i = 2\n    while i * i <= n:\n        if n % i == 0:\n            return False\n        i += 1\n    return True\n",
    "pares_lista": "def solo_pares(l):\n    return [x for x in l if x % 2 == 0]\n",
    "frecuencia": "def mas_repetida(t):\n    t = t.lower().replace(' ', '')\n    c = {}\n    for x in t:\n        c[x] = c.get(x, 0) + 1\n    mejor = None\n    for x in t:\n        if mejor is None or c[x] > c[mejor]:\n            mejor = x\n    return mejor\n",
    "digitos": "def suma_digitos(n):\n    return sum(int(d) for d in str(abs(n)))\n",
    "capitalizar": "def capitalizar(t):\n    return ' '.join(p.capitalize() for p in t.split(' '))\n",
    "anagrama": "def son_anagramas(a, b):\n    f = lambda s: sorted(s.lower().replace(' ', ''))\n    return f(a) == f(b)\n",
    "fibonacci": "def fibonacci(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n",
    "parentesis": "def balanceado(t):\n    pares = {')': '(', ']': '[', '}': '{'}\n    pila = []\n    for c in t:\n        if c in '([{':\n            pila.append(c)\n        elif c in pares:\n            if not pila or pila.pop() != pares[c]:\n                return False\n    return not pila\n",
    "romanos": "def a_romano(n):\n    v = [(1000,'M'),(900,'CM'),(500,'D'),(400,'CD'),(100,'C'),(90,'XC'),(50,'L'),(40,'XL'),(10,'X'),(9,'IX'),(5,'V'),(4,'IV'),(1,'I')]\n    r = ''\n    for valor, s in v:\n        while n >= valor:\n            r += s\n            n -= valor\n    return r\n",
    "comprimir": "def comprimir(t):\n    r, i = '', 0\n    while i < len(t):\n        j = i\n        while j < len(t) and t[j] == t[i]:\n            j += 1\n        r += t[i] + str(j - i)\n        i = j\n    return r\n",
    "dos_suma": "def dos_suma(l, objetivo):\n    vistos = {}\n    for i, x in enumerate(l):\n        if objetivo - x in vistos:\n            return [vistos[objetivo - x], i]\n        vistos[x] = i\n",
}

JS = {
    "suma": "function sumar(a, b) { return a + b; }",
    "par": "function esPar(n) { return n % 2 === 0; }",
    "mayor": "function mayor(l) { let m = l[0]; for (const x of l) if (x > m) m = x; return m; }",
    "saludo": "function saludar(n) { return `Hola, ${n}!`; }",
    "vocales": "function contarVocales(t) { return [...t.toLowerCase()].filter((c) => 'aeiou'.includes(c)).length; }",
    "invertir": "function invertir(t) { return [...t].reverse().join(''); }",
    "tabla": "function tabla(n) { return Array.from({ length: 10 }, (_, i) => n * (i + 1)); }",
    "celsius": "function aFahrenheit(c) { return c * 9 / 5 + 32; }",
    "palindromo": "function esPalindromo(t) { const s = t.replace(/ /g, '').toLowerCase(); return s === [...s].reverse().join(''); }",
    "fizzbuzz": "function fizzbuzz(n) { const r = []; for (let i = 1; i <= n; i++) r.push(i % 15 === 0 ? 'FizzBuzz' : i % 3 === 0 ? 'Fizz' : i % 5 === 0 ? 'Buzz' : String(i)); return r; }",
    "factorial": "function factorial(n) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }",
    "primo": "function esPrimo(n) { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; }",
    "pares_lista": "function soloPares(l) { return l.filter((x) => x % 2 === 0); }",
    "frecuencia": "function masRepetida(t) { t = t.toLowerCase().replace(/ /g, ''); const c = {}; for (const x of t) c[x] = (c[x] || 0) + 1; let m = null; for (const x of t) if (m === null || c[x] > c[m]) m = x; return m; }",
    "digitos": "function sumaDigitos(n) { return [...String(Math.abs(n))].reduce((s, d) => s + Number(d), 0); }",
    "capitalizar": "function capitalizar(t) { return t.split(' ').map((p) => p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p).join(' '); }",
    "anagrama": "function sonAnagramas(a, b) { const f = (s) => [...s.toLowerCase().replace(/ /g, '')].sort().join(''); return f(a) === f(b); }",
    "fibonacci": "function fibonacci(n) { let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; }",
    "parentesis": "function balanceado(t) { const p = { ')': '(', ']': '[', '}': '{' }, pila = []; for (const c of t) { if ('([{'.includes(c)) pila.push(c); else if (p[c]) { if (pila.pop() !== p[c]) return false; } } return pila.length === 0; }",
    "romanos": "function aRomano(n) { const v = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let r = ''; for (const [x, s] of v) while (n >= x) { r += s; n -= x; } return r; }",
    "comprimir": "function comprimir(t) { let r = '', i = 0; while (i < t.length) { let j = i; while (j < t.length && t[j] === t[i]) j++; r += t[i] + (j - i); i = j; } return r; }",
    "dos_suma": "function dosSuma(l, o) { const v = new Map(); for (let i = 0; i < l.length; i++) { if (v.has(o - l[i])) return [v.get(o - l[i]), i]; v.set(l[i], i); } }",
}

class PracticaCompletaTest(Base):
    def setUp(self):
        super().setUp()
        self._limite = utilidades.too_many
        utilidades.too_many = lambda *a, **k: False       # aquí se prueban decenas de retos seguidos
        import rutas.practica as rp
        self._rp_limite = rp.too_many
        rp.too_many = lambda *a, **k: False

    def tearDown(self):
        import rutas.practica as rp
        utilidades.too_many = self._limite
        rp.too_many = self._rp_limite
        super().tearDown()

    def test_hay_solucion_para_cada_reto(self):
        self.assertEqual(set(PY), set(kt.POR_CLAVE), "falta probar algún reto en Python")
        self.assertEqual(set(JS), set(kt.POR_CLAVE), "falta probar algún reto en JavaScript")

    def test_todos_los_retos_en_python_y_javascript(self):
        fallos = []
        for lenguaje, soluciones in (("python", PY), ("javascript", JS)):
            for clave, codigo in soluciones.items():
                r = self.post(self.ana, f"/api/katas/{clave}/enviar", {"lenguaje": lenguaje, "codigo": codigo})
                d = r.get_json()
                if r.status_code != 200 or not d.get("ok"):
                    malos = [e for e in d.get("ejemplos", []) if not e["ok"]]
                    fallos.append(f"{clave}/{lenguaje}: {r.status_code} {d.get('salida', '')[:200]} {malos} ocultas={d.get('ocultas')}")
                    continue
                self.assertEqual(d["ocultas"]["pasan"], d["ocultas"]["total"], clave)
                self.assertTrue(d["nueva"], f"{clave}/{lenguaje} debía contar como resuelta por primera vez")
        self.assertEqual(fallos, [], "\n".join(fallos))
        lista = self.get(self.ana, "/api/katas/").get_json()
        self.assertEqual(lista["resueltas"], len(kt.KATAS))

    def test_premio_una_sola_vez_y_solucion_mala_no_pasa(self):
        p0 = self.perfil()
        d0 = p0.diamante
        r0 = self.post(self.ana, "/api/katas/primo/enviar", {"lenguaje": "python", "codigo": PY["primo"]}).get_json()
        d1 = self.perfil().diamante
        # (los encargos del día cambian con la fecha y también pueden dar diamantes)
        extra = sum((x.get("datos") or {}).get("diamante", 0) for x in (r0.get("desafios_completados") or []) if not str(x.get("clave", "")).startswith("kata_"))
        self.assertEqual(d1 - d0 - extra, kt.PREMIO["media"][1])
        r = self.post(self.ana, "/api/katas/primo/enviar", {"lenguaje": "python", "codigo": PY["primo"]}).get_json()
        self.assertTrue(r["ok"]); self.assertFalse(r["nueva"])
        self.assertEqual(self.perfil().diamante, d1, "resolver otra vez no vuelve a dar diamantes")
        # Una solución que solo pasa los ejemplos visibles NO pasa las ocultas
        tramposa = "def es_primo(n):\n    return n == 7\n"
        r = self.post(self.ana, "/api/katas/primo/probar", {"lenguaje": "python", "codigo": tramposa}).get_json()
        self.assertTrue(r["ok"], "probar solo usa los ejemplos")
        r = self.post(self.ana, "/api/katas/primo/enviar", {"lenguaje": "python", "codigo": tramposa}).get_json()
        self.assertFalse(r["ok"])
        self.assertLess(r["ocultas"]["pasan"], r["ocultas"]["total"])
        # Fibonacci recursivo es demasiado lento: no debe colgar el servidor
        lento = "def fibonacci(n):\n    return n if n < 2 else fibonacci(n - 1) + fibonacci(n - 2)\n"
        r = self.post(self.ana, "/api/katas/fibonacci/enviar", {"lenguaje": "python", "codigo": lento})
        self.assertIn(r.status_code, (200, 400))
        self.assertFalse((r.get_json() or {}).get("ok"))

    def test_rutas_quiero_ser(self):
        d = self.get(self.ana, "/api/rutas-carrera/").get_json()
        self.assertEqual(len(d["rutas"]), 7)
        for r in d["rutas"]:
            self.assertTrue(r["titulo"] and r["emoji"])
            self.assertTrue(0 <= r["pct"] <= 100)
        self.assertEqual(self.post(self.ana, "/api/rutas-carrera/elegir", {"ruta": "datos"}).status_code, 200)
        self.assertEqual(self.get(self.ana, "/api/rutas-carrera/").get_json()["elegida"], "datos")
        self.assertEqual(self.post(self.ana, "/api/rutas-carrera/elegir", {"ruta": "no-existe"}).status_code, 400)
        self.assertEqual(self.post(self.ana, "/api/rutas-carrera/elegir", {"ruta": ""}).status_code, 200)

    def test_certificado_con_tildes_y_pdf_legible(self):
        from models import CompletedLevel, User, db
        u = db.session.get(User, self.uid)
        u.nombre = "María José Peña Núñez"
        db.session.add(CompletedLevel(usuario_id=self.uid, nivel_id=self.nivel.id))
        db.session.commit()
        disp = self.get(self.ana, "/api/certificados/").get_json()["disponibles"]
        self.assertTrue(disp)
        etapa = next(x for x in disp if x["etapa_id"])
        r = self.post(self.ana, "/api/certificados/", {"curso_id": etapa["curso_id"], "etapa_id": etapa["etapa_id"]})
        self.assertEqual(r.status_code, 201, r.get_json())
        c = r.get_json()["certificado"]
        pdf = self.get(self.ana, c["pdf"])
        self.assertEqual(pdf.mimetype, "application/pdf")
        from pypdf import PdfReader
        texto = PdfReader(io.BytesIO(pdf.data)).pages[0].extract_text()
        self.assertIn("María José Peña Núñez", texto)
        self.assertIn("Certificado de logro", texto)
        self.assertNotIn("Codi", texto, "el certificado ya no lleva a Codi")
        self.assertIn("Equipo de CódigoCamp", texto)
        self.assertEqual(self.get(self.ana, c["verificar"]).status_code, 200)
        # Pedirlo dos veces no crea otro
        self.assertEqual(self.post(self.ana, "/api/certificados/", {"curso_id": etapa["curso_id"], "etapa_id": etapa["etapa_id"]}).status_code, 400)


class ProyectosGuiadosVuelvenTest(Base):
    def test_existen_con_su_logro(self):
        # Volvieron como proyectos paso a paso (Práctica → Proyectos) y terminar uno vuelve a dar el logro «Constructor»
        self.assertEqual(self.get(self.ana, "/api/proyectos-guiados/").status_code, 200)
        from servicios.enganche import lista_logros
        self.assertIn("primer_proyecto", [l["clave"] for l in lista_logros(self.uid)])
