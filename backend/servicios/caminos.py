"""Caminos de vida de la Ciudad del Código: policía, delincuente o ciudadano.

Las decisiones del prólogo («El Gran Bug») suman karma y definen el camino. Cada camino tiene 100 niveles en 10 arcos.
Nada de preguntas tipo examen: en cada nivel entras a un sistema con una terminal (archivos y tablas con SQL), averiguas
lo que necesitas y luego actúas en el mapa: un golpe y la huida, una persecución o un arreglo a domicilio.
Los niveles se arman con una semilla (camino + nivel): todos ven lo mismo y la respuesta se recalcula en el servidor.
"""
import random
import re
import unicodedata

NIVELES = 100
PUNTOS = [[11, 13], [2, 4], [2, 20], [13, 4], [13, 20]]
PREMIO_VEHICULO = {"policia": "patrulla", "delincuente": "fantasma", "ciudadano": "ejecutivo"}


def camino_por_karma(karma):
    karma = int(karma or 0)
    return "policia" if karma >= 2 else "delincuente" if karma <= -2 else "ciudadano"


# ------------------------------------------------------------------------------------------ datos de relleno ----
NOMBRES = ["Ana", "Luis", "Sofía", "Mateo", "Valentina", "Juan", "Camila", "Andrés", "Laura", "Diego", "Paula", "Santiago",
           "Mariana", "Felipe", "Daniela", "Óscar", "Lucía", "Tomás", "Isabel", "Martín", "Sara", "Nicolás", "Gabriela", "Samuel"]
APELLIDOS = ["Rojas", "Gómez", "Pardo", "Vargas", "Torres", "Mejía", "Castro", "Ríos", "Suárez", "Herrera", "Molina", "Ortiz",
             "Cárdenas", "Peña", "Silva", "Duarte", "Mora", "León", "Acosta", "Beltrán"]
LUGARES = ["Centro", "Puerto", "Las Torres", "El Mirador", "La Colina", "San Bit", "Los Puentes", "Villa Pixel", "El Mercado"]
BANCOS = ["Banco del Puerto", "Banco Central", "Banco Pixel", "Banco Byte", "Banco de la Colina"]
COLORES = ["rojo", "azul", "negro", "blanco", "gris", "verde"]
MODELOS = ["Compacto Pixel", "Jeep Explorador", "Pickup Bug Hunter", "Taxi", "Deportivo Turbo", "Moto Byte"]


def _personas(rnd, n):
    vistos, salida = set(), []
    while len(salida) < n:
        p = f"{rnd.choice(NOMBRES)} {rnd.choice(APELLIDOS)}"
        if p not in vistos:
            vistos.add(p)
            salida.append(p)
    return salida


def _codigo(rnd, largo=4):
    return "".join(rnd.choice("0123456789") for _ in range(largo))


def _placa(rnd):
    return "".join(rnd.choice("ABCDEFGHJKLMNPRSTUVWXYZ") for _ in range(3)) + "-" + _codigo(rnd, 3)


def _hh(h):
    return f"{h:02d}:00"


def _tabla(cols, filas, rnd):
    filas = [list(f) for f in filas]
    rnd.shuffle(filas)
    return {"cols": cols, "filas": filas}


def _palabra(rnd):
    return rnd.choice(["tigre", "mango", "cohete", "pirata", "nube", "dragon", "lima", "trueno", "volcan", "cometa"]) + _codigo(rnd, 2)


# ------------------------------------------------------------------- sistemas (lo que se ve en la terminal) ----
# Cada generador recibe (rnd, dif) y devuelve: objetivo, respuesta, etiqueta (qué es lo que averiguas), pista, brief
# (lo que dice quien te da el trabajo) y sistema (archivos + tablas). dif va de 1 a 6 y mete más filas y más trampas.

