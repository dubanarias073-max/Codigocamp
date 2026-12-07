"""🃏 Álbum de cartas de CódigoCamp.

Páginas: Lenguajes (una carta por curso), Conceptos, Leyendas de la programación y Codi.
· Cómo se consiguen: sobres de 3 cartas (uno gratis cada día que practicas, en la tienda del álbum, por logros
  secretos y en eventos), la carta de cada lenguaje al terminar tu primer nivel de ese curso, y las de Codi al evolucionar.
· Rareza: común, rara, épica y legendaria. Cualquier carta puede salir brillante (holográfica) muy de vez en cuando.
· Repetidas: se convierten en polvo de estrella ✨ (o se regalan a un amigo). Con polvo se crea la carta que te falte.
· Completar una página da diamantes y un título para tu perfil.
· Poderes: pones hasta 3 cartas en tu mazo y te dan más XP, más diamantes, vidas o salvarrachas (ver PODERES).
"""
import random

from models import CartaObtenida, Course, PerfilExtra, db

RAREZAS = ("comun", "rara", "epica", "legendaria")
PESOS = {"comun": 66, "rara": 24, "epica": 8.5, "legendaria": 1.5}
POLVO_REPETIDA = {"comun": 5, "rara": 15, "epica": 40, "legendaria": 100}
POLVO_CREAR = {"comun": 40, "rara": 120, "epica": 320, "legendaria": 900}
PROB_BRILLANTE = 0.04
SOBRE_PRECIO = 80
SOBRE_DORADO_PRECIO = 260   # garantiza una épica o legendaria
LEGENDARIA_ASEGURADA = 25   # si abres 25 sobres sin legendaria, el siguiente trae una seguro

PAGINAS = {
    "lenguajes": {"nombre": "Lenguajes y herramientas", "emoji": "💻", "premio": 300, "titulo": "Políglota del código",
                  "texto": "Gana la carta de cada curso al terminar tu primer nivel (o en sobres)."},
    "conceptos": {"nombre": "Conceptos", "emoji": "🧠", "premio": 200, "titulo": "Mente de programador",
                  "texto": "Las ideas que usa todo programador."},
    "leyendas": {"nombre": "Leyendas de la programación", "emoji": "🏛️", "premio": 400, "titulo": "Historiador del código",
                 "texto": "Personas que cambiaron la historia de la computación."},
    "codi": {"nombre": "Codi", "emoji": "🤖", "premio": 250, "titulo": "Mejor amigo de Codi",
             "texto": "Los ánimos de Codi (en sobres) y sus formas (al evolucionar)."},
}

# (clave, nombre, emoji, rareza, descripción)
CONCEPTOS = [
    ("variable", "Variable", "📦", "comun", "Una caja con nombre donde guardas un valor."),
    ("condicional", "Condicional", "🔀", "comun", "if / else: el programa elige un camino."),
    ("bucle", "Bucle", "🔁", "comun", "Repite instrucciones mientras haga falta."),
    ("funcion", "Función", "🧩", "comun", "Un bloque con nombre que puedes reutilizar."),
    ("lista", "Lista", "📋", "comun", "Varios valores en orden, uno detrás de otro."),
    ("diccionario", "Diccionario", "📖", "comun", "Pares clave → valor para buscar rápido."),
    ("cadena", "Cadena de texto", "🔤", "comun", "Texto entre comillas: letras, palabras, frases."),
    ("booleano", "Booleano", "⚖️", "comun", "Solo dos valores: verdadero o falso."),
    ("comentario", "Comentario", "💬", "comun", "Notas para personas que el programa ignora."),
    ("error", "Error", "🐛", "comun", "Un bug: el programa no hace lo que esperabas."),
    ("terminal", "Terminal", "⌨️", "comun", "Le das órdenes al computador escribiendo."),
    ("html_etiqueta", "Etiqueta HTML", "🏷️", "comun", "Las piezas con las que se arma una página web."),
    ("clase", "Clase", "🏗️", "rara", "El molde para crear objetos."),
    ("objeto", "Objeto", "🧸", "rara", "Datos y funciones juntos en una sola cosa."),
    ("api", "API", "🔌", "rara", "La puerta para que dos programas hablen entre sí."),
    ("json", "JSON", "🗂️", "rara", "El formato de texto para intercambiar datos."),
    ("sql", "Consulta SQL", "🗄️", "rara", "SELECT, INSERT…: hablar con una base de datos."),
    ("commit", "Commit", "📸", "rara", "Una foto del proyecto guardada en Git."),
    ("rama", "Rama", "🌿", "rara", "Una línea de trabajo aparte para no dañar la principal."),
    ("recursion", "Recursión", "🪆", "epica", "Una función que se llama a sí misma."),
    ("compilador", "Compilador", "⚙️", "epica", "Traduce tu código a lenguaje de máquina."),
    ("asincronia", "Asincronía", "⏳", "epica", "Esperar algo sin congelar el programa."),
    ("pull_request", "Pull request", "🤝", "epica", "Pedir que revisen y unan tus cambios."),
    ("big_o", "Notación Big O", "📈", "legendaria", "Cuánto crece el trabajo cuando crecen los datos."),
]

