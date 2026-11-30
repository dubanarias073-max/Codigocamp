"""Retos de código con pruebas ocultas (katas).

Cada reto pide escribir UNA función. Las pruebas de ejemplo se ven; las ocultas solo las conoce el servidor, que
ejecuta tu código con Python o Node.js y compara los resultados (como en LeetCode, pero en español y para empezar).
"""
import json
import os
import secrets
import sys
import tempfile
import shutil

# (args, esperado): args es la LISTA de argumentos de la función
K = lambda clave, titulo, dificultad, enunciado, py, js, ejemplos, ocultas, pista="", plantilla_py="", plantilla_js="": {
    "clave": clave, "titulo": titulo, "dificultad": dificultad, "enunciado": enunciado, "funcion": {"python": py, "javascript": js},
    "ejemplos": ejemplos, "ocultas": ocultas, "pista": pista, "plantilla": {"python": plantilla_py, "javascript": plantilla_js}}

KATAS = [
    # --------------------------------------------------------------------------------------------- fáciles ----
    K("suma", "Suma de dos números", "facil", "Devuelve la suma de `a` y `b`.", "sumar", "sumar",
      [([2, 3], 5), ([-1, 1], 0)], [([0, 0], 0), ([100, 250], 350), ([-5, -7], -12), ([1.5, 2.5], 4.0)], "Usa el operador +."),
    K("par", "¿Es par?", "facil", "Devuelve `true` si el número es par y `false` si es impar.", "es_par", "esPar",
      [([4], True), ([7], False)], [([0], True), ([-2], True), ([13], False), ([1000001], False)], "El resto de dividir entre 2 (operador %) es 0 en los pares."),
    K("mayor", "El mayor de una lista", "facil", "Devuelve el número más grande de la lista (nunca está vacía). No uses max() ni Math.max().", "mayor", "mayor",
      [([[3, 9, 2]], 9), ([[-4, -1, -8]], -1)], [([[5]], 5), ([[1, 2, 3, 4]], 4), ([[10, 3, 10]], 10), ([[-1, 0, -3]], 0)], "Guarda el primero y recorre la lista comparando."),
    K("saludo", "Saludo personalizado", "facil", "Recibe un nombre y devuelve `Hola, <nombre>!`.", "saludar", "saludar",
      [(["Ana"], "Hola, Ana!"), (["Luis"], "Hola, Luis!")], [(["Codi"], "Hola, Codi!"), ([""], "Hola, !"), (["María José"], "Hola, María José!")], "Une textos con + o con f-strings / plantillas `${}`."),
    K("vocales", "Contar vocales", "facil", "Cuenta cuántas vocales (a, e, i, o, u, sin importar mayúsculas) tiene el texto.", "contar_vocales", "contarVocales",
      [(["hola"], 2), (["CODIGO"], 3)], [(["xyz"], 0), ([""], 0), (["Murcielago"], 5), (["aEiOu AEIOU"], 10)], "Pasa el texto a minúsculas y revisa letra por letra."),
    K("invertir", "Invertir un texto", "facil", "Devuelve el texto al revés.", "invertir", "invertir",
      [(["hola"], "aloh"), (["abc"], "cba")], [([""], ""), (["a"], "a"), (["Código Camp"], "pmaC ogidóC"), (["12345"], "54321")], "En Python: texto[::-1]. En JS: split, reverse y join."),
    K("tabla", "Tabla de multiplicar", "facil", "Devuelve una lista con la tabla del número `n` del 1 al 10.", "tabla", "tabla",
      [([2], [2, 4, 6, 8, 10, 12, 14, 16, 18, 20])], [([1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), ([0], [0] * 10), ([7], [7, 14, 21, 28, 35, 42, 49, 56, 63, 70])]),
    K("celsius", "Celsius a Fahrenheit", "facil", "Convierte grados Celsius a Fahrenheit: F = C × 9 / 5 + 32.", "a_fahrenheit", "aFahrenheit",
      [([0], 32), ([100], 212)], [([-40], -40), ([37], 98.6), ([20], 68)]),
    # ---------------------------------------------------------------------------------------------- medias ----
    K("palindromo", "¿Es palíndromo?", "media", "Devuelve `true` si el texto se lee igual al derecho y al revés, ignorando espacios y mayúsculas.", "es_palindromo", "esPalindromo",
      [(["Anita lava la tina"], True), (["hola"], False)], [(["a"], True), ([""], True), (["Somos o no somos"], True), (["CodigoCamp"], False), (["Oso"], True)],
      "Quita los espacios, pasa a minúsculas y compara con su reverso."),
    K("fizzbuzz", "FizzBuzz", "media", "Devuelve una lista del 1 a `n` donde los múltiplos de 3 son \"Fizz\", los de 5 \"Buzz\", los de ambos \"FizzBuzz\" y el resto el número como texto.",
      "fizzbuzz", "fizzbuzz", [([5], ["1", "2", "Fizz", "4", "Buzz"])],
      [([1], ["1"]), ([15], ["1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz", "11", "Fizz", "13", "14", "FizzBuzz"]), ([0], [])],
      "Revisa primero si es múltiplo de 15."),
    K("factorial", "Factorial", "media", "Devuelve n! (el producto de 1 × 2 × … × n). El factorial de 0 es 1.", "factorial", "factorial",
      [([5], 120), ([0], 1)], [([1], 1), ([10], 3628800), ([3], 6), ([12], 479001600)], "Con un ciclo que multiplica, o con recursión."),
    K("primo", "¿Es primo?", "media", "Devuelve `true` si `n` es primo (solo divisible entre 1 y sí mismo). 0 y 1 no son primos.", "es_primo", "esPrimo",
      [([7], True), ([8], False)], [([0], False), ([1], False), ([2], True), ([97], True), ([100], False), ([7919], True), ([7917], False)],
      "Basta con probar divisores hasta la raíz cuadrada de n."),
    K("pares_lista", "Filtrar pares", "media", "Devuelve una lista nueva solo con los números pares, en el mismo orden.", "solo_pares", "soloPares",
      [([[1, 2, 3, 4]], [2, 4])], [([[]], []), ([[1, 3, 5]], []), ([[-2, 0, 7, 8]], [-2, 0, 8]), ([[10, 10]], [10, 10])], "List comprehension en Python, filter en JS."),
    K("frecuencia", "Letra más repetida", "media", "Devuelve la letra que más se repite (en minúscula). Si empatan, la que aparece primero. Ignora espacios.",
      "mas_repetida", "masRepetida", [(["banana"], "a"), (["Hola mundo"], "o")], [(["abc"], "a"), (["Mississippi"], "i"), (["zzz yy"], "z"), (["Aa bB b"], "b")],
      "Cuenta con un diccionario / objeto y recorre el texto en orden para desempatar."),
    K("digitos", "Suma de dígitos", "media", "Suma los dígitos de un número entero (si es negativo, ignora el signo).", "suma_digitos", "sumaDigitos",
      [([123], 6), ([-45], 9)], [([0], 0), ([9999], 36), ([100000], 1), ([-7], 7)], "Conviértelo a texto o usa % 10 y // 10."),
    K("capitalizar", "Mayúscula inicial", "media", "Devuelve el texto con la primera letra de cada palabra en mayúscula y el resto en minúscula.", "capitalizar", "capitalizar",
      [(["hola mundo"], "Hola Mundo")], [(["cÓDIGO cAMP"], "Código Camp"), ([""], ""), (["a b c"], "A B C"), (["python"], "Python")], "Separa por espacios, transforma cada palabra y vuelve a unir."),
    # --------------------------------------------------------------------------------------------- difíciles ----
    K("anagrama", "¿Son anagramas?", "dificil", "Devuelve `true` si dos palabras usan exactamente las mismas letras (ignora mayúsculas y espacios).", "son_anagramas", "sonAnagramas",
      [(["amor", "Roma"], True), (["hola", "adios"], False)], [(["", ""], True), (["listen", "silent"], True), (["aab", "abb"], False), (["Dormitorio", "Rio dormito"], True)],
      "Ordena las letras de los dos textos y compara."),
    K("fibonacci", "Fibonacci", "dificil", "Devuelve el número n de Fibonacci (fib(0)=0, fib(1)=1, fib(n)=fib(n-1)+fib(n-2)). Debe ser rápido hasta n=70.",
      "fibonacci", "fibonacci", [([6], 8), ([1], 1)], [([0], 0), ([10], 55), ([30], 832040), ([50], 12586269025), ([70], 190392490709135)],
      "Con recursión simple es demasiado lento: usa un ciclo con dos variables."),
    K("parentesis", "Paréntesis balanceados", "dificil", "Devuelve `true` si los paréntesis (), corchetes [] y llaves {} están bien cerrados y en orden.", "balanceado", "balanceado",
      [(["(a[b]{c})"], True), (["(]"], False)], [([""], True), (["((("], False), (["{[()]}"], True), (["([)]"], False), (["}{"], False), (["print(lista[0])"], True)],
      "Usa una pila: guarda los que abren y, al encontrar uno que cierra, compara con el último."),
    K("romanos", "Números romanos", "dificil", "Convierte un número del 1 al 3999 a número romano.", "a_romano", "aRomano",
      [([4], "IV"), ([2026], "MMXXVI")], [([1], "I"), ([9], "IX"), ([14], "XIV"), ([40], "XL"), ([90], "XC"), ([400], "CD"), ([1994], "MCMXCIV"), ([3999], "MMMCMXCIX")],
      "Usa una lista de pares (1000,'M'), (900,'CM'), (500,'D')… y ve restando."),
    K("comprimir", "Comprimir texto", "dificil", "Comprime letras repetidas seguidas: \"aaabcc\" → \"a3b1c2\".", "comprimir", "comprimir",
      [(["aaabcc"], "a3b1c2")], [([""], ""), (["a"], "a1"), (["abc"], "a1b1c1"), (["zzzzzzzzzzzz"], "z12"), (["aabbaa"], "a2b2a2")],
      "Recorre el texto contando cuántas veces seguidas aparece la misma letra."),
    K("dos_suma", "Dos que suman", "dificil", "Devuelve las posiciones [i, j] (i < j) de los dos números de la lista que suman `objetivo`. Siempre hay una única respuesta.",
      "dos_suma", "dosSuma", [([[2, 7, 11, 15], 9], [0, 1])], [([[3, 2, 4], 6], [1, 2]), ([[3, 3], 6], [0, 1]), ([[1, 5, 9, 14, -2], 12], [3, 4]), ([[0, 4, 3, 0], 0], [0, 3])],
      "Guarda en un diccionario los números que ya viste y su posición."),
]
POR_CLAVE = {k["clave"]: k for k in KATAS}
PREMIO = {"facil": (10, 5), "media": (20, 10), "dificil": (35, 20)}   # (XP, diamantes) la primera vez por lenguaje


# ------------------------------------------------------------------------------------------------ correr ----
def _arnes(lenguaje, codigo, funcion, casos, marca):
    datos = json.dumps(casos)
    if lenguaje == "python":
        return (codigo + "\n\n# ---- pruebas de CódigoCamp ----\n"
                "import json as __j\n"
                f"def __cc_pruebas():\n    __r = []\n    for __args, __esp in __j.loads({datos!r}):\n"
                "        try:\n"
                f"            __v = {funcion}(*__args)\n"
                "            try:\n                __ok = __j.dumps(__v, sort_keys=True) == __j.dumps(__esp, sort_keys=True) or (isinstance(__v, (int, float)) and isinstance(__esp, (int, float)) and abs(__v - __esp) < 1e-6)\n"
                "                __txt = __j.dumps(__v, ensure_ascii=False)[:300]\n"
                "            except (TypeError, ValueError):\n                __ok, __txt = False, repr(__v)[:300]\n"
                "            __r.append([__ok, __txt])\n"
                "        except Exception as __e:\n            __r.append([False, 'Error: ' + type(__e).__name__ + ': ' + str(__e)[:200]])\n"
                f"    print({marca!r} + __j.dumps(__r))\n"
                f"try:\n    {funcion}\nexcept NameError:\n    print({marca!r} + __j.dumps('falta'))\nelse:\n    __cc_pruebas()\n")
    return (codigo + "\n\n// ---- pruebas de CódigoCamp ----\n;(() => {\n"
            "  const orden = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, c) => (o[c] = x[c], o), {}) : x));\n"
            f"  if (typeof {funcion} !== 'function') {{ console.log({json.dumps(marca)} + JSON.stringify('falta')); return; }}\n"
            f"  const r = {datos}.map(([args, esp]) => {{ try {{ const v = {funcion}(...args); const ok = orden(v) === orden(esp) || (typeof v === 'number' && typeof esp === 'number' && Math.abs(v - esp) < 1e-6);"
            " return [ok, (v === undefined ? 'undefined' : JSON.stringify(v) ?? String(v)).slice(0, 300)]; } catch (e) { return [false, 'Error: ' + (e && e.message || e)]; } });\n"
            f"  console.log({json.dumps(marca)} + JSON.stringify(r));\n}})();\n")


def correr(lenguaje, codigo, funcion, casos):
    """Ejecuta el código del estudiante contra los casos. Devuelve {"resultados": [[ok, obtenido]], "salida": texto} o lanza ValueError."""
    from servicios import ejecutor as ej
    if lenguaje not in ("python", "javascript"):
        raise ValueError("Lenguaje no válido.")
    if not isinstance(codigo, str) or not codigo.strip():
        raise ValueError("Escribe tu código primero.")
    if len(codigo) > 50_000:
        raise ValueError("El código es demasiado largo.")
    marca = f"__CC_{secrets.token_hex(8)}__"
    programa = _arnes(lenguaje, codigo, funcion, casos, marca)
    if lenguaje == "python":
        exe, archivo = sys.executable, "kata.py"
    else:
        exe, archivo = ej._hay("node", "nodejs"), "kata.js"
        if not exe:
            raise ValueError("Este servidor no tiene Node.js instalado: los retos de JavaScript necesitan Node (nodejs.org).")
    d = tempfile.mkdtemp(prefix="cc_kata_")
    try:
        with open(os.path.join(d, archivo), "w", encoding="utf-8") as f:
            f.write(programa)
        ej._hilo.uid = None
        _codigo, texto = ej._correr([exe, archivo] if lenguaje == "javascript" else [exe, "-X", "utf8", archivo], d, ej.TIEMPO, "")
    finally:
        shutil.rmtree(d, ignore_errors=True)
    import re as _re
    texto = _re.sub(r'[A-Za-z]?:?[/\\][^\s"\']*cc_kata_[^/\\\s]+[/\\]', "", texto or "")
    linea = next((l for l in reversed(texto.splitlines()) if l.startswith(marca)), None)
    salida = "\n".join(l for l in texto.splitlines() if not l.startswith(marca))[-3000:]
    if linea is None:
        return {"resultados": None, "salida": salida or "El programa terminó sin resultados (¿error de sintaxis o se tardó demasiado?)."}
    r = json.loads(linea[len(marca):])
    if r == "falta":
        return {"resultados": None, "salida": f"No encontramos la función «{funcion}». Revisa que se llame exactamente así.\n{salida}".strip()}
    return {"resultados": r, "salida": salida}
