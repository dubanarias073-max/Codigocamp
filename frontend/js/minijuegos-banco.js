// Contenido de los minijuegos: textos para la carrera de mecanografía, código para la carrera de código,
// bloques para «Ordena el código» y fragmentos para «¿Qué imprime?».

export const TEXTOS = [
  "Programar es enseñarle a un computador a resolver un problema paso a paso. Al principio cuesta, pero cada error te enseña algo nuevo.",
  "Una buena variable tiene un nombre claro. Si dentro guardas la edad de una persona, llámala edad y no x ni dato1.",
  "Los bucles repiten instrucciones. Con un for puedes recorrer una lista de alumnos y saludar a cada uno sin escribir el saludo cien veces.",
  "Git guarda la historia de tu proyecto. Cada commit es como una foto: si algo se daña, puedes volver a la versión que sí funcionaba.",
  "Una API es la puerta por la que dos programas se hablan. Tu aplicación pide datos, el servidor responde en JSON y tú los muestras en pantalla.",
  "El mejor código no es el más corto, sino el que otra persona entiende rápido. Escribe pensando en quien lo va a leer mañana.",
  "Cuando algo falla, lee el mensaje de error con calma. Casi siempre dice en qué archivo y en qué línea está el problema.",
  "HTML le da la estructura a una página, CSS la hace bonita y JavaScript le da vida cuando tocas un botón.",
  "Una base de datos guarda la información de forma ordenada. Con SQL puedes buscar, agregar, cambiar o borrar registros en segundos.",
  "Practicar un poco cada día vale más que estudiar diez horas una sola vez. La constancia es el superpoder de todo programador.",
  "Antes de escribir código, piensa en el problema. Divide la tarea grande en pasos pequeños y resuelve uno a la vez.",
  "Las funciones evitan repetir código. Escribes la lógica una vez, le pones un buen nombre y la usas todas las veces que quieras.",
  "Probar tu programa con casos raros te ahorra sorpresas: una lista vacía, un número negativo o un texto con espacios al final.",
  "Pedir ayuda también es parte del trabajo. Explica qué intentaste, qué esperabas y qué pasó en realidad: así te ayudan más rápido.",
];

// Cada línea se escribe tal cual; los espacios del principio se saltan solos (Enter = nueva línea)
export const CODIGOS = [
  { lang: "Python", codigo: 'def saludar(nombre):\n    return "Hola, " + nombre\n\nprint(saludar("Ana"))' },
  { lang: "Python", codigo: "total = 0\nfor n in [4, 8, 15]:\n    total += n\nprint(total)" },
  { lang: "Python", codigo: 'edad = 17\nif edad >= 18:\n    print("Puedes votar")\nelse:\n    print("Aun no")' },
  { lang: "JavaScript", codigo: "const nums = [1, 2, 3];\nconst dobles = nums.map((n) => n * 2);\nconsole.log(dobles);" },
  { lang: "JavaScript", codigo: 'function sumar(a, b) {\n  return a + b;\n}\nconsole.log(sumar(2, 3));' },
  { lang: "JavaScript", codigo: 'const boton = document.querySelector("#enviar");\nboton.addEventListener("click", () => {\n  alert("Enviado");\n});' },
  { lang: "HTML", codigo: '<ul class="menu">\n  <li><a href="/">Inicio</a></li>\n  <li><a href="/blog">Blog</a></li>\n</ul>' },
  { lang: "CSS", codigo: ".tarjeta {\n  padding: 16px;\n  border-radius: 12px;\n  box-shadow: 0 2px 8px #0003;\n}" },
  { lang: "SQL", codigo: "SELECT nombre, edad\nFROM alumnos\nWHERE edad >= 18\nORDER BY nombre;" },
  { lang: "Python", codigo: 'alumnos = {"ana": 4.5, "luis": 3.8}\nfor nombre, nota in alumnos.items():\n    print(nombre, nota)' },
  { lang: "JavaScript", codigo: 'fetch("/api/cursos")\n  .then((r) => r.json())\n  .then((datos) => console.log(datos));' },
];