LEYENDAS = [
    ("ada_lovelace", "Ada Lovelace", "📜", "legendaria", "En 1843 publicó el primer algoritmo pensado para una máquina: la máquina analítica de Babbage."),
    ("alan_turing", "Alan Turing", "🧮", "legendaria", "En 1936 describió la máquina de Turing, la base teórica de la computación."),
    ("grace_hopper", "Grace Hopper", "🐞", "epica", "Creó uno de los primeros compiladores (A-0, 1952) e impulsó el lenguaje COBOL."),
    ("margaret_hamilton", "Margaret Hamilton", "🚀", "epica", "Dirigió el equipo del software de vuelo de las misiones Apolo."),
    ("katherine_johnson", "Katherine Johnson", "🛰️", "epica", "Matemática de la NASA que calculó trayectorias de vuelos espaciales."),
    ("tim_berners_lee", "Tim Berners-Lee", "🌐", "epica", "Inventó la World Wide Web en 1989."),
    ("dennis_ritchie", "Dennis Ritchie", "🔣", "epica", "Creó el lenguaje C y fue uno de los creadores de Unix."),
    ("linus_torvalds", "Linus Torvalds", "🐧", "rara", "Creó el núcleo Linux en 1991 y Git en 2005."),
    ("guido_van_rossum", "Guido van Rossum", "🐍", "rara", "Creó Python, publicado en 1991."),
    ("brendan_eich", "Brendan Eich", "🟨", "rara", "Creó JavaScript en 1995, en unos 10 días."),
    ("james_gosling", "James Gosling", "☕", "rara", "Creó Java, presentado en 1995."),
    ("bjarne_stroustrup", "Bjarne Stroustrup", "➕", "rara", "Creó C++, publicado en 1985."),
]

