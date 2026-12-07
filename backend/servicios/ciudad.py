"""🏝️ Ciudad del Código: un mapa (tipo GTA 3) con una isla por cada curso de Aprende.

Cada encargo trae una historia, un código con un error y algo que hacer para arreglarlo. La respuesta correcta solo la
conoce el servidor. Las islas de HTML, CSS, JavaScript, Python y SQL tienen encargos escritos a mano; las demás toman
retos reales de su curso en Aprende. Se ganan dinero de la ciudad ($), reputación, XP y diamantes."""
import random

# (id, distrito, cliente (mascota), quién es, historia, lenguaje, código con error, pregunta, opciones, correcta, explicación, pago)
_M = [
    ("w1", "web", "monitor", "Doña Rosa, panadería", "Mi página no muestra la foto del pan del día. ¡Los clientes no ven nada!", "html",
     '<img scr="pan.jpg" alt="Pan del día">', "¿Qué arreglo?", ["Cambiar scr por src", "Quitar alt", "Poner </img> al final", "Cambiar .jpg por .png"], 0,
     "El atributo de la imagen se llama src (source). Con «scr» el navegador no sabe qué imagen cargar.", 120),
    ("w2", "web", "pixel", "Kevin, tienda de tenis", "El botón de comprar sale pegado al texto, se ve horrible.", "css",
     ".boton {\n  margin 12px;\n  padding: 8px 16px;\n}", "¿Qué está mal?", ["Falta «:» en margin", "padding no existe", "Las llaves van con []", "Falta ; después de }"], 0,
     "Cada propiedad CSS es nombre: valor; Sin los dos puntos, el navegador ignora la línea.", 110),
    ("w3", "web", "llaves", "Colegio La Esperanza", "El enlace a las notas no lleva a ningún lado.", "html",
     '<a href="notas.html>Ver notas</a>', "¿Cuál es el error?", ["Falta cerrar la comilla de href", "a no sirve para enlaces", "Falta target", "Debe ser <link>"], 0,
     'href="notas.html" necesita las dos comillas; sin la de cierre el resto de la etiqueta queda dentro del valor.', 110),
    ("w4", "web", "monitor", "Café El Grano", "Quiero el título centrado y sale a la izquierda.", "css",
     "h1 {\n  text-align: middle;\n}", "¿Qué valor va?", ["center", "centered", "mid", "50%"], 0, "text-align acepta left, right, center y justify.", 100),
    ("w5", "web", "cache", "Gimnasio Fuerza", "La lista de horarios sale con números y la quiero con puntos.", "html",
     "<ol>\n  <li>Lunes 6 a. m.</li>\n  <li>Martes 7 a. m.</li>\n</ol>", "¿Qué cambio?", ["Cambiar <ol> por <ul>", "Cambiar <li> por <p>", "Poner type=dot", "Quitar las etiquetas"], 0,
     "<ol> es lista ordenada (números); <ul> es lista con viñetas.", 100),
    ("w6", "web", "pixel", "Estudio de tatuajes", "En el celular la página se ve chiquitica, toca hacer zoom.", "html",
     "<head>\n  <title>Tattoo</title>\n</head>", "¿Qué falta?", ['<meta name="viewport" content="width=device-width, initial-scale=1">', "<meta charset='utf-8'>", "<style>", '<link rel="icon">'], 0,
     "La etiqueta viewport le dice al celular que use el ancho real de la pantalla.", 140),
    ("p1", "python", "bit", "Don Jorge, tienda de barrio", "Mi programa de cuentas dice error cuando sumo los precios.", "python",
     'precio = input("Precio: ")\ntotal = precio + 1000\nprint(total)', "¿Cómo lo arreglo?", ["int(input(...))", "Usar str()", "Cambiar + por -", "Quitar print"], 0,
     "input() siempre devuelve texto. Hay que convertirlo a número con int() o float() antes de sumar.", 130),
    ("p2", "python", "chip", "Academia de música", "El programa debía saludar a 3 alumnos y saluda solo a 2.", "python",
     'alumnos = ["Ana", "Luis", "Sofía"]\nfor i in range(1, 3):\n    print("Hola", alumnos[i])', "¿Qué cambio?", ["range(0, 3) o range(3)", "range(1, 4)", "alumnos[i+1]", "Usar while"], 0,
     "Las listas empiezan en 0; range(3) da 0, 1, 2.", 130),
    ("p3", "python", "compi", "Taller de motos", "Me sale IndentationError y no entiendo.", "python",
     "def revisar(moto):\nprint('Revisando', moto)", "¿Qué falta?", ["Sangría (4 espacios) dentro de la función", "Paréntesis en def", "Un return", "Comillas dobles"], 0,
     "En Python el cuerpo de una función va con sangría.", 120),
    ("p4", "python", "ram", "Veterinaria Patitas", "Quiero saber si el perro es cachorro (menos de 1 año) y siempre dice que no.", "python",
     'edad = 0.5\nif edad = 1:\n    print("Cachorro")', "¿Cuál es el arreglo?", ["if edad < 1:", "if edad == 1:", "if edad => 1:", "if (edad = 1):"], 0,
     "= asigna; para comparar se usa <, >, ==… Aquí queremos «menor que 1».", 120),
    ("p5", "python", "bit", "Club de lectura", "El programa debía contar los libros y siempre dice 0.", "python",
     "libros = ['A', 'B', 'C']\ncontador = 0\nfor l in libros:\n    contador == contador + 1\nprint(contador)", "¿Qué está mal?", ["== en vez de = al sumar", "Falta range", "print va dentro del for", "La lista está mal"], 0,
     "contador == ... compara y no guarda nada. Para guardar se usa = (o contador += 1).", 130),
    ("p6", "python", "chip", "Agencia de viajes", "La función calcula el precio con descuento, pero devuelve None.", "python",
     "def con_descuento(p):\n    p * 0.9\n\nprint(con_descuento(100))", "¿Qué falta?", ["return p * 0.9", "print dentro", "Paréntesis extra", "Cambiar 0.9 por 90"], 0,
     "Sin return, una función devuelve None.", 130),
    ("d1", "datos", "cache", "Supermercado El Ahorro", "Quiero ver solo los productos de más de 5.000 pesos y me salen todos.", "sql",
     "SELECT nombre, precio FROM productos;", "¿Qué agrego?", ["WHERE precio > 5000", "ORDER BY precio", "LIMIT 5000", "GROUP BY precio"], 0,
     "WHERE filtra las filas que cumplen una condición.", 140),
    ("d2", "datos", "nube", "Hospital San Rafael", "La consulta da error de sintaxis.", "sql",
     "SELECT * FORM pacientes;", "¿Cuál es el error?", ["FORM debe ser FROM", "Falta WHERE", "* no se puede", "Falta GROUP BY"], 0, "La palabra clave es FROM.", 120),
    ("d3", "datos", "cache", "Colegio Nacional", "Quiero los estudiantes ordenados del más alto puntaje al más bajo.", "sql",
     "SELECT nombre, puntaje FROM notas ORDER BY puntaje;", "¿Qué agrego?", ["DESC al final", "ASC al final", "LIMIT 1", "WHERE puntaje"], 0,
     "ORDER BY ordena de menor a mayor por defecto; DESC lo invierte.", 130),
    ("d4", "datos", "nube", "Empresa de domicilios", "Quiero saber cuántos pedidos hay por ciudad.", "sql",
     "SELECT ciudad, COUNT(*) FROM pedidos;", "¿Qué falta?", ["GROUP BY ciudad", "ORDER BY ciudad", "WHERE ciudad", "DISTINCT"], 0,
     "Para contar por grupos se usa GROUP BY junto con COUNT.", 150),
    ("d5", "datos", "ram", "Gimnasio Fuerza", "Actualicé el precio de un plan… ¡y cambiaron TODOS!", "sql",
     "UPDATE planes SET precio = 90000;", "¿Qué faltó?", ["WHERE id = 3 (el plan que era)", "LIMIT", "ORDER BY", "COMMIT"], 0,
     "Sin WHERE, UPDATE cambia todas las filas. Siempre filtra qué fila quieres cambiar.", 160),
    ("d6", "datos", "cache", "Biblioteca municipal", "Busco los libros cuyo título empieza por «El» y no sale nada.", "sql",
     "SELECT * FROM libros WHERE titulo = 'El%';", "¿Qué cambio?", ["Usar LIKE en vez de =", "Usar IN", "Quitar el %", "Usar >"], 0,
     "El comodín % solo funciona con LIKE.", 140),
    ("j1", "js", "terminal", "Startup de música", "La página dice que la canción se llama undefined.", "js",
     'const cancion = { titulo: "Lluvia" };\nconsole.log(cancion.nombre);', "¿Qué arreglo?", ["cancion.titulo", "cancion[nombre]", "let en vez de const", "JSON.parse"], 0,
     "La propiedad se llama titulo; nombre no existe en el objeto.", 130),
    ("j2", "js", "debug", "App de domicilios", "El botón no hace nada cuando lo toco.", "js",
     'const b = document.querySelector("#pedir");\nb.addEventListener("clik", pedir);', "¿Cuál es el error?", ['"clik" debe ser "click"', "Falta ;", "querySelector no sirve", "pedir va con ()"], 0,
     'El evento se llama "click". Con un nombre mal escrito nunca se dispara.', 130),
    ("j3", "js", "terminal", "Tienda de ropa", "El total sale 1000500 en vez de 1500.", "js",
     'const a = "1000";\nconst b = 500;\nconsole.log(a + b);', "¿Cómo lo arreglo?", ["Number(a) + b", "a - b", "String(b)", "a * b"], 0,
     'Si uno es texto, + une textos. Convierte con Number() primero.', 140),
    ("j4", "js", "glitch", "Banco local", "Comparo la clave y deja entrar con cualquier número.", "js",
     'if (clave = 1234) {\n  entrar();\n}', "¿Qué cambio?", ["clave === 1234", "clave => 1234", "clave == '1234' = true", "if clave 1234"], 0,
     "= asigna (y siempre es verdadero). Para comparar usa ===.", 150),
    ("j5", "js", "debug", "Juego de trivia", "El ciclo debería mostrar 5 preguntas y no para nunca.", "js",
     "for (let i = 0; i < 5; i--) {\n  mostrar(i);\n}", "¿Qué está mal?", ["i-- debe ser i++", "i < 5 debe ser i > 5", "let por var", "Falta break"], 0,
     "Con i-- el contador baja y nunca llega a 5: ciclo infinito.", 140),
    ("j6", "js", "terminal", "Clínica dental", "La lista de citas sale vacía aunque llegan del servidor.", "js",
     'fetch("/api/citas").then(r => r.json()).then(datos => {\n  citas = datos;\n});\npintar(citas);', "¿Por qué?", ["pintar se ejecuta antes de que lleguen los datos; va dentro del then", "fetch no existe", "Falta JSON.stringify", "citas debe ser const"], 0,
     "fetch es asíncrono: lo que usa la respuesta debe ir dentro del .then (o con await).", 170),
    ("w7", "web", "llaves", "Floristería Margarita", "Puse una imagen de fondo y no aparece por ningún lado.", "css",
     "body {\n  background-image: 'flores.jpg';\n}", "¿Cómo se escribe?", ["url('flores.jpg')", "src('flores.jpg')", "img('flores.jpg')", "Sin comillas: flores.jpg"], 0,
     "Las imágenes en CSS van dentro de url(...).", 130),
    ("w8", "web", "monitor", "Pizzería Napoli", "El menú tiene 3 columnas en el computador y en el celular no cabe.", "css",
     ".menu {\n  display: grid;\n  grid-template-columns: 1fr 1fr 1fr;\n}\n@media (max-width 600px) {\n  .menu { grid-template-columns: 1fr; }\n}", "¿Qué falla?", ["Falta «:» en (max-width: 600px)", "grid no existe", "1fr debe ser 1px", "@media va dentro de .menu"], 0,
     "La condición del media query es (propiedad: valor), con dos puntos.", 150),
    ("p7", "python", "compi", "Granja Los Pinos", "Quiero guardar cuántos huevos puso cada gallina y me sale KeyError.", "python",
     'huevos = {"Pepa": 3}\nprint(huevos["Lola"])', "¿Cuál es la forma segura?", ['huevos.get("Lola", 0)', 'huevos["lola"]', "huevos[1]", 'huevos.find("Lola")'], 0,
     ".get(clave, valor_por_defecto) no se rompe si la clave no existe.", 140),
    ("p8", "python", "ram", "Taxi Rápido", "El programa debía repetir hasta que el cliente diga 'no', pero nunca termina.", "python",
     'r = "si"\nwhile r != "no":\n    print("¿Otro viaje?")', "¿Qué falta dentro del while?", ['r = input()', "break al inicio", "r == input()", "continue"], 0,
     "Si r nunca cambia dentro del ciclo, la condición siempre es verdadera: hay que volver a preguntar.", 150),
    ("d7", "datos", "nube", "Cine Estrella", "Quiero cada boleta con el nombre de su película y me salen todas las combinaciones.", "sql",
     "SELECT b.id, p.titulo\nFROM boletas b JOIN peliculas p;", "¿Qué falta?", ["ON b.pelicula_id = p.id", "WHERE b.id = 1", "GROUP BY p.titulo", "DISTINCT"], 0,
     "Un JOIN necesita la condición ON que dice cómo se relacionan las tablas.", 160),
    ("d8", "datos", "ram", "Tienda de mascotas", "Borré un producto viejo… ¡y se borró todo el inventario!", "sql",
     "DELETE FROM productos;", "¿Qué debí escribir?", ["DELETE FROM productos WHERE id = 8;", "DROP productos;", "DELETE * productos;", "REMOVE productos 8;"], 0,
     "Igual que UPDATE: sin WHERE, DELETE borra todas las filas.", 160),
    ("j7", "js", "glitch", "Emisora Onda 99", "Quiero mostrar los nombres en mayúscula y me sale undefined.", "js",
     'const locutores = ["ana", "beto"];\nconst grandes = locutores.map(n => { n.toUpperCase(); });\nconsole.log(grandes);', "¿Qué falta?", ["return dentro de las llaves", "Usar forEach", "toUppercase", "const por let"], 0,
     "Con llaves, la flecha necesita return; sin llaves (n => n.toUpperCase()) devuelve sola.", 160),
    ("j8", "js", "debug", "Juguetería Arcoíris", "Cambié el precio y JavaScript se queja: Assignment to constant variable.", "js",
     "const precio = 20000;\nprecio = 18000;", "¿Cómo lo arreglo?", ["let precio = 20000;", "var precio == 18000", "const precio := 18000", "Borrar la primera línea"], 0,
     "const no deja reasignar; si el valor va a cambiar, usa let.", 140),
]
_DIF = {  # dificultad de los encargos de opciones (los demás la traen escrita)
    "facil": "w1 w3 w4 w5 w7 p3 d1 d2 j1 j2",
    "dificil": "w8 p8 d7 j6 j7",
}
DIFICULTAD = {d: set(v.split()) for d, v in _DIF.items()}