// Las líneas en su orden correcto (se muestran revueltas)
export const ORDENAR = [
  { lang: "Python", lineas: ["def doble(n):", "    return n * 2", "print(doble(21))"] },
  { lang: "Python", lineas: ["total = 0", "for n in [1, 2, 3]:", "    total += n", "print(total)"] },
  { lang: "HTML", lineas: ["<!DOCTYPE html>", "<html>", "<body>", "<h1>Hola</h1>", "</body>", "</html>"] },
  { lang: "JavaScript", lineas: ["function doble(n) {", "  return n * 2;", "}", "console.log(doble(4));"] },
  { lang: "SQL", lineas: ["SELECT nombre", "FROM alumnos", "WHERE edad > 18", "ORDER BY nombre;"] },
  { lang: "Python", lineas: ["edad = 20", "if edad >= 18:", '    print("Mayor de edad")', "else:", '    print("Menor de edad")'] },
  { lang: "Terminal", lineas: ["git init", "git add .", 'git commit -m "inicio"', "git push"] },
  { lang: "Python", lineas: ["n = 3", "while n > 0:", "    print(n)", "    n -= 1", 'print("¡Despegue!")'] },
  { lang: "JavaScript", lineas: ['fetch("/api/datos")', "  .then((r) => r.json())", "  .then((datos) => console.log(datos));"] },
  { lang: "CSS", lineas: ["@media (max-width: 600px) {", "  .menu {", "    display: none;", "  }", "}"] },
];

// ¿Qué imprime? (la primera opción es la correcta; se revuelven al mostrar)
export const IMPRIME = [
  { lang: "Python", codigo: "print(2 + 3 * 4)", opciones: ["14", "20", "24", "9"] },
  { lang: "Python", codigo: 'print("Hola" * 2)', opciones: ["HolaHola", "Hola 2", "Error", "Hola2"] },
  { lang: "Python", codigo: "x = [1, 2, 3]\nprint(len(x))", opciones: ["3", "2", "6", "[1, 2, 3]"] },
  { lang: "Python", codigo: "print(10 // 3)", opciones: ["3", "3.33", "4", "1"] },
  { lang: "Python", codigo: "print(10 % 3)", opciones: ["1", "3", "0", "3.3"] },
  { lang: "Python", codigo: 'print("abc"[1])', opciones: ["b", "a", "c", "Error"] },
  { lang: "JavaScript", codigo: 'console.log(1 + "2")', opciones: ["12", "3", "NaN", "Error"] },
  { lang: "JavaScript", codigo: "console.log(typeof null)", opciones: ["object", "null", "undefined", "string"] },
  { lang: "JavaScript", codigo: "console.log([1, 2, 3].length)", opciones: ["3", "2", "4", "undefined"] },
  { lang: "Python", codigo: "nums = [3, 1, 2]\nnums.sort()\nprint(nums[0])", opciones: ["1", "3", "2", "[1, 2, 3]"] },
  { lang: "Python", codigo: "print(bool(0))", opciones: ["False", "True", "0", "None"] },
  { lang: "Python", codigo: 'for i in range(3):\n    print(i, end="")', opciones: ["012", "123", "0123", "0 1 2"] },
  { lang: "JavaScript", codigo: "console.log(5 > 3 && 2 > 4)", opciones: ["false", "true", "undefined", "2"] },
  { lang: "Python", codigo: 's = "python"\nprint(s.upper())', opciones: ["PYTHON", "Python", "python", "Error"] },
  { lang: "Python", codigo: 'print(len("hola mundo"))', opciones: ["10", "9", "2", "11"] },
  { lang: "JavaScript", codigo: "let a = [1, 2];\na.push(3);\nconsole.log(a.length);", opciones: ["3", "2", "4", "undefined"] },
  { lang: "Python", codigo: "print(2 ** 3)", opciones: ["8", "6", "9", "5"] },
  { lang: "JavaScript", codigo: 'console.log("5" * 2)', opciones: ["10", "55", "NaN", "Error"] },
  { lang: "Python", codigo: 'd = {"a": 1}\nprint(d.get("b", 0))', opciones: ["0", "None", "1", "Error"] },
  { lang: "Python", codigo: "print([x * 2 for x in range(3)])", opciones: ["[0, 2, 4]", "[2, 4, 6]", "[0, 1, 2]", "6"] },
  { lang: "JavaScript", codigo: "console.log(Math.max(4, 9, 2))", opciones: ["9", "4", "2", "15"] },
  { lang: "Python", codigo: 'print("a,b,c".split(",")[2])', opciones: ["c", "b", "a,b,c", "Error"] },
  { lang: "JavaScript", codigo: 'console.log("hola".toUpperCase())', opciones: ["HOLA", "Hola", "hola", "undefined"] },
  { lang: "Python", codigo: "x = 5\nx += 2\nprint(x)", opciones: ["7", "5", "52", "2"] },
  { lang: "JavaScript", codigo: "console.log(0.1 * 3 > 0.3)", opciones: ["true", "false", "NaN", "Error"] },
];