# Los proyectos más importantes de cada leyenda (se ven al abrir su carta)
PROYECTOS = {
    "ada_lovelace": [("1843", "Notas sobre la máquina analítica de Babbage", "La «Nota G» trae el primer algoritmo pensado para una máquina: calcular los números de Bernoulli."),
                     ("1843", "La idea de que las máquinas van más allá de los números", "Imaginó que podrían manejar símbolos y hasta componer música.")],
    "alan_turing": [("1936", "La máquina de Turing", "Un modelo teórico que define qué se puede calcular: la base de la computación."),
                    ("1939–1945", "Descifrar Enigma en Bletchley Park", "Diseñó la «Bombe», la máquina que ayudó a romper los mensajes cifrados alemanes."),
                    ("1950", "El test de Turing", "Una prueba para saber si una máquina puede conversar como una persona.")],
    "grace_hopper": [("1944", "Programar la Harvard Mark I", "Una de las primeras personas en programar un computador electromecánico."),
                     ("1952", "El compilador A-0", "Uno de los primeros programas que traducen instrucciones a código de máquina."),
                     ("1959", "COBOL", "Impulsó este lenguaje parecido al inglés, aún usado en bancos y gobiernos.")],
    "margaret_hamilton": [("1969", "Software de vuelo del Apolo 11", "Su código evitó que se abortara el alunizaje cuando el computador se sobrecargó."),
                          ("1960s", "«Ingeniería de software»", "Popularizó el término para que el software se tomara tan en serio como el hardware.")],
    "katherine_johnson": [("1961", "Trayectoria del Freedom 7", "Calculó la ruta del primer vuelo espacial estadounidense con Alan Shepard."),
                          ("1962", "Órbita de John Glenn", "Glenn pidió que ella verificara a mano los cálculos del computador antes de despegar."),
                          ("1969", "Apolo 11", "Ayudó con los cálculos para sincronizar el módulo lunar con la nave.")],
    "tim_berners_lee": [("1989", "La World Wide Web", "Propuso en el CERN un sistema de documentos enlazados."),
                        ("1990", "HTML, HTTP, URL y el primer navegador", "Creó las piezas básicas de la web y el primer servidor web."),
                        ("1994", "El W3C", "Fundó el consorcio que crea los estándares de la web.")],
    "dennis_ritchie": [("1969–1971", "Unix", "Lo creó junto a Ken Thompson; de él vienen Linux y macOS."),
                       ("1972", "El lenguaje C", "Rápido y cercano al hardware: base de sistemas operativos y de muchos lenguajes."),
                       ("1978", "El libro «The C Programming Language»", "Con Brian Kernighan; de ahí viene el famoso «hello, world».")],
    "linus_torvalds": [("1991", "El núcleo Linux", "Hoy funciona en servidores, supercomputadores y en Android."),
                       ("2005", "Git", "El control de versiones que usa casi todo el mundo (y GitHub).")],
    "guido_van_rossum": [("1991", "Python", "Un lenguaje fácil de leer, hoy clave en IA, datos y web."),
                         ("1989–2018", "Guía de Python", "Dirigió el lenguaje durante casi 30 años como su «dictador benevolente».")],
    "brendan_eich": [("1995", "JavaScript", "Lo creó en Netscape en unos 10 días; hoy corre en todos los navegadores."),
                     ("1998", "Mozilla", "Cofundó el proyecto que dio origen a Firefox."),
                     ("2016", "El navegador Brave", "Un navegador centrado en la privacidad.")],
    "james_gosling": [("1995", "Java", "«Escríbelo una vez, ejecútalo en cualquier parte»: usado en Android y en empresas."),
                      ("1981", "Gosling Emacs", "Una de las primeras versiones de Emacs para Unix.")],
    "bjarne_stroustrup": [("1985", "C++", "C con clases: usado en videojuegos, navegadores y sistemas que necesitan velocidad."),
                          ("1985", "El libro «The C++ Programming Language»", "La guía de referencia del lenguaje.")],
}

CODI = [
    ("feliz", "Codi feliz", "😊", "comun", "Así te recibe cuando entras."),
    ("saludo", "Codi saluda", "👋", "comun", "¡Hola! ¿Programamos un rato?"),
    ("pensando", "Codi pensando", "🤔", "comun", "Buscando la mejor solución."),
    ("dormido", "Codi dormido", "😴", "rara", "Hasta los robots descansan."),
    ("celebra", "Codi celebra", "🎉", "rara", "¡Lo lograste!"),
    ("fuego", "Codi en llamas", "🔥", "epica", "Racha encendida, nada lo detiene."),
]
# Las formas de Codi solo se ganan al evolucionar (no salen en sobres)
ETAPAS = [("Chispa", "comun"), ("Aprendiz", "rara"), ("Programador", "epica"), ("Experto", "epica"), ("Leyenda", "legendaria")]