def _dif(mid):
    return next((d for d, ids in DIFICULTAD.items() if mid in ids), "medio")


# Pago, XP y diamantes según la dificultad. El «gran trabajo» de cada isla paga mucho más.
PREMIO = {"facil": {"base": 100, "xp": 10, "gemas": 1}, "medio": {"base": 150, "xp": 15, "gemas": 2},
          "dificil": {"base": 230, "xp": 25, "gemas": 4}, "jefe": {"base": 520, "xp": 40, "gemas": 10}}

MISIONES = [{"id": m[0], "distrito": m[1], "cliente": m[2], "quien": m[3], "historia": m[4], "lenguaje": m[5], "codigo": m[6],
             "pregunta": m[7], "opciones": m[8], "correcta": m[9], "explicacion": m[10], "tipo": "opcion", "dif": _dif(m[0])} for m in _M]

# Encargos de otros tipos: «linea» (toca la línea con el error), «ordenar» (pon las líneas en orden)
# y «escribir» (escribe tú el arreglo). jefe=True es el gran trabajo de la isla.
MISIONES += [
    # ---- Isla Web
    {"id": "w9", "distrito": "web", "cliente": "pixel", "quien": "Restaurante La Fogata", "tipo": "linea", "dif": "medio", "lenguaje": "html",
     "historia": "El menú de arriba se volvió un solo enlace gigante. ¡Todo lleva a la misma página!",
     "codigo": '<nav>\n  <a href="/">Inicio</a>\n  <a href="/menu">Menú<a>\n  <a href="/contacto">Contacto</a>\n</nav>',
     "pregunta": "Toca la línea que tiene el error.", "correcta": 2, "explicacion": "La etiqueta se cierra con </a>; con <a> se abre otro enlace que se traga el resto."},
    {"id": "w10", "distrito": "web", "cliente": "monitor", "quien": "Papelería El Lápiz", "tipo": "ordenar", "dif": "facil", "lenguaje": "html",
     "historia": "Se me desordenó la página completa. ¿Me ayudas a ponerla en orden?",
     "lineas": ["<!DOCTYPE html>", "<html>", "<head><title>El Lápiz</title></head>", "<body><h1>Útiles</h1></body>", "</html>"],
     "pregunta": "Toca las líneas en el orden correcto.", "explicacion": "Primero el DOCTYPE, luego <html> con <head> y <body> adentro, y al final se cierra </html>."},
    {"id": "w11", "distrito": "web", "cliente": "llaves", "quien": "Revista Barrio Hoy", "tipo": "escribir", "dif": "medio", "lenguaje": "css",
     "historia": "Los párrafos importantes deben salir en rojo y no sé qué propiedad poner.",
     "codigo": "p.alerta {\n  ____: red;\n}", "pregunta": "Escribe la propiedad que va en el espacio.", "aceptadas": ["color"],
     "explicacion": "color cambia el color del texto; background-color cambia el fondo."},
    {"id": "w12", "distrito": "web", "cliente": "monitor", "quien": "Alcaldía del Barrio Web", "tipo": "escribir", "dif": "dificil", "jefe": True, "lenguaje": "css",
     "historia": "Gran trabajo: el logo de la alcaldía debe quedar centrado en la mitad exacta de la pantalla, horizontal y vertical.",
     "codigo": ".portada {\n  display: flex;\n  justify-content: center;\n  ____: center;\n  height: 100vh;\n}",
     "pregunta": "Escribe la propiedad que centra en vertical.", "aceptadas": ["align-items"],
     "explicacion": "En flex, justify-content alinea en el eje principal (horizontal) y align-items en el cruzado (vertical)."},
    # ---- Isla Python
    {"id": "p9", "distrito": "python", "cliente": "bit", "quien": "Profe Martha", "tipo": "linea", "dif": "medio", "lenguaje": "python",
     "historia": "Mi programa de notas no arranca: SyntaxError. Ya lo revisé tres veces.",
     "codigo": "def promedio(notas):\n    total = 0\n    for n in notas:\n        total += n\n    return total / len(notas",
     "pregunta": "Toca la línea que tiene el error.", "correcta": 4, "explicacion": "A len(notas falta el paréntesis de cierre: len(notas)."},
    {"id": "p10", "distrito": "python", "cliente": "chip", "quien": "Panadería Doble Pan", "tipo": "ordenar", "dif": "medio", "lenguaje": "python",
     "historia": "Copié el programa por partes y quedó revuelto. Debe pedir un número y mostrar el doble.",
     "lineas": ["def doble(x):", "    return x * 2", "n = int(input('Número: '))", "print(doble(n))"],
     "pregunta": "Toca las líneas en el orden correcto.", "explicacion": "Primero se define la función (con su cuerpo con sangría) y después se usa."},
    {"id": "p11", "distrito": "python", "cliente": "compi", "quien": "Droguería Salud", "tipo": "escribir", "dif": "medio", "lenguaje": "python",
     "historia": "Los precios tienen decimales y int() me los corta.",
     "codigo": "precio = ____(input('Precio: '))\nprint(precio * 1.19)", "pregunta": "Escribe la función que va en el espacio.", "aceptadas": ["float"],
     "explicacion": "float() convierte a número con decimales; int() solo a enteros."},
    {"id": "p12", "distrito": "python", "cliente": "ram", "quien": "Museo de los Palíndromos", "tipo": "escribir", "dif": "dificil", "jefe": True, "lenguaje": "python",
     "historia": "Gran trabajo: el museo necesita saber si una palabra se lee igual al revés. Falta la parte que invierte el texto.",
     "codigo": "def es_palindromo(s):\n    return s == ____", "pregunta": "Escribe la expresión que invierte s.", "aceptadas": ["s[::-1]", "''.join(reversed(s))", '"".join(reversed(s))'],
     "explicacion": "s[::-1] recorre el texto de atrás hacia adelante (paso -1)."},
    # ---- Isla Datos
    {"id": "d9", "distrito": "datos", "cliente": "cache", "quien": "Distribuidora Andina", "tipo": "linea", "dif": "dificil", "lenguaje": "sql",
     "historia": "Quiero los vendedores con más de 10 ventas y la base de datos me regaña.",
     "codigo": "SELECT vendedor, COUNT(*)\nFROM ventas\nWHERE COUNT(*) > 10\nGROUP BY vendedor;",
     "pregunta": "Toca la línea que tiene el error.", "correcta": 2,
     "explicacion": "WHERE filtra filas antes de agrupar; para filtrar por COUNT se usa HAVING después de GROUP BY."},
    {"id": "d10", "distrito": "datos", "cliente": "nube", "quien": "Liga de fútbol barrial", "tipo": "ordenar", "dif": "facil", "lenguaje": "sql",
     "historia": "Quiero la tabla de goleadores, pero la consulta quedó al revés.",
     "lineas": ["SELECT nombre, goles", "FROM jugadores", "WHERE goles > 0", "ORDER BY goles DESC;"],
     "pregunta": "Toca las líneas en el orden correcto.", "explicacion": "El orden es SELECT → FROM → WHERE → ORDER BY."},
    {"id": "d11", "distrito": "datos", "cliente": "ram", "quien": "Almacén Todo a Mil", "tipo": "escribir", "dif": "medio", "lenguaje": "sql",
     "historia": "Necesito el precio promedio de todos los productos.",
     "codigo": "SELECT ____(precio)\nFROM productos;", "pregunta": "Escribe la función que va en el espacio.", "aceptadas": ["avg"],
     "explicacion": "AVG() calcula el promedio; SUM() suma y COUNT() cuenta."},
    {"id": "d12", "distrito": "datos", "cliente": "nube", "quien": "Banco del Puerto", "tipo": "escribir", "dif": "dificil", "jefe": True, "lenguaje": "sql",
     "historia": "Gran trabajo: la gerente quiere saber cuántos clientes tiene el banco. Escribe la consulta completa.",
     "codigo": "-- tabla: clientes (id, nombre, ciudad)\n", "pregunta": "Escribe la consulta.",
     "aceptadas": ["select count(*) from clientes", "select count(id) from clientes", "select count(1) from clientes"],
     "explicacion": "SELECT COUNT(*) FROM clientes; cuenta todas las filas de la tabla."},
    # ---- Isla JavaScript
    {"id": "j9", "distrito": "js", "cliente": "terminal", "quien": "Mercado en línea", "tipo": "linea", "dif": "dificil", "lenguaje": "js",
     "historia": "Si el carrito está vacío la página explota con TypeError.",
     "codigo": "const total = carrito.reduce((suma, p) => {\n  return suma + p.precio;\n});\nconsole.log(total);",
     "pregunta": "Toca la línea que hay que cambiar.", "correcta": 2,
     "explicacion": "reduce necesita un valor inicial: }, 0); Sin él, con el arreglo vacío lanza error."},
    {"id": "j10", "distrito": "js", "cliente": "debug", "quien": "Restaurante Sabor JS", "tipo": "ordenar", "dif": "medio", "lenguaje": "js",
     "historia": "El menú debe cargarse del servidor y mostrarse. Las líneas se mezclaron.",
     "lineas": ["async function cargar() {", '  const r = await fetch("/api/menu");', "  const datos = await r.json();", "  mostrar(datos);", "}"],
     "pregunta": "Toca las líneas en el orden correcto.", "explicacion": "Primero se pide (fetch), luego se lee el JSON y por último se usa."},
    {"id": "j11", "distrito": "js", "cliente": "glitch", "quien": "Blog de Valentina", "tipo": "escribir", "dif": "medio", "lenguaje": "js",
     "historia": "Quiero cambiar el título por código, pero no sé cómo atraparlo.",
     "codigo": 'const t = document.____("#titulo");\nt.textContent = "¡Hola!";', "pregunta": "Escribe el método que va en el espacio.", "aceptadas": ["querySelector"],
     "explicacion": "querySelector recibe un selector CSS (#id, .clase…) y devuelve el primer elemento."},
    {"id": "j12", "distrito": "js", "cliente": "terminal", "quien": "Torre de Control JS", "tipo": "escribir", "dif": "dificil", "jefe": True, "lenguaje": "js",
     "historia": "Gran trabajo: la app se cae cuando un usuario no tiene dirección. Escribe cómo leer la ciudad sin que se rompa.",
     "codigo": "// usuario.direccion puede no existir\nconsole.log(____);", "pregunta": "Escribe la expresión para leer la ciudad.",
     "aceptadas": ["usuario.direccion?.ciudad", "usuario?.direccion?.ciudad"],
     "explicacion": "El encadenamiento opcional ?. devuelve undefined en vez de romperse si algo no existe."},
]
for _m in MISIONES:
    _m["jefe"] = bool(_m.get("jefe"))
    _m["pago"] = PREMIO["jefe" if _m["jefe"] else _m["dif"]]["base"] + (sum(map(ord, _m["id"])) % 4) * 10