// Caza el bug: toca la línea que tiene el error (malo = índice de la línea)
export const BUGS = [
  { lang: "Python", lineas: ['nombre = input("Nombre: ")', 'if nombre = "Ana":', '    print("Hola Ana")'], malo: 1, porque: "Para comparar se usa == (un solo = es para guardar)." },
  { lang: "Python", lineas: ["numeros = [1, 2, 3]", "for n in numeros", "    print(n)"], malo: 1, porque: "Al for le faltan los dos puntos (:) al final." },
  { lang: "JavaScript", lineas: ["const edad = 18;", "edad = 19;", "console.log(edad);"], malo: 1, porque: "Una constante (const) no se puede volver a asignar." },
  { lang: "Python", lineas: ["def sumar(a, b):", "    resultado = a + b", "print(sumar(2, 3))"], malo: 1, porque: "La función no tiene return: imprime None en vez de 5." },
  { lang: "HTML", lineas: ["<ul>", "  <li>Inicio</li>", "  <li>Blog</li>", "<ul>"], malo: 3, porque: "La etiqueta de cierre lleva barra: </ul>." },
  { lang: "JavaScript", lineas: ["let total = 0;", "for (let i = 0; i < 5; i--) {", "  total += i;", "}"], malo: 1, porque: "i-- hace que i baje y el bucle nunca termina: debe ser i++." },
  { lang: "SQL", lineas: ["SELECT nombre", "FORM alumnos", "WHERE edad > 18;"], malo: 1, porque: "Es FROM, no FORM." },
  { lang: "Python", lineas: ["lista = [10, 20, 30]", "print(lista[3])"], malo: 1, porque: "Los índices van de 0 a 2: lista[3] no existe." },
  { lang: "JavaScript", lineas: ["function saludar(nombre) {", '  return "Hola " + nombre;', "}", "console.log(saludar());"], malo: 3, porque: "No se pasa el nombre: imprime «Hola undefined»." },
  { lang: "CSS", lineas: [".boton {", "  color: blue", "  padding: 8px;", "}"], malo: 1, porque: "Falta el punto y coma (;) después de blue." },
  { lang: "JavaScript", lineas: ["const nums = [1, 2, 3];", "console.log(nums.lenght);"], malo: 1, porque: "Está mal escrito: es length." },
  { lang: "Python", lineas: ["import random", "n = random.randint(1, 6)", 'print("Salió: " + n)'], malo: 2, porque: "No se puede sumar texto con un número: usa str(n)." },
  { lang: "JavaScript", lineas: ["if (x = 5) {", '  console.log("es cinco");', "}"], malo: 0, porque: "x = 5 asigna; para comparar se usa === ." },
  { lang: "HTML", lineas: ['<img src="foto.png" alt="Foto">', '<a href="/inicio">Inicio<a>'], malo: 1, porque: "El enlace se cierra con </a>." },
];

