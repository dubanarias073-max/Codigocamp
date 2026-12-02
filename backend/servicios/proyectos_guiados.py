"""Proyectos guiados en Trabajo: un proyecto real paso a paso. Codi revisa cada paso en el servidor (con reglas sobre los
archivos) y, si la IA está disponible, da un consejo. Al terminar se gana un premio y queda en el perfil.

Cada paso tiene «comprobar»: una lista de reglas sobre un archivo de la carpeta del proyecto:
  {"archivo": "app.py", "regex": r"...", "msg": "lo que falta"}        el archivo debe cumplir la expresión
  {"archivo": "app.py", "no": r"...", "msg": "..."}                   el archivo NO debe tener eso
  {"existe": "templates/index.html", "msg": "..."}                     el archivo debe existir
Los archivos viven en la carpeta proyectos/<id>/ del proyecto de Trabajo.
"""
import re

PREMIO_DIAMANTES = 150

PROYECTOS = [
    {
        "id": "web-personal", "titulo": "Tu página personal", "lenguaje": "html", "nivel": "Principiante", "icono": "🌐", "minutos": 40,
        "descripcion": "Haz una página web con tu presentación, tus habilidades y un formulario de contacto, con HTML y CSS.",
        "archivos": {
            "index.html": "<!DOCTYPE html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Mi página</title>\n</head>\n<body>\n\n</body>\n</html>\n",
            "estilos.css": "/* Aquí van los estilos de tu página */\n",
        },
        "pasos": [
            {"titulo": "Un título con tu nombre", "explicacion": "Dentro de <body> escribe un encabezado <h1> con tu nombre y un párrafo <p> que diga quién eres.",
             "pista": "<h1>Ana Gómez</h1>\n<p>Estudio programación y me encanta crear páginas web.</p>",
             "comprobar": [{"archivo": "index.html", "regex": r"<body[^>]*>[\s\S]*<h1[^>]*>\s*\S[\s\S]*</h1>", "msg": "Falta un <h1> con tu nombre dentro de <body>."},
                           {"archivo": "index.html", "regex": r"<p[^>]*>\s*\S[\s\S]*?</p>", "msg": "Falta un párrafo <p> que te presente."}]},
            {"titulo": "Conecta los estilos", "explicacion": "En <head> enlaza estilos.css con <link rel=\"stylesheet\" href=\"estilos.css\">. En estilos.css dale a body una fuente y un color de fondo.",
             "pista": "body {\n  font-family: system-ui, sans-serif;\n  background: #f1f5f9;\n}",
             "comprobar": [{"archivo": "index.html", "regex": r"<link[^>]+href=[\"']estilos\.css[\"']", "msg": "Falta el <link> que conecta estilos.css en el <head>."},
                           {"archivo": "estilos.css", "regex": r"body\s*\{[^}]*font-family", "msg": "En estilos.css, body todavía no tiene font-family."},
                           {"archivo": "estilos.css", "regex": r"body\s*\{[^}]*background", "msg": "En estilos.css, body todavía no tiene color de fondo (background)."}]},
            {"titulo": "Tus habilidades en una lista", "explicacion": "Agrega un <h2>Habilidades</h2> y debajo una lista <ul> con al menos 3 <li>.",
             "pista": "<h2>Habilidades</h2>\n<ul>\n  <li>HTML</li>\n  <li>CSS</li>\n  <li>Python</li>\n</ul>",
             "comprobar": [{"archivo": "index.html", "regex": r"<h2[^>]*>[\s\S]*?</h2>", "msg": "Falta el subtítulo <h2>."},
                           {"archivo": "index.html", "regex": r"<ul[^>]*>(?:[\s\S]*?<li[^>]*>[\s\S]*?</li>){3}", "msg": "La lista <ul> necesita al menos 3 elementos <li>."}]},
            {"titulo": "Una foto o un ícono", "explicacion": "Agrega una imagen con <img src=\"...\" alt=\"...\">. El atributo alt describe la imagen para quien no la ve.",
             "pista": "<img src=\"https://placehold.co/160\" alt=\"Mi foto\">",
             "comprobar": [{"archivo": "index.html", "regex": r"<img[^>]+src=[\"'][^\"']+[\"']", "msg": "Falta una etiqueta <img> con src."},
                           {"archivo": "index.html", "regex": r"<img[^>]+alt=[\"'][^\"']+[\"']", "msg": "La imagen necesita un alt que la describa."}]},
            {"titulo": "Formulario de contacto", "explicacion": "Haz un <form> con un <input type=\"email\"> (con su <label>), un <textarea> y un <button>.",
             "pista": "<form>\n  <label for=\"correo\">Correo</label>\n  <input id=\"correo\" type=\"email\" required>\n  <textarea placeholder=\"Tu mensaje\"></textarea>\n  <button>Enviar</button>\n</form>",
             "comprobar": [{"archivo": "index.html", "regex": r"<form[\s\S]*</form>", "msg": "Falta el <form>."},
                           {"archivo": "index.html", "regex": r"<input[^>]+type=[\"']email[\"']", "msg": "Falta un <input type=\"email\">."},
                           {"archivo": "index.html", "regex": r"<label[^>]*>", "msg": "Falta un <label> para el campo."},
                           {"archivo": "index.html", "regex": r"<textarea", "msg": "Falta el <textarea> del mensaje."},
                           {"archivo": "index.html", "regex": r"<button", "msg": "Falta el <button> para enviar."}]},
            {"titulo": "Que se vea bien en el celular", "explicacion": "Agrega en <head> la etiqueta viewport y en el CSS una regla @media para pantallas pequeñas.",
             "pista": "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n\n/* en estilos.css */\n@media (max-width: 600px) {\n  body { padding: 12px; }\n}",
             "comprobar": [{"archivo": "index.html", "regex": r"<meta[^>]+name=[\"']viewport[\"']", "msg": "Falta <meta name=\"viewport\"> en el <head>."},
                           {"archivo": "estilos.css", "regex": r"@media\s*\([^)]*max-width", "msg": "Falta una regla @media (max-width: …) en estilos.css."}]},
        ],
    },
    {
        "id": "lista-tareas-js", "titulo": "Lista de tareas con JavaScript", "lenguaje": "javascript", "nivel": "Principiante", "icono": "✅", "minutos": 50,
        "descripcion": "Una app de tareas que agrega, marca como hechas, borra y recuerda tus tareas con localStorage.",
        "archivos": {
            "index.html": "<!DOCTYPE html>\n<html lang=\"es\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Mis tareas</title>\n</head>\n<body>\n  <h1>Mis tareas</h1>\n  <form id=\"formulario\">\n    <input id=\"nueva\" placeholder=\"¿Qué tienes que hacer?\">\n    <button>Agregar</button>\n  </form>\n  <ul id=\"lista\"></ul>\n  <script src=\"app.js\"></script>\n</body>\n</html>\n",
            "app.js": "// Aquí va la lógica de tu lista de tareas\nconst formulario = document.getElementById(\"formulario\");\nconst entrada = document.getElementById(\"nueva\");\nconst lista = document.getElementById(\"lista\");\n",
        },
        "pasos": [
            {"titulo": "Un arreglo para las tareas", "explicacion": "Crea un arreglo tareas (let tareas = [];). Cada tarea será un objeto como { texto: \"Estudiar\", hecha: false }.",
             "pista": "let tareas = [];",
             "comprobar": [{"archivo": "app.js", "regex": r"(let|const|var)\s+tareas\s*=\s*\[", "msg": "Falta declarar el arreglo tareas."}]},
            {"titulo": "Dibuja la lista", "explicacion": "Escribe una función pintar() que vacíe la lista y cree un <li> por cada tarea con su texto.",
             "pista": "function pintar() {\n  lista.innerHTML = \"\";\n  for (const t of tareas) {\n    const li = document.createElement(\"li\");\n    li.textContent = t.texto;\n    lista.append(li);\n  }\n}",
             "comprobar": [{"archivo": "app.js", "regex": r"function\s+pintar\s*\(|const\s+pintar\s*=", "msg": "Falta la función pintar()."},
                           {"archivo": "app.js", "regex": r"createElement\(\s*[\"']li[\"']\s*\)", "msg": "pintar() debe crear un <li> por tarea con createElement(\"li\")."}]},
            {"titulo": "Agrega tareas", "explicacion": "Escucha el submit del formulario: evita que recargue la página (preventDefault), agrega la tarea al arreglo y llama a pintar().",
             "pista": "formulario.addEventListener(\"submit\", (e) => {\n  e.preventDefault();\n  if (!entrada.value.trim()) return;\n  tareas.push({ texto: entrada.value.trim(), hecha: false });\n  entrada.value = \"\";\n  pintar();\n});",
             "comprobar": [{"archivo": "app.js", "regex": r"addEventListener\(\s*[\"']submit[\"']", "msg": "Falta escuchar el evento submit del formulario."},
                           {"archivo": "app.js", "regex": r"preventDefault\(\)", "msg": "Usa preventDefault() para que la página no se recargue."},
                           {"archivo": "app.js", "regex": r"tareas\.push\(", "msg": "Agrega la tarea al arreglo con tareas.push(...)."}]},
            {"titulo": "Marcar como hecha", "explicacion": "Al hacer clic en un <li>, cambia hecha a su contrario y vuelve a pintar. Tacha las hechas con una clase CSS.",
             "pista": "li.addEventListener(\"click\", () => {\n  t.hecha = !t.hecha;\n  pintar();\n});\nif (t.hecha) li.classList.add(\"hecha\");",
             "comprobar": [{"archivo": "app.js", "regex": r"\.hecha\s*=\s*!", "msg": "Al hacer clic, cambia hecha a su contrario (t.hecha = !t.hecha)."},
                           {"archivo": "app.js", "regex": r"classList\.(add|toggle)\(", "msg": "Usa classList para marcar visualmente las tareas hechas."}]},
            {"titulo": "Borrar tareas", "explicacion": "Agrega un botón ✕ a cada tarea que la quite del arreglo (con splice o filter).",
             "pista": "const borrar = document.createElement(\"button\");\nborrar.textContent = \"✕\";\nborrar.addEventListener(\"click\", (e) => {\n  e.stopPropagation();\n  tareas = tareas.filter((x) => x !== t);\n  pintar();\n});\nli.append(borrar);",
             "comprobar": [{"archivo": "app.js", "regex": r"\.splice\(|\.filter\(", "msg": "Quita la tarea del arreglo con splice o filter."},
                           {"archivo": "app.js", "regex": r"createElement\(\s*[\"']button[\"']\s*\)", "msg": "Cada tarea necesita un botón para borrar."}]},
            {"titulo": "Que no se borren al recargar", "explicacion": "Guarda las tareas en localStorage (con JSON.stringify) cada vez que cambien y cárgalas al abrir (con JSON.parse).",
             "pista": "localStorage.setItem(\"tareas\", JSON.stringify(tareas));\n\n// al empezar:\nlet tareas = JSON.parse(localStorage.getItem(\"tareas\") || \"[]\");",
             "comprobar": [{"archivo": "app.js", "regex": r"localStorage\.setItem\([\s\S]*JSON\.stringify", "msg": "Guarda con localStorage.setItem(..., JSON.stringify(tareas))."},
                           {"archivo": "app.js", "regex": r"JSON\.parse\(\s*localStorage\.getItem", "msg": "Carga al empezar con JSON.parse(localStorage.getItem(...))."}]},
        ],
    },
    {
        "id": "api-flask", "titulo": "API de tienda con Flask", "lenguaje": "python", "nivel": "Intermedio", "icono": "🐍", "minutos": 60,
        "descripcion": "Una API REST con Flask: listar, ver, crear y borrar productos, con validación y códigos HTTP correctos.",
        "archivos": {
            "app.py": "from flask import Flask, jsonify, request\n\napp = Flask(__name__)\n\nproductos = [\n    {\"id\": 1, \"nombre\": \"Lápiz\", \"precio\": 1500},\n    {\"id\": 2, \"nombre\": \"Cuaderno\", \"precio\": 6000},\n]\n\n# Aquí van tus rutas\n",
            "README.md": "# API de tienda\n\nEnciéndela en la terminal con:\n\n```\nflask --app app run\n```\n\nY pruébala con el Cliente HTTP de Trabajo.\n",
        },
        "pasos": [
            {"titulo": "Listar productos", "explicacion": "Crea la ruta GET /productos que devuelva la lista con jsonify.",
             "pista": "@app.get(\"/productos\")\ndef listar():\n    return jsonify(productos)",
             "comprobar": [{"archivo": "app.py", "regex": r"@app\.(get|route)\(\s*[\"']/productos[\"']", "msg": "Falta la ruta /productos."},
                           {"archivo": "app.py", "regex": r"return\s+jsonify\(\s*productos\s*\)", "msg": "La ruta debe devolver jsonify(productos)."}]},
            {"titulo": "Ver un producto", "explicacion": "Crea GET /productos/<int:pid>. Si no existe, responde 404 con un mensaje.",
             "pista": "@app.get(\"/productos/<int:pid>\")\ndef ver(pid):\n    p = next((x for x in productos if x[\"id\"] == pid), None)\n    if p is None:\n        return jsonify(error=\"No existe\"), 404\n    return jsonify(p)",
             "comprobar": [{"archivo": "app.py", "regex": r"[\"']/productos/<int:\w+>[\"']", "msg": "Falta la ruta /productos/<int:pid>."},
                           {"archivo": "app.py", "regex": r",\s*404", "msg": "Si el producto no existe, responde con 404."}]},
            {"titulo": "Crear productos", "explicacion": "Crea POST /productos: lee el JSON con request.get_json(), agrégalo con un id nuevo y responde 201.",
             "pista": "@app.post(\"/productos\")\ndef crear():\n    datos = request.get_json() or {}\n    nuevo = {\"id\": max([p[\"id\"] for p in productos], default=0) + 1, \"nombre\": datos.get(\"nombre\"), \"precio\": datos.get(\"precio\")}\n    productos.append(nuevo)\n    return jsonify(nuevo), 201",
             "comprobar": [{"archivo": "app.py", "regex": r"@app\.(post\(\s*[\"']/productos[\"']|route\(\s*[\"']/productos[\"'][^)]*POST)", "msg": "Falta la ruta POST /productos."},
                           {"archivo": "app.py", "regex": r"request\.get_json\(", "msg": "Lee el cuerpo con request.get_json()."},
                           {"archivo": "app.py", "regex": r",\s*201", "msg": "Al crear, responde con el código 201."}]},
            {"titulo": "Valida los datos", "explicacion": "Si falta el nombre o el precio no es un número positivo, responde 400 con un mensaje claro.",
             "pista": "if not datos.get(\"nombre\") or not isinstance(datos.get(\"precio\"), (int, float)) or datos[\"precio\"] <= 0:\n    return jsonify(error=\"Nombre y precio positivo son obligatorios\"), 400",
             "comprobar": [{"archivo": "app.py", "regex": r",\s*400", "msg": "Responde 400 cuando los datos no son válidos."},
                           {"archivo": "app.py", "regex": r"isinstance\(|<=\s*0|<\s*1", "msg": "Revisa que el precio sea un número positivo."}]},
            {"titulo": "Borrar productos", "explicacion": "Crea DELETE /productos/<int:pid>: bórralo si existe (204) o responde 404.",
             "pista": "@app.delete(\"/productos/<int:pid>\")\ndef borrar(pid):\n    for i, p in enumerate(productos):\n        if p[\"id\"] == pid:\n            productos.pop(i)\n            return \"\", 204\n    return jsonify(error=\"No existe\"), 404",
             "comprobar": [{"archivo": "app.py", "regex": r"@app\.(delete\(|route\([^)]*DELETE)", "msg": "Falta la ruta DELETE."},
                           {"archivo": "app.py", "regex": r"204", "msg": "Al borrar, responde 204 (sin contenido)."}]},
            {"titulo": "Pruébala con peticiones", "explicacion": "Crea el archivo pruebas.http con al menos 3 peticiones (GET, POST y DELETE) para probar tu API con el Cliente HTTP.",
             "pista": "### Listar\nGET http://localhost:5000/productos\n\n### Crear\nPOST http://localhost:5000/productos\nContent-Type: application/json\n\n{\"nombre\": \"Borrador\", \"precio\": 800}\n\n### Borrar\nDELETE http://localhost:5000/productos/1",
             "comprobar": [{"existe": "pruebas.http", "msg": "Falta el archivo pruebas.http."},
                           {"archivo": "pruebas.http", "regex": r"GET\s+http", "msg": "pruebas.http necesita una petición GET."},
                           {"archivo": "pruebas.http", "regex": r"POST\s+http", "msg": "pruebas.http necesita una petición POST."},
                           {"archivo": "pruebas.http", "regex": r"DELETE\s+http", "msg": "pruebas.http necesita una petición DELETE."}]},
        ],
    },
    {
        "id": "juego-adivina-py", "titulo": "Juego: adivina el número", "lenguaje": "python", "nivel": "Principiante", "icono": "🎲", "minutos": 30,
        "descripcion": "Un juego de consola en Python: el programa piensa un número y tú lo adivinas con pistas.",
        "archivos": {"juego.py": "# Adivina el número\n# Ejecuta este archivo con el botón Ejecutar\n"},
        "pasos": [
            {"titulo": "Un número secreto", "explicacion": "Importa random y guarda en secreto un número entre 1 y 100 con random.randint.",
             "pista": "import random\n\nsecreto = random.randint(1, 100)",
             "comprobar": [{"archivo": "juego.py", "regex": r"import\s+random|from\s+random\s+import", "msg": "Importa el módulo random."},
                           {"archivo": "juego.py", "regex": r"randint\(\s*1\s*,\s*100\s*\)", "msg": "Usa random.randint(1, 100) para el número secreto."}]},
            {"titulo": "Pide un número", "explicacion": "Pide un número con input() y conviértelo a entero con int().",
             "pista": "intento = int(input(\"Adivina el número: \"))",
             "comprobar": [{"archivo": "juego.py", "regex": r"int\(\s*input\(", "msg": "Pide el número con int(input(...))."}]},
            {"titulo": "Da pistas", "explicacion": "Compara con if/elif/else: di si el secreto es mayor, menor o si acertó.",
             "pista": "if intento < secreto:\n    print(\"Es mayor\")\nelif intento > secreto:\n    print(\"Es menor\")\nelse:\n    print(\"¡Acertaste!\")",
             "comprobar": [{"archivo": "juego.py", "regex": r"\bif\b[\s\S]*\belif\b[\s\S]*\belse\b", "msg": "Usa if, elif y else para dar las pistas."}]},
            {"titulo": "Repite hasta acertar", "explicacion": "Mete todo en un ciclo while que siga hasta que acierte, y cuenta los intentos.",
             "pista": "intentos = 0\nwhile True:\n    intento = int(input(\"Adivina: \"))\n    intentos += 1\n    ...\n    if intento == secreto:\n        print(f\"¡Acertaste en {intentos} intentos!\")\n        break",
             "comprobar": [{"archivo": "juego.py", "regex": r"\bwhile\b", "msg": "Usa un ciclo while para repetir."},
                           {"archivo": "juego.py", "regex": r"intentos\s*\+=\s*1", "msg": "Cuenta los intentos con intentos += 1."}]},
            {"titulo": "Que no se rompa", "explicacion": "Si escriben letras, int() falla. Usa try/except ValueError para avisar y volver a pedir.",
             "pista": "try:\n    intento = int(input(\"Adivina: \"))\nexcept ValueError:\n    print(\"Escribe solo números\")\n    continue",
             "comprobar": [{"archivo": "juego.py", "regex": r"try\s*:[\s\S]*except\s+ValueError", "msg": "Protege el int(input()) con try/except ValueError."}]},
        ],
    },
    {
        "id": "sql-biblioteca", "titulo": "Base de datos de una biblioteca", "lenguaje": "sql", "nivel": "Intermedio", "icono": "📚", "minutos": 45,
        "descripcion": "Diseña tablas con llaves, inserta datos y responde preguntas con consultas SQL de verdad.",
        "archivos": {"biblioteca.sql": "-- Base de datos de una biblioteca\n-- Ejecuta este archivo con el botón Ejecutar (SQLite)\n"},
        "pasos": [
            {"titulo": "Tabla de libros", "explicacion": "Crea la tabla libros con id (llave primaria), titulo (texto obligatorio), autor y anio.",
             "pista": "CREATE TABLE libros (\n  id INTEGER PRIMARY KEY,\n  titulo TEXT NOT NULL,\n  autor TEXT,\n  anio INTEGER\n);",
             "comprobar": [{"archivo": "biblioteca.sql", "regex": r"(?i)create\s+table\s+libros", "msg": "Falta CREATE TABLE libros."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)primary\s+key", "msg": "La tabla necesita una PRIMARY KEY."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)titulo\s+\w+[^,]*not\s+null", "msg": "titulo debe ser NOT NULL."}]},
            {"titulo": "Socios y préstamos", "explicacion": "Crea socios (id, nombre) y prestamos (id, libro_id, socio_id, fecha) con FOREIGN KEY hacia libros y socios.",
             "pista": "CREATE TABLE socios (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);\nCREATE TABLE prestamos (\n  id INTEGER PRIMARY KEY,\n  libro_id INTEGER REFERENCES libros(id),\n  socio_id INTEGER REFERENCES socios(id),\n  fecha TEXT\n);",
             "comprobar": [{"archivo": "biblioteca.sql", "regex": r"(?i)create\s+table\s+socios", "msg": "Falta la tabla socios."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)create\s+table\s+prestamos", "msg": "Falta la tabla prestamos."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)references\s+libros|foreign\s+key[\s\S]*libros", "msg": "prestamos debe apuntar a libros (REFERENCES libros(id))."}]},
            {"titulo": "Inserta datos", "explicacion": "Agrega al menos 3 libros y 2 socios con INSERT INTO, y algunos préstamos.",
             "pista": "INSERT INTO libros (titulo, autor, anio) VALUES\n  ('Cien años de soledad', 'García Márquez', 1967),\n  ('El principito', 'Saint-Exupéry', 1943),\n  ('Python fácil', 'Ana Ruiz', 2022);",
             "comprobar": [{"archivo": "biblioteca.sql", "regex": r"(?i)insert\s+into\s+libros", "msg": "Inserta libros con INSERT INTO libros."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)insert\s+into\s+socios", "msg": "Inserta socios."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)insert\s+into\s+prestamos", "msg": "Inserta algunos préstamos."}]},
            {"titulo": "Consultas con JOIN", "explicacion": "Muestra qué socio tiene qué libro, uniendo las tres tablas con JOIN.",
             "pista": "SELECT s.nombre, l.titulo, p.fecha\nFROM prestamos p\nJOIN socios s ON s.id = p.socio_id\nJOIN libros l ON l.id = p.libro_id;",
             "comprobar": [{"archivo": "biblioteca.sql", "regex": r"(?i)select[\s\S]*join[\s\S]*join", "msg": "Usa dos JOIN para unir préstamos, socios y libros."}]},
            {"titulo": "Estadísticas", "explicacion": "Cuenta cuántos préstamos tiene cada socio con COUNT y GROUP BY, ordenado de mayor a menor.",
             "pista": "SELECT s.nombre, COUNT(*) AS total\nFROM prestamos p JOIN socios s ON s.id = p.socio_id\nGROUP BY s.nombre\nORDER BY total DESC;",
             "comprobar": [{"archivo": "biblioteca.sql", "regex": r"(?i)count\s*\(", "msg": "Usa COUNT(...)."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)group\s+by", "msg": "Agrupa con GROUP BY."},
                           {"archivo": "biblioteca.sql", "regex": r"(?i)order\s+by[\s\S]*desc", "msg": "Ordena de mayor a menor con ORDER BY ... DESC."}]},
        ],
    },
]
POR_ID = {p["id"]: p for p in PROYECTOS}