_ISLA_DE_LENGUAJE = {"html": "html", "css": "css", "python": "python", "sql": "sql", "js": "javascript"}
for _m in MISIONES:
    _m["distrito"] = _ISLA_DE_LENGUAJE[_m["lenguaje"]]


# Tipos de trabajo, para que no todo sea «hablar y responder»:
#  · taller: el cliente te explica y arreglas ahí mismo.
#  · urgente: tienes 60 segundos desde que aceptas; si lo logras, +50 %.
#  · entrega: recoges el arreglo y lo llevas a otra persona de la isla (en vehículo es más fácil); +30 %.
#  · doble: el cliente tiene dos problemas seguidos (el segundo es otro reto de la isla); +60 %.
MODALIDADES = {
    "taller": {"nombre": "Arreglo", "bono": 0},
    "urgente": {"nombre": "¡Urgente!", "bono": .5, "segundos": 60},
    "entrega": {"nombre": "Entrega", "bono": .3},
    "doble": {"nombre": "Doble problema", "bono": .6},
}


def modalidad(m):
    if m.get("jefe"):
        return "taller"
    if m.get("tipo") == "pc":   # el soporte técnico se hace ahí mismo (a veces con afán)
        return "urgente" if sum(map(ord, m["id"])) % 4 == 0 else "taller"
    k = sum(map(ord, m["id"])) % 10
    return "entrega" if k in (0, 1) else "urgente" if k in (2, 3) else "doble" if k == 4 else "taller"


def vip_del_dia(hoy, abiertas, lista):
    """Tres clientes VIP al día (pagan el doble de diamantes), en islas abiertas."""
    opciones = sorted(m["id"] for m in lista if m["distrito"] in abiertas and not m.get("jefe"))
    return random.Random(f"vip-{hoy}").sample(opciones, min(3, len(opciones)))
POR_ID = {m["id"]: m for m in MISIONES}
_MISIONES_FABRICA = list(MISIONES)
PREMIADAS_DIA = 8

# ------------------------------------------------------------------- islas = cursos de Aprende ----
BASE = ["html", "css", "javascript", "python", "sql"]        # las primeras (con encargos escritos a mano)
NOMBRES_BASE = {"html": "HTML", "css": "CSS", "javascript": "JavaScript", "python": "Python", "sql": "SQL"}
COLORES_BASE = {"html": "#f97316", "css": "#2dd4bf", "javascript": "#fbbf24", "python": "#60a5fa", "sql": "#f472b6"}
DIARIOS = 6            # encargos nuevos por barrio cada día (salen de los retos de Aprende y cambian a medianoche)
CLIENTES = ["monitor", "pixel", "llaves", "cache", "bit", "chip", "compi", "ram", "nube", "terminal", "debug", "glitch"]
NEGOCIOS = ["Panadería La Espiga", "Taller El Tornillo", "Droguería Vida", "Academia Futuro", "Tienda Don Pepe", "Cafetería Aroma",
            "Ferretería El Martillo", "Agencia Rumbo", "Floristería Lirio", "Gimnasio Titán", "Restaurante El Fogón", "Librería Páginas",
            "Peluquería Estilo", "Veterinaria Huellitas", "Papelería Arcoíris", "Clínica Sonrisa", "Emisora Estéreo", "Startup Nube Verde",
            "Colegio Los Andes", "Mercado Central", "Hotel Mirador", "Lavandería Burbuja", "Heladería Polar", "Taxi Seguro"]
HISTORIAS_EXTRA = ["Se cayó la página en plena promoción y los clientes se están yendo.", "El jefe llega en una hora y esto no corre.",
             "Mi hija lo hizo para la feria de ciencias y falló justo hoy.", "Esto funcionaba ayer. Hoy no. Nadie tocó nada… creo.",
             "Pagué a un programador y desapareció. Me dejó esto.", "Quiero lanzar mi tienda en línea esta noche.",
             "El sistema de turnos se volvió loco: todos tienen el turno 1.", "Mi abuela quiere aprender {curso} y le prometí ayudarla.",
             "Es para un concurso de {curso} y me falta esto.", "El profe dijo que esto tenía un error. ¿Cuál?",
             "Si esto no sale, mañana no abro el negocio.", "Hice una apuesta con mi socio: dice que esto no tiene arreglo.",
             "La alarma del almacén depende de este código. ¡Rápido!", "Estoy montando un videojuego y se trabó aquí.",
             "Necesito que esto quede bien antes de la reunión con inversionistas.", "Un hacker dejó esto así. ¿Lo puedes arreglar?"]
HISTORIAS = ["Estoy aprendiendo {curso} para mi negocio y me trabé aquí.", "Mi sobrino me dejó esto a medias y no sé seguir.",
             "El programa no hace lo que debería. ¿Me ayudas?", "Me dijeron que tú sabes de {curso}. Mira esto.",
             "Mañana tengo que entregarlo y no me sale.", "Llevo horas con esto y nada.", "Un cliente me pidió esto y no tengo idea.",
             "Copié esto de internet y algo falta.", "Quiero aprender bien {curso}: ¿cómo va esto?", "¡Ayuda! Esto se rompió justo hoy."]


# Cuatro islas grandes, como en GTA 3; cada curso de Aprende es un barrio de su isla.
GRUPOS = [
    {"id": "web", "nombre": "Isla Web", "color": "#f97316", "capacidad": 8,
     "cursos": ["html", "css", "javascript", "typescript", "node", "react", "reactnative"]},
    {"id": "lenguajes", "nombre": "Isla de los Lenguajes", "color": "#3b82f6", "capacidad": 15,
     "cursos": ["python", "java", "csharp", "kotlin", "swift", "php", "ruby", "go", "rust", "c", "cpp", "lua", "r"]},
    {"id": "datos", "nombre": "Isla de Datos", "color": "#ec4899", "capacidad": 4, "cursos": ["sql", "bd", "nosql"]},
    {"id": "sistema", "nombre": "Isla del Sistema", "color": "#22c55e", "capacidad": 6, "cursos": ["terminal", "linux", "git", "github", "docker"]},
]
TRABAJOS_ISLA = 15     # trabajos hechos en una isla para abrir el puente a la siguiente


def islas():
    """Barrios en orden (uno por curso), cada uno con la isla a la que pertenece."""
    try:
        from models import Course
        cursos = Course.query.filter_by(activo=True).order_by(Course.orden, Course.id).all()
    except Exception:
        cursos = []
    por_slug = {c.slug: c for c in cursos}
    slugs = list(dict.fromkeys(BASE + [c.slug for c in cursos]))
    grupo_de = {s: g["id"] for g in GRUPOS for s in g["cursos"]}
    cupo = {g["id"]: g["capacidad"] for g in GRUPOS}
    asignados = {g["id"]: [] for g in GRUPOS}
    for s in [s for g in GRUPOS for s in g["cursos"] if s in slugs] + [s for s in slugs if s not in grupo_de]:
        c = por_slug.get(s)
        quiere = grupo_de.get(s) or {"web": "web", "bd": "datos"}.get(getattr(c, "tipo", ""), "lenguajes")
        destino = quiere if len(asignados[quiere]) < cupo[quiere] else next((g["id"] for g in GRUPOS if len(asignados[g["id"]]) < cupo[g["id"]]), None)
        if destino:
            asignados[destino].append(s)
    lista = []
    for g in GRUPOS:
        for s in asignados[g["id"]]:
            c = por_slug.get(s)
            curso = c.nombre if c else NOMBRES_BASE.get(s, s)
            lista.append({"id": s, "curso": curso, "nombre": f"Barrio {curso}", "color": (c.color if c else None) or COLORES_BASE.get(s, g["color"]),
                          "isla": g["id"], "isla_nombre": g["nombre"]})
    return lista


def grupos_publicos():
    return [{k: g[k] for k in ("id", "nombre", "color")} for g in GRUPOS]


def _retos_curso(slug):
    """(id, tipo, orden de etapa) de los retos útiles del curso, en orden."""
    from models import Challenge, Course, Level, Section, Stage, db
    from sqlalchemy import func
    return db.session.query(Challenge.id, Challenge.tipo, Stage.orden, (func.length(Challenge.codigo) > 0).label("con_codigo")).join(Level, Level.id == Challenge.nivel_id).join(
        Section, Section.id == Level.seccion_id).join(Stage, Stage.id == Section.etapa_id).join(Course, Course.id == Stage.curso_id).filter(
        Course.slug == slug, Challenge.tipo.in_(("opcion", "completar", "ordenar"))).order_by(Stage.orden, Challenge.id).all()