def _cursos():
    try:
        return [(c.slug, c.nombre, getattr(c, "sigla", "") or "", getattr(c, "color", "") or "") for c in Course.query.order_by(Course.id).all()]
    except Exception:  # noqa: BLE001
        return []


def config_admin():
    """Lo que el administrador cambió en el panel: páginas y cartas nuevas, cartas ocultas y textos editados."""
    from servicios.premium import ajuste
    c = ajuste("album_admin", None) or {}
    return {"paginas": [p for p in (c.get("paginas") or []) if isinstance(p, dict) and p.get("id")],
            "cartas": [x for x in (c.get("cartas") or []) if isinstance(x, dict) and x.get("clave")],
            "ocultas": list(c.get("ocultas") or []), "cambios": dict(c.get("cambios") or {})}


def paginas(cfg=None):
    """Las páginas del álbum: las de fábrica más las que creó el administrador."""
    cfg = cfg or config_admin()
    out = dict(PAGINAS)
    for p in cfg["paginas"]:
        out[p["id"]] = {"nombre": p.get("nombre") or p["id"], "emoji": p.get("emoji") or "📘", "premio": int(p.get("premio") or 150),
                        "titulo": p.get("titulo") or "", "texto": p.get("texto") or "", "admin": True}
    return out


def catalogo(cfg=None, con_ocultas=False):
    """Todas las cartas: {clave: {...}} en orden de álbum (con lo que el administrador cambió)."""
    cfg = cfg or config_admin()
    out = _catalogo_base()
    for x in cfg["cartas"]:
        out[x["clave"]] = {"clave": x["clave"], "pagina": x.get("pagina") or "conceptos", "nombre": x.get("nombre") or "Carta", "emoji": x.get("emoji") or "🃏",
                           "rareza": x.get("rareza") if x.get("rareza") in RAREZAS else "comun", "texto": x.get("texto") or "", "poder": x.get("poder") or "",
                           "en_sobres": x.get("en_sobres", True) is not False, "admin": True}
    for clave, cambio in cfg["cambios"].items():
        if clave in out and isinstance(cambio, dict):
            out[clave] = {**out[clave], **{k: v for k, v in cambio.items() if k in ("nombre", "emoji", "texto", "rareza", "en_sobres", "poder") and v not in (None, "")}}
    pags = paginas(cfg)
    for clave in list(out):
        if out[clave]["pagina"] not in pags:
            out.pop(clave)
        elif clave in cfg["ocultas"]:
            if con_ocultas:
                out[clave] = {**out[clave], "oculta": True}
            else:
                out.pop(clave)
    return out


def _catalogo_base():
    out = {}
    for i, (slug, nombre, sigla, color) in enumerate(_cursos()):
        out[f"curso:{slug}"] = {"clave": f"curso:{slug}", "pagina": "lenguajes", "nombre": nombre, "emoji": "", "sigla": sigla, "color": color,
                                "rareza": "comun", "texto": f"Terminaste tu primer nivel de {nombre}.", "en_sobres": True}
    for clave, nombre, emoji, rareza, texto in CONCEPTOS:
        out[f"concepto:{clave}"] = {"clave": f"concepto:{clave}", "pagina": "conceptos", "nombre": nombre, "emoji": emoji, "rareza": rareza, "texto": texto, "en_sobres": True}
    for clave, nombre, emoji, rareza, texto in LEYENDAS:
        out[f"leyenda:{clave}"] = {"clave": f"leyenda:{clave}", "pagina": "leyendas", "nombre": nombre, "emoji": emoji, "rareza": rareza, "texto": texto, "en_sobres": True,
                                   "proyectos": [{"anio": a, "nombre": n, "texto": t} for a, n, t in PROYECTOS.get(clave, [])]}
    for clave, nombre, emoji, rareza, texto in CODI:
        out[f"codi:{clave}"] = {"clave": f"codi:{clave}", "pagina": "codi", "nombre": nombre, "emoji": emoji, "rareza": rareza, "texto": texto,
                                "animo": clave, "en_sobres": True}
    for n, (nombre, rareza) in enumerate(ETAPAS):
        out[f"codi:etapa{n}"] = {"clave": f"codi:etapa{n}", "pagina": "codi", "nombre": f"Codi {nombre}", "emoji": "", "rareza": rareza,
                                 "texto": "Se gana cuando Codi evoluciona a esta forma.", "etapa": n, "en_sobres": False}
    return out


