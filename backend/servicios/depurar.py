"""Pruebas de software para la entrevista: «este código de un compañero falla; encuentra los errores y corrígelo».

Cada reto usa una kata (mismas pruebas, incluidas las ocultas) pero arranca con código que compila y PARECE correcto,
con errores típicos de la vida real: rangos que se quedan cortos, casos borde olvidados, condiciones en mal orden…
"""

DEPURAR = {
    "tabla": {
        "python": "def tabla(n):\n    resultado = []\n    for i in range(10):\n        resultado.append(n * i)\n    return resultado\n",
        "javascript": "function tabla(n) {\n  const resultado = [];\n  for (let i = 0; i < 10; i++) {\n    resultado.push(n * i);\n  }\n  return resultado;\n}\n",
        "errores": "El ciclo empieza en 0, así que la tabla va de n×0 a n×9. Debe ir de 1 a 10: range(1, 11) / i = 1; i <= 10.",
    },
    "vocales": {
        "python": "def contar_vocales(texto):\n    total = 0\n    for letra in texto:\n        if letra in \"aeiou\":\n            total += 1\n    return total\n",
        "javascript": "function contarVocales(texto) {\n  let total = 0;\n  for (const letra of texto) {\n    if (\"aeiou\".includes(letra)) total++;\n  }\n  return total;\n}\n",
        "errores": "Solo cuenta vocales en minúscula: «CODIGO» da 0. Hay que pasar el texto a minúsculas antes de comparar.",
    },
    "invertir": {
        "python": "def invertir(texto):\n    resultado = \"\"\n    for i in range(len(texto) - 1, 0, -1):\n        resultado += texto[i]\n    return resultado\n",
        "javascript": "function invertir(texto) {\n  let resultado = \"\";\n  for (let i = texto.length - 1; i > 0; i--) {\n    resultado += texto[i];\n  }\n  return resultado;\n}\n",
        "errores": "El ciclo se detiene antes de la posición 0, así que se pierde la primera letra. El límite debe incluir el 0: range(len-1, -1, -1) / i >= 0.",
    },
    "palindromo": {
        "python": "def es_palindromo(texto):\n    t = texto.lower()\n    return t == t[::-1]\n",
        "javascript": "function esPalindromo(texto) {\n  const t = texto.toLowerCase();\n  return t === t.split(\"\").reverse().join(\"\");\n}\n",
        "errores": "No quita los espacios: «Anita lava la tina» da falso. Hay que limpiar los espacios antes de comparar.",
    },
    "fizzbuzz": {
        "python": "def fizzbuzz(n):\n    salida = []\n    for i in range(1, n):\n        if i % 3 == 0:\n            salida.append(\"Fizz\")\n        elif i % 5 == 0:\n            salida.append(\"Buzz\")\n        elif i % 15 == 0:\n            salida.append(\"FizzBuzz\")\n        else:\n            salida.append(str(i))\n    return salida\n",
        "javascript": "function fizzbuzz(n) {\n  const salida = [];\n  for (let i = 1; i < n; i++) {\n    if (i % 3 === 0) salida.push(\"Fizz\");\n    else if (i % 5 === 0) salida.push(\"Buzz\");\n    else if (i % 15 === 0) salida.push(\"FizzBuzz\");\n    else salida.push(String(i));\n  }\n  return salida;\n}\n",
        "errores": "Dos errores: el ciclo no llega hasta n (range(1, n + 1) / i <= n) y el caso de 15 nunca se cumple porque «% 3» lo atrapa antes: hay que preguntar primero por 15.",
    },
    "primo": {
        "python": "def es_primo(n):\n    for d in range(2, n):\n        if n % d == 0:\n            return False\n    return True\n",
        "javascript": "function esPrimo(n) {\n  for (let d = 2; d < n; d++) {\n    if (n % d === 0) return false;\n  }\n  return true;\n}\n",
        "errores": "Olvida los casos borde: 0 y 1 no son primos y el código dice que sí. Hay que devolver falso si n < 2 (y, de paso, basta revisar hasta la raíz de n).",
    },
    "capitalizar": {
        "python": "def capitalizar(texto):\n    return texto[0].upper() + texto[1:]\n",
        "javascript": "function capitalizar(texto) {\n  return texto[0].toUpperCase() + texto.slice(1);\n}\n",
        "errores": "Solo cambia la primera letra del texto (no de cada palabra), no pasa el resto a minúscula y falla con el texto vacío. Hay que recorrer palabra por palabra.",
    },
    "dos_suma": {
        "python": "def dos_suma(numeros, objetivo):\n    for i in range(len(numeros)):\n        for j in range(len(numeros)):\n            if numeros[i] + numeros[j] == objetivo:\n                return [i, j]\n    return []\n",
        "javascript": "function dosSuma(numeros, objetivo) {\n  for (let i = 0; i < numeros.length; i++) {\n    for (let j = 0; j < numeros.length; j++) {\n      if (numeros[i] + numeros[j] === objetivo) return [i, j];\n    }\n  }\n  return [];\n}\n",
        "errores": "j empieza en 0, así que puede usar el mismo número dos veces ([3, 2, 4] con 6 devuelve [0, 0]). j debe empezar en i + 1 (o usar un diccionario para hacerlo en una sola pasada).",
    },
    "comprimir": {
        "python": "def comprimir(texto):\n    salida = \"\"\n    cuenta = 1\n    for i in range(1, len(texto)):\n        if texto[i] == texto[i - 1]:\n            cuenta += 1\n        else:\n            salida += texto[i - 1] + str(cuenta)\n            cuenta = 1\n    return salida\n",
        "javascript": "function comprimir(texto) {\n  let salida = \"\";\n  let cuenta = 1;\n  for (let i = 1; i < texto.length; i++) {\n    if (texto[i] === texto[i - 1]) cuenta++;\n    else {\n      salida += texto[i - 1] + cuenta;\n      cuenta = 1;\n    }\n  }\n  return salida;\n}\n",
        "errores": "Nunca agrega el último grupo: «aaabcc» da «a3b1» y «a» da vacío. Al terminar el ciclo hay que añadir la última letra con su cuenta (si el texto no está vacío).",
    },
    "fibonacci": {
        "python": "def fibonacci(n):\n    a, b = 1, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a\n",
        "javascript": "function fibonacci(n) {\n  let a = 1, b = 1;\n  for (let i = 0; i < n; i++) {\n    [a, b] = [b, a + b];\n  }\n  return a;\n}\n",
        "errores": "Arranca en 1, 1 en vez de 0, 1, así que todo queda corrido una posición (fibonacci(0) da 1 y debe dar 0).",
    },
    "parentesis": {
        "python": "def balanceado(texto):\n    pila = []\n    pares = {\")\": \"(\", \"]\": \"[\", \"}\": \"{\"}\n    for c in texto:\n        if c in \"([{\":\n            pila.append(c)\n        elif c in pares:\n            if pila.pop() != pares[c]:\n                return False\n    return True\n",
        "javascript": "function balanceado(texto) {\n  const pila = [];\n  const pares = { \")\": \"(\", \"]\": \"[\", \"}\": \"{\" };\n  for (const c of texto) {\n    if (\"([{\".includes(c)) pila.push(c);\n    else if (c in pares) {\n      if (pila.pop() !== pares[c]) return false;\n    }\n  }\n  return true;\n}\n",
        "errores": "Dos errores: «(((» da verdadero porque al final no revisa que la pila quede vacía, y en Python un cierre sin apertura hace pop() de una lista vacía y explota. Revisa la pila vacía antes de sacar y al final devuelve len(pila) == 0.",
    },
}

POR_NIVEL = {0: ["tabla", "vocales", "invertir", "palindromo"],
             1: ["fizzbuzz", "primo", "palindromo", "capitalizar", "dos_suma"],
             2: ["parentesis", "comprimir", "fibonacci", "dos_suma"]}