// Completa el código: la primera opción es la correcta
export const COMPLETA = [
  { lang: "Python", codigo: "for i in ___(5):\n    print(i)", opciones: ["range", "len", "list", "loop"] },
  { lang: "JavaScript", codigo: 'const nombres = ["Ana", "Luis"];\nconsole.log(nombres.___);', opciones: ["length", "size", "count", "len"] },
  { lang: "Python", codigo: '___ saludar():\n    print("Hola")', opciones: ["def", "function", "func", "fn"] },
  { lang: "HTML", codigo: '<___ href="/inicio">Inicio</a>', opciones: ["a", "link", "href", "url"] },
  { lang: "SQL", codigo: "SELECT * ___ alumnos;", opciones: ["FROM", "IN", "WHERE", "INTO"] },
  { lang: "JavaScript", codigo: "___ (let i = 0; i < 3; i++) {\n  console.log(i);\n}", opciones: ["for", "while", "loop", "each"] },
  { lang: "Python", codigo: 'nombres = ["Ana"]\nnombres.___("Luis")', opciones: ["append", "push", "add", "put"] },
  { lang: "CSS", codigo: "/* texto rojo */\n.titulo {\n  ___: red;\n}", opciones: ["color", "font-color", "text-color", "fill-color"] },
  { lang: "Terminal", codigo: 'git ___ -m "primer commit"', opciones: ["commit", "push", "add", "save"] },
  { lang: "Python", codigo: 'if edad >= 18:\n    print("Mayor")\n___:\n    print("Menor")', opciones: ["else", "elif", "otherwise", "then"] },
  { lang: "JavaScript", codigo: 'const boton = document.___("#enviar");', opciones: ["querySelector", "getElement", "find", "select"] },
  { lang: "Python", codigo: 'with ___("datos.txt") as f:\n    print(f.read())', opciones: ["open", "file", "read", "load"] },
  { lang: "JavaScript", codigo: "const datos = ___.parse(texto);", opciones: ["JSON", "Object", "Parse", "Text"] },
  { lang: "SQL", codigo: "INSERT ___ alumnos (nombre) VALUES ('Ana');", opciones: ["INTO", "TO", "IN", "FROM"] },
];

// Parejas: cada concepto con lo que significa
export const PAREJAS = [
  ["if", "Toma una decisión"], ["for", "Repite varias veces"], ["def", "Crea una función"], ["return", "Devuelve un valor"],
  ["print()", "Muestra en pantalla"], ["<h1>", "Título grande en HTML"], ["SELECT", "Lee datos de una tabla"], ["git commit", "Guarda una foto del proyecto"],
  ["[1, 2, 3]", "Una lista"], ["True", "Verdadero"], ["CSS", "Le da estilo a la web"], ["API", "Puerta entre programas"],
  ["404", "Página no encontrada"], ["len()", "Cuenta los elementos"], ["//", "Comentario en JavaScript"], ["<a>", "Un enlace"],
];