# ------------------------------------------------------------------------------------------- datos extra ----
def extra(usuario_id, crear=True):
    e = db.session.get(PerfilExtra, usuario_id)
    if e is None and crear:
        e = PerfilExtra(usuario_id=usuario_id, datos={})
        db.session.add(e)
        db.session.flush()
    return e


def leer(usuario_id, clave, defecto=None):
    e = db.session.get(PerfilExtra, usuario_id)
    return (e.datos or {}).get(clave, defecto) if e else defecto


def guardar(usuario_id, clave, valor):
    e = extra(usuario_id)
    d = dict(e.datos or {})
    d[clave] = valor
    e.datos = d   # reasignar para que SQLAlchemy note el cambio


def sumar(usuario_id, clave, n=1):
    v = int(leer(usuario_id, clave, 0) or 0) + n
    guardar(usuario_id, clave, v)
    return v


# ------------------------------------------------------------------------------------------- cartas ----
def dar_carta(usuario_id, clave, brillante=False):
    """Suma una carta. Devuelve {"clave", "nueva", "brillante"}."""
    c = CartaObtenida.query.filter_by(usuario_id=usuario_id, clave=clave).first()
    if c:
        c.cantidad = min(999, c.cantidad + 1)
        if brillante and not c.brillante:
            c.brillante = True
        return {"clave": clave, "nueva": False, "brillante": brillante}
    db.session.add(CartaObtenida(usuario_id=usuario_id, clave=clave, cantidad=1, brillante=brillante))
    db.session.flush()
    return {"clave": clave, "nueva": True, "brillante": brillante}


def abrir_sobre(usuario_id, dorado=False, azar=None):
    """3 cartas al azar (según rareza). El dorado asegura al menos una épica o legendaria."""
    azar = azar or random.Random()
    cat = [c for c in catalogo().values() if c["en_sobres"]]
    por_rareza = {r: [c for c in cat if c["rareza"] == r] for r in RAREZAS}
    salen = []
    sin_leg = int(leer(usuario_id, "sin_legendaria", 0) or 0)
    for i in range(3):
        if i == 2 and sin_leg + 1 >= LEGENDARIA_ASEGURADA and por_rareza["legendaria"]:
            rareza = "legendaria"
        elif dorado and i == 2:
            rareza = "legendaria" if azar.random() < 0.18 else "epica"
        else:
            rareza = azar.choices(RAREZAS, weights=[PESOS[r] for r in RAREZAS])[0]
        opciones = por_rareza[rareza] or por_rareza["comun"]
        carta = azar.choice(opciones)
        salen.append(dar_carta(usuario_id, carta["clave"], brillante=azar.random() < PROB_BRILLANTE))
        salen[-1]["rareza"] = carta["rareza"]
    guardar(usuario_id, "sin_legendaria", 0 if any(x["rareza"] == "legendaria" for x in salen) else sin_leg + 1)
    return salen


def sobres(usuario_id):
    return int(leer(usuario_id, "sobres", 0) or 0)


def dar_sobres(usuario_id, n=1):
    return sumar(usuario_id, "sobres", n)


def mias(usuario_id):
    return {c.clave: c for c in CartaObtenida.query.filter_by(usuario_id=usuario_id).all()}