def d_boveda(rnd, dif):
    banco = rnd.choice(BANCOS)
    gente = _personas(rnd, 6 + dif * 2)
    objetivo_p, señuelo = gente[0], gente[1]
    emple, accesos = [], []
    for i, nom in enumerate(gente, start=1):
        if nom == objetivo_p:
            cargo, turno = "jefe de seguridad", "noche"
        elif nom == señuelo:
            cargo, turno = "jefe de seguridad", "día"
        else:
            cargo, turno = rnd.choice(["cajero", "guardia", "gerente", "aseo", "contador", "guardia"]), rnd.choice(["día", "noche"])
        emple.append([i, nom, cargo, turno])
        accesos.append([i, _codigo(rnd, 4 + dif // 3), "sí"])
        if nom == objetivo_p and dif >= 2:
            accesos.append([i, _codigo(rnd, 4 + dif // 3), "no"])
    resp = next(a[1] for a in accesos if a[0] == 1 and a[2] == "sí")
    return {"objetivo": "Saca el código activo del jefe de seguridad del turno de noche.", "respuesta": resp, "etiqueta": "el código de la bóveda",
            "pista": "Primero: SELECT * FROM empleados WHERE cargo = 'jefe de seguridad'. Con su id buscas en accesos.",
            "brief": [f"La bóveda del {banco} se abre con el código del jefe de seguridad.", "Entra a su servidor y sácalo. Sin ruido."],
            "lugar": banco,
            "sistema": {"nombre": f"{banco} · servidor interno", "usuario": "invitado",
                        "archivos": {"/LEEME.txt": f"Servidor interno del {banco}.\nTablas: empleados, accesos.\nNo compartir códigos de acceso."},
                        "tablas": {"empleados": _tabla(["id", "nombre", "cargo", "turno"], emple, rnd),
                                   "accesos": _tabla(["empleado_id", "codigo", "activo"], accesos, rnd)}}}


def d_camaras(rnd, dif):
    lugar = rnd.choice(BANCOS + ["Museo de Joyas", "Museo del Byte"])
    zonas = ["entrada", "pasillo", "parqueadero", "caja", "bóveda"]
    n = 5 + dif
    cams = [[f"CAM-{k:02d}", zonas[k % len(zonas)]] for k in range(1, n + 1)]
    boveda = [c[0] for c in cams if c[1] == "bóveda"]
    if len(boveda) < 2:
        cams.append([f"CAM-{n + 1:02d}", "bóveda"])
        boveda.append(cams[-1][0])
    hora = rnd.randint(1, 4)
    blanco = rnd.choice(boveda)
    otra = next(b for b in boveda if b != blanco)
    lineas = []
    for h in range(0, 6):
        for cid, zona in cams:
            apagada = (cid == blanco and h == hora) or (cid == otra and h == (hora + 2) % 6) or (zona != "bóveda" and h == hora and rnd.random() < .4)
            lineas.append(f"{_hh(h)} {cid} {'APAGADA (mantenimiento)' if apagada else 'OK'}")
    return {"objetivo": f"¿Qué cámara de la zona bóveda está apagada a las {_hh(hora)}?", "respuesta": blanco, "etiqueta": "la cámara ciega",
            "pista": "La tabla camaras dice en qué zona está cada una. Luego: grep APAGADA /seguridad/camaras.log",
            "brief": [f"En el {lugar} apagan cámaras por mantenimiento de madrugada.", f"Averigua cuál de la bóveda queda ciega a las {_hh(hora)} y entramos por ahí."],
            "lugar": lugar,
            "sistema": {"nombre": f"{lugar} · seguridad", "usuario": "tecnico",
                        "archivos": {"/seguridad/camaras.log": "\n".join(lineas), "/seguridad/LEEME.txt": "Registro de cámaras por hora."},
                        "tablas": {"camaras": _tabla(["id", "zona"], cams, rnd)}}}


def d_notas(rnd, dif):
    nombre = rnd.choice(NOMBRES)
    usuario = unicodedata.normalize("NFKD", nombre.lower()).encode("ascii", "ignore").decode()
    claves = [_palabra(rnd) for _ in range(1 + dif)]
    base = f"/home/{usuario}"
    archivos = {f"{base}/notas.txt": "Comprar café.\nLlamar al técnico.\nLa clave NO la guardo aquí, ja.",
                f"{base}/mercado.txt": "huevos\npan\narepas\nqueso"}
    if dif <= 2:
        archivos[f"{base}/.clave"] = f"clave actual: {claves[-1]}"
    else:
        hist = [f"2026-0{k + 1}-15 cambié la clave a {c}" for k, c in enumerate(claves)]
        rnd.shuffle(hist)
        archivos[f"{base}/.config/.historial"] = "\n".join(hist)
        archivos[f"{base}/.clave"] = f"clave vieja: {claves[0]}\n(la nueva está en el historial)"
    return {"objetivo": f"Encuentra la contraseña actual de {nombre}.", "respuesta": claves[-1], "etiqueta": "la contraseña",
            "pista": "Los archivos que empiezan con punto están ocultos: ls -a. Si hay historial, la clave buena es la de la fecha más reciente.",
            "brief": [f"{nombre} maneja la caja fuerte y es descuidado con sus claves.", "Métete a su computador y encuentra la contraseña de hoy."],
            "lugar": f"oficina de {nombre}",
            "sistema": {"nombre": f"PC de {nombre}", "usuario": usuario, "inicio": base, "archivos": archivos, "tablas": {}}}


def d_blindado(rnd, dif):
    destino = rnd.choice(BANCOS)
    gente = _personas(rnd, 6 + dif * 2)
    filas, mejor = [], None
    for k, nom in enumerate(gente):
        dest = destino if k < 2 + dif // 2 else rnd.choice(BANCOS)
        hora = rnd.randint(6, 17)
        millones = rnd.randint(5, 90)
        filas.append([_placa(rnd), nom, dest, _hh(hora), millones])
    validos = [f for f in filas if f[2] == destino and f[3] < "12:00"]
    if not validos:
        filas[0][3] = "09:00"
        validos = [filas[0]]
    mejor = max(validos, key=lambda f: f[4])
    for f in validos:
        if f is not mejor and f[4] == mejor[4]:
            f[4] -= 1
    return {"objetivo": f"¿Qué placa tiene el blindado que lleva más millones al {destino} antes del mediodía?", "respuesta": mejor[0], "etiqueta": "la placa del blindado",
            "pista": f"SELECT * FROM rutas WHERE destino = '{destino}' AND hora < '12:00' ORDER BY millones DESC",
            "brief": [f"Hoy salen varios camiones blindados hacia el {destino}.", "Quiero el que va más cargado y llega en la mañana."],
            "lugar": "la ruta del blindado",
            "sistema": {"nombre": "Transportes Seguros S.A.", "usuario": "invitado", "archivos": {"/rutas/LEEME.txt": "Las horas van en formato HH:00."},
                        "tablas": {"rutas": _tabla(["placa", "conductor", "destino", "hora", "millones"], filas, rnd)}}}


def d_cuentas(rnd, dif):
    banco = rnd.choice(BANCOS)
    gente = _personas(rnd, 7 + dif * 2)
    filas = []
    for k, nom in enumerate(gente):
        filas.append([_codigo(rnd, 8), nom, banco if k < 3 + dif else rnd.choice(BANCOS), rnd.randint(1, 500) * 1000, "sí" if rnd.random() < .3 else "no"])
    validas = [f for f in filas if f[2] == banco and f[4] == "no"]
    if not validas:
        filas[0][4] = "no"
        filas[0][2] = banco
        validas = [filas[0]]
    mejor = max(validas, key=lambda f: f[3])
    mejor[3] += 1000   # sin empates
    congeladas = [f for f in filas if f[2] == banco and f[4] == "sí"]
    if congeladas:   # la trampa: una congelada con más plata
        congeladas[0][3] = mejor[3] + 50000
    return {"objetivo": f"¿Cuál es el número de la cuenta NO congelada con más saldo del {banco}?", "respuesta": mejor[0], "etiqueta": "la cuenta",
            "pista": "Filtra por banco y congelada = 'no', y ordena por saldo de mayor a menor (ORDER BY saldo DESC).",
            "brief": [f"El {banco} tiene cuentas gordas. Las congeladas no sirven: la policía las vigila.", "Dame el número de la más llena que se pueda mover."],
            "lugar": banco,
            "sistema": {"nombre": f"{banco} · cuentas", "usuario": "auditor", "archivos": {"/LEEME.txt": "Saldos en pesos de la ciudad."},
                        "tablas": {"cuentas": _tabla(["numero", "titular", "banco", "saldo", "congelada"], filas, rnd)}}}


def d_guardias(rnd, dif):
    lugar = rnd.choice(BANCOS + ["Museo del Byte", "Palacio de la Moneda"])
    puertas = rnd.sample(["norte", "sur", "este", "oeste", "garaje", "techo", "sótano"], 3 + min(3, dif // 2))
    hora = rnd.randint(1, 5)
    libre = rnd.choice(puertas)
    gente = _personas(rnd, len(puertas) * 2 + dif)
    filas = []
    for k, nom in enumerate(gente):
        p = puertas[k % len(puertas)]
        if p == libre:
            entra = rnd.choice([hora + 1, max(0, hora - 6)])
            sale = entra + 1 if entra > hora else hora
        else:
            entra, sale = (max(0, hora - rnd.randint(0, 2)), hora + rnd.randint(1, 3)) if k < len(puertas) else (rnd.randint(0, 6), rnd.randint(7, 12))
        filas.append([nom, p, _hh(entra), _hh(sale)])
    return {"objetivo": f"¿Qué puerta queda sin guardia a las {_hh(hora)}? (un guardia cuida desde que entra hasta antes de salir)", "respuesta": libre,
            "etiqueta": "la puerta sin guardia", "pista": "Mira puerta por puerta: SELECT * FROM guardias ORDER BY puerta",
            "brief": [f"El {lugar} tiene guardias en cada puerta, pero cambian de turno.", f"Busca la puerta que queda sola a las {_hh(hora)}."],
            "lugar": lugar,
            "sistema": {"nombre": f"{lugar} · turnos", "usuario": "rrhh", "archivos": {"/turnos/LEEME.txt": f"Puertas: {', '.join(sorted(puertas))}."},
                        "tablas": {"guardias": _tabla(["nombre", "puerta", "entra", "sale"], filas, rnd)}}}


def p_placa(rnd, dif):
    barrio, hora = rnd.choice(LUGARES), rnd.randint(18, 23)
    gente = _personas(rnd, 6 + dif * 2)
    color, modelo = rnd.choice(COLORES), rnd.choice(MODELOS)
    vehiculos, camaras = [], []
    culpable = gente[0]
    for k, nom in enumerate(gente):
        if k == 0:
            c, m = color, modelo
        elif k <= 1 + dif // 2:
            c, m = color, rnd.choice([x for x in MODELOS if x != modelo])   # mismo color, otro modelo
        elif k == 2 + dif // 2:
            c, m = color, modelo                                            # mismo carro… pero estaba en otro lado
        else:
            c, m = rnd.choice(COLORES), rnd.choice(MODELOS)
        placa = _placa(rnd)
        vehiculos.append([placa, c, m, nom])
        if k == 0:
            camaras.append([placa, barrio, _hh(hora)])
        elif c == color and m == modelo:
            camaras.append([placa, rnd.choice([x for x in LUGARES if x != barrio]), _hh(hora)])
        else:
            camaras.append([placa, rnd.choice(LUGARES), _hh(rnd.randint(6, 23))])
    return {"objetivo": "¿Cómo se llama el dueño del carro que huyó?", "respuesta": culpable, "etiqueta": "el sospechoso",
            "pista": "La denuncia dice color y modelo. Busca esas placas en vehiculos y luego cuál pasó por el barrio a esa hora en camaras.",
            "brief": [f"Robaron una tienda en {barrio}. Un testigo vio el carro.", "Cruza la denuncia con las cámaras de tránsito y dime quién fue."],
            "lugar": barrio,
            "sistema": {"nombre": "Policía · base de datos", "usuario": "agente", "inicio": "/casos",
                        "archivos": {"/casos/denuncia.txt": f"Testigo: vi un carro {color}, tipo {modelo}, huyendo de {barrio} a eso de las {_hh(hora)}.\nNo alcancé a ver la placa."},
                        "tablas": {"vehiculos": _tabla(["placa", "color", "modelo", "dueno"], vehiculos, rnd),
                                   "camaras": _tabla(["placa", "barrio", "hora"], camaras, rnd)}}}


def p_llamadas(rnd, dif):
    gente = _personas(rnd, 6 + dif)
    tels = {nom: "3" + _codigo(rnd, 9) for nom in gente}
    victima = gente[0]
    limite = rnd.randint(19, 22)
    llamadas = []
    for nom in gente[1:]:
        for _ in range(1 + dif // 3):
            llamadas.append([tels[nom], tels[victima], f"{rnd.randint(8, limite - 2):02d}:{rnd.randint(0, 59):02d}", rnd.randint(1, 30)])
    ultimo = gente[1 + rnd.randrange(len(gente) - 1)]
    llamadas.append([tels[ultimo], tels[victima], f"{limite - 1:02d}:59", rnd.randint(2, 9)])
    llamadas.append([tels[gente[-1] if gente[-1] != ultimo else gente[1]], tels[victima], f"{limite:02d}:30", 3])   # trampa: después de la hora
    for _ in range(dif * 2):
        a, b = rnd.sample(gente[1:], 2)
        llamadas.append([tels[a], tels[b], f"{rnd.randint(8, 23):02d}:{rnd.randint(0, 59):02d}", rnd.randint(1, 30)])
    return {"objetivo": f"¿Quién fue la última persona que llamó a {victima} antes de las {_hh(limite)}?", "respuesta": ultimo, "etiqueta": "quién llamó",
            "pista": f"Saca el teléfono de {victima} en personas. Luego: SELECT * FROM llamadas WHERE a = 'ese número' ORDER BY hora DESC",
            "brief": [f"{victima} desapareció a las {_hh(limite)} y nadie sabe nada.", "Revisa las llamadas: el último que habló con él sabe algo."],
            "lugar": "la casa del desaparecido",
            "sistema": {"nombre": "Policía · registros telefónicos", "usuario": "agente", "archivos": {"/casos/caso.txt": f"Persona desaparecida: {victima}.\nVisto por última vez: {_hh(limite)}."},
                        "tablas": {"personas": _tabla(["telefono", "nombre"], [[t, n] for n, t in tels.items()], rnd),
                                   "llamadas": _tabla(["de", "a", "hora", "minutos"], llamadas, rnd)}}}


def p_coartada(rnd, dif):
    gente = _personas(rnd, 3 + min(4, dif))
    hora = rnd.randint(19, 23)
    mentiroso = rnd.choice(gente)
    entradas, archivos = [], {}
    for nom in gente:
        real = rnd.choice(LUGARES)
        dice = rnd.choice([x for x in LUGARES if x != real]) if nom == mentiroso else real
        entradas.append([nom, real, _hh(hora)])
        for _ in range(dif):
            entradas.append([nom, rnd.choice(LUGARES), _hh(rnd.randint(8, 18))])
        corto = unicodedata.normalize("NFKD", nom.split()[0].lower()).encode("ascii", "ignore").decode()
        archivos[f"/casos/declaraciones/{corto}.txt"] = f"Declaración de {nom}:\nA las {_hh(hora)} yo estaba en {dice}. Lo juro."
    return {"objetivo": "¿Quién mintió sobre dónde estaba?", "respuesta": mentiroso, "etiqueta": "el mentiroso",
            "pista": f"Lee cada declaración (cat) y compárala con: SELECT * FROM entradas WHERE hora = '{_hh(hora)}'",
            "brief": [f"Hubo un robo a las {_hh(hora)}. Tenemos {len(gente)} sospechosos y todos tienen coartada.", "Los torniquetes de la ciudad registran quién entra a dónde. Uno miente."],
            "lugar": "la escena del robo",
            "sistema": {"nombre": "Policía · casos abiertos", "usuario": "detective", "inicio": "/casos", "archivos": archivos,
                        "tablas": {"entradas": _tabla(["nombre", "lugar", "hora"], entradas, rnd)}}}


def p_ventas(rnd, dif):
    objeto = rnd.choice(["portátil", "celular", "consola", "bicicleta", "cámara", "tableta"])
    gente = _personas(rnd, 6 + dif * 2)
    filas, serial = [], None
    for k, nom in enumerate(gente):
        s = f"SR-{_codigo(rnd, 5)}"
        if k == 0:
            serial = s
        filas.append([objeto if k < 3 + dif else rnd.choice(["silla", "reloj", "patineta", "guitarra"]), s, nom, rnd.randint(50, 900) * 1000])
    parecido = serial[:-1] + str((int(serial[-1]) + 1) % 10)
    filas.append([objeto, parecido, _personas(rnd, 1)[0] + " Jr.", 300000])
    return {"objetivo": f"¿Quién está vendiendo el {objeto} robado?", "respuesta": gente[0], "etiqueta": "el vendedor",
            "pista": "El serial exacto está en /casos/robo.txt. Ojo: hay seriales casi iguales.",
            "brief": [f"Le robaron un {objeto} a una profe y ya apareció en internet.", "Revisa las ventas de segunda mano y encuentra al vendedor."],
            "lugar": "el mercado de pulgas",
            "sistema": {"nombre": "Policía · ventas en línea", "usuario": "agente", "inicio": "/casos",
                        "archivos": {"/casos/robo.txt": f"Objeto robado: {objeto}\nSerial: {serial}"},
                        "tablas": {"ventas": _tabla(["objeto", "serial", "vendedor", "precio"], filas, rnd)}}}


def p_huellas(rnd, dif):
    gente = _personas(rnd, 6 + dif * 3)
    codigos = set()
    while len(codigos) < len(gente):
        codigos.add(f"H-{_codigo(rnd, 3 + dif // 2)}")
    filas = [[cod, nom, "no"] for cod, nom in zip(sorted(codigos), gente)]
    buena = filas[0]
    filas.append([buena[0], _personas(rnd, 1)[0] + " (fallecido)", "sí"])   # trampa: la ficha archivada
    return {"objetivo": "¿De quién es la huella de la escena?", "respuesta": buena[1], "etiqueta": "el dueño de la huella",
            "pista": "La huella está en /lab/escena.txt. Las fichas archivadas son viejas: busca la que tenga archivada = 'no'.",
            "brief": ["El laboratorio encontró una huella en la escena.", "Crúzala con la base de huellas y dame un nombre."],
            "lugar": "el laboratorio",
            "sistema": {"nombre": "Laboratorio forense", "usuario": "forense", "inicio": "/lab",
                        "archivos": {"/lab/escena.txt": f"Huella encontrada en la manija: {buena[0]}", "/lab/LEEME.txt": "Base: huellas(codigo, persona, archivada)."},
                        "tablas": {"huellas": _tabla(["codigo", "persona", "archivada"], filas, rnd)}}}


def p_transferencias(rnd, dif):
    gente = _personas(rnd, 6 + dif)
    cuentas = [[_codigo(rnd, 8), nom] for nom in gente]
    victima = cuentas[0]
    hora = rnd.randint(9, 15)
    trans = []
    for c in cuentas[1:]:
        trans.append([victima[0], c[0], rnd.randint(10, 200) * 1000, _hh(rnd.randint(6, hora - 1))])
        trans.append([c[0], victima[0], rnd.randint(10, 200) * 1000, _hh(rnd.randint(6, 20))])
    ladron = cuentas[1 + rnd.randrange(len(cuentas) - 1)]
    trans.append([victima[0], ladron[0], 9500000, _hh(hora + 1)])
    trans.append([victima[0], cuentas[1][0] if cuentas[1] != ladron else cuentas[2][0], 400000, _hh(hora + 2)])
    trans.append([victima[0], rnd.choice(cuentas[1:])[0], 12000000, _hh(hora - 2)])   # trampa: antes de la hora
    return {"objetivo": f"¿A nombre de quién quedó la transferencia más grande que salió de la cuenta de {victima[1]} después de las {_hh(hora)}?",
            "respuesta": ladron[1], "etiqueta": "el titular", "pista": f"SELECT * FROM transferencias WHERE desde = '{victima[0]}' AND hora > '{_hh(hora)}' ORDER BY monto DESC — y luego busca ese número en cuentas.",
            "brief": [f"A {victima[1]} le vaciaron la cuenta después de las {_hh(hora)}.", "Sigue la plata. La plata nunca miente."],
            "lugar": "el banco",
            "sistema": {"nombre": "Policía · delitos financieros", "usuario": "agente", "archivos": {"/casos/denuncia.txt": f"Denunciante: {victima[1]}\nCuenta: {victima[0]}\nDesde las {_hh(hora)} empezaron a salir transferencias que no hice."},
                        "tablas": {"cuentas": _tabla(["numero", "titular"], cuentas, rnd),
                                   "transferencias": _tabla(["desde", "hacia", "monto", "hora"], trans, rnd)}}}


SERVICIOS = ["pagos", "inventario", "correo", "usuarios", "reportes", "carrito", "envios", "chat"]


def c_logs(rnd, dif):
    negocio = rnd.choice(["Pizzería Napoli", "Tienda Pixel", "Papelería Byte", "Panadería La Nube", "Ferretería Bit"])
    servs = rnd.sample(SERVICIOS, 4 + min(3, dif))
    caido, recuperado = servs[0], servs[1]
    lineas = []
    for h in range(8, 12 + dif):
        for s in servs:
            if s == caido and h >= 10 + dif // 2:
                lineas.append(f"[{h:02d}:00] ERROR {s}: no responde")
            elif s == recuperado and h == 9:
                lineas.append(f"[{h:02d}:00] ERROR {s}: no responde")
            elif s == recuperado and h == 10:
                lineas.append(f"[{h:02d}:00] INFO {s}: recuperado")
            else:
                lineas.append(f"[{h:02d}:00] INFO {s}: ok")
    return {"objetivo": "¿Qué servicio está caído ahora mismo?", "respuesta": caido, "etiqueta": "el servicio caído",
            "pista": "grep ERROR /var/log/app.log — pero mira las horas: alguno ya se recuperó.",
            "brief": [f"¡En {negocio} la página no deja comprar!", "Mira el registro del servidor y dime qué servicio se cayó."],
            "lugar": negocio,
            "sistema": {"nombre": f"{negocio} · servidor", "usuario": "soporte", "inicio": "/var/log",
                        "archivos": {"/var/log/app.log": "\n".join(lineas), "/var/log/LEEME.txt": "El registro más nuevo está al final."}, "tablas": {}}}


def c_inventario(rnd, dif):
    negocio = rnd.choice(["Tienda Pixel", "Supermercado Byte", "Papelería Byte"])
    provs = rnd.sample(["Distribuidora Sol", "Lácteos Nube", "Granos Bit", "Aseo Total"], 3)
    prov = provs[0]
    productos = rnd.sample(["arroz", "leche", "café", "jabón", "pan", "queso", "atún", "galletas", "aceite", "azúcar", "huevos", "arepas", "papel", "jugo"], 6 + min(8, dif * 2))
    filas = [[p, rnd.randint(1, 40), rnd.randint(1, 20) * 500, rnd.choice(provs)] for p in productos]
    filas[0][1], filas[0][3] = 0, prov
    if len(filas) > 2:
        filas[1][1], filas[1][3] = 0, provs[1]   # trampa: agotado pero de otro proveedor
    return {"objetivo": f"¿Qué producto de {prov} está agotado (stock 0)?", "respuesta": filas[0][0], "etiqueta": "el producto agotado",
            "pista": f"SELECT nombre FROM productos WHERE stock = 0 AND proveedor = '{prov}'",
            "brief": [f"Voy a hacerle el pedido a {prov} y no sé qué me falta.", "¿Me ayudas a revisar el inventario?"],
            "lugar": negocio,
            "sistema": {"nombre": f"{negocio} · inventario", "usuario": "caja", "archivos": {"/LEEME.txt": "Tabla productos: nombre, stock, precio, proveedor."},
                        "tablas": {"productos": _tabla(["nombre", "stock", "precio", "proveedor"], filas, rnd)}}}


def c_pedidos(rnd, dif):
    gente = _personas(rnd, 3 + dif)
    cliente = gente[0]
    filas = []
    for nom in gente:
        for _ in range(2 + dif // 2):
            filas.append([nom, rnd.choice(["pizza", "jugo", "arepa", "torta", "café", "empanada"]), rnd.randint(2, 30) * 1000, rnd.choice(["sí", "no"])])
    if not any(f[0] == cliente and f[3] == "no" for f in filas):
        filas.append([cliente, "pizza", 25000, "no"])
    total = sum(f[2] for f in filas if f[0] == cliente and f[3] == "no")
    return {"objetivo": f"¿Cuánto debe {cliente} en total (pedidos con pagado = 'no')?", "respuesta": str(total), "etiqueta": "la deuda",
            "pista": f"SELECT SUM(total) FROM pedidos WHERE cliente = '{cliente}' AND pagado = 'no'",
            "brief": [f"{cliente} siempre pide fiado y ya perdí la cuenta.", "Súmame lo que me debe. Sin puntos ni signo de pesos."],
            "lugar": "la cafetería",
            "sistema": {"nombre": "Cafetería del barrio · caja", "usuario": "caja", "archivos": {"/LEEME.txt": "Tabla pedidos: cliente, producto, total, pagado."},
                        "tablas": {"pedidos": _tabla(["cliente", "producto", "total", "pagado"], filas, rnd)}}}


def c_turnos(rnd, dif):
    dias = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
    gente = _personas(rnd, 4 + dif)
    dia, hora = rnd.choice(dias), rnd.randint(9, 17)
    filas, quien = [], gente[0]
    filas.append([quien, dia, _hh(hora - 1), _hh(hora + 2)])
    for nom in gente[1:]:
        for _ in range(1 + dif // 2):
            d2 = rnd.choice(dias)
            if d2 == dia:
                filas.append([nom, d2, _hh(hora + 1), _hh(hora + 4)])
            else:
                filas.append([nom, d2, _hh(hora - 1), _hh(hora + 2)])
    return {"objetivo": f"¿Quién está de turno el {dia} a las {_hh(hora)}?", "respuesta": quien, "etiqueta": "quién está de turno",
            "pista": f"SELECT * FROM turnos WHERE dia = '{dia}' — y mira quién entró antes de las {_hh(hora)} y sale después.",
            "brief": ["Se dañó la nevera y necesito al que esté de turno.", f"¿Quién trabaja el {dia} a las {_hh(hora)}?"],
            "lugar": "la panadería",
            "sistema": {"nombre": "Panadería La Nube · turnos", "usuario": "admin", "archivos": {"/LEEME.txt": "Turnos de la semana."},
                        "tablas": {"turnos": _tabla(["nombre", "dia", "entra", "sale"], filas, rnd)}}}


def c_wifi(rnd, dif):
    clave = _palabra(rnd)
    archivos = {"/home/vecina/recetas.txt": "Ajiaco: papa, pollo, guascas.", "/home/vecina/fotos/LEEME.txt": "aquí van las fotos del nieto"}
    if dif <= 2:
        archivos["/home/vecina/.wifi"] = f"red: CasaDeDoña\nclave: {clave}"
    else:
        archivos["/home/vecina/.wifi"] = f"red: CasaDeDoña\nclave: {_palabra(rnd)}  (la cambió el técnico)"
        archivos["/home/vecina/.config/router.conf"] = f"ssid = CasaDeDoña\npassword = {clave}\ncanal = 6"
    return {"objetivo": "Encuentra la clave del wifi de la vecina.", "respuesta": clave, "etiqueta": "la clave del wifi",
            "pista": "ls -a muestra los archivos ocultos. Si el técnico la cambió, la clave buena está en la configuración del router.",
            "brief": ["Mijo, se me olvidó la clave del wifi y mi nieto viene hoy.", "Yo la anoté en algún lado del computador…"],
            "lugar": "la casa de la vecina",
            "sistema": {"nombre": "PC de la vecina", "usuario": "vecina", "inicio": "/home/vecina", "archivos": archivos, "tablas": {}}}


def c_correos(rnd, dif):
    gente = _personas(rnd, 3 + dif)
    quien = gente[0]
    filas = []
    for nom in gente:
        for _ in range(2 + dif):
            filas.append([nom, rnd.choice(["Factura", "Reunión", "¡GANASTE!", "Hola", "Pedido", "Oferta increíble"]), rnd.choice(["sí", "no", "no"])])
    n = sum(1 for f in filas if f[0] == quien and f[2] == "no")
    return {"objetivo": f"¿Cuántos correos de {quien} NO son spam?", "respuesta": str(n), "etiqueta": "cuántos correos",
            "pista": f"SELECT COUNT(*) FROM correos WHERE de = '{quien}' AND spam = 'no'",
            "brief": ["El filtro de spam se volvió loco y ya no sé qué es real.", f"¿Cuántos correos de {quien} son de verdad?"],
            "lugar": "la oficina",
            "sistema": {"nombre": "Correo de la oficina", "usuario": "secretaria", "archivos": {"/LEEME.txt": "Tabla correos: de, asunto, spam."},
                        "tablas": {"correos": _tabla(["de", "asunto", "spam"], filas, rnd)}}}


def d_llave(rnd, dif):
    """Robar un carro: la llave digital está en el sistema del parqueadero."""
    color, modelo = rnd.choice(COLORES), rnd.choice(MODELOS)
    gente = _personas(rnd, 6 + dif * 2)
    filas = []
    for k, nom in enumerate(gente):
        c, m = (color, modelo) if k == 0 else (color, rnd.choice([x for x in MODELOS if x != modelo])) if k <= 1 + dif // 2 else (rnd.choice(COLORES), rnd.choice(MODELOS))
        filas.append([_placa(rnd), m, c, nom, _codigo(rnd, 6), "sí" if k == 0 or rnd.random() < .6 else "no"])
    gemelo = [_placa(rnd), modelo, color, _personas(rnd, 1)[0] + " (salió)", _codigo(rnd, 6), "no"]   # el mismo carro, pero ya no está
    filas.append(gemelo)
    return {"objetivo": f"Saca el código de la llave digital del {modelo} {color} que sigue parqueado.", "respuesta": filas[0][4], "etiqueta": "el código de la llave",
            "pista": f"SELECT * FROM carros WHERE modelo = '{modelo}' AND color = '{color}' AND parqueado = 'sí'",
            "brief": ["Los carros nuevos abren con una llave digital.", "El parqueadero guarda todas en su servidor."], "lugar": "el parqueadero",
            "sistema": {"nombre": "Parqueadero Central · llaves", "usuario": "vigilante", "archivos": {"/LEEME.txt": "Tabla carros: placa, modelo, color, dueno, llave, parqueado."},
                        "tablas": {"carros": _tabla(["placa", "modelo", "color", "dueno", "llave", "parqueado"], filas, rnd)}}}


def d_virus(rnd, dif):
    """Meterle un virus a un cliente: hay que encontrar el servicio que no tiene el antivirus al día."""
    servs = rnd.sample(SERVICIOS, 4 + min(4, dif))
    blanco = servs[0]
    filas, lineas = [], []
    for k, s in enumerate(servs):
        if k == 0:
            av, puerto = "desactualizado", "abierto"
        elif k == 1:
            av, puerto = "desactualizado", "cerrado"      # trampa: sin antivirus, pero no hay por dónde entrar
        else:
            av, puerto = "al día", rnd.choice(["abierto", "cerrado"])
        filas.append([s, 8000 + rnd.randint(1, 999), puerto, av])
        lineas.append(f"[{rnd.randint(0, 23):02d}:00] {s}: antivirus {av}")
    return {"objetivo": "¿Qué servicio tiene el antivirus desactualizado Y el puerto abierto?", "respuesta": blanco, "etiqueta": "el servicio vulnerable",
            "pista": "SELECT * FROM servicios WHERE antivirus = 'desactualizado' AND puerto = 'abierto'",
            "brief": [], "lugar": "el servidor del cliente",
            "sistema": {"nombre": "Servidor del cliente", "usuario": "soporte", "inicio": "/var/log",
                        "archivos": {"/var/log/antivirus.log": "\n".join(lineas)},
                        "tablas": {"servicios": _tabla(["nombre", "numero", "puerto", "antivirus"], filas, rnd)}}}


# Las fechorías del mundo abierto también se hacen en la terminal (nada de preguntas): cada intento trae un sistema nuevo
FECHORIA_GEN = {"kiosco": (d_notas,), "cajero": (d_cuentas, d_notas), "banco": (d_boveda, d_camaras, d_guardias, d_blindado), "auto": (d_llave,), "virus": (d_virus,),
                "casa": (d_notas, d_camaras)}
FECHORIA_DIF = {"kiosco": 1, "auto": 1, "virus": 2, "cajero": 2, "banco": 4, "casa": 1}
FECHORIA_SEG = {"kiosco": 120, "auto": 100, "virus": 120, "cajero": 150, "banco": 210, "casa": 110}


def fechoria(tipo, semilla):
    rnd = random.Random(f"fechoria-{tipo}-{semilla}")
    gen = rnd.choice(FECHORIA_GEN[tipo])
    return gen(random.Random(f"fdatos-{tipo}-{semilla}"), FECHORIA_DIF[tipo] + rnd.randint(0, 1))


# ------------------------------------------------------------------------------------- los tres caminos ----
def _arco(titulo, quien, cliente, intro, pregunta, opciones):
    return {"titulo": titulo, "quien": quien, "cliente": cliente, "intro": intro,
            "decision": {"pregunta": pregunta, "opciones": [{"texto": t, "honor": h, "respuesta": r} for t, h, r in opciones]}}


# Cada camino tiene un villano que atraviesa sus 10 arcos (una amenaza por arco) y se resuelve en los dos finales.
VILLANOS = {
    "policia": {"nombre": "La Sombra", "frases": [
        "En los expedientes ya aparece un nombre: la Sombra. Nadie sabe quién es.",
        "Los ladrones de bicis trabajan para alguien que nunca da la cara: la Sombra.",
        "El hackeo del cajero tiene la firma de la Sombra.",
        "Los Nulos le compran datos robados a la Sombra. Ella los vende y se ríe.",
        "Dentro de Los Nulos todos hablan de la Sombra en voz baja. Nadie la ha visto.",
        "El topo pasaba informes a la Sombra desde la comisaría. Ahora ella sabe quién eres.",
        "El contrabando sale del puerto con el sello de la Sombra.",
        "Ya tienes su rastro. Y ella también sabe que la buscas.",
        "La Sombra apagó media ciudad para tenderte una trampa.",
        "Por fin frente a frente. Esta vez no hay escape.",
    ], "fin": {
        "bien": "La Sombra quedó tras las rejas y su red de hackers se desarmó en una semana.",
        "mal": "La Sombra escapó con tu silencio. Ahora te paga por cada caso que cierras mal.",
    }},
    "delincuente": {"nombre": "Comisario Byte", "frases": [
        "El comisario Byte ya tiene tu nombre en el tablero de la comisaría.",
        "Byte puso a un detective a seguir cada carro que sale de esta isla.",
        "Byte pidió los registros de todos los cajeros de la ciudad.",
        "Byte ya conoce la cara de cada integrante de tu banda.",
        "Byte rastreó las placas de los blindados. Si los tocas, te encuentra.",
        "Byte tiene un plan para cerrar el Banco del Puerto antes de tu golpe.",
        "Byte le ofreció perdón a quien le diera tu nombre. Alguien lo aceptó.",
        "Byte quiere que Los Nulos y tu banda se destruyan entre sí.",
        "Byte cerró la Reserva con refuerzos. Esta vez no hay salida fácil.",
        "Byte te espera en el Banco Central. Te tendió una trampa con tu propio nombre.",
    ], "fin": {
        "bien": "Byte se quedó con las ganas de atraparte: perdió tu rastro para siempre.",
        "mal": "Byte juró atraparte y ahora tiene la ciudad entera de su lado.",
    }},
    "ciudadano": {"nombre": "Hugo Monolito", "frases": [
        "Grupo Monolito ya tiene un contrato con la alcaldía. El barrio todavía no lo sabe.",
        "Los clientes de Compi empiezan a irse al Grupo Monolito por precios más bajos.",
        "El cliente que quiere espiar a su socio trabaja para Hugo Monolito.",
        "Grupo Monolito compró el local de al lado para cerrarte el paso.",
        "Los clientes que no pagan los manda Hugo Monolito para quebrarte.",
        "La cadena que abrió al frente es el Grupo Monolito con otro nombre.",
        "Hugo Monolito ofrece pagarle más a tus empleados. Ellos ya lo están pensando.",
        "El constructor que quiere el parque trabaja para Hugo Monolito.",
        "El apagón fue un sabotaje del Grupo Monolito para quedarse con los contratos de la ciudad.",
        "Hugo Monolito quiere comprar la alcaldía. Esta es su última jugada.",
    ], "fin": {
        "bien": "El Grupo Monolito perdió a sus clientes y Hugo Monolito tuvo que irse del país.",
        "mal": "El Grupo Monolito ahora es tuyo: otro magnate sin amigos, igual que Hugo Monolito.",
    }},
}


CAMINOS = {
    "policia": {
        "nombre": "Policía", "descripcion": "Placa, patrulla y casos. Investigas en las bases de datos y persigues a los que rompen la ciudad.",
        "rangos": [(1, "Cadete"), (11, "Agente"), (31, "Detective"), (51, "Inspector"), (71, "Capitán"), (91, "Comisario")],
        "jefe": ("Comisario Byte", "byte"), "plantillas": [p_placa, p_llamadas, p_coartada, p_ventas, p_huellas, p_transferencias],
        "accion": "persecucion",
        "cierres": ["Buen trabajo, agente. Ese ya está tras las rejas.", "Así se hace: con datos, no con corazonadas.", "La ciudad duerme más tranquila gracias a ti.",
                    "Otro caso cerrado. Llena el informe y descansa.", "Eso fue limpio. Sigue así y llegas lejos."],
        "arcos": [
            _arco("La academia", "Comisario Byte", "byte", ["Bienvenido a la Policía del Código, cadete.", "Aquí no adivinamos: consultamos la base de datos, seguimos la pista y actuamos.", "Tu primer caso te espera."],
                  "Tu compañero dejó escapar a un sospechoso por ir a comer. ¿Lo reportas?", [("Sí, lo reporto", 1, "Las reglas son para todos. El comisario toma nota."), ("Lo cubro esta vez", -1, "Tu compañero te debe una… y eso no es bueno.")]),
            _arco("Ladrones de bicicletas", "Detective Debug", "debug", ["Una banda está robando bicis en toda la isla.", "Tienen un patrón. Encuéntralo."],
                  "Atrapas a un chico que robó por hambre. ¿Qué haces?", [("Lo llevo a la comisaría igual", 0, "La ley es la ley, pero se nota que te dolió."), ("Le consigo ayuda y una segunda oportunidad", 1, "Ese chico no vuelve a robar. Eso también es justicia."), ("Le quito la bici y la vendo", -2, "Nadie se enteró… por ahora.")]),
            _arco("El cajero fantasma", "Agente Caché", "cache", ["Los cajeros sueltan plata a las 3 a. m. sin que nadie los toque.", "Alguien entró al sistema del banco."],
                  "El banco te ofrece un «regalo» por cerrar el caso rápido. ¿Lo aceptas?", [("No, gracias", 1, "Cerraste el caso igual, y con la conciencia limpia."), ("Lo acepto", -2, "El sobre pesa. La placa también.")]),
            _arco("Los Nulos", "Comisario Byte", "byte", ["Una pandilla llamada Los Nulos se tomó el puerto.", "Dicen que todo lo que tocan queda en NULL."],
                  "Un Nulo te ofrece nombres a cambio de dejarlo ir. ¿Trato?", [("Trato, pero lo vigilo", 0, "Te dio tres nombres. Ojalá valga la pena."), ("Nada de tratos: arrestado", 1, "Lo encierras. Los otros Nulos ya saben quién eres.")]),
            _arco("Infiltrado", "Detective Debug", "debug", ["Necesitamos a alguien adentro de Los Nulos.", "Te vas a vestir de civil. Nadie puede saberlo."],
                  "Para ganarte su confianza te piden robar un carro. ¿Lo haces?", [("Lo hago y luego lo devuelvo", 0, "Ganaste su confianza. El dueño recuperó su carro."), ("Me niego y me arriesgo", 1, "Sospechan de ti, pero tu placa sigue limpia."), ("Lo robo y me quedo la plata", -2, "Empiezas a parecerte a ellos.")]),
            _arco("El topo", "Comisario Byte", "byte", ["Alguien en la comisaría le pasa información a la Sombra.", "Revisa todo. Hasta a mí."],
                  "Descubres que el topo es tu mejor amigo de la academia. ¿Qué haces?", [("Lo entrego", 1, "Duele, pero era lo correcto."), ("Le doy un día para huir", -1, "Se fue. Nadie sabe que lo dejaste ir.")]),
            _arco("Puerto sin ley", "Agente Caché", "cache", ["El contrabando entra por el puerto cada noche.", "Sigue los barcos, los camiones y la plata."],
                  "Encuentras una maleta con millones sin dueño. ¿Qué haces?", [("La registro como evidencia", 1, "Cada peso quedó en el inventario."), ("Me quedo un poquito", -2, "Nadie cuenta billetes en el puerto…")]),
            _arco("La red de la Sombra", "Detective Debug", "debug", ["Todos los casos llevan al mismo nombre: la Sombra.", "Es el hacker más buscado de la ciudad."],
                  "La Sombra te escribe: «únete y serás rico». ¿Respondes?", [("La ignoro y rastreo el mensaje", 1, "El rastro te acerca a su guarida."), ("Le sigo el juego para atraparla", 0, "Peligroso, pero ya sabes cómo piensa.")]),
            _arco("El gran apagón", "Comisario Byte", "byte", ["La Sombra apagó media ciudad.", "Sin luz, los ladrones salen. Necesito a todos en la calle."],
                  "En el apagón puedes salvar el hospital o perseguir a la Sombra. ¿Qué eliges?", [("Salvo el hospital", 1, "La gente lo recordará siempre."), ("Persigo a la Sombra", 0, "Casi la atrapas. El hospital aguantó… apenas.")]),
            _arco("Cara a cara con la Sombra", "Comisario Byte", "byte", ["Sabemos dónde está la Sombra.", "Este es el caso de tu vida, agente."],
                  "La Sombra te ofrece la mitad de su fortuna para que la dejes ir. Última decisión.", [("La arresto", 2, "Las esposas hacen clic. Se acabó."), ("Tomo la plata", -3, "La Sombra desaparece… y tú eres más rico.")]),
        ],
        "finales": {
            "bien": {"titulo": "Comisario del Código", "texto": ["Arrestaste a la Sombra y limpiaste la ciudad caso por caso.", "Te nombran Comisario. Tu placa brilla más que nunca."]},
            "mal": {"titulo": "Placa manchada", "texto": ["Llegaste arriba, pero con sobres, tratos y favores.", "La ciudad no sabe la verdad… todavía. Asuntos Internos ya abrió un expediente con tu nombre."]},
        },
    },
    "delincuente": {
        "nombre": "Delincuente", "descripcion": "Golpes, hackeos y huidas. Entras a los sistemas, sacas lo que necesitas y te pierdes de la policía.",
        "rangos": [(1, "Ratero"), (11, "Carterista digital"), (31, "Hacker"), (51, "Ladrón de bancos"), (71, "Capo"), (91, "Leyenda del bajo mundo")],
        "jefe": ("La Sombra", "terminal"), "plantillas": [d_boveda, d_camaras, d_notas, d_blindado, d_cuentas, d_guardias],
        "accion": "golpe",
        "cierres": ["Limpio. Así me gusta. Toma tu parte.", "Nadie te vio. O eso creemos.", "La policía anda como loca. Perfecto.", "Buen golpe. Mañana hay otro.",
                    "Si sigues así, vas a ser leyenda."],
        "arcos": [
            _arco("Primeros pasos en la calle", "La Sombra", "terminal", ["Así que tú eres el que dejó a Glitch en ridículo.", "En esta ciudad la plata está en las bases de datos, no en los bolsillos.", "Demuéstrame que sabes entrar sin que nadie se dé cuenta."],
                  "Tu primera víctima es una tienda de barrio con pocos ahorros. ¿Sigues?", [("Busco un blanco más grande", 1, "Robar al débil no es lo tuyo."), ("Plata es plata", -1, "La Sombra sonríe. Le gusta tu frialdad.")]),
            _arco("Carros ajenos", "Ram la Despistada", "ram", ["Yo compro carros… de origen dudoso.", "Tú averiguas cuándo los dejan solos y me los traes."],
                  "Ram te paga de menos. ¿Qué haces?", [("Lo dejo pasar", 0, "Ram te debe una."), ("Le cobro con intereses", -1, "Ram ya no se olvida de pagarte.")]),
            _arco("Cajeros que hablan", "Chip el Calculador", "chip", ["Los cajeros guardan todo en un servidor viejo.", "Yo hago los números, tú entras."],
                  "Un cajero tiene la plata de una fundación de niños. ¿La tomas?", [("Ese no", 1, "Chip te mira raro, pero no dice nada."), ("La tomo", -2, "La fundación cerró la semana siguiente.")]),
            _arco("La banda", "La Sombra", "terminal", ["Solo no llegas lejos. Arma tu banda.", "Necesitas a alguien que maneje y a alguien que vigile."],
                  "Tu conductor quiere salirse de la banda. ¿Lo dejas ir?", [("Que se vaya tranquilo", 1, "Te da la mano. Algún día te devuelve el favor."), ("Nadie se va", -1, "Se queda… con miedo.")]),
            _arco("Camiones blindados", "Chip el Calculador", "chip", ["Los blindados mueven millones por la ciudad todos los días.", "Tienen rutas, horas y placas. Todo está en un servidor."],
                  "El conductor del blindado es un papá con tres hijos. ¿Lo amarras o le pagas para que mire a otro lado?", [("Le pago y nadie sale herido", 1, "Todos llegan a casa esa noche."), ("Lo amarro", -1, "Rápido. Frío. Efectivo.")]),
            _arco("El Banco del Puerto", "La Sombra", "terminal", ["El Banco del Puerto: bóveda, cámaras, guardias y turnos.", "Cada pieza está en un sistema distinto. Vamos a sacarlas todas."],
                  "Hay rehenes en el banco cuando llegas. ¿Abortas?", [("Aborto el golpe", 1, "Perdiste una fortuna. Nadie salió herido."), ("Sigo con el plan", -2, "Salió bien… pero la ciudad ya te tiene miedo.")]),
            _arco("Traición", "Ram la Despistada", "ram", ["Alguien de la banda le está pasando información a la policía.", "Encuéntralo antes de que nos encuentren a nosotros."],
                  "El traidor es Ram. Te pide perdón llorando.", [("Lo perdono, pero se va de la ciudad", 1, "Ram se va en un bus esa misma noche."), ("Lo entrego a la Sombra", -2, "Nadie vuelve a ver a Ram.")]),
            _arco("Guerra de bandas", "La Sombra", "terminal", ["Los Nulos quieren nuestro territorio.", "Les vamos a robar lo que más quieren: sus propios datos."],
                  "Puedes hundir a Los Nulos entregándolos a la policía. ¿Lo haces?", [("Los entrego de forma anónima", 1, "Los Nulos caen. La policía no sabe quién ayudó."), ("Los aplasto yo mismo", -1, "Ahora el territorio es tuyo.")]),
            _arco("La Reserva", "Chip el Calculador", "chip", ["La Reserva de la ciudad guarda el oro de todos.", "Es el golpe más difícil que ha existido."],
                  "Chip propone repartir parte del botín en los barrios pobres. ¿Aceptas?", [("Sí, repartimos", 2, "En los barrios te llaman Robin Hood del Código."), ("No, todo es nuestro", -1, "La bóveda de la banda nunca estuvo tan llena.")]),
            _arco("El Banco Central", "La Sombra", "terminal", ["El último golpe. El Banco Central.", "Después de esto nos retiramos… o nos volvemos los dueños de la ciudad."],
                  "La Sombra te quiere traicionar y quedarse con todo. Lo descubres a tiempo. ¿Qué haces?", [("Me retiro con mi parte y desaparezco", 2, "Te vas lejos. Nadie vuelve a saber de ti."), ("Me quedo con todo y con su lugar", -2, "Ahora tú eres la Sombra.")]),
        ],
        "finales": {
            "bien": {"titulo": "Leyenda retirada", "texto": ["Diste el golpe del siglo y te retiraste a tiempo.", "En los barrios todavía cuentan tu historia. La policía nunca supo tu nombre real."]},
            "mal": {"titulo": "El nuevo Capo", "texto": ["Te quedaste con todo: la plata, la banda y la ciudad.", "Ahora tú eres la Sombra… y sabes que alguien ya está planeando tu caída."]},
        },
    },
    "ciudadano": {
        "nombre": "Ciudadano", "descripcion": "Ni placa ni capucha: arreglas sistemas, ayudas a los vecinos y construyes tu negocio hasta liderar la ciudad.",
        "rangos": [(1, "Vecino"), (11, "Técnico del barrio"), (31, "Freelancer"), (51, "Emprendedor"), (71, "Empresario"), (91, "Alcalde del Código")],
        "jefe": ("Profe Ada", "codi"), "plantillas": [c_logs, c_inventario, c_pedidos, c_turnos, c_wifi, c_correos],
        "accion": "reparar",
        "cierres": ["¡Mil gracias! No sé qué haría sin ti.", "Te voy a recomendar con todo el barrio.", "Eso es: así da gusto.", "Ya funciona. ¡Eres un duro!",
                    "Toma, te lo ganaste. Y vuelve cuando quieras."],
        "arcos": [
            _arco("Vecino nuevo", "Profe Ada", "codi", ["Todo parece tranquilo, pero la ciudad sigue llena de problemas pequeños.", "Ayuda a los vecinos. Así se construye una reputación."],
                  "Un vecino te paga de más por error. ¿Le devuelves?", [("Le devuelvo", 1, "El vecino le cuenta a todo el barrio lo honesto que eres."), ("Me quedo callado", -1, "Fue fácil. Demasiado fácil.")]),
            _arco("El técnico del barrio", "Compi", "compi", ["Todos me piden arreglos y ya no doy abasto.", "Te paso clientes: tú arreglas, tú cobras."],
                  "Compi quiere cobrar el doble a los abuelos «porque no saben». ¿Qué dices?", [("Con los abuelos no", 1, "Compi se ríe y acepta. Los abuelos te adoran."), ("Negocio es negocio", -1, "Ganaron más… y los abuelos dejaron de llamar.")]),
            _arco("Freelancer", "Nube", "nube", ["Tengo empresas que necesitan a alguien como tú.", "Trabajas desde donde quieras. Cobras por proyecto."],
                  "Un cliente te pide espiar los correos de su socio. ¿Lo haces?", [("No, eso no se hace", 1, "Perdiste un cliente y ganaste respeto."), ("Si paga bien…", -2, "El socio lo descubrió. Tu nombre quedó en boca de todos.")]),
            _arco("Tu primer local", "Profe Ada", "codi", ["Ya tienes clientes fijos. ¿Y si abres tu local?", "Un taller de computadores en el barrio."],
                  "El local de al lado es de una señora que no puede pagar el arriendo. ¿Le ayudas?", [("Le ayudo con el arriendo", 1, "Ahora es tu mejor vecina… y tu mejor clienta."), ("Me quedo con su local", -1, "Tu taller creció. Ella se fue del barrio.")]),
            _arco("Clientes difíciles", "Compi", "compi", ["No todos los clientes son buena gente.", "Algunos no pagan, otros gritan, otros mienten."],
                  "Un cliente rico no te quiere pagar. ¿Qué haces?", [("Lo demando por las buenas", 1, "Tardó, pero te pagó todo."), ("Le borro el sistema", -2, "Te pagó por miedo. Ya te dicen «el hacker».")]),
            _arco("La competencia", "Nube", "nube", ["Abrió una cadena gigante al frente y te quiere quebrar.", "Hay que ser mejores, no más baratos."],
                  "Puedes copiar la base de clientes de la competencia. Nadie lo notaría.", [("Gano con mi trabajo", 1, "Te costó más, pero los clientes llegaron solos."), ("La copio", -2, "Les robaste la mitad de los clientes.")]),
            _arco("Crecer o morir", "Profe Ada", "codi", ["Tu taller ya es una empresa. Tienes empleados que dependen de ti.", "Ser jefe también es una forma de programar: con personas."],
                  "Para ganar más puedes despedir a la mitad. ¿Lo haces?", [("Nadie se va", 1, "Este año ganan menos… pero todos juntos."), ("Recorto personal", -1, "Las cuentas cuadran. El ambiente no.")]),
            _arco("Líder del barrio", "Nube", "nube", ["Los vecinos quieren que los representes ante la alcaldía.", "Hay que escucharlos a todos."],
                  "Un constructor te ofrece plata para apoyar su edificio en el parque. ¿Aceptas?", [("El parque es de todos", 1, "Los niños siguen jugando en el parque."), ("Acepto", -2, "Hay edificio nuevo. Ya no hay parque.")]),
            _arco("La ciudad te necesita", "Profe Ada", "codi", ["Un apagón dejó sin sistema al hospital, al metro y a los bancos.", "Tú sabes arreglar cosas. Hoy, más que nunca."],
                  "Puedes cobrarle a la ciudad diez veces más por arreglar el apagón. ¿Lo haces?", [("Cobro lo justo", 2, "La ciudad no lo olvida."), ("Cobro lo que quiera", -2, "Te hiciste rico en una noche.")]),
            _arco("Alcalde del Código", "Profe Ada", "codi", ["Todo el mundo habla de ti. Te quieren de alcalde.", "La última decisión es la más difícil."],
                  "Ya en la alcaldía, ¿para quién gobiernas?", [("Para todos los barrios", 2, "Escuelas, wifi gratis y parques en cada isla."), ("Para mis amigos y mis empresas", -2, "Tus empresas nunca habían ganado tanto.")]),
        ],
        "finales": {
            "bien": {"titulo": "Alcalde del pueblo", "texto": ["Empezaste arreglando el wifi de una vecina y terminaste guiando la ciudad.", "Cada isla tiene escuela, wifi gratis y un parque con tu nombre."]},
            "mal": {"titulo": "Magnate sin amigos", "texto": ["Lo tienes todo: empresas, edificios y la alcaldía.", "Pero cuando sales a la calle, los vecinos ya no te saludan."]},
        },
    },
}

# Las frases del villano se suman al diálogo del contacto de cada arco y a la última línea de cada final.
for _camino, _v in VILLANOS.items():
    CAMINOS[_camino]["villano"] = _v["nombre"]
    for _arco_, _frase in zip(CAMINOS[_camino]["arcos"], _v["frases"]):
        _arco_["intro"] = _arco_["intro"] + [_frase]
    for _fin, _linea in _v["fin"].items():
        _f = CAMINOS[_camino]["finales"][_fin]
        _f["texto"] = _f["texto"] + [_linea]


# ------------------------------------------------------------- giros: que ningún nivel se sienta igual ----
# Cada nivel (menos el primero) trae un giro que cambia cómo se juega: un testigo rarísimo, un segundo golpe, un
# repuesto que hay que ir a buscar, un sospechoso que huye en moto… Dentro de cada arco no se repiten seguidos.
GIROS = {
    "policia": {
        "testigo": ["Hay un testigo. Ve a hablar con él antes de abrir la base de datos.", [
            "Lo vi todo. Bueno, casi todo. Estaba disfrazado de pollo para un cumpleaños y el casco no me deja ver bien.",
            "El sospechoso pasó corriendo con un pez dorado en una bolsa. No sé si eso ayuda.",
            "Yo no vi nada, pero mi loro sí. Dice «placa, placa» todo el día. Anótalo.",
            "Era alto. O bajito. Llevaba gafas de sol de noche. Muy sospechoso, ¿no?"]],
        "moto": ["El sospechoso huye en moto: la persecución es más rápida y más corta.", None],
        "dos": ["Son dos sospechosos y se separaron. Atrapa a los dos.", None],
        "reloj": ["Llamada urgente: hay muy poco tiempo para llegar a la escena.", None],
        "encubierto": ["Caso encubierto: sin patrulla y sin sirena. Ve a ver a tu informante primero.", [
            "Pss… aquí. No me mires. Finge que estás leyendo el menú de la pizzería.",
            "Te traje la información en una servilleta. Sí, tiene salsa. No importa.",
            "El jefe de la banda come todos los días aquí. Pide siempre lo mismo: tres empanadas y un batido de mango."]],
    },
    "delincuente": {
        "doble": ["Hay dos cajas fuertes en lugares distintos. La misma clave abre las dos.", None],
        "cita": ["La Sombra cambió el punto de encuentro a última hora. Ve primero allá.", [
            "Me cambié de sitio porque vi un dron de la policía. O una paloma muy grande.",
            "Llegas tarde. Bueno, no, llegaste temprano. Eso también es sospechoso.",
            "Antes del golpe: pon el celular en silencio. La última vez sonó tu tono de reguetón en plena bóveda."]],
        "caliente": ["El botín está caliente: después de escapar, llévalo rápido al escondite antes de que lo rastreen.", None],
        "disfraz": ["Necesitas disfraz. Pasa por donde el costurero de la banda.", [
            "Hoy vas de repartidor de pizzas. Nadie sospecha de un repartidor de pizzas.",
            "Te hice un disfraz de mascota del supermercado. Es una zanahoria gigante. Confía en mí.",
            "Bigote falso, sombrero y acento italiano. Practica: «¡Mamma mía, la bóveda!»."]],
        "alarma": ["Ese lugar tiene alarma silenciosa: si das el golpe, te van a buscar con una estrella más.", None],
    },
    "ciudadano": {
        "urgente": ["El cliente está desesperado: llega antes de que se acabe el tiempo.", None],
        "dos": ["Son dos sistemas dañados en lugares distintos. Arregla los dos.", None],
        "repuesto": ["Te falta un repuesto. Pásalo a recoger primero.", [
            "Aquí está tu cable. Lo encontré dentro de una sandía, no preguntes.",
            "Te doy el repuesto si me dices un chiste de programadores. … Bueno, está bien, llévatelo.",
            "Es el último que queda en toda la ciudad. Lo cuidé como a un hijo. Se llama Kevin."]],
        "loco": ["El cliente es… especial. Primero escúchalo.", [
            "Mi nevera me manda correos a las tres de la mañana. ¿Eso es normal?",
            "Quiero que mi página web huela a café. ¿Se puede? ¿No? ¿Y si le pones más píxeles?",
            "Mi gato pisó el teclado y ahora el computador solo habla en francés.",
            "Le pedí a mi robot aspiradora que limpiara y se fue a vivir con el vecino."]],
        "vecinos": ["Los vecinos también quieren ayuda: ve a ver a la señora del segundo piso cuando termines.", [
            "¡Ay, mijo, gracias! Ya veo las novelas otra vez. Tome, una arepa de premio.",
            "Mi nieto me puso una contraseña y no me la dijo. Era «abuela123». Qué muchacho tan creativo.",
            "Ya que estás aquí… ¿le puedes poner wifi a mi matera? Es broma. ¿O no?"]],
    },
}
# Dilemas pequeños entre los niveles: tus decisiones suman o restan honor (y cambian tu final)
DILEMAS = {
    "policia": [
        ("El sospechoso es un muchacho que robó comida para su hermanito. ¿Qué haces?", [("Lo llevo a un comedor y lo dejo ir", 1, "El muchacho no lo olvida. Su hermanito tampoco."), ("La ley es la ley", -1, "Caso cerrado. Te quedas pensando en eso toda la noche.")]),
        ("Encuentras plata en la escena que nadie contó. ¿Qué haces?", [("La reporto completa", 1, "El Comisario Byte lo anota en tu hoja de vida."), ("Me guardo un poco", -1, "Nadie lo notó… todavía.")]),
        ("Tu compañero de patrulla se duerme en el turno. ¿Lo cubres?", [("Lo despierto y lo hablamos", 1, "Te debe una y no lo vuelve a hacer."), ("Lo reporto para quedar bien", -1, "Subiste puntos. Perdiste un amigo.")]),
        ("Un empresario te ofrece entradas VIP al concierto si «pierdes» un expediente.", [("No, gracias", 1, "Te perdiste el concierto. Dormiste tranquilo."), ("Acepto las entradas", -1, "Gran concierto. El expediente nunca apareció.")]),
    ],
    "delincuente": [
        ("En la caja fuerte hay una carta de amor de 1998 junto a la plata. ¿Te la llevas también?", [("La dejo donde estaba", 1, "Algunas cosas no se roban."), ("Todo se lleva", -1, "La vendiste en internet como «carta vintage».")]),
        ("Un niño vio tu cara durante la huida. ¿Qué haces?", [("Le guiño un ojo y me voy", 1, "El niño le cuenta a todos que vio a un superhéroe."), ("Lo asusto para que no hable", -1, "El niño no volvió a salir solo a la calle.")]),
        ("Te sobra botín. ¿Qué haces con lo extra?", [("Lo dejo en la puerta del comedor del barrio", 1, "Al otro día hay sopa para todos."), ("Me compro otra moto", -1, "Ya tienes cuatro. Pero esta es dorada.")]),
        ("Un novato de la banda la embarró y la policía casi los atrapa.", [("Le enseño a hacerlo bien", 1, "El novato ahora es tu mejor aliado."), ("Lo saco de la banda a gritos", -1, "Se fue llorando. Y sabe dónde vives.")]),
    ],
    "ciudadano": [
        ("Arreglando el computador ves fotos privadas del cliente. ¿Qué haces?", [("Cierro y no miro nada", 1, "Así se trabaja. El cliente nunca lo sabrá, pero tú sí."), ("Le echo un vistazo rápido", -1, "Ya no puedes dejar de verlas en tu cabeza.")]),
        ("El cliente no tiene con qué pagarte hoy.", [("Me paga cuando pueda", 1, "Te pagó el doble un mes después."), ("Me llevo su televisor como garantía", -1, "Te pagó… y nunca más te llamó.")]),
        ("Puedes cobrar por una pieza que no cambiaste. El cliente no sabe nada de computadores.", [("Cobro solo lo que hice", 1, "Te recomendó con toda su familia."), ("Cobro la pieza", -1, "Plata fácil. Te supo raro.")]),
        ("Un niño del barrio quiere aprender a programar pero no tiene computador.", [("Le presto el mío los sábados", 1, "Años después, el niño fundó una empresa. Te contrató."), ("No tengo tiempo", -1, "El niño siguió buscando quién le enseñara.")]),
    ],
}


def _giro(camino, n):
    """El giro del nivel n: dentro de cada arco de 10 se reparten sin repetir seguidos."""
    if n == 1:
        return None
    arco, k = (n - 1) // 10, (n - 1) % 10

    def orden_de(a):
        o = sorted(GIROS[camino])
        random.Random(f"orden-giros-{camino}-{a}").shuffle(o)
        return o + [None]
    orden = orden_de(arco)
    if arco and orden[0] == orden_de(arco - 1)[9 % len(orden)]:   # que el arco nuevo no empiece igual a como terminó el anterior
        orden[0], orden[1] = orden[1], orden[0]
    return orden[k % len(orden)]


def rango(camino, nivel):
    actual = CAMINOS[camino]["rangos"][0][1]
    for desde, nombre in CAMINOS[camino]["rangos"]:
        if nivel >= desde:
            actual = nombre
    return actual


def premio_nivel(nivel):
    dinero, gemas = 100 + 10 * nivel, 1 + nivel // 20
    if nivel % 10 == 0:
        dinero, gemas = dinero + 300 * (nivel // 10), gemas + 10
    if nivel == NIVELES:
        dinero, gemas = dinero + 5000, gemas + 100
    return {"dinero": dinero, "gemas": gemas, "xp": 15 if nivel % 10 else 60}


def _sitio(rnd, barrios):
    return {"barrio": rnd.choice(barrios), "punto": rnd.choice(PUNTOS)}


def sitios_nivel(camino, nivel, barrios):
    """Dónde pasa el nivel (se guarda al empezarlo para que no cambie si se abren barrios)."""
    rnd = random.Random(f"sitios-{camino}-{nivel}")
    barrios = sorted(barrios) or ["html"]
    a, b = _sitio(rnd, barrios), _sitio(rnd, barrios)
    if a == b:
        b = {"barrio": b["barrio"], "punto": PUNTOS[(PUNTOS.index(b["punto"]) + 2) % len(PUNTOS)]}
    c = _sitio(rnd, barrios)
    if c in (a, b):
        c = {"barrio": c["barrio"], "punto": PUNTOS[(PUNTOS.index(c["punto"]) + 1) % len(PUNTOS)]}
    return {"contacto": a, "meta": b, "extra": c}


def nivel(camino, n, sitios):
    """El nivel n del camino. Devuelve el nivel completo (con respuesta); usar publico() para mandarlo al navegador."""
    c = CAMINOS[camino]
    rnd = random.Random(f"{camino}-{n}")
    arco_i, k = (n - 1) // 10, (n - 1) % 10
    arco = c["arcos"][arco_i]
    dif = 1 + (n - 1) // 17
    gen = c["plantillas"][(n - 1 + arco_i) % len(c["plantillas"])]
    info = gen(random.Random(f"datos-{camino}-{n}"), dif)
    contacto = arco["quien"] if k in (0, 9) else rnd.choice([c["jefe"][0], arco["quien"]])
    cliente = arco["cliente"] if contacto == arco["quien"] else c["jefe"][1]
    ca, me = sitios["contacto"], sitios["meta"]
    ex = sitios.get("extra") or {"barrio": ca["barrio"], "punto": PUNTOS[(PUNTOS.index(list(ca["punto"])) + 1) % len(PUNTOS)] if list(ca["punto"]) in PUNTOS else PUNTOS[0]}
    giro = _giro(camino, n)
    g_txt, g_lineas = GIROS[camino][giro] if giro else (None, None)
    rg = random.Random(f"giro-{camino}-{n}")
    pasos = []
    if k == 0:
        pasos.append({"tipo": "hablar", **ca, "quien": arco["quien"], "cliente": arco["cliente"], "texto": arco["intro"]})
    brief = list(info["brief"]) + ([f"Ojo: {g_txt}"] if g_txt else [])
    pasos.append({"tipo": "hablar", **ca, "quien": contacto, "cliente": cliente, "texto": brief})
    SECUND = {"testigo": ("Testigo", "compi"), "encubierto": ("Informante", "nube"), "cita": ("La Sombra", "terminal"), "disfraz": ("El Costurero", "ram"),
              "repuesto": ("Ferretero", "chip"), "loco": ("El cliente", "compi"), "vecinos": ("Doña Rosa", "nube")}
    if giro in ("testigo", "encubierto", "cita", "disfraz", "repuesto", "loco"):
        quien2, cli2 = SECUND[giro]
        pasos.append({"tipo": "hablar", **ex, "quien": quien2, "cliente": cli2, "texto": [rg.choice(g_lineas)]})
    pasos.append({"tipo": "consola", "quien": info["sistema"]["nombre"], "objetivo": info["objetivo"], "etiqueta": info["etiqueta"],
                  "pista": info["pista"], "sistema": info["sistema"]})
    llegar = f"Corre a la escena ({info['lugar']})" if camino == "policia" else f"Ve a {info['lugar']}"
    seg = max(45, 95 - dif * 8)
    if camino == "delincuente":
        estrellas = min(5, 1 + (n - 1) // 20 + (1 if k == 9 else 0) + (1 if giro == "alarma" else 0))
        pasos.append({"tipo": "ir", **me, "texto": llegar})
        pasos.append({"tipo": "golpe", **me, "quien": info["lugar"], "texto": f"Usa {info['etiqueta']} y da el golpe", "segundos": 3 + dif, "estrellas": estrellas})
        if giro == "doble":
            pasos.append({"tipo": "golpe", **ex, "quien": "el segundo escondite", "texto": "Abre la segunda caja con la misma clave", "segundos": 2 + dif, "estrellas": 1})
        pasos.append({"tipo": "escapar", "texto": "¡Piérdele el rastro a la policía!"})
        if giro == "caliente":
            pasos.append({"tipo": "conducir", **ex, "segundos": max(40, seg - 10), "texto": f"Lleva el botín caliente al escondite antes de {max(40, seg - 10)} s"})
        pasos.append({"tipo": "hablar", **ca, "quien": contacto, "cliente": cliente, "texto": [rnd.choice(c["cierres"])], "ir": "Lleva el botín"})
    elif camino == "policia":
        s2 = max(30, seg - 25) if giro == "reloj" else seg
        if giro == "encubierto":
            pasos.append({"tipo": "ir", **me, "texto": f"{llegar} sin llamar la atención"})
        else:
            pasos.append({"tipo": "conducir", **me, "segundos": s2, "texto": f"{llegar} antes de {s2} s"})
        rap = round(min(.97, .7 + dif * .04 + (.1 if giro == "moto" else 0)), 2)
        pasos.append({"tipo": "persecucion", **me, "quien": "el sospechoso de la moto" if giro == "moto" else "el sospechoso", "segundos": max(30, 75 - dif * 5 - (15 if giro == "moto" else 0)),
                      "rapidez": rap, "texto": "¡Alcanza al sospechoso!"})
        if giro == "dos":
            pasos.append({"tipo": "persecucion", **ex, "quien": "el segundo sospechoso", "segundos": max(40, 75 - dif * 5), "rapidez": rap, "texto": "¡Falta el otro! Alcánzalo"})
        pasos.append({"tipo": "hablar", **ca, "quien": contacto, "cliente": cliente, "texto": [rnd.choice(c["cierres"])], "ir": "Vuelve a reportar"})
    else:
        timed = n % 3 == 0 or giro == "urgente"
        s2 = max(35, seg - 20) if giro == "urgente" else seg
        pasos.append({"tipo": "conducir" if timed else "ir", **me, "segundos": s2, "texto": f"{llegar}{f' antes de {s2} s' if timed else ''}"})
        if n % 2 == 0:
            from servicios import computador as PC
            dpc = "facil" if dif <= 3 else "medio" if dif <= 6 else "dificil"
            pasos.append({"tipo": "pc", **me, "quien": info["lugar"], "texto": "Arregla el computador", "pc": PC.nuevo(random.Random(f"pc-camino-{n}"), dpc)})
        else:
            pasos.append({"tipo": "reparar", **me, "quien": info["lugar"], "texto": "Instala el arreglo", "segundos": 2 + dif})
        if giro == "dos":
            pasos.append({"tipo": "reparar", **ex, "quien": "la casa del vecino", "texto": "Arregla el otro sistema", "segundos": 2 + dif})
        if giro == "vecinos":
            pasos.append({"tipo": "hablar", **ex, "quien": "Doña Rosa", "cliente": "nube", "texto": [rg.choice(g_lineas)]})
        pasos.append({"tipo": "hablar", **ca, "quien": contacto, "cliente": cliente, "texto": [rnd.choice(c["cierres"])], "ir": "Vuelve a cobrar"})
    if k == 9:
        d = arco["decision"]
        pasos.insert(len(pasos) - 1, {"tipo": "decidir", **ca, "quien": arco["quien"], "cliente": arco["cliente"], "texto": [d["pregunta"]], "opciones": d["opciones"]})
    elif k in (3, 6):   # dilemas pequeños: tus decisiones también pesan a mitad del arco
        preg, ops = DILEMAS[camino][(arco_i * 2 + (k == 6)) % len(DILEMAS[camino])]
        pasos.insert(len(pasos) - 1, {"tipo": "decidir", **ca, "quien": contacto, "cliente": cliente, "texto": [preg],
                                      "opciones": [{"texto": t, "honor": h, "respuesta": r} for t, h, r in ops]})
    return {"nivel": n, "titulo": f"Nivel {n} · {arco['titulo']}", "arco": arco["titulo"], "dif": dif, "respuesta": info["respuesta"], "pasos": pasos,
            "premio": premio_nivel(n), "giro": g_txt}


def publico(nv):
    """Sin la respuesta (la terminal tiene los datos: hay que encontrarla)."""
    return {k: v for k, v in nv.items() if k != "respuesta"}


def _plano(t):
    t = unicodedata.normalize("NFKD", str(t or "")).encode("ascii", "ignore").decode().lower()
    t = re.sub(r"[$.,'\"`]", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def correcta(nv, respuesta):
    return bool(respuesta) and _plano(respuesta) == _plano(nv["respuesta"])


def final(camino, honor):
    return CAMINOS[camino]["finales"]["bien" if int(honor or 0) >= 0 else "mal"]


def resumen():
    """Lo que el panel de admin y la página de inicio necesitan saber de los caminos."""
    return {k: {"nombre": v["nombre"], "descripcion": v["descripcion"], "rangos": v["rangos"], "arcos": [a["titulo"] for a in v["arcos"]]}
            for k, v in CAMINOS.items()}