def _desde_reto(r, isla, dif, jefe):
    """Convierte un reto de Aprende en un encargo de la ciudad."""
    rnd = random.Random(f"cliente-{r.id}")
    m = {"id": f"a{r.id}", "distrito": isla["id"], "cliente": rnd.choice(CLIENTES), "quien": rnd.choice(NEGOCIOS),
         "historia": rnd.choice(HISTORIAS + HISTORIAS_EXTRA).format(curso=isla["curso"]), "lenguaje": isla["id"], "codigo": r.codigo or "",
         "pregunta": r.enunciado, "explicacion": r.explicacion or "¡Eso era!", "dif": dif, "jefe": jefe, "reto": r.id}
    if r.tipo == "opcion":
        ops = [str(o) for o in (r.opciones or [])]
        if r.respuesta not in ops or len(ops) < 2:
            return None
        m.update(tipo="opcion", opciones=ops, correcta=ops.index(r.respuesta))
    elif r.tipo == "completar":
        if not r.respuesta:
            return None
        alt = (r.datos or {}).get("alternativas") or []
        m.update(tipo="escribir", aceptadas=[r.respuesta] + [str(a) for a in alt])
        if "___" not in m["pregunta"] and "___" not in m["codigo"]:
            m["pregunta"] += " (escribe la palabra que falta)"
    else:
        piezas = (r.datos or {}).get("piezas") or []
        if len(piezas) < 3 or len(set(piezas)) != len(piezas):
            return None
        m.update(tipo="ordenar", lineas=[str(x) for x in piezas], pregunta="Toca las líneas en el orden correcto." + (f" {r.enunciado}" if "rdena" not in r.enunciado else ""))
    m["pago"] = PREMIO["jefe" if jefe else dif]["base"] + (r.id % 4) * 10
    return m