def paginas_completas(usuario_id, tengo=None):
    tengo = tengo if tengo is not None else mias(usuario_id)
    cat = catalogo()
    out = []
    for p in paginas():
        claves = [k for k, c in cat.items() if c["pagina"] == p]
        if claves and all(k in tengo for k in claves):
            out.append(p)
    return out


def revisar_paginas(profile):
    """Premia las páginas recién completadas (una vez). Devuelve la lista de premios."""
    hechas = set(leer(profile.usuario_id, "paginas_premiadas", []) or [])
    pags = paginas()
    nuevos = []
    for p in paginas_completas(profile.usuario_id):
        if p in hechas:
            continue
        hechas.add(p)
        info = pags[p]
        profile.diamante += info["premio"]
        nuevos.append({"pagina": p, "nombre": info["nombre"], "diamantes": info["premio"], "titulo": info["titulo"]})
    if nuevos:
        guardar(profile.usuario_id, "paginas_premiadas", sorted(hechas))
        from servicios.enganche import dar_logro
        dar_logro(profile, "coleccionista")
    return nuevos


def titulos_de(usuario_id):
    pags = paginas()
    return [pags[p]["titulo"] for p in (leer(usuario_id, "paginas_premiadas", []) or []) if p in pags and pags[p]["titulo"]]


def carta_de_curso(usuario_id, slug):
    """La carta del lenguaje al terminar tu primer nivel de ese curso (si aún no la tienes)."""
    clave = f"curso:{slug}"
    if CartaObtenida.query.filter_by(usuario_id=usuario_id, clave=clave).first():
        return None
    return dar_carta(usuario_id, clave)


def carta_de_etapa(usuario_id, etapa):
    out = []
    for n in range(0, max(0, min(4, int(etapa))) + 1):
        clave = f"codi:etapa{n}"
        if not CartaObtenida.query.filter_by(usuario_id=usuario_id, clave=clave).first():
            out.append(dar_carta(usuario_id, clave))
    return out


UMBRALES_ETAPA = (1, 5, 15, 30, 50)   # nivel desde el que empieza cada forma de Codi (igual que en js/codi.js)


def etapa_de_nivel(nivel):
    return max(i for i, d in enumerate(UMBRALES_ETAPA) if (nivel or 1) >= d)


def sincronizar_etapa(profile):
    """Da las cartas de las formas de Codi que ya alcanzó y el logro de la forma dorada (Experto)."""
    etapa = etapa_de_nivel(profile.nivel)
    if int(leer(profile.usuario_id, "etapa_codi", -1)) >= etapa:
        return []
    guardar(profile.usuario_id, "etapa_codi", etapa)
    carta_de_etapa(profile.usuario_id, etapa)
    premios = []
    if etapa >= 3:
        from servicios.enganche import dar_logro
        p = dar_logro(profile, "evolucion")
        if p:
            premios.append(p)
    return premios


# ====================================================================================== poderes del mazo ====
# Las cartas no son solo de colección: pones hasta 3 en tu mazo y te ayudan de verdad mientras aprendes.
# El poder depende de la página (y la rareza lo hace más fuerte; si es holográfica, todavía más):
PODERES = {
    "xp": {"nombre": "Más XP", "emoji": "⚡", "valores": (3, 5, 8, 12), "tope": 30,
           "texto": "+{v} % de XP en lecciones, retos y minijuegos"},
    "diamantes": {"nombre": "Más diamantes", "emoji": "💎", "valores": (3, 5, 8, 12), "tope": 30,
                  "texto": "+{v} % de diamantes en cofres y lecciones"},
    "vidas": {"nombre": "Recarga de vidas", "emoji": "❤️", "valores": (1, 1, 2, 3), "tope": 5,
              "texto": "Recarga {v} vida{s} una vez al día"},
    "racha": {"nombre": "Protector de racha", "emoji": "🧊", "valores": (14, 10, 7, 5), "tope": None,
              "texto": "Un salvarrachas cada {v} días"},
}
PODER_DE_PAGINA = {"conceptos": "xp", "lenguajes": "diamantes", "leyendas": "vidas", "codi": "racha"}