// ⚡ Verdadero o falso: [lenguaje, afirmación o código, ¿es verdad?, por qué]
export const VERDADERO = [
  ["Python", "len(\"hola\") == 4", true, "«hola» tiene 4 letras."],
  ["Python", "Las listas de Python empiezan en el índice 1.", false, "Empiezan en 0: lista[0] es el primer elemento."],
  ["Python", "3 // 2 == 1", true, "// es división entera: 3 // 2 da 1."],
  ["Python", "\"5\" + 5 da 10", false, "Da error: no se puede sumar texto con número sin convertir."],
  ["Python", "Una tupla se puede modificar después de crearla.", false, "Las tuplas son inmutables; las listas sí cambian."],
  ["Python", "bool([]) es False", true, "Una lista vacía cuenta como falsa."],
  ["Python", "range(3) produce 0, 1, 2", true, "range(n) va de 0 hasta n − 1."],
  ["Python", "print(type(3.0)) muestra <class 'int'>", false, "3.0 es float."],
  ["Python", "Los diccionarios guardan pares clave: valor.", true, "Ejemplo: {\"nombre\": \"Ana\"}."],
  ["JavaScript", "0.1 + 0.2 === 0.3", false, "Por los decimales en binario da 0.30000000000000004."],
  ["JavaScript", "typeof null === \"object\"", true, "Es un error histórico del lenguaje, pero es así."],
  ["JavaScript", "const permite reasignar la variable.", false, "const no se puede reasignar (aunque un objeto sí puede cambiar por dentro)."],
  ["JavaScript", "\"5\" == 5 es true", true, "== convierte tipos; por eso se recomienda ===."],
  ["JavaScript", "[1, 2, 3].length === 3", true, "El arreglo tiene 3 elementos."],
  ["JavaScript", "let tiene alcance de bloque.", true, "Solo existe dentro de las llaves { } donde se declaró."],
  ["JavaScript", "Array.map modifica el arreglo original.", false, "map devuelve un arreglo nuevo."],
  ["HTML", "<img> necesita etiqueta de cierre </img>.", false, "img es una etiqueta vacía: no se cierra."],
  ["HTML", "El atributo alt describe una imagen para lectores de pantalla.", true, "Es clave para la accesibilidad."],
  ["HTML", "Solo debería haber un <h1> principal por página.", true, "Es la práctica recomendada para la estructura."],
  ["CSS", "#titulo selecciona por clase.", false, "# es por id; . es por clase."],
  ["CSS", "display: flex sirve para alinear elementos en fila o columna.", true, "Es el modelo de caja flexible."],
  ["CSS", "margin es el espacio de adentro del borde.", false, "Ese es padding; margin es el de afuera."],
  ["SQL", "SELECT * trae todas las columnas.", true, "El asterisco significa todas."],
  ["SQL", "WHERE va antes de FROM.", false, "El orden es SELECT … FROM … WHERE …"],
  ["SQL", "Una llave primaria puede repetirse.", false, "La llave primaria es única para cada fila."],
  ["SQL", "COUNT(*) cuenta las filas.", true, "Cuenta todas las filas del resultado."],
  ["Git", "git commit sube los cambios a GitHub.", false, "commit guarda en tu equipo; git push los sube."],
  ["Git", "git status muestra los archivos cambiados.", true, "Es lo primero que conviene revisar."],
  ["Git", "Una rama permite trabajar sin tocar main.", true, "Para eso sirven las ramas."],
  ["General", "Un bucle infinito termina solo después de un rato.", false, "Sigue para siempre hasta que lo detengas."],
  ["General", "HTTP 404 significa «no encontrado».", true, "El recurso pedido no existe."],
  ["General", "Una API permite que dos programas se comuniquen.", true, "Define cómo pedir y recibir datos."],
  ["General", "1 byte son 8 bits.", true, "Así es: 8 bits = 1 byte."],
  ["General", "JSON solo funciona con JavaScript.", false, "JSON es un formato de texto que usan casi todos los lenguajes."],
].map(([lang, codigo, v, por]) => ({ lang, codigo, opciones: v ? ["Verdadero", "Falso"] : ["Falso", "Verdadero"], fijas: true, por }));