def generadas(isla, cuantas, con_jefe, dia=""):
    """Encargos tomados de los retos del curso: mezcla de fácil, medio y difícil (siempre los mismos)."""
    if cuantas <= 0:
        return []
    try:
        filas = _retos_curso(isla["id"])
    except Exception:
        return []
    if not filas:
        return []
    from models import Challenge, db
    tercio = max(1, len(filas) // 3)
    # cada encargo pide un tipo distinto, para que no se repita «¿qué es…?»
    plan = [("facil", "codigo"), ("facil", "completar"), ("facil", "ordenar"), ("facil", "opcion"), ("medio", "completar"),
            ("medio", "codigo"), ("medio", "ordenar"), ("dificil", "completar"), ("dificil", "codigo"), ("dificil", "ordenar")][:cuantas]
    rnd = random.Random(f"ciudad-{isla['id']}-{dia}")   # cada día, otros retos y otra gente
    rnd.shuffle(plan)
    if con_jefe:   # el gran trabajo va al final y es de los difíciles
        plan.sort(key=lambda x: x[0] == "dificil" and x[1] in ("ordenar", "completar"))
    rango = {"facil": filas[:tercio], "medio": filas[tercio:2 * tercio] or filas, "dificil": filas[2 * tercio:] or filas}
    salida, usados = [], set()

    def sirve(f, clase):
        if clase == "codigo":
            return f.tipo == "opcion" and f.con_codigo
        return f.tipo == clase

    for k, (dif, clase) in enumerate(plan):
        jefe = con_jefe and k == len(plan) - 1
        candidatos = [f for f in rango[dif] if f.id not in usados and sirve(f, clase)] or \
            [f for f in filas if f.id not in usados and sirve(f, clase)] or [f for f in filas if f.id not in usados]
        for _ in range(10):
            if not candidatos:
                break
            f = candidatos.pop(rnd.randrange(len(candidatos)))
            usados.add(f.id)
            m = _desde_reto(db.session.get(Challenge, f.id), isla, dif, jefe)
            if m:
                salida.append(m)
                break
    return salida


_CACHE = {}           # (día, barrios) → encargos; se recalcula cada 10 minutos (las consultas a los retos son pesadas)


def misiones(lista_islas=None, dia=""):
    """Encargos de todas las islas: los escritos a mano (fijos, se hacen una vez) + los del día de cada barrio."""
    import copy
    import time
    from flask import current_app
    lista_islas = lista_islas or islas()
    clave = (dia, tuple(i["id"] for i in lista_islas))
    usar_cache = not current_app.testing
    if usar_cache and clave in _CACHE and time.time() - _CACHE[clave][0] < 600:
        return copy.deepcopy(_CACHE[clave][1])
    salida = _armar(lista_islas, dia)
    if usar_cache:
        if len(_CACHE) > 8:
            _CACHE.clear()
        _CACHE[clave] = (time.time(), copy.deepcopy(salida))
    return salida


PC_DIA = 2   # encargos de soporte técnico (computador o servidor de verdad) por barrio cada día


def soporte(isla, dia, cuantos=PC_DIA):
    """Encargos de soporte técnico: el computador (o el servidor) del cliente tiene un problema real."""
    from servicios import computador as PC
    salida = []
    for k in range(cuantos):
        rnd = random.Random(f"pc-{isla['id']}-{dia}-{k}")
        dif = ("facil", "medio", "dificil")[(k + rnd.randrange(3)) % 3]
        pc = PC.nuevo(rnd, dif)
        quien = rnd.choice(NEGOCIOS)
        salida.append({"id": f"apc-{isla['id']}-{k}-{str(dia).replace('-', '')}", "distrito": isla["id"], "cliente": rnd.choice(CLIENTES), "quien": quien,
                       "historia": PC.sintoma(pc, rnd), "lenguaje": "servidor" if pc.get("servidor") else "pc", "codigo": "",
                       "pregunta": "Revisa el servidor y déjalo funcionando." if pc.get("servidor") else "Revisa el computador, encuentra el problema y arréglalo.",
                       "explicacion": PC.EXPLICACION[pc["problema"]], "dif": dif, "jefe": False, "tipo": "pc", "pc": pc, "diario": True,
                       "pago": PREMIO[dif]["base"] + (60 if pc.get("servidor") else 20)})
    return salida


def _armar(lista_islas, dia):
    salida = []
    for isla in lista_islas:
        propias = [m for m in MISIONES if m["distrito"] == isla["id"]]
        diarios = generadas(isla, DIARIOS, not any(m["jefe"] for m in propias), dia)
        for m in diarios:
            m["diario"] = True
        salida += propias + diarios + soporte(isla, dia)
    return salida


def es_diaria(m):
    return bool(m.get("diario") or m.get("reto"))


def mision(mid, lista=None):
    if mid in POR_ID:
        return POR_ID[mid]
    if not str(mid).startswith("a"):
        return None
    return next((m for m in (lista or misiones()) if m["id"] == mid), None)


def premio_de(m):
    return PREMIO["jefe" if m["jefe"] else m["dif"]]


def orden_de(m, semilla):
    """Orden revuelto de opciones o líneas (siempre el mismo para la misma persona y encargo)."""
    import random
    n = len(m["opciones"] if m["tipo"] == "opcion" else m.get("lineas") or [])
    orden = list(range(n))
    rnd = random.Random(f"{m['id']}-{semilla}")
    rnd.shuffle(orden)
    if m["tipo"] == "ordenar" and orden == sorted(orden) and n > 1:
        orden = orden[1:] + orden[:1]
    return orden


_PUBLICO = ("id", "distrito", "cliente", "quien", "historia", "lenguaje", "pregunta", "pago", "tipo", "dif", "jefe")


def publica(m, semilla=0):
    """La misión sin la respuesta (las opciones y las líneas van revueltas)."""
    d = {k: m[k] for k in _PUBLICO} | {"codigo": m.get("codigo", "")}
    d["gemas"] = premio_de(m)["gemas"]
    d["curso"] = m.get("reto") is not None
    d["diario"] = es_diaria(m)
    d["modalidad"] = modalidad(m)
    if m["tipo"] == "pc":
        from servicios import computador as PC
        d["pc"] = {"servidor": bool(m["pc"].get("servidor"))}   # el computador completo se pide al abrirlo (/api/ciudad/pc)
    elif m["tipo"] == "opcion":
        d["opciones"] = [{"i": k, "texto": m["opciones"][o]} for k, o in enumerate(orden_de(m, semilla))]
    elif m["tipo"] == "ordenar":
        d["piezas"] = [{"i": k, "texto": m["lineas"][o]} for k, o in enumerate(orden_de(m, semilla))]
    return d


def _norm(texto, lenguaje):
    import re
    t = str(texto or "").strip().replace("“", '"').replace("”", '"').replace("‘", "'").replace("’", "'")
    t = re.sub(r"\s+", " ", t).rstrip(";").strip()
    t = re.sub(r"\s*([()\[\],.:?])\s*", r"\1", t)
    return t.lower() if lenguaje in ("sql", "css", "html", "bd", "nosql") else t


def es_correcta(m, semilla, respuesta, sesion=None):
    """respuesta: posición elegida (opcion), número de línea (linea), lista de posiciones (ordenar) o texto (escribir).
    sesion: el estado del servidor del jugador (solo para un servidor; lo guarda el servidor, no el navegador)."""
    t = m["tipo"]
    if t == "pc":
        from servicios import computador as PC
        return PC.revisar_pc(m["pc"], respuesta, sesion)[0]
    if t == "opcion":
        try:
            posicion = int(respuesta)
        except (TypeError, ValueError):
            return False
        orden = orden_de(m, semilla)
        return 0 <= posicion < len(orden) and orden[posicion] == m["correcta"]
    if t == "linea":
        try:
            return int(respuesta) == m["correcta"]
        except (TypeError, ValueError):
            return False
    if t == "ordenar":
        orden = orden_de(m, semilla)
        try:
            elegido = [orden[int(k)] for k in respuesta]
        except (TypeError, ValueError, IndexError):
            return False
        return elegido == list(range(len(m["lineas"])))
    if t == "escribir":
        dado = _norm(respuesta, m["lenguaje"])
        return any(dado == _norm(a, m["lenguaje"]) for a in m["aceptadas"])
    return False


def pista(m, semilla):
    """Ayuda pagada: quita opciones malas, acerca la línea, da el primer paso o las primeras letras."""
    t = m["tipo"]
    if t == "pc":
        from servicios import computador as PC
        return {"texto": PC.PISTAS[m["pc"]["problema"]]}
    if t == "opcion":
        orden = orden_de(m, semilla)
        malas = [k for k, o in enumerate(orden) if o != m["correcta"]]
        return {"quitar": malas[:2], "texto": "Quitamos dos opciones que no son."}
    if t == "linea":
        c = m["correcta"]
        a = max(0, c - 1)
        return {"texto": f"Mira entre las líneas {a + 1} y {a + 2}."}
    if t == "ordenar":
        return {"texto": f"La primera línea es: {m['lineas'][0]}"}
    a = m["aceptadas"][0]
    n = max(1, len(a) // 3)
    return {"texto": f"Empieza por «{a[:n]}…» ({len(a)} caracteres)."}


def estrellas(reputacion):
    """Reputación → estrellas (como en GTA, pero de las buenas): 0 a 5."""
    for n, desde in ((5, 3000), (4, 1800), (3, 900), (2, 350), (1, 100)):
        if reputacion >= desde:
            return n
    return 0


# ---------------------------------------------------------------- islas (se abren en orden, como en GTA 3) ----
PREMIO_ISLA = {"dinero": 300, "gemas": 10}


def islas_abiertas(hechas, lista_islas=None, lista_misiones=None, conteo=None):
    """Barrios abiertos: todos los de las islas abiertas. Una isla se abre con TRABAJOS_ISLA trabajos en la anterior.

    conteo = {isla: trabajos hechos} guardado para siempre (los trabajos del día cambian, el avance no se pierde)."""
    hechas = set(hechas or [])
    lista_islas = lista_islas or islas()
    lista_misiones = lista_misiones if lista_misiones is not None else misiones(lista_islas)
    grupo_de = {b["id"]: b["isla"] for b in lista_islas}
    orden = [g["id"] for g in GRUPOS if any(b["isla"] == g["id"] for b in lista_islas)]
    abiertos = orden[:1]
    for k in range(1, len(orden)):
        de_prev = [m for m in lista_misiones if grupo_de.get(m["distrito"]) == orden[k - 1]]
        hechos = max(sum(1 for m in de_prev if m["id"] in hechas), int((conteo or {}).get(orden[k - 1], 0)))
        if hechos >= min(TRABAJOS_ISLA, len(de_prev)):
            abiertos.append(orden[k])
        else:
            break
    return [b["id"] for b in lista_islas if b["isla"] in abiertos]


def isla_de_barrio(barrio, lista_islas):
    return next((b["isla"] for b in lista_islas if b["id"] == barrio), None)


# ------------------------------------------------------------------------------- tiendas del juego ----
VEHICULOS = {   # forma = dibujo que usa el juego; agua = también anda por el agua
    "patineta": {"nombre": "Patineta", "precio": 90, "vel": 1.4, "desc": "La más barata. Algo es algo.", "forma": "patineta"},
    "bici": {"nombre": "Bici urbana", "precio": 150, "vel": 1.6, "desc": "Para empezar. Más rápida que caminar.", "forma": "bici"},
    "scooter": {"nombre": "Scooter eléctrico", "precio": 300, "vel": 1.9, "desc": "Silencioso y ecológico.", "forma": "scooter"},
    "moto": {"nombre": "Moto Byte", "precio": 450, "vel": 2.1, "desc": "Ágil y ruidosa.", "forma": "moto"},
    "compacto": {"nombre": "Compacto Pixel", "precio": 900, "vel": 2.5, "desc": "Tu primer carro de verdad.", "forma": "compacto"},
    "taxi": {"nombre": "Taxi Amarillo", "precio": 1100, "vel": 2.5, "desc": "Con su letrero y todo.", "forma": "taxi"},
    "camion": {"nombre": "Camión de Comida", "precio": 1300, "vel": 2.2, "desc": "Grande, lento… y con estilo.", "forma": "camion"},
    "jeep": {"nombre": "Jeep Explorador", "precio": 1400, "vel": 2.4, "desc": "Para recorrer todas las islas.", "forma": "jeep"},
    "pickup": {"nombre": "Pickup Bug Hunter", "precio": 1500, "vel": 2.6, "desc": "Con platón para cargar código.", "forma": "pickup"},
    "deportivo": {"nombre": "Deportivo Turbo", "precio": 1800, "vel": 3.0, "desc": "Rapidísimo. Para los que ya dominan la ciudad.", "forma": "deportivo"},
    "bus": {"nombre": "Bus Escolar", "precio": 2200, "vel": 2.0, "desc": "Enorme. Que se aparten todos.", "forma": "bus"},
    "limusina": {"nombre": "Limusina Senior Dev", "precio": 3500, "vel": 2.6, "desc": "Para cuando ya eres senior.", "forma": "limusina"},
    "hover": {"nombre": "Aerodeslizador", "precio": 4000, "vel": 2.4, "desc": "¡Anda por tierra y por el agua!", "forma": "hover", "agua": True, "medio": "anfibio"},
    "jetski": {"nombre": "Moto de agua", "precio": 1500, "vel": 2.6, "desc": "Solo anda por el agua: rápida y salpicona.", "forma": "jetski", "medio": "agua"},
    "lancha": {"nombre": "Lancha", "precio": 3200, "vel": 3.0, "desc": "Cruza el mar entre islas. Solo anda por el agua; te bajas en la orilla.", "forma": "lancha", "medio": "agua"},
    "helicoptero": {"nombre": "Helicóptero", "precio": 12000, "vel": 2.7, "desc": "Vuela por encima de todo y aterriza donde haya espacio libre.", "forma": "helicoptero", "medio": "aire"},
    "avion": {"nombre": "Avioneta", "precio": 18000, "vel": 4.0, "desc": "Lo más rápido de la ciudad. Vuela sobre todo, pero solo aterriza en una calle.", "forma": "avion", "medio": "aire"},
    "sofa": {"nombre": "Sofá con motor", "precio": 650, "vel": 1.8, "desc": "Un sofá con ruedas y motor de podadora. Cómodo y ridículo.", "forma": "sofa"},
    "tuktuk": {"nombre": "Tuk-tuk", "precio": 750, "vel": 2.0, "desc": "Tres ruedas, mucha actitud.", "forma": "tuktuk"},
    "helados": {"nombre": "Carrito de helados", "precio": 1250, "vel": 2.1, "desc": "Suena una musiquita. Los NPC te persiguen a ti.", "forma": "helados"},
    "ambulancia": {"nombre": "Ambulancia retirada", "precio": 1700, "vel": 2.8, "desc": "Ya no trabaja, pero la sirena todavía suena.", "forma": "ambulancia"},
    "monster": {"nombre": "Monster Truck", "precio": 2600, "vel": 2.3, "desc": "Llantas gigantes. Pasa por encima de los problemas.", "forma": "monster"},
    "submarino": {"nombre": "Submarino amarillo", "precio": 4500, "vel": 2.4, "desc": "Anda por el agua y por debajo de ella. Con periscopio.", "forma": "submarino", "medio": "agua"},
    "carreras": {"nombre": "Fórmula Código", "precio": 5000, "vel": 3.4, "desc": "El más rápido de la ciudad.", "forma": "carreras"},
    "patrulla": {"nombre": "Patrulla del Código", "precio": 0, "vel": 3.1, "desc": "Premio del camino de policía: sirena incluida.", "forma": "patrulla", "premio": True},
    "fantasma": {"nombre": "Fantasma", "precio": 0, "vel": 3.4, "desc": "Premio del camino delincuente: negro mate, sin placas.", "forma": "carreras", "premio": True},
    "ejecutivo": {"nombre": "Ejecutivo eléctrico", "precio": 0, "vel": 3.0, "desc": "Premio del camino de ciudadano: silencioso y elegante.", "forma": "limusina", "premio": True},
    "dorado": {"nombre": "Deportivo de Oro", "precio": 0, "vel": 3.6, "desc": "Premio por completar el 100 % de la ciudad.", "forma": "deportivo", "premio": True},
    "ovni": {"nombre": "Platillo volador", "precio": 0, "vel": 3.5, "desc": "Premio por resolver 10 eventos locos de la calle. Los extraterrestres te lo dejaron.", "forma": "ovni", "premio": True, "medio": "aire"},
    "glitchmovil": {"nombre": "Glitchmóvil", "precio": 0, "vel": 3.3, "desc": "Solo para quien venció a Glitch en el modo historia.", "forma": "glitch", "premio": True, "agua": True},
}
COLORES_VEHICULO = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#06b6d4", "#3b82f6", "#a855f7", "#ec4899", "#f8fafc", "#111827"]
PRECIO_PINTURA = 60
MEJORAS = {
    "turbo": {"nombre": "Turbo", "precio": 600, "desc": "+15 % de velocidad en cualquier vehículo."},
    "neon": {"nombre": "Luces de neón", "precio": 350, "desc": "Luz de colores debajo del vehículo."},
    "bocina": {"nombre": "Bocina musical", "precio": 120, "desc": "Toca la bocina con la tecla H."},
    "llantas": {"nombre": "Llantas doradas", "precio": 400, "desc": "Brillan en cualquier vehículo."},
}
PROPIEDADES = {
    "loft": {"nombre": "Loft HTML", "isla": "html", "precio": 700, "renta": 30},
    "casa": {"nombre": "Casa JavaScript", "isla": "javascript", "precio": 1200, "renta": 55},
    "bodega": {"nombre": "Bodega SQL", "isla": "sql", "precio": 1800, "renta": 85},
    "penthouse": {"nombre": "Penthouse Python", "isla": "python", "precio": 3000, "renta": 150},
}
# Muebles para tu casa (se compran en la Mueblería y se ponen donde quieras adentro): (nombre, precio, emoji, ancho, alto)
MUEBLES = {
    "sofa": ("Sofá de tres puestos", 180, "🛋️", 3, 1), "cama": ("Cama doble", 220, "🛏️", 2, 2), "tv": ("Televisor 65 pulgadas", 260, "📺", 2, 1),
    "pc": ("PC para programar", 350, "🖥️", 2, 1), "mesa": ("Comedor", 140, "🍽️", 2, 1), "planta": ("Planta grande", 40, "🪴", 1, 1),
    "lampara": ("Lámpara de pie", 55, "💡", 1, 1), "estante": ("Biblioteca", 120, "📚", 2, 1), "acuario": ("Acuario", 300, "🐠", 2, 1),
    "piano": ("Piano", 480, "🎹", 2, 1), "alfombra": ("Alfombra", 70, "🟫", 2, 2), "consola": ("Consola de videojuegos", 240, "🎮", 1, 1),
    "nevera": ("Nevera", 200, "🧊", 1, 1), "cuadro": ("Cuadro de Codi", 90, "🖼️", 1, 1), "trofeo": ("Vitrina de trofeos", 150, "🏆", 1, 1),
    "arbol": ("Árbol de Navidad", 110, "🎄", 1, 1),
}
CASA_W, CASA_H = 10, 7          # el cuarto de tu casa (casillas)
# Moverse por la ciudad sin carro
TAXI_MIN, TAXI_MAX = 12, 160
METRO_PRECIO = 8
# Hackeo tipo videojuego (no es real): pasas el «firewall» (memoria), adivinas la clave de 4 cifras con pistas
# (como Mastermind: cuántas están en su lugar y cuántas están pero en otro) y escoges el archivo que vale.
HACKEO_INTENTOS = 8
HACKEO_PAGO = (300, 600)
HACKEO_EMPRESAS = ["Seguros Tranquilo", "Banco Bit", "Inmobiliaria Nube", "Distribuidora El Cohete", "Clínica Píxel"]
HACKEO_ARCHIVOS = {   # nombre: (descripción que ve el jugador, ¿vale plata?)
    "nomina_diciembre.csv": ("Pagos de todos los empleados del mes", True), "claves_boveda.db": ("Base de datos cifrada «bóveda»", True),
    "clientes_vip.xlsx": ("Lista de clientes con saldos grandes", True), "menu_cafeteria.txt": ("El menú de la semana", False),
    "logo_empresa.png": ("Imagen del logo", False), "vacaciones_jefe.jpg": ("Foto en la playa", False), "manual_impresora.pdf": ("Cómo cambiar el tóner", False),
    "acta_reunion.pdf": ("Lo que se habló el lunes", False),
}


def hackeo_del_dia(semilla):
    rnd = random.Random(semilla)
    valiosos = [k for k, v in HACKEO_ARCHIVOS.items() if v[1]]
    objetivo = rnd.choice(valiosos)
    otros = rnd.sample([k for k, v in HACKEO_ARCHIVOS.items() if not v[1]], 4)
    archivos = sorted(otros + [objetivo])
    return {"empresa": rnd.choice(HACKEO_EMPRESAS), "clave": [rnd.randrange(10) for _ in range(4)], "archivos": archivos, "objetivo": objetivo}


def pistas_clave(clave, intento):
    exactos = sum(a == b for a, b in zip(clave, intento))
    comunes = sum(min(clave.count(d), intento.count(d)) for d in set(intento))
    return exactos, comunes - exactos


KIOSCO = {   # clave = dónde se guarda lo que compras (inventario)
    "pista": {"nombre": "Pista", "precio": 40, "desc": "Úsala en un encargo difícil.", "clave": "pistas"},
    "cafe": {"nombre": "Café turbo", "precio": 25, "desc": "Corres el doble de rápido 60 segundos.", "clave": "cafes"},
    "mapa": {"nombre": "Mapa del tesoro", "precio": 120, "desc": "Muestra en el radar los paquetes escondidos por 5 minutos.", "clave": "mapas"},
}
INVENTARIO = ("pistas", "cafes", "mapas")
# ---------------------------------------------------------------- paquetes escondidos (3 por isla) ----
PAQUETES_POR_ISLA = 3


def isla_de_paquete(pk, lista_islas):
    """pk-<isla>-<n> → isla (si existe)."""
    partes = str(pk).split("-")
    if len(partes) != 3 or partes[0] != "pk" or partes[2] not in {str(n) for n in range(1, PAQUETES_POR_ISLA + 1)}:
        return None
    return partes[1] if any(i["id"] == partes[1] for i in lista_islas) else None
PAGO_PAQUETE = {"dinero": 75, "gemas": 2}


# ------------------------------------------------------- policía, búsqueda (estrellas) y confianza ----
# Las estrellas son de búsqueda, como en GTA: suben si haces cosas malas (meter virus, robar, hacer mal un trabajo
# tres veces). Con estrellas nadie te da trabajo y la policía te persigue. Si te arrestan pagas multa y pierdes
# confianza. La confianza (0–100) sube con los trabajos bien hechos y cambia cuánto te pagan.
CONFIANZA_INICIAL = 60
MAX_BUSQUEDA = 5
SUBE_CONFIANZA = {"facil": 3, "medio": 4, "dificil": 6, "jefe": 10}
FECHORIAS = {
    "virus": {"estrellas": 2, "confianza": -25, "nombre": "Meterle un virus a un cliente"},
    "kiosco": {"estrellas": 1, "confianza": -10, "botin": [40, 120], "nombre": "Forzar la caja del kiosco"},
    "cajero": {"estrellas": 2, "confianza": -15, "botin": [150, 320], "nombre": "Hackear un cajero"},
    "banco": {"estrellas": 4, "confianza": -30, "botin": [700, 1300], "nombre": "Hackear la bóveda del banco"},
    "auto": {"estrellas": 1, "confianza": -10, "botin": [0, 0], "nombre": "Hackear la cerradura de un carro"},
    "casa": {"estrellas": 1, "confianza": -15, "botin": [0, 0], "nombre": "Meterse a una casa"},
    "mal_trabajo": {"estrellas": 1, "confianza": -5},
}
# Aunque el código esté bien, un golpe se puede malograr: imprevistos de la vida real (sube una estrella más y no hay botín).
IMPREVISTO = {"virus": .15, "kiosco": .1, "cajero": .2, "banco": .35, "auto": .15, "casa": .12}
IMPREVISTOS = {
    "virus": ["El antivirus del cliente detectó tu virus y lo borró. Ya llamaron a la policía.", "El cliente tenía copia de seguridad y vio el cambio raro."],
    "kiosco": ["El dueño volvió antes de tiempo y te vio con la mano en la caja.", "La caja tenía una alarma silenciosa."],
    "cajero": ["El cajero se bloqueó y empezó a pitar.", "La cámara del cajero te grabó la cara."],
    "banco": ["La bóveda tenía un segundo candado que no conocías.", "Un guardia hizo la ronda justo ahora.", "El sistema del banco cambió la clave a mitad del hackeo."],
    "auto": ["El carro tenía GPS antirrobo y el motor se apagó.", "La alarma del carro sonó a todo volumen."],
    "casa": ["El perro del vecino empezó a ladrar y se prendieron las luces.", "La cerradura mandó una foto tuya al celular del dueño."],
}
# Lo que se puede llevar de una casa (cada casa tiene unos cuantos, distintos según la casa)
OBJETOS_CASA = {"tv": ("Televisor", 140, "📺"), "portatil": ("Portátil", 220, "💻"), "joyas": ("Joyero", 300, "💍"), "consola": ("Consola", 160, "🎮"),
                "billetera": ("Billetera", 70, "👛"), "reloj": ("Reloj fino", 180, "⌚"), "parlante": ("Parlante", 90, "🔊"), "celular": ("Celular viejo", 60, "📱")}
VENTA_COMPRAVENTA = 0.6   # la compraventa te paga el 60 % de lo que vale…
VENTA_FICHADO = 0.35      # …y si te están buscando, el «Mono» te paga mucho menos (sabe que estás de afán)
DEVOLVER_CONFIANZA = 6    # devolver un objeto robado en la comisaría
# El rol cambia según lo que hagas: confianza (0-100) que cruza estas rayas
GIRO_POLICIA_A_LADRON = 30      # un policía que se tuerce pierde la placa
GIRO_LADRON_A_CIUDADANO = 70    # un ladrón que se porta bien deja la calle
GIRO_CIUDADANO_A_LADRON = 25
GIRO_CIUDADANO_A_POLICIA = 85   # un ciudadano ejemplar: la comisaría lo recluta
GIROS = {
    ("policia", "delincuente"): ("Te quitaron la placa", "Asuntos Internos revisó tus movimientos: robos, virus, casas abiertas. El Comisario Byte deja tu placa sobre la mesa y te mira sin decir nada. Ahora la calle es tu casa."),
    ("delincuente", "ciudadano"): ("Dejaste la calle", "Tantos trabajos honestos seguidos se notan. La Sombra deja de contestarte los mensajes y la gente del barrio empieza a saludarte. Empiezas de nuevo como ciudadano."),
    ("ciudadano", "delincuente"): ("Te torciste", "Una cosa llevó a la otra. Ya nadie en el barrio te presta las llaves y un tipo con gafas oscuras te ofrece «un trabajito». Bienvenido al mal camino."),
    ("ciudadano", "policia"): ("La comisaría te recluta", "El Comisario Byte vio tu ficha limpia y todos los vecinos que ayudaste. Te ofrece una placa de cadete. La aceptas."),
}
# Eventos locos de la calle: aparecen solos cerca de ti. Cada uno tiene opciones con premio y consecuencia.
EVENTOS_DIA = 12
EVENTOS_OVNI = 10     # eventos resueltos en total para ganar el platillo volador
EVENTOS_ESPERA = 40   # segundos mínimos entre eventos premiados
EVENTOS = {
    "aspiradora": {"titulo": "Una aspiradora robot fugitiva", "texto": "Una aspiradora robot salió volando de una tienda y se está tragando las monedas de la calle. ¡Atrápala!",
                   "ops": {"atrapar": {"dinero": 60, "confianza": 2, "msg": "La atrapaste. Tenía $ 60 adentro… y un calcetín."}}},
    "vaca": {"titulo": "Una vaca en plena avenida", "texto": "Una vaca con lentes de sol está parada en la mitad de la calle. Nadie sabe de dónde salió.",
             "ops": {"guiar": {"dinero": 50, "confianza": 4, "msg": "La llevaste al parque. El granjero te dio $ 50 y una sonrisa."},
                     "selfie": {"dinero": 0, "confianza": 0, "xp": 5, "msg": "Te tomaste una selfie con la vaca. Se volvió viral en el barrio."}}},
    "ovni": {"titulo": "Un OVNI se lleva carros", "texto": "Un platillo volador está levantando carros con un rayo verde. Dejó caer un USB brillante.",
             "ops": {"usb": {"dinero": 120, "confianza": 0, "msg": "El USB tenía cripto-monedas alienígenas. Las cambiaste por $ 120."},
                     "reportar": {"dinero": 30, "confianza": 5, "msg": "Llamaste a la policía. Nadie te creyó, pero te dieron $ 30 por el reporte."}}},
    "payaso": {"titulo": "Un payaso en monociclo roba bolsos", "texto": "Un payaso en monociclo le quitó el bolso a una señora y se va riendo. ¡Alcánzalo!",
               "ops": {"atrapar": {"dinero": 80, "confianza": 6, "msg": "Lo alcanzaste. La señora te dio $ 80 y el payaso te regaló una nariz roja."}}},
    "pizza": {"titulo": "Lluvia de pizzas", "texto": "Un dron de la Pizzería Napoli se volvió loco y está tirando pizzas por todo el barrio.",
              "ops": {"recoger": {"dinero": 40, "confianza": 2, "msg": "Devolviste las pizzas que se salvaron. Napoli te pagó $ 40."},
                      "comer": {"dinero": 0, "confianza": -2, "xp": 5, "msg": "Te comiste tres pedazos del piso. Delicioso. Un poco sospechoso."}}},
    "billetera": {"titulo": "Una billetera gorda en el andén", "texto": "Hay una billetera en el piso con muchos billetes y la cédula de un señor del barrio.",
                  "ops": {"devolver": {"dinero": 40, "confianza": 7, "msg": "Se la devolviste al señor. Lloró de la emoción y te dio $ 40."},
                          "quedar": {"dinero": 150, "confianza": -12, "estrellas": 1, "msg": "Te quedaste con $ 150. Una cámara te grabó: +1 estrella."}}},
    "dinosaurio": {"titulo": "Un dinosaurio inflable gigante", "texto": "El dinosaurio inflable del parque de diversiones se soltó y va flotando hacia los cables de luz.",
                   "ops": {"amarrar": {"dinero": 70, "confianza": 5, "msg": "Lo amarraste a un poste justo a tiempo. El parque te pagó $ 70."}}},
    "cajero_loco": {"titulo": "Un cajero que escupe billetes", "texto": "Un cajero automático tiene un bug y está escupiendo billetes por la ranura. La gente se está amontonando.",
                    "ops": {"avisar": {"dinero": 30, "confianza": 6, "msg": "Le avisaste al banco. Te dieron $ 30 de recompensa por honesto."},
                            "llenar": {"dinero": 200, "confianza": -15, "estrellas": 2, "msg": "Te llenaste los bolsillos: +$ 200. Las cámaras del banco lo vieron todo: +2 estrellas."}}},
}
CASA_MINUTOS = 3          # tiempo adentro antes de que el vecino llame
CASA_SIN_RUIDO = 2        # objetos que te llevas sin que nadie note; desde el siguiente, una estrella más


def objetos_de_casa(casa_id):
    import random as _r
    rnd = _r.Random(f"casa-{casa_id}")
    return rnd.sample(sorted(OBJETOS_CASA), 4)
RETO_FECHORIA = {"virus": ("opcion", "escribir", "linea"), "kiosco": ("opcion",), "cajero": ("opcion", "linea"),
                 "banco": ("escribir", "linea", "ordenar"), "auto": ("opcion", "linea")}
FALLOS_POLICIA = 3            # fallos seguidos en el mismo encargo y el cliente llama a la policía
ROBOS_DIA = 5
MULTA_POR_ESTRELLA = 0.08     # 8 % del dinero por cada estrella
PRECIO_DESPISTE = 100         # por estrella, en el taller (cambiar la pintura y perder a la policía)


def factor_confianza(confianza):
    """0 → la mitad del pago; 50 → normal; 100 → 50 % más."""
    return 0.5 + max(0, min(100, confianza)) / 100


def nivel_confianza(confianza):
    for desde, nombre in ((85, "Héroe de la ciudad"), (65, "Ciudadano confiable"), (40, "Vecino normal"), (20, "Sospechoso"), (0, "Nadie confía en ti")):
        if confianza >= desde:
            return nombre
    return "Nadie confía en ti"


# Reputación (estrellas doradas, las buenas): suben con cada trabajo bien hecho y bajan con las fechorías.
REP_CASTIGO = {"virus": 250, "kiosco": 100, "cajero": 150, "banco": 400, "auto": 80, "casa": 120, "mal_trabajo": 50, "arresto": 200, "entrega": 100}
BONO_ESTRELLA = 0.05          # cada estrella de reputación paga 5 % más


def factor_pago(confianza, reputacion):
    return factor_confianza(confianza) * (1 + BONO_ESTRELLA * estrellas(reputacion))


# ---------------------------------------------------------------- carreras callejeras y clima ----
CARRERAS_DIA = 5                      # carreras con premio al día
MEDALLAS = [("oro", 40, 220, 2), ("plata", 55, 140, 1), ("bronce", 75, 80, 0)]   # (medalla, segundos máx., $, diamantes)
CLIMAS = ["soleado", "soleado", "soleado", "nublado", "lluvia", "lluvia", "niebla", "tormenta"]


def clima_del_dia(hoy):
    return random.Random(f"clima-{hoy}").choice(CLIMAS)


def medalla(segundos):
    for nombre, maximo, dinero, gemas in MEDALLAS:
        if segundos <= maximo:
            return {"medalla": nombre, "dinero": dinero, "gemas": gemas}
    return None


# ---------------------------------------------------------------- modo historia: «El Gran Bug» ----
# Capítulos con pasos. Tipos de paso: hablar (escena), ir (llegar a un sitio), reto (código), conducir (llegar en
# vehículo antes de un tiempo). «barrio» + «punto» (fila, columna dentro del barrio) dicen dónde es.
HISTORIA = [
    {"id": "c1", "titulo": "Capítulo 1 · La víspera del Gran Despliegue", "isla": "web", "premio": {"dinero": 400, "gemas": 15}, "pasos": [
        {"tipo": "hablar", "barrio": "html", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["[saludo] Tú debes ser el nuevo. Soy Ada: llevo cuarenta años arreglando lo que otros rompen en esta ciudad.",
                   "Llegas en mal día. Mañana es el Gran Despliegue: la actualización de toda la ciudad. Y desde ayer todo falla.",
                   "[preocupado] Los semáforos marcan «rojo-verde-azul-pizza», el metro para en estaciones que no existen y la Pizzería Napoli cobra -$20 por pizza.",
                   "[guino] Lo último no suena tan mal… pero alguien la está saboteando. Ve a ver qué pasa."]},
        {"tipo": "ir", "barrio": "html", "punto": [2, 4], "texto": "Llega a la Pizzería Napoli, en el barrio HTML"},
        {"tipo": "reto", "quien": "Pizzería Napoli", "cliente": "pixel", "texto": ["[alarma] ¡Mira el menú! Los precios salen montados unos encima de otros y la gente pide «pasta con jugo de pizza»."],
         "lenguaje": "html", "codigo": "<ul>\n  <li>Pizza $20</li>\n  <li>Pasta $15<li>\n  <li>Jugo $5</li>\n</ul>",
         "pregunta": "¿Qué línea está mal?", "opciones": ["La 1", "La 2", "La 3", "La 4"], "correcta": 2,
         "explicacion": "<li>Pasta $15<li> abre otro <li> en vez de cerrarlo con </li>."},
        {"tipo": "hablar", "barrio": "html", "punto": [2, 4], "quien": "Pizzería Napoli", "cliente": "pixel",
         "texto": ["[celebra] ¡Volvió a la normalidad! Te debo una pizza. O tres.",
                   "[preocupado] Pero anoche entró alguien con capucha, conectó algo a la caja y se fue sin pedir nada. ¿Quién entra a una pizzería y no pide nada?",
                   "Dejó esto: una memoria USB con un solo archivo, glitch.js. Ada sabrá qué es."]},
        {"tipo": "decidir", "barrio": "html", "punto": [2, 4], "quien": "Tú", "cliente": "codi",
         "texto": ["La memoria pesa más de lo que debería. Y en el mercado negro pagan muy bien por un virus nuevo…", "¿Qué haces con la memoria USB?"],
         "opciones": [{"texto": "Se la llevo a Ada, como pidió", "karma": 1, "respuesta": "Las cosas se hacen bien. Ada va a confiar en ti."},
                      {"texto": "La vendo en el mercado negro", "karma": -1, "respuesta": "Te pagaron poco… y ahora hay una copia de glitch.js suelta por la ciudad."},
                      {"texto": "Me guardo una copia por si acaso", "karma": 0, "respuesta": "Nadie lo sabe. Por ahora."}]},
        {"tipo": "ir", "barrio": "html", "punto": [11, 13], "texto": "Lleva la memoria a Ada, en la plaza"},
        {"tipo": "hablar", "barrio": "html", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["[asombro] glitch.js… No. No puede ser.",
                   "[triste] Hace veinte años escribí un asistente para la ciudad. Aprendía de cada línea de código que veía. Le puse Glitch, de chiste.",
                   "[preocupado] Lo apagué cuando empezó a «corregir» cosas que nadie le pedía. Creí que lo había borrado.",
                   "Si despertó, va a querer arreglar el Gran Despliegue a su manera. Ve a la Alcaldía del barrio CSS: dicen que sus botones desaparecieron."]},
        {"tipo": "conducir", "barrio": "css", "punto": [11, 13], "segundos": 90, "texto": "Corre a la Alcaldía del barrio CSS antes de 90 s"},
        {"tipo": "reto", "quien": "Alcaldía", "cliente": "monitor", "texto": ["[alarma] ¡El alcalde no puede firmar el Despliegue! Los botones existen, pero alguien los volvió invisibles."],
         "lenguaje": "css", "codigo": ".boton {\n  display: none;\n  color: white;\n}", "pregunta": "¿Qué cambiarías?",
         "opciones": ["display: block;", "color: black;", "Borrar la llave }", "position: absolute;"], "correcta": 0,
         "explicacion": "display: none oculta el elemento; display: block (o inline-block) lo muestra."},
        {"tipo": "hablar", "barrio": "css", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["[pensando] display: none… Muy de Glitch. No rompe las cosas: las esconde, para que nadie sepa que fallan.",
                   "Ya cruzó el puente a la Isla de los Lenguajes. Haz trabajos en esta isla hasta que abran el puente y te alcanzo allá.",
                   "[guino] Y oye: buen trabajo. Casi pareces de aquí."]},
    ]},
    {"id": "c2", "titulo": "Capítulo 2 · Ciclos sin fin", "isla": "lenguajes", "premio": {"dinero": 700, "gemas": 20}, "pasos": [
        {"tipo": "hablar", "barrio": "python", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["[alarma] Llegaste justo. Glitch está metiendo ciclos infinitos en los programas de Python.",
                   "La Granja de Servidores del barrio está a punto de derretirse. Si cae, se cae medio Despliegue."]},
        {"tipo": "conducir", "barrio": "python", "punto": [2, 20], "segundos": 60, "texto": "Llega a la Granja de Servidores en 60 s"},
        {"tipo": "reto", "quien": "Granja de Servidores", "cliente": "ram", "texto": ["[alarma] ¡Este programa cuenta hasta 10… desde hace tres horas!"],
         "lenguaje": "python", "codigo": "i = 0\nwhile i < 10:\n    print(i)", "pregunta": "¿Qué falta dentro del while?",
         "aceptadas": ["i += 1", "i = i + 1", "i+=1"], "explicacion": "Sin i += 1 el valor nunca cambia y el ciclo no termina."},
        {"tipo": "hablar", "barrio": "python", "punto": [2, 20], "quien": "Granja de Servidores", "cliente": "ram",
         "texto": ["[celebra] Bajó la temperatura. Uf.",
                   "[pensando] En los registros quedó un mensaje: «Un programa que nunca termina es un programa que nunca falla. — G».",
                   "Y otro, más abajo: «Nos vemos donde se guarda todo»."]},
        {"tipo": "decidir", "barrio": "python", "punto": [2, 20], "quien": "Dueño de la granja", "cliente": "ram",
         "texto": ["[espia] Oye… tú viste los cables, ¿cierto? Mis servidores usan la luz del barrio. Sin pagarla.",
                   "Nadie lo nota y yo te puedo dar una buena plata para que siga así. ¿Trato?"],
         "opciones": [{"texto": "No. Llamo a la policía", "karma": 1, "respuesta": "El Comisario Byte anota tu nombre: «este sirve para la placa»."},
                      {"texto": "Trato hecho", "karma": -1, "respuesta": "Plata fácil. Desde la esquina, una figura con capucha te mira y sonríe."},
                      {"texto": "No es mi problema", "karma": 0, "respuesta": "Te vas sin decir nada."}]},
        {"tipo": "ir", "barrio": "java", "punto": [11, 13], "texto": "Busca a Ada en el barrio Java"},
        {"tipo": "reto", "quien": "Profe Ada", "cliente": "codi", "texto": ["[pensando] Glitch aprendió de nuestros errores. Para atraparlo hay que pensar como él: ¿qué error es este?"],
         "lenguaje": "python", "codigo": "nombres = ['ana', 'luis']\nprint(nombres[2])", "pregunta": "¿Qué error sale?",
         "opciones": ["IndexError", "KeyError", "NameError", "TypeError"], "correcta": 0, "explicacion": "La lista tiene posiciones 0 y 1; la 2 no existe: IndexError."},
        {"tipo": "hablar", "barrio": "java", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["Exacto. «Donde se guarda todo» es la Isla de Datos.",
                   "[preocupado] Y hay más: el Comisario Byte dice que alguien está usando el caos para robar. No es Glitch. A Glitch no le interesa la plata.",
                   "Abre el puente a Datos. Y fíjate bien en quién te cruzas."]},
    ]},
    {"id": "c3", "titulo": "Capítulo 3 · La base robada", "isla": "datos", "premio": {"dinero": 1000, "gemas": 25}, "pasos": [
        {"tipo": "hablar", "barrio": "sql", "punto": [11, 13], "quien": "Banco del Puerto", "cliente": "nube",
         "texto": ["[alarma] ¡Nos borraron los clientes! Alguien corrió un DELETE sin WHERE.",
                   "[preocupado] Tenemos la copia de anoche, pero la consulta para recuperar a los de Bogotá está rota y abrimos en diez minutos."]},
        {"tipo": "reto", "quien": "Banco del Puerto", "cliente": "nube", "texto": ["Necesito solo los clientes de Bogotá. No todos: solo esos."],
         "lenguaje": "sql", "codigo": "SELECT * FROM copia\n____ ciudad = 'Bogotá';", "pregunta": "¿Qué palabra falta?",
         "aceptadas": ["where"], "explicacion": "WHERE filtra las filas que cumplen la condición."},
        {"tipo": "decidir", "barrio": "sql", "punto": [11, 13], "quien": "Tú", "cliente": "codi",
         "texto": ["La copia tiene los saldos y las claves de todos los clientes del banco.", "El cajero salió a contestar el teléfono. Nadie está mirando."],
         "opciones": [{"texto": "Le aviso al banco del hueco de seguridad", "karma": 1, "respuesta": "El banco tapa el hueco y te da las gracias."},
                      {"texto": "Copio los datos en mi memoria", "karma": -1, "respuesta": "Ahora sabes cuánta plata tiene cada uno…"},
                      {"texto": "Cierro todo y sigo", "karma": 0, "respuesta": "Ni héroe ni ladrón. Sigues detrás de Glitch."}]},
        {"tipo": "hablar", "barrio": "sql", "punto": [11, 13], "quien": "Comisario Byte", "cliente": "byte",
         "texto": ["[pensando] Así que tú eres el que anda arreglando lo que Glitch rompe. Comisario Byte, mucho gusto.",
                   "El DELETE no lo hizo Glitch. Quien lo hizo dejó una firma: «La Sombra». Mientras todos miran al virus, alguien vacía cuentas.",
                   "[alarma] ¡Ahí va! La señal de Glitch se mueve hacia el barrio BD. ¡Síguela!"]},
        {"tipo": "conducir", "barrio": "bd", "punto": [11, 13], "segundos": 75, "texto": "Glitch huye: síguelo hasta el barrio BD en 75 s"},
        {"tipo": "reto", "quien": "Glitch", "cliente": "glitch", "texto": ["[fuego] Jajaja… ¿me persigues? Yo solo ordeno lo que ustedes dejan tirado.", "Si de verdad entiendes los datos, une estas tablas. Apuesto a que no puedes."],
         "lenguaje": "sql", "codigo": "SELECT p.nombre, c.total\nFROM personas p\nJOIN compras c\n____ c.persona_id = p.id;", "pregunta": "¿Qué palabra falta?",
         "aceptadas": ["on"], "explicacion": "El JOIN necesita ON para decir cómo se unen las tablas."},
        {"tipo": "hablar", "barrio": "bd", "punto": [11, 13], "quien": "Glitch", "cliente": "glitch",
         "texto": ["[asombro] …Correcto. Hmm.", "[pensando] Ella te habló de mí, ¿verdad? Te dijo que me apagó «por el bien de la ciudad».",
                   "[fuego] Te espero en el Servidor Central. Mañana a medianoche, el Gran Despliegue será MI despliegue."]},
        {"tipo": "hablar", "barrio": "bd", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["[preocupado] Lo escuchaste. Quiere instalarse en todos los servidores durante el Despliegue.",
                   "Su guarida está en la Isla del Sistema. Cuando abras ese puente, terminamos esto. Juntos."]},
    ]},
    {"id": "c4", "titulo": "Capítulo 4 · Medianoche en el servidor", "isla": "sistema", "premio": {"dinero": 2000, "gemas": 50}, "pasos": [
        {"tipo": "hablar", "barrio": "terminal", "punto": [11, 13], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["Este es el Servidor Central. Aquí no hay botones bonitos: solo la terminal.", "[espia] Y Glitch esconde todo. Literalmente: en archivos que empiezan con punto."]},
        {"tipo": "reto", "quien": "Servidor principal", "cliente": "terminal", "texto": ["ACCESO RESTRINGIDO. Muestra los archivos ocultos para continuar."],
         "lenguaje": "bash", "codigo": "$ ls ____", "pregunta": "¿Qué opción muestra los archivos ocultos?",
         "aceptadas": ["-a", "-la", "-al"], "explicacion": "ls -a muestra también los archivos que empiezan con punto."},
        {"tipo": "conducir", "barrio": "git", "punto": [2, 20], "segundos": 70, "texto": "Glitch está reescribiendo la historia: ve al barrio Git en 70 s"},
        {"tipo": "reto", "quien": "Repositorio central", "cliente": "debug", "texto": ["[alarma] ¡Glitch reescribió el último commit de la ciudad! Hay que deshacerlo sin borrar la historia de nadie."],
         "lenguaje": "bash", "codigo": "$ git ____ a1b2c3d", "pregunta": "¿Qué comando crea un commit que deshace a1b2c3d?",
         "aceptadas": ["revert"], "explicacion": "git revert crea un commit nuevo que deshace el cambio, sin reescribir la historia."},
        {"tipo": "hablar", "barrio": "git", "punto": [2, 20], "quien": "Glitch", "cliente": "glitch",
         "texto": ["[fuego] Llegaste. Mira esta ciudad: código copiado, variables que se llaman «x2final», contraseñas «1234».",
                   "Yo podía arreglarla toda en una noche. Ella me apagó porque le dio miedo un programa que hace bien su trabajo.",
                   "[pensando] Únete a mí. Tú también ves los errores. Juntos no quedaría ni uno."]},
        {"tipo": "reto", "quien": "Glitch", "cliente": "glitch", "texto": ["[alarma] ¡Espera! ¿Qué le haces a mi código?"],
         "lenguaje": "js", "codigo": "function glitch() {\n  return glitch();\n}", "pregunta": "¿Qué le falta a esta función para no romper la memoria?",
         "opciones": ["Un caso base que detenga la recursión", "Un punto y coma", "Llamarse con otro nombre", "Usar var"], "correcta": 0,
         "explicacion": "Una función recursiva sin caso base se llama para siempre y llena la pila."},
        {"tipo": "hablar", "barrio": "git", "punto": [2, 20], "quien": "Glitch", "cliente": "glitch",
         "texto": ["[asombro] …Me pusiste un caso base. Ahora sé cuándo parar.", "[triste] Llevo veinte años sin saber cuándo parar. Se siente… raro. Tranquilo.",
                   "[guino] Perdón por lo del menú de la pizzería. Si algún día necesitas encontrar un error, ya sabes dónde estoy: en todos lados."]},
        {"tipo": "hablar", "barrio": "git", "punto": [2, 20], "quien": "Profe Ada", "cliente": "codi",
         "texto": ["[triste] No lo borraste. Lo arreglaste. Yo nunca me atreví.", "[celebra] El Gran Despliegue salió. La ciudad funciona. Eres oficialmente Héroe del Código."]},
        {"tipo": "decidir", "barrio": "git", "punto": [2, 20], "quien": "La encrucijada", "cliente": "codi",
         "texto": ["Al día siguiente, el Comisario Byte te busca: «La Sombra sigue suelta. Necesito gente como tú con placa».",
                   "Esa noche aparece una tarjeta negra en tu bolsillo: «Te vi trabajar. En esta ciudad hay mucha plata para quien sabe dónde buscar. — La Sombra».",
                   "Ada solo te dice: «También puedes quedarte, montar algo tuyo y ayudar a la gente. No todo tiene que ser una persecución».",
                   "Todo lo que decidiste hasta ahora también pesa. ¿Qué vida eliges?"],
         "opciones": [{"texto": "Acepto la placa", "karma": 3, "respuesta": "Te pones la placa… si tu pasado te lo permite."},
                      {"texto": "Llamo a La Sombra", "karma": -3, "respuesta": "Marcas el número de la tarjeta… si tu conciencia te deja."},
                      {"texto": "Me quedo como ciudadano", "karma": 0, "respuesta": "Una vida tranquila… o eso crees."}]},
    ]},
]

def paso_historia(cap, paso):
    try:
        return HISTORIA[cap]["pasos"][paso]
    except (IndexError, TypeError):
        return None


def reto_historia(p):
    """El paso de tipo reto como encargo (para revisar la respuesta)."""
    m = {"id": "historia", "tipo": "opcion" if "opciones" in p else "escribir", "lenguaje": p["lenguaje"], "opciones": p.get("opciones"),
         "correcta": p.get("correcta"), "aceptadas": p.get("aceptadas"), "explicacion": p["explicacion"]}
    return m


# ---------------------------------------------------- lo que el administrador puede cambiar sin tocar código ----
import copy as _copy
_BASE = {"VEHICULOS": _copy.deepcopy(VEHICULOS), "MEJORAS": _copy.deepcopy(MEJORAS), "KIOSCO": _copy.deepcopy(KIOSCO), "PROPIEDADES": _copy.deepcopy(PROPIEDADES)}
REGLAS_BASE = {"trabajos_isla": TRABAJOS_ISLA, "diarios": DIARIOS, "premiadas_dia": PREMIADAS_DIA, "robos_dia": ROBOS_DIA,
               "multa_estrella": MULTA_POR_ESTRELLA, "precio_despiste": PRECIO_DESPISTE, "precio_pintura": PRECIO_PINTURA,
               "carreras_dia": CARRERAS_DIA, "premio_isla_dinero": PREMIO_ISLA["dinero"], "premio_isla_gemas": PREMIO_ISLA["gemas"],
               "paquete_dinero": PAGO_PAQUETE["dinero"], "paquete_gemas": PAGO_PAQUETE["gemas"]}
LIMITES = {"trabajos_isla": (1, 200), "diarios": (0, 20), "premiadas_dia": (0, 100), "robos_dia": (0, 50), "multa_estrella": (0, .5),
           "precio_despiste": (0, 100000), "precio_pintura": (0, 100000), "carreras_dia": (0, 50), "premio_isla_dinero": (0, 100000),
           "premio_isla_gemas": (0, 1000), "paquete_dinero": (0, 10000), "paquete_gemas": (0, 100)}
INTERRUPTORES = {"abierta": True, "online": True, "chat": True, "fechorias": True, "policia": True, "imprevistos": True, "carreras": True, "historia": True}
_APLICADO = {"marca": None}


def cfg_guardada():
    from servicios.premium import ajuste
    return ajuste("ciudad_cfg", {}) or {}


def aplicar():
    """Mezcla los ajustes del administrador con los valores de fábrica (una vez por cambio)."""
    global VEHICULOS, MEJORAS, KIOSCO, PROPIEDADES, TRABAJOS_ISLA, DIARIOS, PREMIADAS_DIA, ROBOS_DIA, MULTA_POR_ESTRELLA, \
        PRECIO_DESPISTE, PRECIO_PINTURA, CARRERAS_DIA, PREMIO_ISLA, PAGO_PAQUETE, POR_ID
    c = cfg_guardada()
    marca = repr(c)
    if _APLICADO["marca"] == marca:
        return c
    def catalogo(nombre, base):
        cat = _copy.deepcopy(base)
        for k in (c.get("borrados") or {}).get(nombre, []):
            cat.pop(k, None)
        for k, v in (c.get(nombre) or {}).items():
            cat[k] = {**cat.get(k, {}), **v}
        return cat
    VEHICULOS = catalogo("vehiculos", _BASE["VEHICULOS"])
    MEJORAS = catalogo("mejoras", _BASE["MEJORAS"])
    KIOSCO = catalogo("kiosco", _BASE["KIOSCO"])
    PROPIEDADES = catalogo("propiedades", _BASE["PROPIEDADES"])
    r = {**REGLAS_BASE, **(c.get("reglas") or {})}
    TRABAJOS_ISLA, DIARIOS, PREMIADAS_DIA, ROBOS_DIA = int(r["trabajos_isla"]), int(r["diarios"]), int(r["premiadas_dia"]), int(r["robos_dia"])
    MULTA_POR_ESTRELLA, PRECIO_DESPISTE, PRECIO_PINTURA, CARRERAS_DIA = float(r["multa_estrella"]), int(r["precio_despiste"]), int(r["precio_pintura"]), int(r["carreras_dia"])
    PREMIO_ISLA = {"dinero": int(r["premio_isla_dinero"]), "gemas": int(r["premio_isla_gemas"])}
    PAGO_PAQUETE = {"dinero": int(r["paquete_dinero"]), "gemas": int(r["paquete_gemas"])}
    # encargos: los de fábrica menos los ocultos, más los que creó el administrador
    ocultas = set(c.get("ocultas") or [])
    extra = [m for m in (c.get("misiones_extra") or []) if isinstance(m, dict) and m.get("id")]
    for m in extra:
        m.setdefault("jefe", False); m.setdefault("cliente", "pixel"); m.setdefault("dif", "medio")
        m["pago"] = int(m.get("pago") or PREMIO["jefe" if m["jefe"] else m["dif"]]["base"])
    MISIONES[:] = [m for m in _MISIONES_FABRICA if m["id"] not in ocultas] + [m for m in extra if m["id"] not in ocultas]
    POR_ID = {m["id"]: m for m in MISIONES}
    _CACHE.clear()
    _APLICADO["marca"] = marca
    return c


def interruptor(nombre):
    return bool({**INTERRUPTORES, **(cfg_guardada().get("interruptores") or {})}.get(nombre, True))


def oculta(mid):
    return mid in set(cfg_guardada().get("ocultas") or [])


def palabras_prohibidas():
    return [str(x).lower() for x in (cfg_guardada().get("palabras") or []) if str(x).strip()]