def carpeta(pid):
    return f"proyectos/{pid}/"


def revisar(pid, paso, archivos):
    """Revisa un paso con los archivos de la carpeta del proyecto ({ruta relativa: texto}). Devuelve la lista de lo que falta."""
    p = POR_ID[pid]
    reglas = p["pasos"][paso]["comprobar"]
    faltan = []
    for r in reglas:
        if "existe" in r:
            if r["existe"] not in archivos:
                faltan.append(r["msg"])
            continue
        texto = archivos.get(r["archivo"])
        if texto is None:
            faltan.append(f"No encuentro el archivo {r['archivo']} en {carpeta(pid)}.")
            continue
        sin_comentarios = _sin_comentarios(r["archivo"], texto)
        if "regex" in r and not re.search(r["regex"], sin_comentarios):
            faltan.append(r["msg"])
        if "no" in r and re.search(r["no"], sin_comentarios):
            faltan.append(r["msg"])
    return faltan


def _sin_comentarios(ruta, texto):
    """Quita comentarios para que la pista copiada en un comentario no cuente como hecha."""
    if ruta.endswith((".html", ".htm")):
        return re.sub(r"<!--[\s\S]*?-->", "", texto)
    if ruta.endswith((".js", ".css", ".ts")):
        return re.sub(r"/\*[\s\S]*?\*/|(?<![:\"'])//[^\n]*", "", texto)
    if ruta.endswith(".py"):
        return re.sub(r"(?m)^\s*#[^\n]*", "", texto)
    if ruta.endswith(".sql"):
        return re.sub(r"--[^\n]*", "", texto)
    return texto


def publico(p, avance=None):
    """Lo que ve el navegador (sin las expresiones de revisión)."""
    paso = avance.paso if avance else 0
    return {"id": p["id"], "titulo": p["titulo"], "lenguaje": p["lenguaje"], "nivel": p["nivel"], "icono": p["icono"], "minutos": p["minutos"],
            "descripcion": p["descripcion"], "carpeta": carpeta(p["id"]), "archivos": p["archivos"],
            "pasos": [{"titulo": s["titulo"], "explicacion": s["explicacion"], "pista": s["pista"]} for s in p["pasos"]],
            "paso": paso, "terminado": bool(avance and avance.terminado), "empezado": avance is not None}