// 🏁 Carreras por dificultad. Fácil: frases cortas con palabras sencillas. Difícil: textos largos con signos, números y mayúsculas.
export const TEXTOS_FACIL = [
  "el gato duerme en la silla al lado de la ventana",
  "me gusta aprender algo nuevo cada dia",
  "la casa tiene una puerta roja y dos ventanas",
  "hoy vamos a escribir rapido y sin mirar las teclas",
  "un buen programa empieza con una buena idea",
  "mi perro corre en el parque todas las tardes",
  "el agua del rio esta fria en la manana",
  "las manos van en la fila del medio del teclado",
  "escribe despacio primero y luego mas rapido",
  "el computador guarda los datos en la memoria",
  "la luna sale de noche y el sol de dia",
  "practicar un poco cada dia es la clave",
  "ana lee un libro mientras toma cafe",
  "un error no es malo si aprendes de el",
];
export const TEXTOS_DIFICIL = [
  "En 1969, el software del Apolo 11 evitó que se cancelara el alunizaje: el computador se sobrecargó, pero priorizó las tareas críticas. ¿Sabías que ese código se escribió en papel antes de llegar a la nave? Hoy, un celular tiene millones de veces más memoria.",
  "«Primero resuelve el problema; después, escribe el código». Esa frase resume una idea clave: pensar antes de teclear ahorra horas de depuración. Divide el reto en pasos pequeños (entrada, proceso y salida) y prueba cada uno por separado.",
  "Un buen commit dice QUÉ cambió y POR QUÉ: «Corrige el cálculo del IVA (19 %) en facturas con descuento». Evita mensajes como «cambios» o «arreglos varios»; dentro de seis meses no recordarás qué hiciste el martes 14 de marzo.",
  "La contraseña «123456» sigue apareciendo entre las más usadas del mundo. Una buena clave combina mayúsculas, minúsculas, números y símbolos (#, %, &), tiene más de 12 caracteres y no se repite en otros sitios. ¡Usa un gestor de contraseñas!",
  "Los algoritmos de ordenamiento no son iguales: burbuja compara pares vecinos una y otra vez, mientras que «quicksort» elige un pivote y divide la lista. Con 1.000.000 de datos, la diferencia puede ser de horas contra segundos.",
  "HTTP responde con códigos: 200 significa «todo bien», 301 «me mudé», 404 «no existe» y 500 «algo falló en el servidor». Cuando una página no carga, abrir la consola (F12) y revisar la pestaña de red te dice cuál de ellos recibiste.",
  "Ada Lovelace escribió en 1843 que la máquina analítica podría componer música si se le daban las reglas correctas. Casi doscientos años después, los modelos de IA generan canciones, imágenes y código: ¿qué habría pensado ella?",
  "Antes de entregar un proyecto, revisa: ¿funciona con datos vacíos? ¿Qué pasa si el usuario escribe letras donde van números? ¿Se ve bien en un celular de 360 px? Probar los casos raros es lo que separa un trabajo «normal» de uno profesional.",
];
export const CODIGOS_FACIL = [
  { lang: "Python", codigo: "print(\"hola mundo\")" },
  { lang: "Python", codigo: "edad = 17\nprint(edad)" },
  { lang: "Python", codigo: "for i in range(3):\n    print(i)" },
  { lang: "JavaScript", codigo: "let nombre = \"Ana\";\nconsole.log(nombre);" },
  { lang: "JavaScript", codigo: "const total = 5 + 3;" },
  { lang: "HTML", codigo: "<h1>Hola</h1>\n<p>Bienvenido</p>" },
  { lang: "CSS", codigo: "body {\n  color: blue;\n}" },
  { lang: "SQL", codigo: "SELECT nombre FROM alumnos;" },
];
export const CODIGOS_DIFICIL = [
  { lang: "Python", codigo: "def promedio(notas):\n    if not notas:\n        return 0\n    return round(sum(notas) / len(notas), 2)\n\nprint(promedio([4.5, 3.8, 5.0]))" },
  { lang: "JavaScript", codigo: "const pares = [1, 2, 3, 4, 5, 6]\n  .filter((n) => n % 2 === 0)\n  .map((n) => n * 10);\nconsole.log(`Pares: ${pares.join(\", \")}`);" },
  { lang: "JavaScript", codigo: "async function cargar(url) {\n  const r = await fetch(url);\n  if (!r.ok) throw new Error(`HTTP ${r.status}`);\n  return r.json();\n}" },
  { lang: "Python", codigo: "precios = {\"pan\": 2500, \"leche\": 4200}\nfor producto, valor in precios.items():\n    print(f\"{producto}: ${valor:,}\")" },
  { lang: "SQL", codigo: "SELECT curso, COUNT(*) AS total\nFROM inscripciones\nWHERE anio = 2026\nGROUP BY curso\nHAVING COUNT(*) > 10;" },
  { lang: "CSS", codigo: ".tarjeta:hover {\n  transform: translateY(-4px);\n  box-shadow: 0 8px 20px rgba(0, 0, 0, .2);\n}" },
];