def config_poderes():
    from servicios.premium import ajuste
    c = ajuste("album_poderes", None) or {}
    return {"activo": c.get("activo", True) is not False, "mazo": max(1, min(5, int(c.get("mazo") or 3)))}


def poder_de(carta, brillante=False):
    """{"tipo", "valor", "texto", "emoji"} de una carta."""
    tipo = carta.get("poder") if carta.get("poder") in PODERES else PODER_DE_PAGINA.get(carta.get("pagina"), "xp")
    p = PODERES[tipo]
    v = p["valores"][RAREZAS.index(carta.get("rareza", "comun")) if carta.get("rareza") in RAREZAS else 0]
    if brillante:
        v = max(3, v - 2) if tipo == "racha" else v + 1 if tipo == "vidas" else round(v * 1.5)
    return {"tipo": tipo, "valor": v, "emoji": p["emoji"], "nombre": p["nombre"], "texto": p["texto"].format(v=v, s="" if v == 1 else "s")}


def mazo(usuario_id, cat=None, tengo=None):
    """Las cartas que tienes puestas (solo las que existen y siguen siendo tuyas)."""
    cat = cat if cat is not None else catalogo()
    tengo = tengo if tengo is not None else mias(usuario_id)
    claves = [c for c in (leer(usuario_id, "mazo", []) or []) if c in cat and c in tengo]
    return claves[: tam_mazo(usuario_id)]


def tam_mazo(usuario_id):
    """Cartas que caben en tu mazo (Premium: una más)."""
    from servicios.premium import premium_real
    base = config_poderes()["mazo"]
    try:
        return min(6, base + (1 if premium_real(usuario_id) else 0))
    except Exception:  # noqa: BLE001
        return base


def efectos(usuario_id, cat=None, tengo=None):
    """Lo que suman las cartas del mazo: {"xp": %, "diamantes": %, "vidas": n, "racha": días o 0}."""
    out = {"xp": 0, "diamantes": 0, "vidas": 0, "racha": 0}
    if not config_poderes()["activo"]:
        return out
    cat = cat if cat is not None else catalogo()
    tengo = tengo if tengo is not None else mias(usuario_id)
    for clave in mazo(usuario_id, cat, tengo):
        p = poder_de(cat[clave], bool(tengo[clave].brillante))
        if p["tipo"] == "racha":
            out["racha"] = min(out["racha"] or 99, p["valor"])
        else:
            out[p["tipo"]] += p["valor"]
    for t in ("xp", "diamantes", "vidas"):
        out[t] = min(out[t], PODERES[t]["tope"])
    return out


def con_bono(profile, que, cantidad):
    """Suma el bono del mazo (que = "xp" o "diamantes"). Nunca impide guardar el progreso."""
    if not cantidad or cantidad <= 0:
        return cantidad
    try:
        pct = efectos(profile.usuario_id)[que]
    except Exception:  # noqa: BLE001
        return cantidad
    return cantidad + max(1, round(cantidad * pct / 100)) if pct else cantidad


def usos(usuario_id, hoy, efx=None):
    """Poderes que se usan a mano: vidas (1 vez al día) y salvarrachas (cada N días). {"vidas": bool, "racha_en": días}."""
    from datetime import date
    efx = efx or efectos(usuario_id)
    usado = leer(usuario_id, "poder_usado", {}) or {}
    vidas = bool(efx["vidas"]) and usado.get("vidas") != hoy.isoformat()
    racha_en = None
    if efx["racha"]:
        try:
            antes = date.fromisoformat(usado.get("racha")) if usado.get("racha") else None
        except ValueError:
            antes = None
        racha_en = 0 if not antes else max(0, efx["racha"] - (hoy - antes).days)
    return {"vidas": vidas, "racha_en": racha_en}
